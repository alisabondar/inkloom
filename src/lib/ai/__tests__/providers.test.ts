// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { generateImage, type ImageProvider } from '../providers';
import { buildConceptPrompt, VARIATION_HINTS } from '../prompt';
import { checkGenerationQuota } from '../jobs';

const image = { bytes: new Uint8Array([1, 2, 3]), contentType: 'image/png' };

function provider(id: ImageProvider['id'], configured: boolean, generate: ImageProvider['generate'] = async () => image): ImageProvider {
  return { id, isConfigured: () => configured, generate };
}

describe('provider selection', () => {
  it('skips services without keys', async () => {
    const without = provider('first', false, vi.fn());
    await expect(generateImage({ prompt: 'p' }, [without, provider('second', true)])).resolves.toEqual({ provider: 'second', image });
    expect(without.generate).not.toHaveBeenCalled();
  });

  it('falls back to the next provider when the primary fails', async () => {
    const failing = provider('first', true, vi.fn().mockRejectedValue(new Error('balance is insufficient')));
    const working = provider('second', true);
    await expect(generateImage({ prompt: 'p' }, [failing, working])).resolves.toEqual({ provider: 'second', image });
  });

  it('reports every failure when all providers fail', async () => {
    const a = provider('first', true, vi.fn().mockRejectedValue(new Error('A down')));
    const b = provider('second', true, vi.fn().mockRejectedValue(new Error('B down')));
    await expect(generateImage({ prompt: 'p' }, [a, b])).rejects.toThrow(/first: A down \| second: B down/);
  });

  it('explains when no provider is configured', async () => {
    await expect(generateImage({ prompt: 'p' }, [])).rejects.toThrow(/No image provider is configured/);
  });
});

describe('concept prompt', () => {
  it('includes the idea, medium style, a variation hint, and the no-text rule', () => {
    const prompt = buildConceptPrompt({ idea: ' a fox in a teacup ', medium: 'watercolor', variation: 1 });
    expect(prompt).toContain('a fox in a teacup.');
    expect(prompt).toContain('watercolor');
    expect(prompt).toContain(VARIATION_HINTS[1]);
    expect(prompt).toMatch(/Do not include any words/);
  });

  it('gives each of the four concepts a different composition', () => {
    const prompts = [0, 1, 2, 3].map((variation) => buildConceptPrompt({ idea: 'x', medium: 'pencil', variation }));
    expect(new Set(prompts).size).toBe(4);
  });
});

describe('generation quota', () => {
  it('allows a batch only when it fits in the hourly limit', () => {
    expect(checkGenerationQuota(0, 4, 10)).toEqual({ allowed: true, remaining: 10, limit: 10 });
    expect(checkGenerationQuota(6, 4, 10).allowed).toBe(true);
    expect(checkGenerationQuota(7, 4, 10)).toEqual({ allowed: false, remaining: 3, limit: 10 });
    expect(checkGenerationQuota(15, 4, 10).remaining).toBe(0);
  });
});
