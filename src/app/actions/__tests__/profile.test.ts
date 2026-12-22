import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ deleteUser: vi.fn(async () => ({ error: null })), user: {} as { id: string; is_anonymous?: boolean } }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({ getAdminClient: () => ({ auth: { admin: { deleteUser: mocks.deleteUser } } }), signStoragePath: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  requireUser: async () => ({ user: mocks.user, supabase: { storage: { from: () => ({ list: async () => ({ data: [] }) }) } } }),
  clearSessionCookies: vi.fn(), createAuthClient: vi.fn(), setSessionCookies: vi.fn(),
}));

import { deleteAccountAction } from '../profile';

describe('deleteAccountAction', () => {
  beforeEach(() => { vi.clearAllMocks(); });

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
});
