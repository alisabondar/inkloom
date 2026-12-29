// @vitest-environment node
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const deleteOldGuests = vi.hoisted(() => vi.fn());
vi.mock('@/lib/guests', () => ({ deleteOldGuests }));
vi.mock('@/lib/supabase/admin', () => ({ getAdminClient: () => 'admin' }));

import { GET } from '../route';

const SECRET = 'a-long-enough-test-secret';
const call = (authorization?: string) => GET(new Request('http://localhost/api/cron/old-guests', { headers: authorization ? { authorization } : {} }));

beforeEach(() => { deleteOldGuests.mockReset(); vi.spyOn(console, 'log').mockImplementation(() => undefined); });
afterEach(() => vi.unstubAllEnvs());

describe('GET /api/cron/old-guests', () => {
  it('runs for Vercel, which sends the secret', async () => {
    vi.stubEnv('CRON_SECRET', SECRET);
    deleteOldGuests.mockResolvedValue({ deleted: 2, failed: 0, left: 0 });
    const response = await call(`Bearer ${SECRET}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deleted: 2, failed: 0, left: 0 });
  });

  it('refuses everyone else', async () => {
    vi.stubEnv('CRON_SECRET', SECRET);
    expect((await call()).status).toBe(401);
    expect((await call('Bearer wrong')).status).toBe(401);
    expect(deleteOldGuests).not.toHaveBeenCalled();
  });

  it('refuses everyone when no secret is set', async () => {
    vi.stubEnv('CRON_SECRET', '');
    for (const header of [undefined, 'Bearer ', 'Bearer undefined']) expect((await call(header)).status).toBe(401);
    expect(deleteOldGuests).not.toHaveBeenCalled();
  });

  it('shows up as a failed run when a guest could not be deleted', async () => {
    vi.stubEnv('CRON_SECRET', SECRET);
    deleteOldGuests.mockResolvedValue({ deleted: 1, failed: 1, left: 0 });
    expect((await call(`Bearer ${SECRET}`)).status).toBe(500);
  });

  it('is what vercel.json runs once a day', () => {
    expect(JSON.parse(readFileSync('vercel.json', 'utf8')).crons).toEqual([{ path: '/api/cron/old-guests', schedule: '0 5 * * *' }]);
  });
});
