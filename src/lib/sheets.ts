/** Artwork on one printed sheet, in inches. It fits Letter and A4 with half-inch margins. */
export const SHEET = { width: 7, height: 9, overlap: 0.5 };

/** Part of the artwork, in inches. `number`, `row` and `column` start at 1. */
export interface Sheet {
  number: number;
  row: number;
  column: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SheetLayout {
  width: number;
  height: number;
  rows: number;
  columns: number;
  sheets: Sheet[];
}

// Keeps floating-point error from adding a sheet to a design that exactly fills the last one.
const TOLERANCE = 1e-6;

function sheetsAlong(length: number, sheet: number): number {
  if (length <= sheet + TOLERANCE) return 1;
  return Math.ceil((length - SHEET.overlap) / (sheet - SHEET.overlap) - TOLERANCE);
}

/**
 * Splits a picture into overlapping sheets, left to right and then down.
 * `size` is the finished length of the picture's longest side, in inches.
 */
export function sheetLayout(picture: { width: number; height: number }, size: number): SheetLayout {
  const longest = Math.max(picture.width, picture.height);
  const width = (picture.width * size) / longest;
  const height = (picture.height * size) / longest;
  const columns = sheetsAlong(width, SHEET.width);
  const rows = sheetsAlong(height, SHEET.height);
  const sheets = Array.from({ length: rows * columns }, (_, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = column * (SHEET.width - SHEET.overlap);
    const y = row * (SHEET.height - SHEET.overlap);
    return {
      number: index + 1,
      row: row + 1,
      column: column + 1,
      x,
      y,
      width: Math.min(SHEET.width, width - x),
      height: Math.min(SHEET.height, height - y),
    };
  });
  return { width, height, rows, columns, sheets };
}
