import type { Metadata } from 'next';
import { HandNote, Paper } from '@/components/studio';
import { DOCS } from '@/components/studio/docs';
import type { PropDoc } from '@/components/studio/docs/types';
import { STUDIO_VERSION } from '@/components/studio/version';
import counts from '../../../scripts/studio-baseline.json';
import { ContrastNote } from './ContrastNote';
import { Demo } from './Demos';
import { SampleTemplate } from './SampleTemplate';
import styles from './studio-page.module.css';

export const metadata: Metadata = {
  title: 'Design system',
  description: 'The colors, type and controls every Inkloom screen is made from.',
  // Hidden from search until version 1.0.0.
  robots: { index: false, follow: false },
};

const SOURCE = 'https://github.com/alisabondar/inkloom/tree/main/src/components/studio';

const COLORS: { name: string; use: string; text?: boolean }[] = [
  { name: 'ink', use: 'Text, main buttons', text: true },
  { name: 'ink-soft', use: 'Secondary text', text: true },
  { name: 'muted', use: 'Hints, captions', text: true },
  { name: 'teal', use: 'Links, focus, selected', text: true },
  { name: 'danger', use: 'Errors, delete', text: true },
  { name: 'success', use: 'Success messages', text: true },
  { name: 'coral', use: 'Handwritten notes', text: true },
  { name: 'paper', use: 'Sheets and cards' },
  { name: 'desk', use: 'Page background' },
  { name: 'mint', use: 'Button shadow, highlight' },
  { name: 'danger-soft', use: 'Behind error messages' },
  { name: 'success-soft', use: 'Behind success messages' },
  { name: 'washi-1', use: 'Tape' },
  { name: 'washi-2', use: 'Tape' },
  { name: 'washi-3', use: 'Tape' },
  { name: 'washi-4', use: 'Tape' },
];

const TYPE = [
  { name: 'title-xl', sample: 'Page title' },
  { name: 'title-lg', sample: 'Section title' },
  { name: 'title-md', sample: 'Card title' },
  { name: 'title-sm', sample: 'Small title' },
  { name: 'text-lg', sample: 'Reading text and inputs, 16px' },
  { name: 'text-md', sample: 'Dense text, 14px' },
  { name: 'text-sm', sample: 'Labels and controls, 13px' },
  { name: 'text-xs', sample: 'Captions, 12px' },
  { name: 'hand-lg', sample: 'take your pick' },
  { name: 'hand-md', sample: 'redrawing…' },
  { name: 'hand-sm', sample: 'fabric' },
];
const TYPE_CLASS: Record<string, string> = { title: styles.display, text: styles.body, hand: styles.hand };

const SPACES = [4, 8, 12, 16, 20, 24, 32, 48];
const SHADOWS = ['flat', 'card', 'sheet', 'offset'];

// Counted by scripts/check-studio.mjs before the work began.
const REPLACED = [
  { what: 'Hard-coded colors', before: 87, now: counts.colors },
  { what: 'Fixed font sizes', before: 89, now: counts.fontSizes },
  { what: 'One-off form controls', before: 16, now: counts.rawControls },
];

const CHECKS = [
  'No new hard-coded colors, font sizes or one-off controls',
  'Text contrast of at least 4.5:1',
  'No accessibility violations on this page, home, gallery, sign-in or create, at desktop or phone width',
  'Every component has an entry and a live demo on this page',
  'Every prop a component adds is documented under its current name',
];

const anchor = (name: string) => `c-${name.toLowerCase()}`;

