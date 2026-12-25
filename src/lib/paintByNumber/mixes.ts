import { toLab } from '@/lib/processing';
import { paintToBuy, type ShoppingItem } from '@/lib/shopping';
import { colorDistance } from './colors';

type Rgb = [number, number, number];

/** The paints every mix is made from. The colors are how the paint looks straight from the tube. */
export const TUBES: { name: string; rgb: Rgb }[] = [
  { name: 'Titanium white', rgb: [250, 250, 246] },
  { name: 'Lemon yellow', rgb: [250, 224, 30] },
  { name: 'Yellow ochre', rgb: [204, 140, 40] },
  { name: 'Cadmium red', rgb: [214, 40, 34] },
  { name: 'Alizarin crimson', rgb: [130, 14, 40] },
  { name: 'Ultramarine', rgb: [32, 40, 140] },
  { name: 'Cerulean blue', rgb: [20, 110, 170] },
  { name: 'Sap green', rgb: [70, 105, 25] },
  { name: 'Burnt umber', rgb: [80, 48, 32] },
  { name: 'Ivory black', rgb: [30, 30, 33] },
];

/** How much of a paint to add, compared with the first one. Each amount has its own words, so no two recipes read the same. */
const AMOUNTS = [
  { part: 1, words: '' },
  { part: 1 / 4, words: 'a little ' },
  { part: 1 / 16, words: 'a touch of ' },
  { part: 1 / 60, words: 'a tiny touch of ' },
  { part: 1 / 400, words: 'a speck of ' },
];

export const AMOUNTS_NOTE = 'A little is about 1 part to 4 of the first color, a touch 1 to 16, a tiny touch 1 to 60, and a speck 1 to 400.';
export const MIX_NOTE = 'Mixes are a starting point. Compare a dab with the swatch and adjust before you paint.';

/** Each extra tube has to bring the mix this much closer to be worth it. */
const TUBE_COST = 1.5;
/** A mix farther from its color than this gets a warning. About 2 is just noticeable. */
const POOR_MATCH = 12;

export interface Mix {
  /** e.g. `Titanium white + a touch of burnt umber` */
  text: string;
  tubes: string[];
  /** How far the estimated mix is from the color, in Lab. */
  difference: number;
}

interface Recipe { text: string; tubes: number[]; lab: readonly number[] }

const toLight = (value: number) => {
  const v = value / 255;
  return Math.max(0.004, v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
};
const fromLight = (light: number) => 255 * (light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055);

// Kubelka-Munk: paints mix by how much light they absorb against how much they scatter, not by averaging their colors.
const ABSORPTION = TUBES.map(({ rgb }) => rgb.map((value) => {
  const light = toLight(value);
  return (1 - light) ** 2 / (2 * light);
}));

function mixedLab(parts: { tube: number; part: number }[]): readonly number[] {
  const total = parts.reduce((sum, { part }) => sum + part, 0);
  const rgb = [0, 1, 2].map((channel) => {
    const absorbed = parts.reduce((sum, { tube, part }) => sum + ABSORPTION[tube][channel] * part, 0) / total;
    return fromLight(1 + absorbed - Math.sqrt(absorbed * absorbed + 2 * absorbed));
  }) as Rgb;
  return toLab(rgb);
}

/** Every recipe of one main tube and up to two others, written once: larger amounts first, then in tube order. */
function allRecipes(): Recipe[] {
  const recipes: Recipe[] = [];
  const add = (...parts: { tube: number; amount: number }[]) => recipes.push({
    text: parts.map(({ tube, amount }, i) => AMOUNTS[amount].words + (i ? TUBES[tube].name.toLowerCase() : TUBES[tube].name)).join(' + '),
    tubes: parts.map(({ tube }) => tube),
    lab: mixedLab(parts.map(({ tube, amount }) => ({ tube, part: AMOUNTS[amount].part }))),
  });
  const inOrder = (a: { tube: number; amount: number }, b: { tube: number; amount: number }) => a.amount < b.amount || (a.amount === b.amount && a.tube < b.tube);
  const parts = TUBES.flatMap((_, tube) => AMOUNTS.map((_, amount) => ({ tube, amount })));
  TUBES.forEach((_, tube) => {
    const main = { tube, amount: 0 };
    add(main);
    for (const second of parts) {
      if (second.tube === tube || !inOrder(main, second)) continue;
      add(main, second);
      for (const third of parts) {
        if (third.tube === tube || third.tube === second.tube || !inOrder(second, third)) continue;
        add(main, second, third);
      }
    }
  });
  return recipes;
}

let recipes: Recipe[] | undefined;

/** Suggests a recipe for each color, in the same order. The closest matches choose first, and no recipe is used twice. */
export function mixKey(colors: Rgb[]): Mix[] {
  recipes ??= allRecipes();
  const known = recipes;
  const candidates = colors.flatMap((rgb, color) => {
    const lab = toLab(rgb);
    return known
      .map((recipe, index) => {
        const difference = colorDistance(recipe.lab, lab);
        return { color, index, difference, cost: difference + (recipe.tubes.length - 1) * TUBE_COST };
      })
      .sort((a, b) => a.cost - b.cost)
      // Even if every other color takes one of these first, one is left.
      .slice(0, colors.length);
  }).sort((a, b) => a.cost - b.cost || a.color - b.color);

  const mixes = new Map<number, Mix>();
  const taken = new Set<number>();
  for (const { color, index, difference } of candidates) {
    if (mixes.has(color) || taken.has(index)) continue;
    taken.add(index);
    const { text, tubes } = known[index];
    mixes.set(color, { text: difference > POOR_MATCH ? `${text} · adjust by eye` : text, tubes: tubes.map((tube) => TUBES[tube].name), difference });
  }
  return colors.map((_, color) => mixes.get(color)!);
}

/** The tubes these mixes need, each listed once. */
export function tubesToBuy(mixes: Mix[]): ShoppingItem[] {
  const needed = new Set(mixes.flatMap((mix) => mix.tubes));
  return TUBES.filter(({ name }) => needed.has(name)).map(({ name }) => paintToBuy(name));
}
