import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ deleteUser: vi.fn(async () => ({ error: null })), user: {} as { id: string; is_anonymous?: boolean }, listError: null as Error | null }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({ getAdminClient: () => ({ auth: { admin: { deleteUser: mocks.deleteUser } } }), signStoragePath: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  requireUser: async () => ({ user: mocks.user, supabase: { storage: { from: () => ({ list: async () => ({ data: mocks.listError ? null : [], error: mocks.listError }) }) } } }),
  clearSessionCookies: vi.fn(), createAuthClient: vi.fn(), setSessionCookies: vi.fn(),
}));

import { deleteAccountAction } from '../profile';

describe('deleteAccountAction', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.listError = null; });

  it("refuses guests, because deleting the account would reset the guests' hourly concept count", async () => {
    mocks.user = { id: 'g1', is_anonymous: true };
    expect(await deleteAccountAction()).toHaveProperty('error');
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });

  it('deletes a member account', async () => {
    mocks.user = { id: 'u1' };
    await deleteAccountAction();
    expect(mocks.deleteUser).toHaveBeenCalledWith('u1');
  });

  it('keeps the account if its files could not be deleted, so none are left behind', async () => {
    mocks.user = { id: 'u1' };
    mocks.listError = new Error('storage is down');
    expect(await deleteAccountAction()).toEqual({ error: 'Could not delete the account' });
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });
});
