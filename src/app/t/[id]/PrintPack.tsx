import { memo } from 'react';
import { formatMinutes, type ProjectPlan } from '@/lib/plan';
import { AMOUNTS_NOTE, MIX_NOTE } from '@/lib/paintByNumber/mixes';
import type { PlacedNumber } from '@/lib/paintByNumber/numbers';
import type { TracedLine } from '@/lib/processing';
import { SHEET, sheetLayout, type Sheet, type SheetLayout } from '@/lib/sheets';
import type { ShoppingColor, ShoppingItem } from '@/lib/shopping';
import { plural, shareLabel, type KeyColor } from './NumberedPaints';
import { NumberLabels } from './NumberedSheet';
import styles from './PrintPack.module.css';

const RULER_INCHES = 2;
const LINE_INCHES = 0.4 / 25.4; // 0.4 mm
const NUMBERED_LINE_INCHES = 0.3 / 25.4; // thinner, so paint covers it
/** On a small design, 0.4 mm lines would run together, so they're never wider than this. */
const LINE_MAX_PIXELS = 2;

/** Everything needed to print the template at its finished size instead of on one page. */
export interface RealSize {
  /** The picture's size in pixels. */
  picture: { width: number; height: number };
  /** Finished length of the longest side, in inches. */
  size: number;
  /** Empty when the line art is off. */
  lines: TracedLine[];
  /** Shading and color, flattened. Empty when both are off. */
  underlayUrl: string;
  /** 0 when the grid is off. */
  gridSize: number;
  mirrored: boolean;
  /** Draw the edge of an embroidery hoop, whose diameter is the finished size. */
  hoop: boolean;
  /** Paint by number only: the numbers on each sheet, in the order of the sheets. */
  numbers?: PlacedNumber[][];
  /** The size was chosen to fit one sheet, so there's nothing to measure. */
  onePage?: boolean;
}

/** What the paint-by-number key page needs. */
export interface NumberKey {
  colors: KeyColor[];
  tubes: ShoppingItem[];
  areas: number;
  /** Finished length of the longest side, in inches. */
  size: number;
  /** The template is printed on one page, not at the finished size. */
  onePage?: boolean;
}

const round = (value: number, places = 2) => Number(value.toFixed(places));
const inches = (value: number) => `${value}in`;

/** One sheet's part of the artwork, at true size. */
function SheetArt({ sheet, layout, realSize }: { sheet: Sheet; layout: SheetLayout; realSize: RealSize }) {
  const { picture, lines, underlayUrl, gridSize, mirrored, hoop, numbers } = realSize;
  const pixels = picture.width / layout.width; // per inch
  const lineWidth = Math.min((numbers ? NUMBERED_LINE_INCHES : LINE_INCHES) * pixels, LINE_MAX_PIXELS);
  const view = { x: sheet.x * pixels, y: sheet.y * pixels, width: sheet.width * pixels, height: sheet.height * pixels };
  // The part of the unflipped picture this sheet shows.
  const left = mirrored ? picture.width - view.x - view.width : view.x;
  const visible = lines.filter((line) =>
    line.right >= left - lineWidth && line.left <= left + view.width + lineWidth
    && line.bottom >= view.y - lineWidth && line.top <= view.y + view.height + lineWidth);
  const gridLines = Array.from({ length: Math.max(0, gridSize - 1) }, (_, i) => (i + 1) / gridSize);

  return (
    <svg
      data-testid="sheet-art"
      className={styles.art}
      style={{ width: inches(sheet.width), height: inches(sheet.height) }}
      viewBox={[view.x, view.y, view.width, view.height].map((value) => round(value)).join(' ')}
    >
      <g transform={mirrored ? `translate(${picture.width} 0) scale(-1 1)` : undefined}>
        {underlayUrl && <image href={underlayUrl} width={picture.width} height={picture.height} />}
        {visible.length > 0 && <path className={numbers ? styles.artBorder : styles.artLine} d={visible.map((line) => line.d).join('')} strokeWidth={round(lineWidth)} />}
        {numbers && <g className={styles.artNumbers}><NumberLabels numbers={numbers[sheet.number - 1] ?? []} /></g>}
        {gridLines.map((at) => <line key={`x${at}`} className={styles.artGrid} x1={at * picture.width} x2={at * picture.width} y1={0} y2={picture.height} strokeWidth={round(lineWidth)} />)}
        {gridLines.map((at) => <line key={`y${at}`} className={styles.artGrid} x1={0} x2={picture.width} y1={at * picture.height} y2={at * picture.height} strokeWidth={round(lineWidth)} />)}
        {hoop && (
          <circle
            className={styles.artHoop}
            cx={picture.width / 2}
            cy={picture.height / 2}
            r={Math.max(picture.width, picture.height) / 2}
            strokeWidth={round(lineWidth)}
            strokeDasharray={round(pixels / 8)}
          />
        )}
      </g>
    </svg>
  );
}

