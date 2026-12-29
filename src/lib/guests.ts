import type { SupabaseClient, User } from '@supabase/supabase-js';
import { SESSION_COOKIE_MAX_AGE } from './supabase/env';
import { isDemoUser } from './supabase/demo';
import { removeUserFiles } from './supabase/storage';

// Guests have no password, so once their sign-in cookies expire nobody can open their work again.
// The cookies are renewed on each visit, so a guest is deleted that long after their last one.
// The Privacy page says 30 days: change it there too.
const KEPT_FOR = SESSION_COOKIE_MAX_AGE * 1000;

const MOST_PER_RUN = 200;
const AT_ONCE = 5;

/** Supabase updates `updated_at` each time a visit renews the sign-in, not only when details change. */
const lastVisit = (user: User) => user.updated_at ?? user.last_sign_in_at ?? user.created_at;
const isOldGuest = (user: User | null, cutoff: Date) => isDemoUser(user) && new Date(lastVisit(user!)) < cutoff;

/** Permanently deletes guests who haven't visited for 30 days, with their work and files. */
export async function deleteOldGuests(admin: SupabaseClient, now = new Date(), most = MOST_PER_RUN) {
  const cutoff = new Date(now.getTime() - KEPT_FOR);

  const old: string[] = [];
  for (let page: number | null = 1; page; ) {
    const { data, error }: Awaited<ReturnType<typeof admin.auth.admin.listUsers>> = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    old.push(...data.users.filter((user) => isOldGuest(user, cutoff)).map((user) => user.id));
    page = data.nextPage;
  }

  const result = { deleted: 0, failed: 0, left: Math.max(0, old.length - most) };
  const due = old.slice(0, most);
  for (let i = 0; i < due.length; i += AT_ONCE) {
    await Promise.all(due.slice(i, i + AT_ONCE).map(async (id) => {
      try {
        if (await deleteGuest(admin, id, cutoff)) result.deleted++;
      } catch (error) {
        result.failed++;
        console.error(`Could not delete guest ${id}:`, error instanceof Error ? error.message : error);
      }
    }));
  }
  return result;
}

async function deleteGuest(admin: SupabaseClient, id: string, cutoff: Date) {
  // Deleting can't be undone, so check again: they may have come back since the list was made.
  const { data, error } = await admin.auth.admin.getUserById(id);
  if (error) throw error;
  if (!isOldGuest(data.user, cutoff) || await hasWorkSince(admin, id, cutoff)) return false;

  await removeUserFiles(admin, id);
  // Deleting the Auth user cascades to the profile, templates and generations.
  const { error: deleteError } = await admin.auth.admin.deleteUser(id);
  if (deleteError) throw deleteError;
  return true;
}

/** A second sign of life, in case Supabase ever stops updating the account on each visit. */
async function hasWorkSince(admin: SupabaseClient, id: string, cutoff: Date) {
  for (const table of ['generations', 'templates']) {
    const { count, error } = await admin.from(table).select('id', { count: 'exact', head: true }).eq('owner_id', id).gt('updated_at', cutoff.toISOString());
    if (error) throw error;
    if (count) return true;
  }
  return false;
}
