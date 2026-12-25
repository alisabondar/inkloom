// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Difficulty } from '@/lib/processing';
import { LEVELS, numberPicture } from '..';
import { mixKey, TUBES, tubesToBuy } from '../mixes';
import { PICTURE_TIMEOUT, PICTURES, readPicture } from './picture';

type Rgb = [number, number, number];
const tube = (name: string) => TUBES.find((t) => t.name === name)!.rgb;
const texts = (colors: Rgb[]) => mixKey(colors).map((mix) => mix.text);

describe('mixKey', () => {
  it('uses a tube on its own when it matches', () => {
    expect(texts([tube('Ultramarine')])).toEqual(['Ultramarine']);
  });

  it('lightens with white, and says how little of the rest to add', () => {
    const [mix] = mixKey([[135, 163, 201]]);
    expect(mix.text).toMatch(/^Titanium white \+ a (little|touch of|tiny touch of|speck of) (ultramarine|cerulean blue)/);
    expect(mix.tubes[0]).toBe('Titanium white');
  });

  it('gives nearly equal colors different recipes, in the order they came', () => {
    const [first, second, third] = texts([[229, 230, 225], [30, 30, 33], [230, 231, 227]]);
    expect(first).not.toBe(third);
    expect(second).toBe('Ivory black');
  });

  it('says when a match is poor', () => {
    expect(texts([[255, 0, 255]])[0]).toMatch(/ · adjust by eye$/);
  });

  it.each(PICTURES.flatMap((name) => (Object.keys(LEVELS) as Difficulty[]).map((level) => ({ name, level }))))('gives every number in $name at the $level level its own recipe, close to its color', async ({ name, level }) => {
    const { colors } = numberPicture(await readPicture(name), { ...LEVELS[level], size: 16 });
    const mixes = mixKey(colors.map((color) => color.rgb));
    expect(new Set(mixes.map((mix) => mix.text)).size).toBe(colors.length);
    for (const mix of mixes) {
      expect(mix.difference).toBeLessThanOrEqual(12);
      expect(mix.text).not.toContain('adjust by eye');
      expect(mix.tubes.length).toBeLessThanOrEqual(3);
    }
  }, PICTURE_TIMEOUT);
});

describe('tubesToBuy', () => {
  it('lists each tube once, with its pigment code and a shop link', () => {
    const tubes = tubesToBuy(mixKey([tube('Yellow ochre'), tube('Sap green'), tube('Yellow ochre')]));
    const ochre = tubes.filter((t) => t.name === 'Yellow ochre');
    expect(ochre).toEqual([{ name: 'Yellow ochre', code: 'PY43', shopUrl: expect.stringContaining('Yellow%20ochre%20acrylic%20paint') }]);
    // Usually sold as a blend, so there's no one pigment to look for.
    expect(tubes.find((t) => t.name === 'Sap green')?.code).toBeUndefined();
  });
});
