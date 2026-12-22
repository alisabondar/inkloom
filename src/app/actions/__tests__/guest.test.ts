import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const session = { access_token: 'a', refresh_token: 'r' };
const mocks = vi.hoisted(() => ({
  signInAnonymously: vi.fn(),
  setSessionCookies: vi.fn(),
  user: null as null | { id: string; is_anonymous?: boolean },
}));
// redirect() ends the action by throwing, as it does in Next.
vi.mock('next/navigation', () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`); } }));
vi.mock('next/headers', () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({ getAdminClient: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createAuthClient: () => ({ auth: { signInAnonymously: mocks.signInAnonymously } }),
  getServerClient: async () => ({ user: mocks.user }),
  setSessionCookies: mocks.setSessionCookies,
  clearSessionCookies: vi.fn(),
  requireUser: vi.fn(),
}));

import { guestSignInAction } from '../auth';

const form = (next = '/create?medium=watercolor') => { const data = new FormData(); data.set('next', next); return data; };

describe('guestSignInAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.user = null;
    vi.stubEnv('GUEST_DEMO', 'true');
    mocks.signInAnonymously.mockResolvedValue({ data: { session }, error: null });
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('gives the visitor their own account and carries on to the page they wanted', async () => {
    await expect(guestSignInAction(form())).rejects.toThrow('redirect:/create?medium=watercolor');
    expect(mocks.setSessionCookies).toHaveBeenCalledWith(session);
  });

  it('keeps an existing session instead of replacing it with an empty account', async () => {
    mocks.user = { id: 'g1', is_anonymous: true };
    await expect(guestSignInAction(form())).rejects.toThrow('redirect:/create?medium=watercolor');
    expect(mocks.signInAnonymously).not.toHaveBeenCalled();
    expect(mocks.setSessionCookies).not.toHaveBeenCalled();
  });

  it('says guest access is unavailable when Supabase refuses', async () => {
    mocks.signInAnonymously.mockResolvedValue({ data: { session: null }, error: new Error('Anonymous sign-ins are disabled') });
    await expect(guestSignInAction(form())).rejects.toThrow('redirect:/signin?error=guest');
    expect(mocks.setSessionCookies).not.toHaveBeenCalled();
  });

  it('creates nothing when the demo is off', async () => {
    vi.stubEnv('GUEST_DEMO', '');
    await expect(guestSignInAction(form())).rejects.toThrow('redirect:/signin?error=guest');
    expect(mocks.signInAnonymously).not.toHaveBeenCalled();
  });
});
