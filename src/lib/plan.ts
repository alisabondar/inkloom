import type { Difficulty, PaletteColor } from '@/lib/processing';
import { SIZES } from './sizes';

export type Medium = 'pencil' | 'watercolor' | 'acrylic' | 'paint-by-number' | 'embroidery' | 'tattoo';

export const MEDIUMS: { id: Medium; label: string; outputs: string[]; description: string }[] = [
  {
    id: 'pencil',
    label: 'Pencil',
    outputs: ['line-art', 'value-study'],
    description: 'Graphite drawing built up from a line drawing and a value map.',
  },
  {
    id: 'watercolor',
    label: 'Watercolor',
    outputs: ['line-art', 'value-study', 'palette'],
    description: 'Transparent washes, light to dark, with a matched paint palette.',
  },
  {
    id: 'acrylic',
    label: 'Acrylic',
    outputs: ['line-art', 'value-study', 'palette'],
    description: 'Opaque layers blocked in dark to light on a toned ground.',
  },
  {
    id: 'paint-by-number',
    label: 'Paint by number',
    outputs: ['numbered-areas', 'paint-key'],
    description: 'Numbered areas to fill in, with a paint key and mixes.',
  },
  {
    id: 'embroidery',
    label: 'Embroidery',
    outputs: ['line-art', 'palette'],
    description: 'Hoop-ready outline with thread colors matched to the palette.',
  },
  {
    id: 'tattoo',
    label: 'Tattoo flash',
    outputs: ['line-art', 'value-study'],
    description: 'Clean linework stencil with shading zones from the value study.',
  },
];

export interface PlanStep {
  title: string;
  detail: string;
  minutes: number;
}

export interface ProjectPlan {
  materials: string[];
  steps: PlanStep[];
  totalMinutes: number;
}

/**
 * How a step's time grows with the piece's size:
 * - 'fixed': prep and finishing that take the same time at any size (setting out paints, rinsing and pressing)
 * - 'edge': work along lines (transferring, outlining, backstitch), which grows with the length of the lines
 * - 'area': work that covers the surface (washes, fills, satin stitch), which grows with the area
 */
export type StepScale = 'fixed' | 'edge' | 'area';

const AREA_EXPONENT = 1.6;

/**
 * Scales a step's base minutes, written for the medium's reference size, to the chosen size.
 * `sizeRatio` is chosen size ÷ reference size along one side, so 2 means twice as wide and tall.
 */
export function scaleMinutes(base: number, scale: StepScale, sizeRatio: number): number {
  if (scale === 'edge') return base * sizeRatio;
  // Area grows with the square of the size, but bigger pieces use broader brushes and longer
  // stitches, so the exponent is damped below 2.
  if (scale === 'area') return base * sizeRatio ** AREA_EXPONENT;
  return base;
}

/**
 * The color that is really the background fabric: the largest one, when it covers most of the
 * picture. Embroidery leaves it unstitched, so it's bought as fabric, not thread.
 */
export function fabricColor(palette: PaletteColor[]): PaletteColor | undefined {
  const largest = palette.reduce<PaletteColor | undefined>((best, c) => (!best || c.share > best.share ? c : best), undefined);
  return largest && largest.share >= FABRIC_SHARE ? largest : undefined;
}

const FABRIC_SHARE = 0.4;

const DIFFICULTY_FACTOR: Record<Difficulty, number> = { beginner: 1, intermediate: 1.6, advanced: 2.4 };

const list = (names: string[]) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

