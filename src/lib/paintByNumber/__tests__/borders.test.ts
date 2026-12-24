// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { traceBorders } from '../borders';

/** One digit per pixel, naming the area it belongs to. */
const trace = (rows: string[]) => traceBorders(Int32Array.from(rows.join(''), Number), rows[0].length, rows.length);

const ends = (d: string) => {
  const numbers = d.match(/-?[\d.]+/g)!;
  return { start: numbers.slice(0, 2).join(' '), end: numbers.slice(-2).join(' ') };
};

describe('traceBorders', () => {
  it('draws two halves as one shared line and a frame', () => {
    const lines = trace(['0011', '0011']);
    expect(lines).toHaveLength(2);
    expect(lines).toContainEqual(expect.objectContaining({ left: 2, right: 2, top: 0, bottom: 2 }));
    expect(lines).toContainEqual(expect.objectContaining({ left: 0, right: 4, top: 0, bottom: 2 }));
  });

  it('meets at the same point where three areas touch', () => {
    const lines = trace(['0011', '0011', '2222', '2222']);
    expect(lines).toHaveLength(4);
    const meeting = lines.filter(({ d }) => ends(d).start === '2 2' || ends(d).end === '2 2');
    expect(meeting).toHaveLength(3);
  });

  it('closes an area inside another', () => {
    const lines = trace(['0000000', '0000000', '0011100', '0011100', '0011100', '0000000', '0000000']);
    expect(lines).toHaveLength(2);
    for (const { d } of lines) expect(ends(d).start).toBe(ends(d).end);
  });

  it('keeps corners that touch diagonally apart', () => {
    const inner = trace(['01', '23']).filter(({ d }) => ends(d).start !== ends(d).end);
    expect(inner).toHaveLength(4);
    for (const { d } of inner) expect([ends(d).start, ends(d).end]).toContain('1 1');
  });

  it('gives one area only a frame', () => {
    expect(trace(['000', '000'])).toHaveLength(1);
  });
});
