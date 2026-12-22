import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ getUser: vi.fn(), refreshSession: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth }) }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => ({ value: `${name}-value` }), set: vi.fn(), delete: vi.fn() }),
}));

import { getSession } from '../server';

const signedInAs = (user: object) => auth.getUser.mockResolvedValue({ data: { user }, error: null });

describe('getSession', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.stubEnv('DEMO_USER_EMAIL', 'guest@example.com'); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('ends sessions on the old shared guest account', async () => {
    signedInAs({ id: 'shared', email: 'guest@example.com' });
    auth.refreshSession.mockResolvedValue({
      data: { user: { id: 'shared', email: 'guest@example.com' }, session: { access_token: 'a', refresh_token: 'r' } }, error: null,
    });
    expect(await getSession()).toBeNull();
  });

  it('keeps the old account signed out when its token has just been refreshed', async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: new Error('expired') });
    auth.refreshSession.mockResolvedValue({
      data: { user: { id: 'shared', email: 'guest@example.com' }, session: { access_token: 'a', refresh_token: 'r' } }, error: null,
    });
    expect(await getSession()).toBeNull();
  });

  it('keeps everyone else signed in, guests included', async () => {
    signedInAs({ id: 'g1', is_anonymous: true });
    expect((await getSession())?.user.id).toBe('g1');
    signedInAs({ id: 'u1', email: 'me@example.com' });
    expect((await getSession())?.user.id).toBe('u1');
  });
});
