import type { Difficulty } from '@/lib/processing';

export interface NumberSettings {
  /** The most colors to use. */
  paletteSize: number;
  /** How wide an area must be at its widest spot, in inches on the finished canvas. */
  smallestArea: number;
}

export const LEVELS: Record<Difficulty, NumberSettings> = {
  beginner: { paletteSize: 10, smallestArea: 0.32 },
  intermediate: { paletteSize: 16, smallestArea: 0.2 },
  advanced: { paletteSize: 24, smallestArea: 0.13 },
};

export const SMALLEST_AREAS = [
  { value: 0.13, label: 'Small' },
  { value: 0.2, label: 'Medium' },
  { value: 0.32, label: 'Large' },
];

export const COLOR_OPTIONS = [6, 8, 10, 12, 16, 20, 24];

/** An area is never narrower than this, however large the canvas, or its shape would be guesswork. */
export const MIN_AREA_PIXELS = 6;

/** When one color covers this much of the picture, there's little to paint: it's probably a line drawing. */
export const MOSTLY_ONE_COLOR = 0.85;