export default function StudioPage() {
  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div>
          <HandNote>how Inkloom is put together</HandNote>
          <h1 className={styles.title}>Studio Table</h1>
          <p className={styles.lead}>The design system behind Inkloom: the colors, type and controls its screens are made from. Everything here is live.</p>
          <p className={styles.meta}>
            <b>Version {STUDIO_VERSION}</b>
            <a href={`${SOURCE}/CHANGELOG.md`.replace('/tree/', '/blob/')}>Changelog</a>
            <a href={SOURCE}>Source on GitHub</a>
          </p>
          <ul className={styles.principles}>
            <li>Text is never tilted.</li>
            <li>Paper and tape are decoration, never controls.</li>
            <li>Color never carries meaning on its own.</li>
          </ul>
        </div>
        <SampleTemplate />
      </section>

      <section aria-labelledby="foundations">
        <h2 id="foundations" className={styles.heading}>Foundations</h2>
        <p className={styles.lead}>Shared values with names. Code uses the name, so a change happens everywhere at once.</p>
        <div className={styles.columns}>
          <Paper className={styles.sheet}>
            <h3 className={styles.subheading}>Color roles</h3>
            <ul className={styles.swatches}>
              {COLORS.map(({ name, use, text }) => (
                <li key={name}>
                  <i style={{ background: `var(--studio-${name})` }} aria-hidden="true" />
                  <b>{name}</b>
                  <span>{use}</span>
                  {text && <ContrastNote text={name} />}
                </li>
              ))}
            </ul>
          </Paper>
          <Paper className={styles.sheet}>
            <h3 className={styles.subheading}>Type</h3>
            <ul className={styles.type}>
              {TYPE.map(({ name, sample }) => (
                <li key={name}>
                  <code>{name}</code>
                  <span className={TYPE_CLASS[name.split('-')[0]]} style={{ fontSize: `var(--studio-${name})` }}>{sample}</span>
                </li>
              ))}
            </ul>
          </Paper>
          <Paper className={styles.sheet}>
            <h3 className={styles.subheading}>Spacing</h3>
            <ul className={styles.spaces}>
              {SPACES.map((size, index) => (
                <li key={size}><code>space-{index + 1}</code><span>{size}px</span><i style={{ width: `calc(var(--studio-space-${index + 1}) * 3)` }} aria-hidden="true" /></li>
              ))}
            </ul>
          </Paper>
          <Paper className={styles.sheet}>
            <h3 className={styles.subheading}>Elevation</h3>
            <div className={styles.shadows}>
              {SHADOWS.map((name) => <div key={name} style={{ boxShadow: `var(--studio-shadow-${name})` }}>{name}</div>)}
            </div>
            <p className={styles.note}>Flat for chips, card for things you pick up, sheet for the page you work on, offset for ink buttons.</p>
          </Paper>
        </div>
      </section>

      <section aria-labelledby="components">
        <h2 id="components" className={styles.heading}>Components</h2>
        <p className={styles.lead}>When to use each one, what it does for keyboard and screen reader users, and the code.</p>
        <nav aria-label="Components" className={styles.jump}>
          {Object.keys(DOCS).map((name) => <a key={name} href={`#${anchor(name)}`}>{name}</a>)}
        </nav>
        {Object.entries(DOCS).map(([name, doc]) => (
          <article key={name} id={anchor(name)} aria-labelledby={`${anchor(name)}-name`} className={styles.entry}>
            <div className={styles.demo}><Demo name={name} /></div>
            <div className={styles.doc}>
              <h3 id={`${anchor(name)}-name`} className={styles.subheading}>{name}</h3>
              {doc.status && <HandNote className={styles.tag}>{doc.status} in 1.0</HandNote>}
              <dl>
                <dt>Use for</dt><dd>{doc.useFor}</dd>
                <dt>Not for</dt><dd>{doc.notFor}</dd>
                <dt>Access</dt><dd>{doc.access}</dd>
              </dl>
              <pre><code>{doc.example}</code></pre>
              <table>
                <thead><tr><th scope="col">Prop</th><th scope="col">Type</th></tr></thead>
                <tbody>
                  {(Object.entries(doc.props) as [string, PropDoc][]).map(([prop, { type, note }]) => (
                    <tr key={prop}><th scope="row">{prop}</th><td><code>{type}</code>{note && <span>{note}</span>}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ))}
      </section>

      <section aria-labelledby="maintained">
        <h2 id="maintained" className={styles.heading}>How it’s maintained</h2>
        <div className={styles.columns}>
          <Paper className={styles.sheet}>
            <h3 className={styles.subheading}>What the system replaces</h3>
            <table className={styles.numbers}>
              <thead><tr><th scope="col">In the code</th><th scope="col">Before</th><th scope="col">Now</th><th scope="col">Target</th></tr></thead>
              <tbody>
                {REPLACED.map(({ what, before, now }) => <tr key={what}><th scope="row">{what}</th><td>{before}</td><td>{now}</td><td>0*</td></tr>)}
              </tbody>
            </table>
            <p className={styles.note}>Every screen now uses the system. *Apart from exceptions marked in the code with a reason.</p>
          </Paper>
          <Paper className={styles.sheet}>
            <h3 className={styles.subheading}>Checked on every change</h3>
            <ul className={styles.checks}>{CHECKS.map((check) => <li key={check}>{check}</li>)}</ul>
          </Paper>
        </div>
      </section>
    </div>
  );
}
