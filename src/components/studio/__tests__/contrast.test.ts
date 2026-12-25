import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTRAST_PAIRS, contrastRatio, isLight } from '@/components/studio/contrast';

const css = readFileSync('src/styles/globals.css', 'utf8');

/** The hex value of a token, following var() references. */
function token(name: string): string {
  const value = css.match(new RegExp(`--studio-${name}:\\s*([^;]+);`))?.[1].trim();
  if (!value) throw new Error(`No token named --studio-${name}`);
  const reference = value.match(/^var\(--studio-([\w-]+)\)$/)?.[1];
  return reference ? token(reference) : value;
}

describe('contrast', () => {
  it('matches known ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrastRatio('#b3261e', '#ece2cd')).toBeCloseTo(5.08, 1);
  });

  it('refuses values it cannot compare', () => {
    expect(() => contrastRatio('rgba(0, 0, 0, .5)', '#ffffff')).toThrow();
  });

  it.each(CONTRAST_PAIRS)('$text on $background is at least 4.5:1', ({ text, background }) => {
    expect(contrastRatio(token(text), token(background))).toBeGreaterThanOrEqual(4.5);
  });

  it('covers error and success messages', () => {
    expect(CONTRAST_PAIRS).toContainEqual({ text: 'danger', background: 'danger-soft' });
    expect(CONTRAST_PAIRS).toContainEqual({ text: 'success', background: 'success-soft' });
  });

  it('the standalone sign-in page uses the desk and ink colors', () => {
    const page = readFileSync('src/app/auth/callback/route.ts', 'utf8');
    expect(page).toContain(`desk: '${token('desk')}'`);
    expect(page).toContain(`ink: '${token('ink')}'`);
  });
});

describe('isLight', () => {
  it('picks the more readable of black and white, which always has enough contrast', () => {
    for (let value = 0; value < 256; value++) {
      const gray = `#${value.toString(16).padStart(2, '0').repeat(3)}`;
      const [chosen, other] = isLight(gray) ? ['#000000', '#ffffff'] : ['#ffffff', '#000000'];
      expect(contrastRatio(gray, chosen)).toBeGreaterThanOrEqual(contrastRatio(gray, other));
      expect(contrastRatio(gray, chosen)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
