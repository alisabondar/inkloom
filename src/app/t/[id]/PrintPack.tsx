import { formatMinutes, type ProjectPlan } from '@/lib/plan';
import type { ShoppingColor } from '@/lib/shopping';
import styles from './PrintPack.module.css';

function valueScale(steps: number) {
  return Array.from({ length: steps }, (_, i) => {
    const v = Math.round(255 * (1 - i / Math.max(1, steps - 1)));
    return `rgb(${v}, ${v}, ${v})`;
  });
}

/** What "Print pack" prints. Hidden on screen. */
export function PrintPack(props: {
  title: string;
  mediumLabel: string;
  imageUrl: string;
  palette: ShoppingColor[];
  fabric?: ShoppingColor;
  valueSteps: number;
  plan: ProjectPlan;
}) {
  const { title, mediumLabel, imageUrl, palette, fabric, valueSteps, plan } = props;
  // Thread palettes print as a floss legend: DMC numbers in their own aligned column.
  const threads = palette.some((c) => c.code?.startsWith('DMC '));
  return (
    <div className={styles.print} aria-hidden="true">
      <section className={styles.printPage}>
        <h1>{title}</h1>
        <p>{mediumLabel} template · Inkloom</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {imageUrl && <img src={imageUrl} alt={`${title} template`} className={styles.printImage} />}
      </section>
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
      <section className={styles.printPage}>
        <h2>Project plan</h2>
        <h3>Materials</h3>
        <ul>{plan.materials.map((m) => <li key={m}>☐ {m}</li>)}</ul>
        <h3>Steps · about {formatMinutes(plan.totalMinutes)}</h3>
        <ol>{plan.steps.map((s) => <li key={s.title}><b>{s.title}</b> ({formatMinutes(s.minutes)}): {s.detail}</li>)}</ol>
      </section>
    </div>
  );
}
