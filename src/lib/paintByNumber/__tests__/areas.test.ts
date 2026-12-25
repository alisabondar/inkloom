// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Difficulty } from '@/lib/processing';
import { LEVELS, MIN_AREA_PIXELS, numberPicture } from '..';
import { drawPicture, PICTURE_TIMEOUT, PICTURES, readPicture } from './picture';

const balanced = { ...LEVELS.intermediate, size: 16 };
const levels: Difficulty[] = ['beginner', 'intermediate', 'advanced'];

describe('numberPicture', () => {
  it('numbers three stripes from light to dark', () => {
    const stripes = drawPicture(120, 60, (x) => (x < 40 ? [30, 30, 40] : x < 80 ? [250, 250, 245] : [200, 90, 60]));
    const { areas, colors } = numberPicture(stripes, balanced);
    expect([...areas].sort((a, b) => a.x - b.x).map((area) => area.number)).toEqual([3, 1, 2]);
    expect(colors.map((color) => color.number)).toEqual([1, 2, 3]);
  });

  it('merges a speck into its surroundings', () => {
    const speck = drawPicture(120, 120, (x, y) => (x > 58 && x < 62 && y > 58 && y < 62 ? [200, 20, 20] : [240, 235, 220]));
    expect(numberPicture(speck, balanced).areas).toHaveLength(1);
  });

  it('keeps a small but distinct color', () => {
    const greens = drawPicture(300, 300, (x, y) => (x > 200 && x < 245 && y > 100 && y < 145 ? [205, 30, 30] : [60 + Math.floor(x / 50) * 14, 120 + Math.floor(x / 50) * 9, 60]));
    const { colors } = numberPicture(greens, { ...balanced, paletteSize: 6 });
    expect(colors.some(({ rgb: [r, g] }) => r > 150 && g < 80)).toBe(true);
  });

  it('handles a one-color picture', () => {
    const { areas, colors } = numberPicture(drawPicture(200, 150, () => [120, 160, 200]), balanced);
    expect(areas).toEqual([expect.objectContaining({ number: 1, pixels: 30000 })]);
    expect(colors).toEqual([expect.objectContaining({ number: 1, share: 1 })]);
  });

  it('gives up on a strip narrower than the smallest area, instead of merging forever', () => {
    const strip = drawPicture(1024, 8, (x) => (Math.floor(x / 20) % 2 ? [250, 250, 250] : [20, 40, 120]));
    expect(numberPicture(strip, balanced).areas).toHaveLength(1);
  });

  it('gives the same result twice', async () => {
    const lemons = await readPicture('lemons');
    expect(numberPicture(lemons, balanced)).toEqual(numberPicture(lemons, balanced));
  }, PICTURE_TIMEOUT);

  it('has more areas for more detail, or on a bigger canvas', async () => {
    const lemons = await readPicture('lemons');
    const count = (level: Difficulty, size: number) => numberPicture(lemons, { ...LEVELS[level], size }).areas.length;
    const middle = count('intermediate', 16);
    expect(count('beginner', 16)).toBeLessThan(middle);
    expect(count('advanced', 16)).toBeGreaterThan(middle);
    expect(count('intermediate', 24)).toBeGreaterThan(middle);
  }, PICTURE_TIMEOUT);

  it.each(PICTURES.flatMap((name) => levels.map((level) => ({ name, level }))))('splits $name at the $level level into areas you can paint', async ({ name, level }) => {
    const settings = LEVELS[level];
    const result = numberPicture(await readPicture(name), { ...settings, size: 16 });
    expect(new Set(result.ids).size).toBe(result.areas.length);
    const least = Math.max(MIN_AREA_PIXELS, settings.smallestArea * (1024 / 16));
    for (const area of result.areas) expect(area.room * 2).toBeGreaterThanOrEqual(least);
    result.areas.forEach((area, id) => expect(result.ids[area.y * result.width + area.x]).toBe(id));
    expect(result.colors.map((color) => color.number)).toEqual(result.colors.map((_, i) => i + 1));
    expect(new Set(result.areas.map((area) => area.number)).size).toBe(result.colors.length);
    expect(result.colors.length).toBeLessThanOrEqual(settings.paletteSize);
    expect(result.colors.length).toBeGreaterThan(settings.paletteSize / 2);
    expect(result.colors.reduce((sum, color) => sum + color.share, 0)).toBeCloseTo(1);
    // A pixel of the finished look has its area's color.
    const { x, y, number } = result.areas[0];
    expect([...result.painted.data.slice((y * result.width + x) * 4, (y * result.width + x) * 4 + 3)]).toEqual(result.colors[number - 1].rgb);
  }, PICTURE_TIMEOUT);
});
