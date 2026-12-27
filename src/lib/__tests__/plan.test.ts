// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildProjectPlan, fabricColor, formatMinutes, MEDIUMS, planAsText, scaleMinutes, type Medium } from '@/lib/plan';
import { SIZES } from '@/lib/sizes';
import type { PaletteColor } from '@/lib/processing';

const palette: PaletteColor[] = [
  { hex: '#cc9838', rgb: [204, 152, 56], share: 0.5, name: 'Yellow ochre' },
  { hex: '#283296', rgb: [40, 50, 160], share: 0.3, name: 'Ultramarine' },
  { hex: '#8a360f', rgb: [138, 54, 15], share: 0.2, name: 'Burnt sienna' },
];

describe('buildProjectPlan', () => {
  it('offers paint by number next to acrylic', () => {
    expect(MEDIUMS.map((m) => m.id)).toEqual(['pencil', 'watercolor', 'acrylic', 'paint-by-number', 'embroidery', 'tattoo']);
  });

  it.each(MEDIUMS.map((m) => m.id))('builds a plan for %s', (medium: Medium) => {
    const plan = buildProjectPlan({ medium, palette, valueSteps: 4, difficulty: 'intermediate', regions: 40 });
    expect(plan.materials.length).toBeGreaterThan(0);
    expect(plan.steps.length).toBeGreaterThan(2);
    expect(plan.totalMinutes).toBe(plan.steps.reduce((s, x) => s + x.minutes, 0));
    for (const step of plan.steps) expect(step.minutes).toBeGreaterThan(0);
  });

  it('references palette names for color mediums', () => {
    for (const medium of ['watercolor', 'acrylic', 'embroidery'] as Medium[]) {
      const text = JSON.stringify(buildProjectPlan({ medium, palette, valueSteps: 4, difficulty: 'beginner' }));
      for (const c of palette) expect(text).toContain(c.name);
    }
  });

  it('orders watercolor steps transfer -> mask -> lightest wash -> darker values', () => {
    const titles = buildProjectPlan({ medium: 'watercolor', palette, valueSteps: 4, difficulty: 'beginner' }).steps.map(
      (s) => s.title,
    );
    expect(titles[0]).toMatch(/transfer/i);
    expect(titles[1]).toMatch(/mask/i);
    expect(titles[2]).toMatch(/lightest/i);
    expect(titles.indexOf('Value 2 of 4')).toBeLessThan(titles.indexOf('Value 4 of 4'));
  });

  describe('paint by number', () => {
    // The key numbers its colors from light to dark, so the plan gets them in that order.
    const key = (count: number) => Array.from({ length: count }, (_, i): PaletteColor => ({ ...palette[0], share: 1 / count, name: `mix ${i + 1}` }));
    const numbered = (count: number, more: { regions?: number; size?: number; onePage?: boolean } = {}) =>
      buildProjectPlan({ medium: 'paint-by-number', palette: key(count), valueSteps: 5, difficulty: 'intermediate', regions: 188, tubes: ['Titanium white', 'Ultramarine'], ...more });

    it('paints from light to dark, by the numbers in the key', () => {
      const { steps } = numbered(16);
      expect(steps.map((s) => s.title)).toEqual([
        'Print and tape the sheets', 'Transfer to the canvas', 'Mix the paints',
        'Paint the light colors', 'Paint the middle colors', 'Paint the dark colors', 'Touch up the edges',
      ]);
      expect(steps[3].detail).toContain('numbers 1 to 6');
      expect(steps[4].detail).toContain('numbers 7 to 11');
      expect(steps[5].detail).toContain('numbers 12 to 16');
    });

    it('gives steps that fit a template printed on one page', () => {
      const [first, second, ...rest] = numbered(16, { onePage: true }).steps;
      expect(first.title).toBe('Print the page');
      expect(second.detail).toContain('smaller than your canvas');
      expect(`${first.detail} ${second.detail}`).not.toMatch(/100%|2-inch|tape|sheets/);
      expect(rest).toEqual(numbered(16).steps.slice(2));
    });

    it('says how many paints to mix in plain words', () => {
      const mixing = (count: number) => numbered(count).steps.find((s) => s.title.startsWith('Mix'))?.detail;
      expect(mixing(16)).toMatch(/^Mix all 16 colors from the key\. /);
      expect(mixing(1)).toMatch(/^Mix the color from the key\. /);
      // Before the picture has been split, there are no colors to count.
      expect(mixing(0)).toMatch(/^Mix the colors from the key\. /);
    });

    it('has only the painting steps it needs', () => {
      expect(numbered(2).steps.map((s) => s.title).filter((title) => title.startsWith('Paint the'))).toEqual(['Paint the light colors', 'Paint the dark colors']);
      expect(numbered(2).steps[3].detail).toContain('number 1.');
      expect(numbered(1).steps.map((s) => s.title).filter((title) => title.startsWith('Paint the'))).toEqual(['Paint the light colors']);
    });

    it('takes 5 minutes a color, 1 an area, and 90 for a 16 inch canvas, more for a bigger one', () => {
      expect(Math.abs(numbered(16).totalMinutes - 358)).toBeLessThanOrEqual(5);
      const more = numbered(16, { regions: 288 }).totalMinutes - numbered(16).totalMinutes;
      expect(Math.abs(more - 100)).toBeLessThanOrEqual(10); // each step is rounded to 5 minutes
      expect(numbered(16, { size: 24 }).totalMinutes).toBeGreaterThan(numbered(16).totalMinutes);
    });

    it('lists the tubes and tools, not the mixes', () => {
      const { materials } = numbered(16, { size: 20 });
      expect(materials).toEqual(expect.arrayContaining(['20″ canvas', 'Titanium white', 'Ultramarine', 'Transfer paper', 'Small brushes (sizes 0, 2 and 4)']));
      expect(materials.join()).not.toMatch(/#|mix \d/);
    });
  });

  it('embroidery backstitches outlines before fills', () => {
    const titles = buildProjectPlan({ medium: 'embroidery', palette, valueSteps: 3, difficulty: 'beginner' }).steps.map(
      (s) => s.title,
    );
    expect(titles[0]).toMatch(/transfer/i);
    expect(titles[1]).toMatch(/backstitch/i);
    expect(titles).toContain('Fill Ultramarine');
  });

  it('scales time with difficulty, regions and value steps', () => {
    const base = { medium: 'embroidery' as Medium, palette, valueSteps: 3, regions: 40 };
    const easy = buildProjectPlan({ ...base, difficulty: 'beginner' }).totalMinutes;
    const hard = buildProjectPlan({ ...base, difficulty: 'advanced' }).totalMinutes;
    expect(hard).toBeGreaterThan(easy);
    const more = buildProjectPlan({ ...base, regions: 400, difficulty: 'beginner' }).totalMinutes;
    expect(more).toBeGreaterThan(easy);
    const w3 = buildProjectPlan({ medium: 'watercolor', palette, valueSteps: 3, difficulty: 'beginner' }).totalMinutes;
    const w7 = buildProjectPlan({ medium: 'watercolor', palette, valueSteps: 7, difficulty: 'beginner' }).totalMinutes;
    expect(w7).toBeGreaterThan(w3);
  });
});

describe('size', () => {
  it('scales line work with length, surface work faster, and leaves prep alone', () => {
    expect(scaleMinutes(20, 'fixed', 2)).toBe(20);
    expect(scaleMinutes(20, 'edge', 2)).toBe(40);
    const area = scaleMinutes(20, 'area', 2);
    expect(area).toBeGreaterThan(40);
    expect(area).toBeLessThan(80);
    expect(scaleMinutes(20, 'area', 1)).toBe(20);
  });

  it('a bigger hoop takes longer and the reference size matches having no size', () => {
    const base = { medium: 'embroidery' as Medium, palette, valueSteps: 3, difficulty: 'beginner' as const, regions: 200 };
    const plain = buildProjectPlan(base).totalMinutes;
    expect(buildProjectPlan({ ...base, size: SIZES.embroidery.reference }).totalMinutes).toBe(plain);
    expect(buildProjectPlan({ ...base, size: 12 }).totalMinutes).toBeGreaterThan(plain);
    expect(buildProjectPlan({ ...base, size: 4 }).totalMinutes).toBeLessThan(plain);
  });

  it('keeps fixed steps the same at any size', () => {
    const finish = (size: number) =>
      buildProjectPlan({ medium: 'embroidery', palette, valueSteps: 3, difficulty: 'beginner', size }).steps.find((s) => s.title === 'Finish')!.minutes;
    expect(finish(4)).toBe(finish(12));
  });
});

describe('embroidery fabric', () => {
  const withBackground: PaletteColor[] = [
    { hex: '#f0f0ec', rgb: [240, 240, 236], share: 0.7, name: 'DMC 762 Pearl Gray VY LT' },
    { hex: '#c72b3b', rgb: [199, 43, 59], share: 0.2, name: 'DMC 321 Red' },
    { hex: '#1e1108', rgb: [30, 17, 8], share: 0.1, name: 'DMC 3371 Black Brown' },
  ];

  it('treats a dominant background as fabric: no thread, no fill step', () => {
    const plan = buildProjectPlan({ medium: 'embroidery', palette: withBackground, valueSteps: 3, difficulty: 'beginner' });
    expect(plan.materials[0]).toBe('Cotton or linen fabric close to DMC 762 Pearl Gray VY LT');
    expect(plan.materials).not.toContain('DMC 762 Pearl Gray VY LT stranded thread');
    expect(plan.steps.map((s) => s.title)).not.toContain('Fill DMC 762 Pearl Gray VY LT');
    expect(plan.steps.map((s) => s.title)).toContain('Fill DMC 321 Red');
  });

  it('only calls a color fabric when it covers most of the picture', () => {
    expect(fabricColor(withBackground)?.name).toBe('DMC 762 Pearl Gray VY LT');
    expect(fabricColor(palette)?.name).toBe('Yellow ochre');
    expect(fabricColor(palette.map((c) => ({ ...c, share: 1 / 3 })))).toBeUndefined();
  });
});

describe('plan as text', () => {
  it('formats minutes for people', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(120)).toBe('2 h');
    expect(formatMinutes(135)).toBe('2 h 15 min');
  });

  it('lists materials as checkboxes and numbers the steps', () => {
    const plan = buildProjectPlan({ medium: 'acrylic', palette, valueSteps: 3, difficulty: 'beginner' });
    const text = planAsText('River valley', plan);
    expect(text.split('\n')[0]).toBe('River valley');
    expect(text).toContain('- [ ] Gesso');
    expect(text).toContain(`1. ${plan.steps[0].title} (`);
    expect(text).toContain(`Steps (about ${formatMinutes(plan.totalMinutes)})`);
  });
});

