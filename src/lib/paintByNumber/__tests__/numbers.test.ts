// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { sheetLayout } from '@/lib/sheets';
import { LEVELS, numberPicture } from '..';
import { fitNumber, NUMBER_POINTS, placeNumbers, sheetNumbers, type PlacedNumber } from '../numbers';
import { drawPicture, readPicture } from './picture';

const SIZE = 16;
const INCH = 1024 / SIZE; // pixels
const settings = { ...LEVELS.intermediate, size: SIZE };
const plain = numberPicture(drawPicture(1024, 1024, () => [200, 60, 40]), settings);
const layout = sheetLayout(plain, SIZE);

/** The box around a number's text, in pixels. */
function box({ number, x, y, fontSize }: PlacedNumber) {
  const width = fontSize * (number > 9 ? 1.18 : 0.62);
  const height = fontSize * 0.72;
  return { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 };
}

describe('fitNumber', () => {
  it('gives two digits a smaller font than one in the same space', () => {
    expect(fitNumber(12, 10, 100)).toBeLessThan(fitNumber(3, 10, 100));
  });

  it('never goes over the maximum', () => {
    expect(fitNumber(3, 500, 12)).toBe(12);
  });
});

describe('placeNumbers', () => {
  it('puts one number in every area, at 5.5 to 9 points', async () => {
    const lemons = await readPicture('lemons');
    for (const level of Object.values(LEVELS)) {
      for (const size of [12, 16, 24]) {
        const picture = numberPicture(lemons, { ...level, size });
        const points = 1024 / size / 72;
        const numbers = placeNumbers(picture, NUMBER_POINTS.max * points);
        expect(numbers.map((n) => n.number)).toEqual(picture.areas.map((area) => area.number));
        for (const { fontSize } of numbers) {
          expect(fontSize / points).toBeGreaterThanOrEqual(NUMBER_POINTS.min);
          expect(fontSize / points).toBeLessThanOrEqual(NUMBER_POINTS.max);
        }
      }
    }
  });
});

describe('sheetNumbers', () => {
  it('numbers an area again on every sheet that shows part of it', () => {
    expect(layout.sheets).toHaveLength(6);
    for (const sheet of layout.sheets) {
      const numbers = sheetNumbers(plain, sheet, SIZE);
      expect(numbers).toHaveLength(1);
      const { left, right, top, bottom } = box(numbers[0]);
      expect(left).toBeGreaterThanOrEqual(sheet.x * INCH);
      expect(right).toBeLessThanOrEqual((sheet.x + sheet.width) * INCH);
      expect(top).toBeGreaterThanOrEqual(sheet.y * INCH);
      expect(bottom).toBeLessThanOrEqual((sheet.y + sheet.height) * INCH);
    }
  });

  it('skips a sliver too thin for a number', () => {
    // The first sheet ends at 7 inches, so it shows 0.03 inches of the dark side.
    const halves = numberPicture(drawPicture(1024, 1024, (x) => (x < 6.97 * INCH ? [245, 240, 230] : [40, 50, 90])), settings);
    expect(halves.areas).toHaveLength(2);
    expect(sheetNumbers(halves, layout.sheets[0], SIZE).map((n) => n.number)).toEqual([1]);
    expect(sheetNumbers(halves, layout.sheets[1], SIZE).map((n) => n.number).sort()).toEqual([1, 2]);
  });

  it("keeps an area's own spot when it fits, and moves it when it's too close to the sheet's edge", () => {
    const at = (x: number) => ({ ...plain, areas: [{ ...plain.areas[0], x: Math.round(x * INCH), y: 300 }] });
    const [kept] = sheetNumbers(at(5), layout.sheets[0], SIZE);
    expect(kept).toMatchObject({ x: 5 * INCH + 0.5, y: 300.5 });
    const [moved] = sheetNumbers(at(6.98), layout.sheets[0], SIZE);
    expect(box(moved).right).toBeLessThan(6.9 * INCH);
  });
});
