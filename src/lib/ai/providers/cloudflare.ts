import type { ImageProvider } from './types';
import { decodeBase64Image } from './decode';

interface Model {
  name: string;
  request(prompt: string): { body: BodyInit; headers?: Record<string, string> };
}

// In the order they're asked. Each has its own capacity, but they share the account's daily allowance.
const MODELS: Model[] = [
  {
    name: 'flux-2-klein-4b',
    request(prompt) {
      const body = new FormData();
      body.set('prompt', prompt);
      body.set('width', '1024');
      body.set('height', '1024');
      return { body };
    },
  },
  {
    name: 'flux-1-schnell',
    request: (prompt) => ({ body: JSON.stringify({ prompt, steps: 8 }), headers: { 'Content-Type': 'application/json' } }),
  },
];

// A picture takes 2 to 6 seconds. When Cloudflare is short of capacity it says so, or leaves the
// request waiting for a minute or more until it fails. Asking again soon gets through far sooner.
const SECONDS_PER_TRY = 10;
const SECONDS_IN_ALL = 60;
const PAUSE_SECONDS = 2;
const OUT_OF_CAPACITY = 3040;
const ALLOWANCE_USED_UP = 3036;
const isTimeout = (error: unknown) => error instanceof Error && error.name === 'TimeoutError';

interface CloudflareResponse {
  success?: boolean;
  result?: { image?: string };
  errors?: { code?: number; message?: string }[];
}

type Answer =
  | { image: string }
  /** `again`: the same request may work soon. `account`: no model will answer. */
  | { problem: string; again?: boolean; account?: boolean };

async function ask(model: Model, prompt: string): Promise<Answer> {
  const { body, headers } = model.request(prompt);
  let response: Response;
  let data: CloudflareResponse;
  try {
    response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/black-forest-labs/${model.name}`, {
      method: 'POST',
      signal: AbortSignal.timeout(SECONDS_PER_TRY * 1000),
      headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, ...headers },
      body,
    });
    data = (await response.json().catch((error) => {
      if (isTimeout(error)) throw error;
      return {};
    })) as CloudflareResponse;
  } catch (error) {
    if (isTimeout(error)) return { problem: `no answer within ${SECONDS_PER_TRY} seconds`, again: true };
    throw error;
  }

  if (response.ok && data.result?.image) return { image: data.result.image };
  const has = (code: number) => data.errors?.some((e) => e.code === code) ?? false;
  return {
    problem: data.errors?.map((e) => e.message).join('; ') || `status ${response.status}`,
    again: response.status === 408 || response.status >= 500 || has(OUT_OF_CAPACITY),
    account: response.status === 401 || has(ALLOWANCE_USED_UP),
  };
}

// Cloudflare Workers AI (free daily allowance). Needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.
export const cloudflareProvider: ImageProvider = {
  id: 'cloudflare',

  isConfigured: () => Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN),

  async generate({ prompt }) {
    const giveUpAt = Date.now() + SECONDS_IN_ALL * 1000;
    const problems = new Map<string, string>();
    const failed = () => new Error(`Cloudflare Workers AI failed: ${[...problems].map(([name, problem]) => `${name}: ${problem}`).join('; ')}`);

    let models = MODELS;
    while (models.length) {
      const askAgain: Model[] = [];
      for (const model of models) {
        if (Date.now() >= giveUpAt) throw failed();
        const answer = await ask(model, prompt);
        if ('image' in answer) return decodeBase64Image(answer.image);
        problems.set(model.name, answer.problem);
        if (answer.account) throw failed();
        if (answer.again) askAgain.push(model);
      }
      models = askAgain;
      if (models.length) await new Promise((resolve) => setTimeout(resolve, PAUSE_SECONDS * 1000));
    }
    throw failed();
  },
};
