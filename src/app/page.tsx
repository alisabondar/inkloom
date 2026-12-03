import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Button, HandNote, Tape } from '@/components/studio';
import { TemplateGrid } from '@/components/site/TemplateGrid';
import { listPublicTemplates } from '@/lib/db/queries';
import { MEDIUMS } from '@/lib/plan';
import { siteOpenGraph } from './siteOpenGraph';
import styles from './page.module.css';
import meadow from '../../public/meadow.png';
import landscape from '../../public/landscape-painting.png';

// LinkedIn's Post Inspector wants og:url; only the home page sets it so other pages don't claim to be home.
export const metadata: Metadata = {
  alternates: { canonical: '/' },
  openGraph: { ...siteOpenGraph, url: '/' },
};

const STEPS = [
  { title: 'Say what you want to make', text: 'A few words, like "a fox in a teacup", or a photo you love. Pick paint, pencil, thread or ink.' },
  { title: 'Choose a picture', text: 'We paint four takes on your idea. Pick the one you like best.' },
  { title: 'Get your pattern', text: 'It becomes a starting sketch, with the colors to use. Make it simpler, more detailed, bigger or smaller.' },
  { title: 'Print it and make it', text: 'Print the sketch, buy the colors on the list and follow the steps, one at a time.' },
];

export default async function Home() {
  const recent = await listPublicTemplates({ limit: 8 }).catch(() => []);

  return (
    <>
      <section className={styles.hero}>
        <div>
          <p className={styles.kicker}>psst — no drawing skills needed ↓</p>
          <h1 className={styles.title}>From idea to <em>printable sketch</em> in seconds.</h1>
          <ul className={styles.includes}>
            <li>Materials you need</li>
            <li>Step-by-step instructions</li>
            <li>Detail you can dial up or down</li>
          </ul>
          <form action="/create" className={styles.prompt}>
            <label htmlFor="idea" className="sr-only">Your idea</label>
            <input id="idea" name="idea" className={styles.promptInput} placeholder="A fox curled up in a teacup, autumn leaves…" autoComplete="off" />
            <Button type="submit">Start a piece →</Button>
          </form>
          <div className={styles.mediums}>
            {MEDIUMS.map((medium) => (
              <Link key={medium.id} href={`/create?medium=${medium.id}`} className={styles.medium}>{medium.label}</Link>
            ))}
          </div>
        </div>

        <div className={styles.table} aria-hidden="true">
          <div className={styles.sheet} style={{ '--r': '-5deg', '--d': '0.1s', left: '0%', top: '6%', width: '58%', height: 280 } as React.CSSProperties}>
            <Tape className={styles.tape} size="sm" color="#e7b45c" />
            <Image src={meadow} alt="" preload sizes="(max-width: 900px) 60vw, 420px" />
            <span className={styles.caption}>a sketch to work from</span>
          </div>
          <div className={styles.sheet} style={{ '--r': '4deg', '--d': '0.3s', right: '0%', top: '14%', width: '50%', height: 250 } as React.CSSProperties}>
            <Tape className={styles.tape} angle={5} size="sm" color="#7fb9a8" />
            <Image src={landscape} alt="" sizes="(max-width: 900px) 55vw, 360px" />
            <span className={styles.caption}>your idea, painted ✓</span>
          </div>
          <div className={styles.sheet} style={{ '--r': '-1.5deg', '--d': '0.5s', left: '26%', top: '66%', width: '44%', paddingBottom: 34 } as React.CSSProperties}>
            <div className={styles.swatches}>
              <span style={{ background: '#e7b45c' }} /><span style={{ background: '#7a9a5a' }} /><span style={{ background: '#3e5f45' }} /><span style={{ background: '#9db7c9' }} /><span style={{ background: '#d97b4a' }} />
            </div>
            <span className={styles.caption}>the colors to buy</span>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle} style={{ marginTop: 30 }}>How it works</h2>
        <div className={styles.steps}>
          {STEPS.map((step, index) => (
            <div key={step.title} className={styles.step}>
              <div className={styles.stepNum}>{index + 1}.</div>
              <div className={styles.stepTitle}>{step.title}</div>
              <p className={styles.stepText}>{step.text}</p>
            </div>
          ))}
        </div>

        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Fresh off the table</h2>
          <Link href="/gallery" className={styles.sectionLink}>Browse the gallery →</Link>
        </div>
        {recent.length ? (
          <TemplateGrid templates={recent} />
        ) : (
          <HandNote>The gallery is empty so far — be the first to share a piece.</HandNote>
        )}
      </section>
    </>
  );
}
