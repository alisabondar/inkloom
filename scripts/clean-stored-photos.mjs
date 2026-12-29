// Removes hidden details (place, time, camera) from photos stored before uploads were cleaned.
// Reports by default; --apply rewrites the photos in place, which can't be undone.
// Usage: node --env-file=.env.local scripts/clean-stored-photos.mjs [--apply]
import { pathToFileURL } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { isAiPicture } from '../src/lib/db/pictures.ts';
import { cleanPhoto, hasHiddenDetails } from '../src/lib/photos.ts';

async function listFiles(bucket, pageSize, folder = '') {
  const files = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await bucket.list(folder, { limit: pageSize, offset });
    if (error) throw error;
    for (const entry of data) {
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      // Folders have no id in Storage listings.
      if (entry.id) files.push(path);
      else files.push(...await listFiles(bucket, pageSize, path));
    }
    if (data.length < pageSize) return files;
  }
}

export async function cleanStoredPhotos(storage, { apply = false, pageSize = 1000 } = {}) {
  const summary = { checked: 0, withDetails: 0, cleaned: 0, failed: 0 };
  for (const name of ['templates', 'avatars']) {
    const bucket = storage.from(name);
    // The templates bucket holds AI pictures too, which have nothing personal to remove.
    const paths = (await listFiles(bucket, pageSize)).filter((path) => name === 'avatars' || !isAiPicture(path));
    for (const path of paths) {
      summary.checked++;
      try {
        const { data, error } = await bucket.download(path);
        if (error) throw error;
        const bytes = new Uint8Array(await data.arrayBuffer());
        if (!(await hasHiddenDetails(bytes))) continue;
        summary.withDetails++;
        if (!apply) continue;
        const photo = await cleanPhoto(bytes);
        if (!photo) throw new Error('not a JPG, PNG, WebP or GIF we can read');
        const { error: saveError } = await bucket.update(path, photo.bytes, { contentType: photo.type });
        if (saveError) throw saveError;
        summary.cleaned++;
      } catch (error) {
        summary.failed++;
        console.error(`${name}/${path}: ${error.message}`);
      }
    }
  }
  return summary;
}

/** Supabase caches stored files, so a plain read can return the copy from before the cleanup. */
export const skipCache = (get) => (url, init) => {
  const fresh = new URL(url);
  fresh.searchParams.set('fresh', crypto.randomUUID());
  return get(fresh, init);
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.');
    process.exit(1);
  }
  const { storage } = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false }, global: { fetch: skipCache(fetch) } });
  const summary = await cleanStoredPhotos(storage, { apply: process.argv.includes('--apply') });
  console.log(summary);
  if (summary.failed) process.exit(1);
}