function RealSizePages({ title, mediumLabel, imageUrl, realSize }: { title: string; mediumLabel: string; imageUrl: string; realSize: RealSize }) {
  const layout = sheetLayout(realSize.picture, realSize.size);
  const { sheets, rows, columns, width, height } = layout;
  const count = sheets.length;
  const mirrorNote = realSize.mirrored ? ' · mirrored' : '';
  // Where the next sheet starts, measured from this one's left and top edges.
  const nextColumn = inches(SHEET.width - SHEET.overlap);
  const nextRow = inches(SHEET.height - SHEET.overlap);

  return (
    <>
      {count > 1 && (
        <section className={styles.sheet} data-testid="sheet-map">
          <h1>{title}</h1>
          <p>{mediumLabel} template · {round(width, 1)} × {round(height, 1)} in · {count} sheets{mirrorNote} · Inkloom</p>
          <div className={styles.map} style={{ width: inches(round(Math.min(SHEET.width, (6 * width) / height))), aspectRatio: `${width} / ${height}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {imageUrl && <img src={imageUrl} alt="" className={realSize.mirrored ? styles.flipped : undefined} />}
            {sheets.map((sheet) => (
              <span
                key={sheet.number}
                data-testid="map-cell"
                style={{
                  left: `${(sheet.x / width) * 100}%`,
                  top: `${(sheet.y / height) * 100}%`,
                  right: `${sheet.column < columns ? 100 - ((sheet.x + SHEET.width - SHEET.overlap) / width) * 100 : 0}%`,
                  bottom: `${sheet.row < rows ? 100 - ((sheet.y + SHEET.height - SHEET.overlap) / height) * 100 : 0}%`,
                }}
              >
                <b>{sheet.number}</b>
              </span>
            ))}
          </div>
          <p>
            Print at 100% or “Actual size”, not “Fit to page”. Check the 2-inch line on a sheet with a ruler.
            Cut along each solid line. In number order, lay that edge on the dashed line of the sheet to its left or above it, and tape.
          </p>
        </section>
      )}
      {sheets.map((sheet) => (
        <section key={sheet.number} className={styles.sheet} data-testid="sheet">
          <p className={styles.sheetLabel}>
            {title}{count > 1 ? ` · sheet ${sheet.number} of ${count} · row ${sheet.row}, column ${sheet.column}` : ` · ${mediumLabel} template`}{mirrorNote}
          </p>
          <div className={styles.artBox} style={{ width: inches(sheet.width), height: inches(sheet.height) }}>
            <SheetArt sheet={sheet} layout={layout} realSize={realSize} />
            {sheet.column > 1 && <i data-testid="cut-left" className={styles.cutLeft} />}
            {sheet.row > 1 && <i data-testid="cut-top" className={styles.cutTop} />}
            {sheet.column < columns && <i data-testid="next-right" className={styles.nextRight} style={{ left: nextColumn }} />}
            {sheet.row < rows && <i data-testid="next-below" className={styles.nextBelow} style={{ top: nextRow }} />}
          </div>
          {!realSize.onePage && (
            <>
              <div className={styles.ruler} data-testid="ruler" style={{ width: inches(RULER_INCHES) }} />
              <p className={styles.rulerNote}>{RULER_INCHES} inches (5.1 cm) when printed at 100%</p>
            </>
          )}
        </section>
      ))}
    </>
  );
}

function NumberKeyPage({ title, imageUrl, numberKey }: { title: string; imageUrl: string; numberKey: NumberKey }) {
  const { colors, tubes, areas, size, onePage } = numberKey;
  return (
    <section className={`${styles.sheet} ${styles.key}`} data-testid="number-key">
      <h1>{title}</h1>
      <p>Paint key · {plural(colors.length, 'color')} · {plural(areas, 'area')} · {size}″ canvas · Inkloom</p>
      {onePage && <p>Template printed to fit one page, smaller than the {size}″ canvas</p>}
      <div className={styles.keyTop}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {imageUrl && <img src={imageUrl} alt="" className={styles.keyImage} />}
        <div>
          <h2>Tubes to buy</h2>
          <ul>{tubes.map(({ name, code }) => <li key={name}>☐ {name}{code ? ` (${code})` : ''}</li>)}</ul>
          <p>{AMOUNTS_NOTE}</p>
          <p>{MIX_NOTE}</p>
        </div>
      </div>
      <table className={styles.legend}>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col"><span className={styles.srOnly}>Swatch</span></th>
            <th scope="col">Mix</th>
            <th scope="col" className={styles.num}>Share</th>
          </tr>
        </thead>
        <tbody>
          {colors.map(({ number, hex, name, share }) => (
            <tr key={number}>
              <td className={styles.num}>{number}</td>
              <td className={styles.legendSwatchCell}><span className={styles.legendSwatch} style={{ background: hex }} /></td>
              <td>{name}</td>
              <td className={styles.num}>{shareLabel(share)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function valueScale(steps: number) {
  return Array.from({ length: steps }, (_, i) => {
    const v = Math.round(255 * (1 - i / Math.max(1, steps - 1)));
    return `rgb(${v}, ${v}, ${v})`;
  });
}

/** What "Print pack" prints. Hidden on screen, and memoized because at real size it can hold thousands of lines. */
export const PrintPack = memo(function PrintPack(props: {
  title: string;
  mediumLabel: string;
  imageUrl: string;
  palette: ShoppingColor[];
  fabric?: ShoppingColor;
  valueSteps: number;
  plan: ProjectPlan;
  /** Leave out to print the template on one page. */
  realSize?: RealSize;
  /** Paint by number only: prints this key first, instead of the palette and value scale. */
  numberKey?: NumberKey;
  /** Why there's nothing to print yet. Prints this line instead of the pack. */
  notReady?: string;
}) {
  const { title, mediumLabel, imageUrl, palette, fabric, valueSteps, plan, realSize, numberKey, notReady } = props;
  // Thread palettes print as a floss legend: DMC numbers in their own aligned column.
  const threads = palette.some((c) => c.code?.startsWith('DMC '));
  if (notReady) return <div className={styles.print} data-testid="print-pack" aria-hidden="true"><p>{notReady}</p></div>;
  return (
    <div className={styles.print} data-testid="print-pack" aria-hidden="true">
      {numberKey && <NumberKeyPage title={title} imageUrl={imageUrl} numberKey={numberKey} />}
      {realSize ? <RealSizePages title={title} mediumLabel={mediumLabel} imageUrl={imageUrl} realSize={realSize} /> : (
        <section className={styles.printPage}>
          <h1>{title}</h1>
          <p>{mediumLabel} template · Inkloom</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {imageUrl && <img src={imageUrl} alt={`${title} template`} className={styles.printImage} />}
        </section>
      )}
      {!numberKey && (
        <section className={styles.printPage}>
          <h2>{threads ? 'Floss legend' : 'Palette'}</h2>
          <table className={styles.legend}>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col"><span className={styles.srOnly}>Swatch</span></th>
                <th scope="col">{threads ? 'DMC' : 'Color'}</th>
                <th scope="col">{threads ? 'Name' : 'Pigment'}</th>
                <th scope="col" className={styles.num}>Share</th>
              </tr>
            </thead>
            <tbody>
              {palette.map((c, i) => (
                <tr key={c.hex + i}>
                  <td className={styles.num}>{i + 1}</td>
                  <td className={styles.legendSwatchCell}><span className={styles.legendSwatch} style={{ background: c.hex }} /></td>
                  <td className={styles.legendCode}>{threads ? c.code?.replace(/^DMC /, '') : c.name}</td>
                  <td>{threads ? c.name.slice((c.code?.length ?? -1) + 1) : c.code ?? 'mix'}{c === fabric ? <em> (fabric)</em> : null}</td>
                  <td className={styles.num}>{Math.round(c.share * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2>Value scale</h2>
          <div className={styles.printScale}>
            {valueScale(valueSteps).map((c, i) => <span key={i} style={{ background: c }}>{i + 1}</span>)}
          </div>
        </section>
      )}
      <section className={styles.printPage}>
        <h2>Project plan</h2>
        <h3>Materials</h3>
        <ul>{plan.materials.map((m) => <li key={m}>☐ {m}</li>)}</ul>
        <h3>Steps · about {formatMinutes(plan.totalMinutes)}</h3>
        <ol>{plan.steps.map((s) => <li key={s.title}><b>{s.title}</b> ({formatMinutes(s.minutes)}): {s.detail}</li>)}</ol>
      </section>
    </div>
  );
});
