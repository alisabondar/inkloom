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

/** Points along a path of M, L and Q commands, less than a pixel apart. */
function along(d: string) {
  const out: number[][] = [];
  let from = [0, 0];
  for (const [, command, rest] of d.matchAll(/([MLQ])([^MLQ]*)/g)) {
    const at = points(rest);
    const to = at[at.length - 1];
    const bend = command === 'Q' ? at[0] : [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    const steps = command === 'M' ? 1 : Math.ceil(2 * Math.hypot(to[0] - from[0], to[1] - from[1])) + 1;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      out.push([0, 1].map((k) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * bend[k] + t ** 2 * to[k]));
    }
    from = to;
  }
  return out;
}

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

  it.each([10, 20, 45, 90])('stays on the line where two long straight edges meet at %i degrees', (degrees) => {
    const size = 440;
    const img = createRaster(size, size);
    img.data.fill(255);
    // A flat edge, then one that slopes away. Steps of one along whichever side is longer leave no gaps.
    const angle = degrees * (Math.PI / 180);
    const stride = Math.max(Math.cos(angle), Math.sin(angle));
    const pixels: [number, number][] = [
      ...range(20, 220).map((x): [number, number] => [x, 20]),
      ...range(1, 200).map((i): [number, number] => [Math.round(220 + (i * Math.cos(angle)) / stride), Math.round(20 + (i * Math.sin(angle)) / stride)]),
    ];
    for (const [x, y] of pixels) img.data.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
    const drawn = traceLines(img).flatMap((line) => along(line.d));
    const strays = pixels.map(([x, y]) => Math.min(...drawn.map(([px, py]) => Math.hypot(px - x - 0.5, py - y - 0.5))));
    expect(Math.max(...strays)).toBeLessThan(1.5);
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
