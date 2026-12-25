/** The text and background tokens used together, named without the --studio- prefix. Each needs 4.5:1. */
export const CONTRAST_PAIRS: { text: string; background: string }[] = [
  ...['ink', 'ink-soft', 'muted', 'teal', 'coral', 'danger'].flatMap((text) =>
    ['desk', 'paper'].map((background) => ({ text, background })),
  ),
  { text: 'danger', background: 'danger-soft' },
  { text: 'success', background: 'success-soft' },
  { text: 'paper', background: 'ink' },
  { text: 'ink', background: 'mint' },
];

function luminance(hex: string) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Expected a 6-digit hex color, got ${hex}`);
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio between two 6-digit hex colors: 1 (the same) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Whether black is easier to read on this color than white is. */
export const isLight = (hex: string) => luminance(hex) > Math.sqrt(1.05 * 0.05) - 0.05;
