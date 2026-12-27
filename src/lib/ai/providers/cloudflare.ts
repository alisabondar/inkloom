import type { ImageProvider } from './types';
import { decodeBase64Image } from './decode';

const DEFAULT_MODEL = '@cf/black-forest-labs/flux-1-schnell';

// A picture takes 2 to 6 seconds. When Cloudflare is short of capacity it says so, or leaves the
// request waiting for a minute or more until it fails. Asking again soon gets through far sooner.
const SECONDS_PER_TRY = 10;
const SECONDS_IN_ALL = 60;
const PAUSE_SECONDS = 2;
const OUT_OF_CAPACITY = 3040;
const isTimeout = (error: unknown) => error instanceof Error && error.name === 'TimeoutError';

interface CloudflareResponse {
  success?: boolean;
  result?: { image?: string };
  errors?: { code?: number; message?: string }[];
}

// Cloudflare Workers AI (free daily allowance). Needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.
export const cloudflareProvider: ImageProvider = {
  id: 'cloudflare',

  isConfigured: () => Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN),

  // FLUX-schnell on Workers AI accepts only prompt and steps (a seed is rejected as bad input).
  async generate({ prompt }) {
    const model = process.env.CLOUDFLARE_IMAGE_MODEL || DEFAULT_MODEL;
    const url = `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`;

    const giveUpAt = Date.now() + SECONDS_IN_ALL * 1000;
    let problem = '';
    while (Date.now() < giveUpAt) {
      let response: Response;
      let data: CloudflareResponse;
      try {
        response = await fetch(url, {
          method: 'POST',
          signal: AbortSignal.timeout(SECONDS_PER_TRY * 1000),
          headers: {
            Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ prompt, steps: 8 }),
        });
        data = (await response.json().catch((error) => {
          if (isTimeout(error)) throw error;
          return {};
        })) as CloudflareResponse;
      } catch (error) {
        if (!isTimeout(error)) throw error;
        problem = `no answer within ${SECONDS_PER_TRY} seconds`;
        continue;
      }

      if (response.ok && data.result?.image) return decodeBase64Image(data.result.image);
      problem = data.errors?.map((e) => e.message).join('; ') || `status ${response.status}`;
      const busy = response.status === 408 || response.status >= 500 || data.errors?.some((e) => e.code === OUT_OF_CAPACITY);
      if (!busy) break;
      await new Promise((resolve) => setTimeout(resolve, PAUSE_SECONDS * 1000));
    }
    throw new Error(`Cloudflare Workers AI failed: ${problem}`);
  },
};
