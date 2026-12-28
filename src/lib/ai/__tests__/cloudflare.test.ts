// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cloudflareProvider } from '../providers/cloudflare';

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const painted = () => reply(200, { success: true, result: { image: Buffer.alloc(2000, 1).toString('base64') } });
const refused = (status: number, message: string, code?: number) => reply(status, { errors: [{ message, code }] });
const busy = () => refused(429, 'Capacity temporarily exceeded, please try again.', 3040);
const TOO_SLOW = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
const tooSlow = () => new Promise<never>((_, reject) => setTimeout(() => reject(TOO_SLOW), 10_000));

const KLEIN = 'flux-2-klein-4b';
const SCHNELL = 'flux-1-schnell';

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

  /** What came of it, which models were asked, and how many seconds it took. */
  const paint = async () => {
    const start = Date.now();
    const done = cloudflareProvider.generate({ prompt: 'a fox' }).then(() => 'painted', (error: Error) => error.message);
    await vi.runAllTimersAsync();
    return { result: await done, asked: fetchMock.mock.calls.map(([url]) => String(url).split('/').pop()), seconds: (Date.now() - start) / 1000 };
  };

  it('asks FLUX.2 klein for a square picture, with a 10 second limit', async () => {
    const limit = vi.spyOn(AbortSignal, 'timeout');
    fetchMock.mockImplementation(async () => painted());
    expect(await paint()).toEqual({ result: 'painted', asked: [KLEIN], seconds: 0 });
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.cloudflare.com/client/v4/accounts/account/ai/run/@cf/black-forest-labs/flux-2-klein-4b');
    expect(Object.fromEntries(request.body)).toEqual({ prompt: 'a fox', width: '1024', height: '1024' });
    // fetch adds the form's own content type, with its boundary.
    expect(request.headers).toEqual({ Authorization: 'Bearer token' });
    expect(limit).toHaveBeenCalledWith(10_000);
    expect(request.signal).toBe(limit.mock.results[0].value);
  });

  it('asks FLUX.1 schnell at once when klein is busy, broken or turns the request down', async () => {
    for (const answer of [busy(), refused(408, 'Request timeout'), refused(503, 'Overloaded'), refused(400, 'Bad input', 5006), refused(410, 'Retired')]) {
      fetchMock.mockReset().mockResolvedValueOnce(answer).mockResolvedValueOnce(painted());
      expect(await paint()).toEqual({ result: 'painted', asked: [KLEIN, SCHNELL], seconds: 0 });
    }
    const [, request] = fetchMock.mock.calls[1];
    expect(JSON.parse(request.body)).toEqual({ prompt: 'a fox', steps: 8 });
    expect(request.headers).toEqual({ Authorization: 'Bearer token', 'Content-Type': 'application/json' });
  });

  it('asks schnell when klein hangs', async () => {
    fetchMock.mockImplementationOnce(tooSlow).mockResolvedValueOnce(painted());
    expect(await paint()).toEqual({ result: 'painted', asked: [KLEIN, SCHNELL], seconds: 10 });
  });

  it('pauses when both are busy, then starts again with klein', async () => {
    fetchMock.mockResolvedValueOnce(busy()).mockResolvedValueOnce(busy()).mockResolvedValueOnce(painted());
    expect(await paint()).toEqual({ result: 'painted', asked: [KLEIN, SCHNELL, KLEIN], seconds: 2 });
  });

  it('asks only the busy model again when the other turned the request down', async () => {
    fetchMock.mockResolvedValueOnce(refused(400, 'Bad input', 5006)).mockResolvedValueOnce(busy()).mockResolvedValueOnce(painted());
    expect(await paint()).toEqual({ result: 'painted', asked: [KLEIN, SCHNELL, SCHNELL], seconds: 2 });
  });

  it('stops asking after about a minute, and says why', async () => {
    fetchMock.mockImplementation(tooSlow);
    const { result, seconds } = await paint();
    expect(result).toBe('Cloudflare Workers AI failed: flux-2-klein-4b: no answer within 10 seconds; flux-1-schnell: no answer within 10 seconds');
    expect(seconds).toBeGreaterThanOrEqual(60);
    expect(seconds).toBeLessThanOrEqual(70);
    fetchMock.mockReset().mockImplementation(async () => busy());
    const allBusy = await paint();
    expect(allBusy.result).toContain('Capacity temporarily exceeded');
    expect(allBusy.seconds).toBeLessThanOrEqual(62);
  });

  it('gives up at once when the account itself is refused, since both models share it', async () => {
    // 3036: the day's free allowance is used up.
    for (const [status, code] of [[401, 10000], [429, 3036]]) {
      fetchMock.mockReset().mockImplementation(async () => refused(status, 'No', code));
      expect(await paint(), String(code)).toEqual({ result: 'Cloudflare Workers AI failed: flux-2-klein-4b: No', asked: [KLEIN], seconds: 0 });
    }
  });

  it('gives up when both models turn the request down', async () => {
    fetchMock.mockImplementation(async () => refused(400, 'Bad input', 5006));
    expect(await paint()).toEqual({ result: 'Cloudflare Workers AI failed: flux-2-klein-4b: Bad input; flux-1-schnell: Bad input', asked: [KLEIN, SCHNELL], seconds: 0 });
  });
});
