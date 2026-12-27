// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cloudflareProvider } from '../providers/cloudflare';

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const painted = () => reply(200, { success: true, result: { image: Buffer.alloc(2000, 1).toString('base64') } });
const refused = (status: number, message: string, code?: number) => reply(status, { errors: [{ message, code }] });
const busy = () => refused(429, 'Capacity temporarily exceeded, please try again.', 3040);
const TOO_SLOW = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
const tooSlow = () => new Promise<never>((_, reject) => setTimeout(() => reject(TOO_SLOW), 10_000));

describe('Cloudflare pictures', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'account');
    vi.stubEnv('CLOUDFLARE_API_TOKEN', 'token');
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  /** What came of it, and how many seconds it took. */
  const paint = async () => {
    const start = Date.now();
    const done = cloudflareProvider.generate({ prompt: 'a fox' }).then(() => 'painted', (error: Error) => error.message);
    await vi.runAllTimersAsync();
    return { result: await done, tries: fetchMock.mock.calls.length, seconds: (Date.now() - start) / 1000 };
  };

  it('gives each try 10 seconds', async () => {
    const limit = vi.spyOn(AbortSignal, 'timeout');
    fetchMock.mockImplementation(async () => painted());
    expect(await paint()).toEqual({ result: 'painted', tries: 1, seconds: 0 });
    expect(limit).toHaveBeenCalledWith(10_000);
    expect(fetchMock.mock.calls[0][1].signal).toBe(limit.mock.results[0].value);
  });

  it('asks again when a try hangs, and after a pause when the service is busy or has a problem', async () => {
    fetchMock.mockImplementationOnce(tooSlow).mockResolvedValueOnce(painted());
    expect(await paint()).toEqual({ result: 'painted', tries: 2, seconds: 10 });
    for (const answer of [busy(), refused(408, 'Request timeout'), refused(503, 'Overloaded')]) {
      fetchMock.mockReset().mockResolvedValueOnce(answer).mockResolvedValueOnce(painted());
      expect(await paint()).toEqual({ result: 'painted', tries: 2, seconds: 2 });
    }
  });

  it('stops asking after a minute, and says why', async () => {
    fetchMock.mockImplementation(tooSlow);
    expect(await paint()).toEqual({ result: 'Cloudflare Workers AI failed: no answer within 10 seconds', tries: 6, seconds: 60 });
    fetchMock.mockReset().mockImplementation(async () => busy());
    const { result, seconds } = await paint();
    expect(result).toContain('Capacity temporarily exceeded');
    expect(seconds).toBeLessThanOrEqual(62);
  });

  it('does not repeat a request that would be refused again', async () => {
    // 3036: the day's free allowance is used up.
    for (const [status, code] of [[400, 5006], [401, 10000], [429, 3036]]) {
      fetchMock.mockReset().mockImplementation(async () => refused(status, 'No', code));
      expect(await paint(), String(code)).toEqual({ result: 'Cloudflare Workers AI failed: No', tries: 1, seconds: 0 });
    }
  });
});
