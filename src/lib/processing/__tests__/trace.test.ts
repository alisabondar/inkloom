import { describe, expect, it } from 'vitest';
import { createRaster } from '../raster';
import { traceLines } from '../trace';

/** A white 40 by 40 picture with these pixels black. */
function drawing(pixels: [number, number][]) {
  const img = createRaster(40, 40);
  img.data.fill(255);
  for (const [x, y] of pixels) img.data.fill(0, (y * 40 + x) * 4, (y * 40 + x) * 4 + 3);
  return img;
}
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const points = (d: string) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);

describe('traceLines', () => {
  it('traces a straight line once, through the middle of its pixels', () => {
    const lines = traceLines(drawing(range(5, 24).map((x) => [x, 10])));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ left: 5.5, top: 10.5, right: 24.5, bottom: 10.5 });
  });

  it('smooths the steps out of a shallow slope', () => {
    const [line] = traceLines(drawing(range(0, 29).map((x) => [x + 2, 5 + Math.floor(x / 3)])));
    // The slope the steps stand for, away from the two ends.
    for (const [x, y] of points(line.d).slice(1, -1)) expect(Math.abs(y - (5.5 + (x - 3.5) / 3))).toBeLessThan(0.5);
  });

  it('closes a loop', () => {
    const ring = [...range(10, 20).flatMap((i): [number, number][] => [[i, 10], [i, 20]]), ...range(11, 19).flatMap((i): [number, number][] => [[10, i], [20, i]])];
    const lines = traceLines(drawing(ring));
    expect(lines).toHaveLength(1);
    const all = points(lines[0].d);
    expect(all[0]).toEqual(all.at(-1));
  });

  it('keeps every arm where lines cross', () => {
    const cross = [...range(5, 25).map((x): [number, number] => [x, 15]), ...range(5, 25).map((y): [number, number] => [15, y])];
    const lines = traceLines(drawing(cross));
    expect(lines).toHaveLength(4);
    for (const line of lines) expect(points(line.d).some(([x, y]) => x === 15.5 && y === 15.5)).toBe(true);
  });

  it('has nothing to trace on a blank sheet', () => {
    expect(traceLines(drawing([]))).toEqual([]);
  });
});
