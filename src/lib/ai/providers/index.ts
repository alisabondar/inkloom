import { cloudflareProvider } from './cloudflare';
import type { GeneratedImage, ImageProvider, ImageRequest } from './types';

export type { GeneratedImage, ImageProvider, ImageRequest } from './types';

// Image services, in the order they're tried.
const PROVIDERS: ImageProvider[] = [cloudflareProvider];

export async function generateImage(
  request: ImageRequest,
  providers: ImageProvider[] = PROVIDERS,
): Promise<{ provider: string; image: GeneratedImage }> {
  const configured = providers.filter((provider) => provider.isConfigured());
  if (!configured.length) {
    throw new Error('No image provider is configured. Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.');
  }

  const failures: string[] = [];
  for (const provider of configured) {
    try {
      return { provider: provider.id, image: await provider.generate(request) };
    } catch (error) {
      failures.push(`${provider.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  throw new Error(`All image providers failed — ${failures.join(' | ')}`);
}
