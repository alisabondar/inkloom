import type { SupabaseClient } from '@supabase/supabase-js';

const PAGE = 1000;

async function removeFolder(supabase: SupabaseClient, bucket: string, folder: string) {
  let found: number;
  do {
    const { data: entries, error } = await supabase.storage.from(bucket).list(folder, { limit: PAGE });
    if (error) throw error;
    found = entries.length;
    // Folders have no id in Storage listings.
    for (const entry of entries.filter((e) => !e.id)) await removeFolder(supabase, bucket, `${folder}/${entry.name}`);
    const files = entries.filter((e) => e.id).map((e) => `${folder}/${e.name}`);
    if (files.length) {
      const { error: removeError } = await supabase.storage.from(bucket).remove(files);
      if (removeError) throw removeError;
    }
  } while (found === PAGE);
}

/**
 * Deletes every file a user has stored. Throws if any can't be deleted: do this before deleting the
 * account, because without it nothing says whose files they are.
 */
export async function removeUserFiles(supabase: SupabaseClient, userId: string) {
  await removeFolder(supabase, 'avatars', userId);
  await removeFolder(supabase, 'templates', userId);
}
