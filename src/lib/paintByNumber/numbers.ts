import { SHEET, type Sheet } from '@/lib/sheets';
import type { NumberedPicture } from '.';
import { findAreas } from './areas';

/** How big the numbers print at real size. */
export const NUMBER_POINTS = { min: 5.5, max: 9 };

// A number's width and height, for a font size of 1.
const ONE_DIGIT = 0.62;
const TWO_DIGITS = 1.18;
const DIGIT_HEIGHT = 0.72;
/** How much of the space a number may use, so it doesn't touch the outline. */
const FILL = 0.86;

/** A number to draw, centered on x and y. Everything is in picture pixels. */
export interface PlacedNumber { number: number; x: number; y: number; fontSize: number }

/** From the center of a number to its corner, for a font size of 1. */
const reach = (number: number) => Math.hypot(number > 9 ? TWO_DIGITS : ONE_DIGIT, DIGIT_HEIGHT) / 2;

/** The largest font, up to `max`, whose number fits in a circle with a radius of `room`. */
export function fitNumber(number: number, room: number, max: number): number {
  return Math.min(max, (room * FILL) / reach(number));
}

/** One number for every area, at its roomiest spot. */
export function placeNumbers(picture: NumberedPicture, max: number): PlacedNumber[] {
  return picture.areas.map(({ number, x, y, room }) => ({ number, x: x + 0.5, y: y + 0.5, fontSize: fitNumber(number, room, max) }));
}

/**
 * The numbers for one printed sheet. An area keeps its own spot if the whole number is on the sheet.
 * Any other part of an area that shows gets a number of its own, unless it's too small to hold one.
 */
export function sheetNumbers(picture: NumberedPicture, sheet: Sheet, size: number): PlacedNumber[] {
  const pixelsPerInch = Math.max(picture.width, picture.height) / size;
  const pixelsPerPoint = pixelsPerInch / 72;
  const left = Math.ceil(sheet.x * pixelsPerInch);
  const top = Math.ceil(sheet.y * pixelsPerInch);
  const width = Math.min(picture.width, Math.floor((sheet.x + sheet.width) * pixelsPerInch)) - left;
  const height = Math.min(picture.height, Math.floor((sheet.y + sheet.height) * pixelsPerInch)) - top;
  const ids = new Int32Array(width * height);
  for (let y = 0; y < height; y++) {
    const row = (y + top) * picture.width + left;
    ids.set(picture.ids.subarray(row, row + width), y * width);
  }

  const max = NUMBER_POINTS.max * pixelsPerPoint;
  const parts = findAreas(ids, width, height);
  return parts.areas.flatMap((part, id) => {
    const area = picture.areas[part.label];
    const own = { x: area.x - left, y: area.y - top };
    const fontSize = fitNumber(area.number, area.room, max);
    const margin = fontSize * reach(area.number);
    const fits = own.x >= margin && own.y >= margin && own.x <= width - margin && own.y <= height - margin;
    if (fits && parts.ids[own.y * width + own.x] === id) return [{ number: area.number, x: area.x + 0.5, y: area.y + 0.5, fontSize }];
    const fitted = fitNumber(area.number, part.room, max);
    return fitted < NUMBER_POINTS.min * pixelsPerPoint ? [] : [{ number: area.number, x: part.x + left + 0.5, y: part.y + top + 0.5, fontSize: fitted }];
  });
}

/** Fits the whole picture on one sheet. `size` is its longest side in inches, and `smallest` is its smallest number in points. */
export function onePage(picture: NumberedPicture): { size: number; numbers: PlacedNumber[]; smallest: number } {
  const pixelsPerInch = Math.max(picture.width / SHEET.width, picture.height / SHEET.height);
  const pixelsPerPoint = pixelsPerInch / 72;
  const numbers = placeNumbers(picture, NUMBER_POINTS.max * pixelsPerPoint);
  const smallest = numbers.reduce((least, { fontSize }) => Math.min(least, fontSize), NUMBER_POINTS.max * pixelsPerPoint) / pixelsPerPoint;
  return { size: Math.max(picture.width, picture.height) / pixelsPerInch, numbers, smallest };
}
