import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { AMOUNTS_NOTE, MIX_NOTE } from '@/lib/paintByNumber/mixes';
import type { KeyColor } from '../NumberedPaints';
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

describe('PrintPack, paint by number', () => {
  const colors: KeyColor[] = [
    { number: 1, hex: '#f0f0e8', rgb: [240, 240, 232], share: 0.6, name: 'Titanium white' },
    { number: 2, hex: '#223366', rgb: [34, 51, 102], share: 0.396, name: 'Ultramarine + a touch of burnt umber' },
    { number: 3, hex: '#201510', rgb: [32, 21, 16], share: 0.004, name: 'Burnt umber' },
  ];
  const numberKey = { colors, tubes: [{ name: 'Titanium white', code: 'PW6' }, { name: 'Ultramarine', code: 'PB29' }, { name: 'Burnt umber', code: 'PBr7' }], areas: 188, size: 16 };
  const at = (number: number, x: number, y: number) => ({ number, x, y, fontSize: 9 });

  function renderNumbered(realSize: Partial<RealSize> = {}) {
    const { container } = render(
      <PrintPack
        title="Lemons" mediumLabel="Paint by number" imageUrl="data:image/png;base64,finished" palette={[]} valueSteps={5}
        plan={{ materials: [], steps: [], totalMinutes: 60 }} numberKey={numberKey}
        realSize={{ ...base, numbers: [[at(1, 100, 100)], [at(2, 700, 100)], [], [at(3, 700, 900), at(1, 650, 800)]], ...realSize }}
      />,
    );
    return [...container.querySelectorAll('section')];
  }

  it('prints the key, the map, the sheets and then the plan', () => {
    const pages = renderNumbered();
    expect(pages.map((page) => page.dataset.testid ?? page.querySelector('h2')?.textContent)).toEqual([
      'number-key', 'sheet-map', 'sheet', 'sheet', 'sheet', 'sheet', 'Project plan',
    ]);
    expect(screen.queryByText('Value scale')).toBeNull();
    expect(screen.getByTestId('sheet-map').querySelector('img')).toHaveAttribute('src', 'data:image/png;base64,finished');
  });

  it('keys every number to its color and mix, then lists the tubes', () => {
    const [page] = renderNumbered();
    expect(page).toHaveTextContent('3 colors · 188 areas · 16″ canvas');
    const rows = [...page.querySelectorAll('tbody tr')];
    expect(rows.map((row) => [...row.querySelectorAll('td')].map((cell) => cell.textContent))).toEqual([
      ['1', '', 'Titanium white', '60%'],
      ['2', '', 'Ultramarine + a touch of burnt umber', '40%'],
      ['3', '', 'Burnt umber', '<1%'],
    ]);
    expect(page).toHaveTextContent(AMOUNTS_NOTE);
    expect(page).toHaveTextContent(MIX_NOTE);
    expect([...page.querySelectorAll('li')].map((item) => item.textContent)).toEqual(['☐ Titanium white (PW6)', '☐ Ultramarine (PB29)', '☐ Burnt umber (PBr7)']);
  });

  it('gives each sheet its own numbers, and thinner lines', () => {
    renderNumbered();
    const sheets = screen.getAllByTestId('sheet');
    expect(sheets.map((sheet) => [...sheet.querySelectorAll('text')].map((text) => text.textContent))).toEqual([['1'], ['2'], [], ['3', '1']]);
    // 0.3 mm at 1024 pixels over 12 inches. Other mediums print 0.4 mm.
    expect(sheets[0].querySelector('path')).toHaveAttribute('stroke-width', '1.01');
  });

  it('prints only a short line until the numbers are ready', () => {
    const { container } = render(
      <PrintPack
        title="Lemons" mediumLabel="Paint by number" imageUrl="data:image/png;base64,finished" palette={[]} valueSteps={5}
        plan={{ materials: [], steps: [], totalMinutes: 60 }} notReady="Still drawing."
      />,
    );
    expect(container).toHaveTextContent(/^Still drawing\.$/);
    expect(container.querySelector('img')).toBeNull();
  });

  it('fits one page without a map or a ruler, since it isn’t true size', () => {
    renderNumbered({ size: 7, onePage: true, numbers: [[at(1, 100, 100)]] });
    const sheets = screen.getAllByTestId('sheet');
    expect(sheets).toHaveLength(1);
    expect(sheets[0].querySelectorAll('text')).toHaveLength(1);
    expect(screen.queryByTestId('sheet-map')).toBeNull();
    expect(screen.queryByTestId('ruler')).toBeNull();
  });
});
