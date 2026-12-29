// @vitest-environment node
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { cleanStoredPhotos, skipCache } from '../clean-stored-photos.mjs';

const plain = () => sharp({ create: { width: 40, height: 20, channels: 3, background: '#c04020' } });
const photo = () => plain().withExif({ IFD0: { Make: 'TestCam' } }).jpeg().toBuffer();

/** Storage kept in memory: { bucket: { path: bytes } }, listed a folder at a time as Supabase does. */
function fakeStorage(files) {
  const writes = [];
  const from = (bucket) => ({
    async list(folder, { limit, offset }) {
      const prefix = folder ? `${folder}/` : '';
      const names = Object.keys(files[bucket]).filter((p) => p.startsWith(prefix)).map((p) => p.slice(prefix.length));
      const entries = [...new Set(names.map((n) => n.split('/')[0]))].map((name) => ({ name, id: names.includes(name) ? name : null }));
      return { data: entries.slice(offset, offset + limit), error: null };
    },
    async download(path) { return { data: new Blob([files[bucket][path]]), error: null }; },
    async update(path, bytes, options) { writes.push({ bucket, path, options }); files[bucket][path] = bytes; return { error: null }; },
  });
  return { from, writes };
}

describe('cleanStoredPhotos', () => {
  const stored = async () => ({
    templates: {
      'u1/concepts/upload-aa.jpg': await photo(),
      'u1/concepts/upload-bb.jpg': await plain().jpeg().toBuffer(),
      'u1/concepts/1234.jpg': await photo(),
    },
    avatars: { 'u1/avatar-1.jpeg': await photo() },
  });

  it('only counts unless told to apply', async () => {
    const storage = fakeStorage(await stored());
    expect(await cleanStoredPhotos(storage)).toEqual({ checked: 3, withDetails: 2, cleaned: 0, failed: 0 });
    expect(storage.writes).toEqual([]);
  });

  it("cleans people's photos in place, and leaves clean ones and AI pictures alone", async () => {
    const files = await stored();
    const storage = fakeStorage(files);
    expect(await cleanStoredPhotos(storage, { apply: true })).toEqual({ checked: 3, withDetails: 2, cleaned: 2, failed: 0 });
    expect(storage.writes.map((w) => w.path).sort()).toEqual(['u1/avatar-1.jpeg', 'u1/concepts/upload-aa.jpg']);
    expect((await sharp(files.templates['u1/concepts/upload-aa.jpg']).metadata()).exif).toBeUndefined();
    expect(await cleanStoredPhotos(storage)).toMatchObject({ withDetails: 0 });
  });

  it('counts a file it cannot read and carries on', async () => {
    const storage = fakeStorage({ templates: { 'u1/concepts/upload-aa.jpg': Buffer.from('broken'), 'u2/concepts/upload-bb.jpg': await photo() }, avatars: {} });
    expect(await cleanStoredPhotos(storage, { apply: true })).toEqual({ checked: 2, withDetails: 1, cleaned: 1, failed: 1 });
    expect(storage.writes).toHaveLength(1);
  });

  it('looks past the first page of a long folder', async () => {
    const bytes = await photo();
    const files = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`u${i}/concepts/upload-${i}.jpg`, bytes]));
    expect(await cleanStoredPhotos(fakeStorage({ templates: files, avatars: {} }), { pageSize: 2 })).toMatchObject({ checked: 5 });
  });
});

describe('skipCache', () => {
  it('asks for a different address each time, so a cached copy from before the cleanup is never read', async () => {
    const asked = [];
    const get = skipCache(async (url, init) => { asked.push([String(url), init]); });
    await get('https://x.supabase.co/storage/v1/object/avatars/u1/a.png', { method: 'GET' });
    await get('https://x.supabase.co/storage/v1/object/avatars/u1/a.png', { method: 'GET' });
    expect(asked[0][0]).toMatch(/a\.png\?fresh=.+/);
    expect(asked[0][0]).not.toBe(asked[1][0]);
    expect(asked[0][1]).toEqual({ method: 'GET' });
  });
});
