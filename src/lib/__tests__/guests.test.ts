// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { deleteOldGuests } from '../guests';

const NOW = new Date('2027-03-01T05:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

interface FakeUser { id: string; is_anonymous?: boolean; created_at: string; updated_at?: string }
interface Work { owner_id: string; updated_at: string }

/** Supabase kept in memory: accounts, their saved work, and their files by path. */
function fakeAdmin({ users, work = [], files = [], failing = [], pageSize }: { users: FakeUser[]; work?: Work[]; files?: string[]; failing?: string[]; pageSize?: number }) {
  const state = { users: [...users], files: [...files], beforeDelete: undefined as undefined | (() => void) };
  const admin = {
    auth: { admin: {
      listUsers: async ({ page, perPage }: { page: number; perPage: number }) => {
        const size = pageSize ?? perPage;
        return { data: { users: state.users.slice((page - 1) * size, page * size), nextPage: page * size < state.users.length ? page + 1 : null }, error: null };
      },
      getUserById: async (id: string) => { state.beforeDelete?.(); return { data: { user: state.users.find((u) => u.id === id) ?? null }, error: null }; },
      deleteUser: vi.fn(async (id: string) => { state.users = state.users.filter((u) => u.id !== id); return { error: null }; }),
    } },
    from: () => ({ select: () => ({ eq: (_: string, id: string) => ({ gt: async (_column: string, since: string) => ({ count: work.filter((w) => w.owner_id === id && w.updated_at > since).length, error: null }) }) }) }),
    storage: { from: (bucket: string) => ({
      list: async (folder: string) => {
        const prefix = `${bucket}/${folder}/`;
        const names = state.files.filter((f) => f.startsWith(prefix)).map((f) => f.slice(prefix.length));
        return { data: [...new Set(names.map((n) => n.split('/')[0]))].map((name) => ({ name, id: names.includes(name) ? name : null })), error: null };
      },
      remove: async (paths: string[]) => {
        if (failing.some((id) => paths[0].startsWith(id))) return { error: new Error('storage is down') };
        state.files = state.files.filter((f) => !paths.some((p) => f === `${bucket}/${p}`));
        return { error: null };
      },
    }) },
  };
  return { admin: admin as unknown as SupabaseClient, state, deleteUser: admin.auth.admin.deleteUser };
}

const guest = (id: string, lastVisit: number, created = lastVisit): FakeUser => ({ id, is_anonymous: true, created_at: daysAgo(created), updated_at: daysAgo(lastVisit) });

describe('deleteOldGuests', () => {
  it('deletes a guest and their files 30 days after their last visit', async () => {
    const { admin, state } = fakeAdmin({ users: [guest('old', 31), guest('new', 29)], files: ['templates/old/concepts/1.jpg', 'templates/new/concepts/2.jpg'] });
    expect(await deleteOldGuests(admin, NOW)).toEqual({ deleted: 1, failed: 0, left: 0 });
    expect(state.users.map((u) => u.id)).toEqual(['new']);
    expect(state.files).toEqual(['templates/new/concepts/2.jpg']);
  });

  it('keeps a guest who joined long ago but still visits', async () => {
    const { admin, deleteUser } = fakeAdmin({ users: [guest('regular', 3, 200)] });
    expect(await deleteOldGuests(admin, NOW)).toMatchObject({ deleted: 0 });
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it('keeps a guest with recently saved work, whatever their account says', async () => {
    const { admin, deleteUser } = fakeAdmin({ users: [guest('busy', 40)], work: [{ owner_id: 'busy', updated_at: daysAgo(2) }] });
    expect(await deleteOldGuests(admin, NOW)).toEqual({ deleted: 0, failed: 0, left: 0 });
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it('never touches a member, however long they have been away', async () => {
    const { admin, deleteUser } = fakeAdmin({ users: [{ id: 'member', is_anonymous: false, created_at: daysAgo(900), updated_at: daysAgo(900) }, { id: 'older-member', created_at: daysAgo(900) }] });
    await deleteOldGuests(admin, NOW);
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it('looks again just before deleting, in case the guest came back or joined', async () => {
    for (const change of [{ updated_at: daysAgo(0) }, { is_anonymous: false }]) {
      const { admin, state, deleteUser } = fakeAdmin({ users: [guest('back', 40)], files: ['templates/back/concepts/1.jpg'] });
      state.beforeDelete = () => { Object.assign(state.users[0], change); };
      await deleteOldGuests(admin, NOW);
      expect(deleteUser).not.toHaveBeenCalled();
      expect(state.files).toHaveLength(1);
    }
  });

  it("keeps the account if its files can't be deleted, so the next run tries again, and carries on", async () => {
    const { admin, state } = fakeAdmin({ users: [guest('stuck', 40), guest('old', 40)], files: ['templates/stuck/concepts/1.jpg'], failing: ['stuck'] });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await deleteOldGuests(admin, NOW)).toEqual({ deleted: 1, failed: 1, left: 0 });
    expect(state.users.map((u) => u.id)).toEqual(['stuck']);
  });

  it('finds guests on every page, and leaves the rest for tomorrow past the limit', async () => {
    const users = Array.from({ length: 7 }, (_, i) => guest(`g${i}`, 40));
    const { admin, state } = fakeAdmin({ users, pageSize: 2 });
    expect(await deleteOldGuests(admin, NOW, 5)).toEqual({ deleted: 5, failed: 0, left: 2 });
    expect(state.users).toHaveLength(2);
  });
});
