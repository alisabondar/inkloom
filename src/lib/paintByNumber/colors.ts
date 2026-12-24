import { createRaster, extractPalette, toLab, type PaletteColor, type RasterImage } from '@/lib/processing';

const SHADES = 48;
/** Shades closer than this look like the same paint. */
const SAME_PAINT = 6;
/** Shades that cover less than this are stray pixels. */
const STRAY = 0.0015;

export function colorDistance(a: readonly number[], b: readonly number[]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Flattens brush marks but keeps edges (a Kuwahara filter): each pixel takes the average of the
 * calmest of the four squares that meet at it. Running sums keep the time the same at any radius.
 */
export function flatten({ width, height, data }: RasterImage, radius: number): RasterImage {
  const across = width + 1;
  // Red, green, blue, and all three squared.
  const sums = [0, 1, 2, 3].map(() => new Float64Array(across * (height + 1)));
  for (let y = 0; y < height; y++) {
    const row = [0, 0, 0, 0];
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      const [r, g, b] = [data[p], data[p + 1], data[p + 2]];
      row[0] += r;
      row[1] += g;
      row[2] += b;
      row[3] += r * r + g * g + b * b;
      const corner = (y + 1) * across + x + 1;
      for (let k = 0; k < 4; k++) sums[k][corner] = sums[k][corner - across] + row[k];
    }
  }

  const out = createRaster(width, height);
  const [reds, greens, blues, squares] = sums;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      let calmest = Infinity;
      for (let square = 0; square < 4; square++) {
        const left = Math.max(0, square % 2 ? x : x - radius);
        const top = Math.max(0, square > 1 ? y : y - radius);
        const right = Math.min(width, (square % 2 ? x + radius : x) + 1);
        const bottom = Math.min(height, (square > 1 ? y + radius : y) + 1);
        const [a, b, c, d] = [bottom * across + right, top * across + right, bottom * across + left, top * across + left];
        const count = (right - left) * (bottom - top);
        const red = (reds[a] - reds[b] - reds[c] + reds[d]) / count;
        const green = (greens[a] - greens[b] - greens[c] + greens[d]) / count;
        const blue = (blues[a] - blues[b] - blues[c] + blues[d]) / count;
        const variance = (squares[a] - squares[b] - squares[c] + squares[d]) / count - (red * red + green * green + blue * blue);
        if (variance >= calmest) continue;
        calmest = variance;
        out.data[p] = red;
        out.data[p + 1] = green;
        out.data[p + 2] = blue;
        out.data[p + 3] = 255;
      }
    }
  }
  return out;
}

/**
 * Picks at most `count` colors. It starts with many shades and keeps joining the two that would be
 * missed least, judged by how different they look and how much they cover, so a small red berry on a
 * green ground keeps its color.
 */
export function pickColors(image: RasterImage, count: number): PaletteColor[] {
  const shades = extractPalette(image, SHADES)
    .filter((shade) => shade.share > STRAY)
    .map((shade) => ({ ...shade, lab: toLab(shade.rgb) }));
  while (shades.length > 1) {
    let least = Infinity;
    let pair = [0, 1];
    for (let i = 0; i < shades.length; i++) {
      for (let j = i + 1; j < shades.length; j++) {
        const distance = colorDistance(shades[i].lab, shades[j].lab);
        const [a, b] = [Math.sqrt(shades[i].share), Math.sqrt(shades[j].share)];
        const loss = distance < SAME_PAINT ? 0 : ((a * b) / (a + b)) * distance * distance;
        if (loss < least) { least = loss; pair = [i, j]; }
      }
    }
    if (shades.length <= count && least > 0) break;
    const [a, b] = [shades[pair[0]], shades[pair[1]]];
    const share = a.share + b.share;
    const rgb = a.rgb.map((value, k) => Math.round((value * a.share + b.rgb[k] * b.share) / share)) as PaletteColor['rgb'];
    shades[pair[0]] = { ...a, rgb, share, lab: toLab(rgb) };
    shades.splice(pair[1], 1);
  }
  return shades.map(({ rgb, share, name }) => ({ rgb, share, name, hex: `#${rgb.map((value) => value.toString(16).padStart(2, '0')).join('')}` }));
}