export function buildProjectPlan(input: {
  medium: Medium;
  palette: PaletteColor[];
  valueSteps: number;
  difficulty: Difficulty;
  regions?: number;
  /** Finished size in inches (longest side, or hoop diameter). Defaults to the medium's reference size. */
  size?: number;
  /** Paint by number only: the tubes its mixes need. Its palette comes in the key's order. */
  tubes?: string[];
  /** Paint by number only: the template is printed on one page instead of at canvas size. */
  onePage?: boolean;
}): ProjectPlan {
  const { medium, palette, difficulty } = input;
  const valueSteps = Math.max(2, Math.round(input.valueSteps));
  const factor = DIFFICULTY_FACTOR[difficulty];
  const regions = Math.max(0, input.regions ?? palette.length * 8);
  const byShare = [...palette].sort((a, b) => b.share - a.share);
  const byLightness = [...palette].sort((a, b) => lightness(b) - lightness(a));
  const names = byShare.map((c) => c.name);
  const uniqueNames = [...new Set(names)];
  const paletteText = uniqueNames.length ? list(uniqueNames) : 'your chosen colors';
  const lightest = byLightness[0]?.name ?? 'the lightest color';
  const darkest = byLightness[byLightness.length - 1]?.name ?? 'the darkest color';
  const { reference } = SIZES[medium];
  const sizeRatio = (input.size ?? reference) / reference;
  const m = (base: number, scale: StepScale = 'fixed') => Math.max(5, Math.round(scaleMinutes(base, scale, sizeRatio) * factor));

  let materials: string[];
  let steps: PlanStep[];

  switch (medium) {
    case 'pencil':
      materials = ['Drawing paper', 'Graphite pencils (2H, HB, 2B, 4B, 6B)', 'Kneaded eraser', 'Blending stump', 'Ruler for grid transfer'];
      steps = [
        { title: 'Grid and transfer', detail: 'Grid the line art and lightly transfer the main contours with a 2H pencil.', minutes: m(20, 'edge') },
        { title: 'Map the values', detail: `Mark the ${valueSteps} value zones from the value study with light hatching.`, minutes: m(10 + valueSteps * 3, 'area') },
        ...valueLayers(valueSteps, m, (i) => `Build value ${i} with softer pencils, keeping lighter zones clean.`),
        { title: 'Lift highlights and refine edges', detail: 'Use the kneaded eraser to lift highlights, then sharpen key edges.', minutes: m(15, 'edge') },
      ];
      break;
    case 'watercolor':
      materials = ['Cold-press watercolor paper (300 gsm)', 'Masking fluid', 'Round brushes (sizes 4, 8, 12)', 'Two water jars', ...uniqueNames.map((n) => `${n} watercolor`)];
      steps = [
        { title: 'Transfer the lines', detail: 'Grid the line art and transfer it lightly in pencil so it disappears under washes.', minutes: m(20, 'edge') },
        { title: 'Mask the highlights', detail: 'Apply masking fluid to the lightest value areas and let it dry fully.', minutes: m(10, 'area') },
        { title: 'Wash the lightest value first', detail: `Lay a broad wash of ${lightest} over everything except masked areas.`, minutes: m(15, 'area') },
        ...valueLayers(valueSteps, m, (i) => `Glaze value ${i} on dry paper, mixing from ${paletteText}.`),
        { title: 'Darkest accents', detail: `Add the darkest accents with ${darkest}, then remove the masking fluid.`, minutes: m(15, 'edge') },
      ];
      break;
    case 'acrylic':
      materials = ['Stretched canvas or panel', 'Gesso', 'Flat and filbert brushes', 'Palette knife', 'Stay-wet palette', ...uniqueNames.map((n) => `${n} acrylic`)];
      steps = [
        { title: 'Tone the ground', detail: 'Cover the canvas with a thin mid-value wash and let it dry.', minutes: m(15, 'area') },
        { title: 'Transfer the lines', detail: 'Grid the line art onto the canvas with thinned paint or chalk.', minutes: m(20, 'edge') },
        { title: 'Block in the darks', detail: `Block in the darkest shapes with ${darkest}.`, minutes: m(20, 'area') },
        ...valueLayers(valueSteps, m, (i) => `Paint value ${i} opaquely, working from dark towards light with ${paletteText}.`),
        { title: 'Highlights and details', detail: `Finish with ${lightest} highlights and crisp edges.`, minutes: m(20, 'edge') },
      ];
      break;
    case 'paint-by-number':
      ({ materials, steps } = numberedPlan({ colors: palette, tubes: input.tubes ?? [], areas: regions, size: input.size ?? reference, onePage: input.onePage ?? false }));
      break;
    case 'embroidery': {
      const fabric = fabricColor(palette);
      const threads = byShare.filter((c) => c !== fabric);
      const threadNames = [...new Set(threads.map((c) => c.name))];
      // Outline in the darkest thread, never the fabric.
      const outline = threads.reduce<PaletteColor | undefined>((d, c) => (!d || lightness(c) < lightness(d) ? c : d), undefined)?.name ?? darkest;
      materials = [
        fabric ? `Cotton or linen fabric close to ${fabric.name}` : 'Cotton or linen fabric',
        'Embroidery hoop',
        'Water-soluble transfer pen',
        'Embroidery needles',
        ...threadNames.map((n) => `${n} stranded thread`),
      ];
      steps = [
        { title: 'Transfer the design', detail: 'Trace the line art onto the fabric with a water-soluble pen and hoop it tight.', minutes: m(20, 'edge') },
        { title: 'Backstitch the outlines', detail: `Backstitch every outline in ${outline} thread.`, minutes: m(30 + regions / 4, 'edge') },
        // The background is the fabric itself, so it gets no fill.
        ...threads.map((c) => ({
          title: `Fill ${c.name}`,
          detail: `Satin- or long-and-short-stitch the ${c.name} areas.`,
          minutes: m(10 + (regions * c.share) / 2, 'area'),
        })),
        { title: 'Finish', detail: 'Rinse out the transfer marks, press face-down and trim the hoop.', minutes: m(15) },
      ];
      break;
    }
    case 'tattoo':
      materials = ['Stencil paper', 'Thermal or hand-trace stencil transfer', 'Fine liners (0.3, 0.5, 0.8)', 'Grey wash markers', 'Practice skin'];
      steps = [
        { title: 'Clean the linework', detail: 'Trace the line art onto tracing paper, simplifying broken lines.', minutes: m(25, 'edge') },
        { title: 'Make the stencil', detail: 'Transfer the cleaned lines to stencil paper.', minutes: m(10, 'edge') },
        { title: 'Line on practice skin', detail: 'Pull the outlines in one confident pass per line.', minutes: m(30, 'edge') },
        ...valueLayers(valueSteps, m, (i) => `Shade value ${i} zone with grey wash, light to dark.`),
      ];
      break;
  }

  const totalMinutes = steps.reduce((sum, s) => sum + s.minutes, 0);
  return { materials, steps, totalMinutes };
}

