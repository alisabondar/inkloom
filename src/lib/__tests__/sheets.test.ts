import { describe, expect, it } from 'vitest';
import { sheetLayout } from '../sheets';

const square = { width: 1024, height: 1024 };

describe('sheetLayout', () => {
  it('keeps a small design on one sheet at its true size', () => {
    expect(sheetLayout(square, 6)).toEqual({ width: 6, height: 6, rows: 1, columns: 1, sheets: [{ number: 1, row: 1, column: 1, x: 0, y: 0, width: 6, height: 6 }] });
  });

  it('splits a larger one into overlapping sheets, left to right and then down', () => {
    const { rows, columns, sheets } = sheetLayout(square, 12);
    expect([rows, columns]).toEqual([2, 2]);
    expect(sheets[1]).toEqual({ number: 2, row: 1, column: 2, x: 6.5, y: 0, width: 5.5, height: 9 });
    expect(sheets[3]).toEqual({ number: 4, row: 2, column: 2, x: 6.5, y: 8.5, width: 5.5, height: 3.5 });
  });

  it('measures the longest side, whichever it is', () => {
    expect(sheetLayout({ width: 768, height: 1024 }, 12)).toMatchObject({ width: 9, height: 12 });
    expect(sheetLayout({ width: 1024, height: 768 }, 12)).toMatchObject({ width: 12, height: 9, rows: 1, columns: 2 });
  });

  it('never adds a sheet for a design that exactly fills the last one', () => {
    expect(sheetLayout(square, 7).sheets).toHaveLength(1);
    expect(sheetLayout(square, 13.5)).toMatchObject({ columns: 2, rows: 2 });
  });
});
