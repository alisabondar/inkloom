// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildConceptPrompt, VARIATION_HINTS } from '@/lib/ai/prompt';

describe('buildConceptPrompt', () => {
  it('asks for a hand-made look for every medium', () => {
    for (const medium of ['pencil', 'watercolor', 'acrylic', 'embroidery', 'tattoo'] as const) {
      const prompt = buildConceptPrompt({ idea: 'a still life of lemons', medium });
      expect(prompt).toContain('a still life of lemons');
      expect(prompt).toMatch(/Painterly and hand-made/);
      expect(prompt).not.toMatch(/photo/i);
    }
  });

  it.each(['pencil', 'watercolor', 'acrylic', 'embroidery', 'tattoo'] as const)('keeps the whole %s prompt as it is', (medium) => {
    expect(buildConceptPrompt({ idea: 'lemons in a blue bowl', medium })).toMatchSnapshot();
  });

  it('asks paint by number for flat areas that split cleanly', () => {
    const prompt = buildConceptPrompt({ idea: 'lemons', medium: 'paint-by-number' });
    for (const wanted of [/flat, solid|solid color areas/i, /crisp edges/, /no gradients/, /filled-in background/, /Do not include any words/]) expect(prompt).toMatch(wanted);
    expect(prompt).not.toMatch(/Painterly|brush|soft/i);
  });

  it('asks acrylic for visible brushwork', () => {
    expect(buildConceptPrompt({ idea: 'lemons', medium: 'acrylic' })).toMatch(/impasto brushstrokes/);
  });

  it('cycles the composition hint by variation', () => {
    expect(buildConceptPrompt({ idea: 'x', medium: 'pencil', variation: 1 })).toContain(VARIATION_HINTS[1]);
    expect(buildConceptPrompt({ idea: 'x', medium: 'pencil', variation: VARIATION_HINTS.length })).toContain(VARIATION_HINTS[0]);
  });
});
