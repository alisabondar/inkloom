import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { PrintPack, type RealSize } from '../PrintPack';

/** jsdom reports inches in CSS pixels. */
const CSS_INCH = 96;
const leftLine = { d: 'M100 100L200 100', left: 100, top: 100, right: 200, bottom: 100 };
const base: RealSize = {
  picture: { width: 1024, height: 1024 }, size: 12, lines: [leftLine], underlayUrl: '', gridSize: 0, mirrored: false, hoop: false,
};

/** Renders the pack; the whole pack is hidden from screen readers, so queries go by test id. */
function renderPack(realSize?: Partial<RealSize>) {
  render(
    <PrintPack
      title="Mountain valley" mediumLabel="Watercolor" imageUrl="data:image/png;base64,x" palette={[]} valueSteps={5}
      plan={{ materials: [], steps: [], totalMinutes: 60 }}
      realSize={realSize && { ...base, ...realSize }}
    />,
  );
  return screen.queryAllByTestId('sheet');
}
const art = (sheet: HTMLElement) => within(sheet).getByTestId('sheet-art');
const onePage = () => screen.queryByAltText('Mountain valley template');

describe('PrintPack', () => {
  it('prints one page as before unless given a real size', () => {
    expect(renderPack()).toHaveLength(0);
    expect(screen.queryByTestId('sheet-map')).toBeNull();
    expect(onePage()).toBeInTheDocument();
  });

  it('prints a small design on one sheet at its true size', () => {
    const sheets = renderPack({ size: 6 });
    expect(sheets).toHaveLength(1);
    expect(art(sheets[0])).toHaveStyle({ width: `${6 * CSS_INCH}px`, height: `${6 * CSS_INCH}px` });
    expect(art(sheets[0])).toHaveAttribute('viewBox', '0 0 1024 1024');
    expect(screen.queryByTestId('sheet-map')).toBeNull();
    expect(onePage()).toBeNull();
  });

  it('splits a large design, with a map and numbered sheets', () => {
    const sheets = renderPack({});
    expect(sheets).toHaveLength(4);
    expect(sheets[1]).toHaveTextContent('sheet 2 of 4 · row 1, column 2');
    expect(art(sheets[1])).toHaveAttribute('viewBox', '554.67 0 469.33 768');
    const map = screen.getByTestId('sheet-map');
    expect(within(map).getAllByTestId('map-cell').map((cell) => cell.textContent)).toEqual(['1', '2', '3', '4']);
    expect(map).toHaveTextContent('12 × 12 in · 4 sheets');
    expect(map).toHaveTextContent('Print at 100% or “Actual size”');
    expect(map).toHaveTextContent('the sheet to its left or above it');
  });

  it('marks where to cut, and where the next sheet starts', () => {
    const sheets = renderPack({});
    const marks = (sheet: HTMLElement) => ['cut-left', 'cut-top', 'next-right', 'next-below'].filter((id) => within(sheet).queryByTestId(id));
    expect(marks(sheets[0])).toEqual(['next-right', 'next-below']);
    expect(marks(sheets[1])).toEqual(['cut-left', 'next-below']);
    expect(marks(sheets[3])).toEqual(['cut-left', 'cut-top']);
  });

  it('puts a line only on the sheets it crosses', () => {
    const sheets = renderPack({});
    expect(sheets.map((sheet) => sheet.querySelectorAll('path').length)).toEqual([1, 0, 0, 0]);
  });

  it('mirrors the picture across all the sheets, but not the labels', () => {
    const sheets = renderPack({ mirrored: true });
    expect(sheets.map((sheet) => sheet.querySelectorAll('path').length)).toEqual([0, 1, 0, 0]);
    const flipped = sheets[1].querySelector('[transform="translate(1024 0) scale(-1 1)"]');
    expect(flipped).toContainElement(sheets[1].querySelector('path'));
    expect(flipped).not.toHaveTextContent('sheet 2');
    expect(screen.getByTestId('sheet-map')).toHaveTextContent('mirrored');
  });

  it.each([[2, '2'], [12, '1.34']])('keeps lines thin on a %i inch design', (size, width) => {
    const [sheet] = renderPack({ size });
    expect(sheet.querySelector('path')).toHaveAttribute('stroke-width', width);
  });

  it('shows only the layers it is given', () => {
    const [bare] = renderPack({ size: 6, lines: [] });
    expect(bare.querySelectorAll('path, image, line, circle')).toHaveLength(0);
  });

  it('draws shading and color under the lines, and the grid over them', () => {
    const [sheet] = renderPack({ size: 6, underlayUrl: 'data:image/png;base64,y', gridSize: 4 });
    const drawn = [...art(sheet).querySelectorAll('path, image, line')].map((el) => el.tagName);
    expect(drawn).toEqual(['image', 'path', ...Array(6).fill('line')]);
  });

  it('rings the edge of an embroidery hoop', () => {
    const [sheet] = renderPack({ size: 6, hoop: true });
    const ring = sheet.querySelector('circle');
    expect(['cx', 'cy', 'r'].map((name) => ring?.getAttribute(name))).toEqual(['512', '512', '512']);
  });

  it('has a 2 inch line to measure on every sheet', () => {
    renderPack({});
    const rulers = screen.queryAllByTestId('ruler');
    expect(rulers).toHaveLength(4);
    for (const ruler of rulers) expect(ruler).toHaveStyle({ width: `${2 * CSS_INCH}px` });
  });
});