function lightness(c: PaletteColor): number {
  const [r, g, b] = c.rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** What painting takes on a canvas of the reference size, before counting its colors and areas. */
const CANVAS_MINUTES = 90;
const MINUTES_PER_COLOR = 5;
const MINUTES_PER_AREA = 1;

const roundMinutes = (minutes: number) => Math.max(5, Math.round(minutes / 5) * 5);

/** Follows the key: colors keep their numbers and are painted light to dark. */
function numberedPlan({ colors, tubes, areas, size, onePage }: { colors: PaletteColor[]; tubes: string[]; areas: number; size: number; onePage: boolean }): Pick<ProjectPlan, 'materials' | 'steps'> {
  const canvas = scaleMinutes(CANVAS_MINUTES, 'area', size / SIZES['paint-by-number'].reference);
  const painting = areas * MINUTES_PER_AREA + (canvas * 5) / 9;
  const third = Math.ceil(colors.length / 3);
  const twoThirds = third + Math.ceil((colors.length - third) / 2);
  const groups = [
    { title: 'light', from: 0, to: third, tip: 'Two thin coats cover the outlines better than one thick one.' },
    // Two colors are a light and a dark one.
    ...(colors.length > 2 ? [{ title: 'middle', from: third, to: twoThirds, tip: 'Let the light colors dry first.' }] : []),
    { title: 'dark', from: colors.length > 2 ? twoThirds : third, to: colors.length, tip: 'Rest your hand on a clean sheet of paper so you don’t smudge the rest.' },
  ].filter(({ from, to }) => to > from);
  // There are no colors to count until the picture has been split.
  const toMix = colors.length > 1 ? `all ${colors.length} colors` : colors.length === 1 ? 'the color' : 'the colors';

  return {
    materials: [`${size}″ canvas`, ...tubes, 'Transfer paper', 'Small brushes (sizes 0, 2 and 4)', 'Palette for mixing', 'Water cup and cloth'],
    steps: [
      {
        ...(onePage
          ? { title: 'Print the page', detail: 'Print the template and the key. The numbers are easier to read at real size.' }
          : { title: 'Print and tape the sheets', detail: 'Print at 100%, check the 2-inch line with a ruler, then cut and tape the sheets together.' }),
        minutes: roundMinutes(canvas / 9),
      },
      {
        title: 'Transfer to the canvas',
        detail: onePage
          ? 'The template is smaller than your canvas, so have a copy shop enlarge it first. Then lay transfer paper on the canvas and the template on top. Trace every outline and number.'
          : 'Lay transfer paper on the canvas and the template on top. Trace every outline and number.',
        minutes: roundMinutes((canvas * 2) / 9),
      },
      { title: 'Mix the paints', detail: `Mix ${toMix} from the key. Compare a dab of each with its swatch, and mix enough for two coats.`, minutes: roundMinutes(colors.length * MINUTES_PER_COLOR) },
      ...groups.map(({ title, from, to, tip }) => {
        const share = colors.slice(from, to).reduce((sum, color) => sum + color.share, 0);
        return {
          title: `Paint the ${title} colors`,
          detail: `Fill every area marked with ${to - from > 1 ? `numbers ${from + 1} to ${to}` : `number ${to}`}. ${tip}`,
          minutes: roundMinutes(painting * share),
        };
      }),
      { title: 'Touch up the edges', detail: 'Cover any numbers or lines that still show, and straighten edges with a small brush.', minutes: roundMinutes(canvas / 9) },
    ],
  };
}

/** One step per value beyond the first (lightest) value. */
function valueLayers(valueSteps: number, m: (base: number, scale?: StepScale) => number, detail: (i: number) => string): PlanStep[] {
  const out: PlanStep[] = [];
  for (let i = 2; i <= valueSteps; i++) {
    out.push({ title: `Value ${i} of ${valueSteps}`, detail: detail(i), minutes: m(15, 'area') });
  }
  return out;
}

/** The plan as plain text, for pasting into notes or a message: checkboxes, then numbered steps. */
export function planAsText(title: string, plan: ProjectPlan): string {
  return [
    title,
    '',
    'Materials',
    ...plan.materials.map((m) => `- [ ] ${m}`),
    '',
    `Steps (about ${formatMinutes(plan.totalMinutes)})`,
    ...plan.steps.map((s, i) => `${i + 1}. ${s.title} (${formatMinutes(s.minutes)}): ${s.detail}`),
  ].join('\n');
}

/** 45 → "45 min", 135 → "2 h 15 min". */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}

