import { createRaster, quantizeToPalette, toLab, type RasterImage, type TracedLine } from '@/lib/processing';
import { mergeSmallAreas, smoothLabels } from './areas';
import { traceBorders } from './borders';
import { flatten, pickColors } from './colors';
import { MIN_AREA_PIXELS, type NumberSettings } from './levels';

export * from './levels';

/** One area to paint. */
export interface Area {
  /** Its color's number in the key. */
  number: number;
  pixels: number;
  /** The roomiest spot, and how many pixels it is from there to the nearest edge. */
  x: number;
  y: number;
  room: number;
}

export interface NumberedColor {
  number: number;
  hex: string;
  rgb: [number, number, number];
  /** 0..1 */
  share: number;
}

export interface NumberedPicture {
  width: number;
  height: number;
  /** For each pixel, the index of its area in `areas`. */
  ids: Int32Array;
  areas: Area[];
  /** Light to dark, numbered from 1. */
  colors: NumberedColor[];
  /** The outlines, ending with the picture's frame. */
  borders: TracedLine[];
  /** Every area filled with its color. */
  painted: RasterImage;
}

/** Smaller areas need finer edges, so they get less flattening. In pixels. */
const flattening = (smallestArea: number) => (smallestArea >= 0.3 ? 9 : smallestArea >= 0.18 ? 6 : 4);

/** Turns a picture into numbered areas. `size` is the finished length of its longest side, in inches. */
export function numberPicture(image: RasterImage, settings: NumberSettings & { size: number }): NumberedPicture {
  const { width, height } = image;
  const pixelsPerInch = Math.max(width, height) / settings.size;
  const room = Math.max(MIN_AREA_PIXELS, settings.smallestArea * pixelsPerInch) / 2;

  const calm = flatten(image, flattening(settings.smallestArea));
  const palette = pickColors(calm, settings.paletteSize);
  const labs = palette.map((color) => toLab(color.rgb));
  const labels = smoothLabels(quantizeToPalette(calm, palette).labels, width, height, palette.length, Math.max(1, Math.round(room / 2)));
  const { ids, areas } = mergeSmallAreas(labels, width, height, labs, room);

  // Number the colors still in use, light to dark.
  const pixels = new Map<number, number>();
  for (const area of areas) pixels.set(area.label, (pixels.get(area.label) ?? 0) + area.pixels);
  const used = [...pixels.keys()].sort((a, b) => labs[b][0] - labs[a][0] || a - b);
  const numbers = new Map(used.map((label, i) => [label, i + 1]));

  const painted = createRaster(width, height);
  for (let i = 0; i < labels.length; i++) {
    const [r, g, b] = palette[labels[i]].rgb;
    painted.data[i * 4] = r;
    painted.data[i * 4 + 1] = g;
    painted.data[i * 4 + 2] = b;
    painted.data[i * 4 + 3] = 255;
  }

  return {
    width,
    height,
    ids,
    areas: areas.map(({ label, ...area }) => ({ number: numbers.get(label)!, ...area })),
    colors: used.map((label, i) => ({ number: i + 1, hex: palette[label].hex, rgb: palette[label].rgb, share: pixels.get(label)! / labels.length })),
    borders: traceBorders(ids, width, height),
    painted,
  };
}
