import type { ReactNode } from 'react';
import { Paper } from '@/components/studio';
import styles from '@/app/pages.module.css';

const UPDATED = 'December 28, 2026';
const ISSUES = 'https://github.com/alisabondar/inkloom/issues';

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={styles.reading}>
      <Paper>
        <article className={styles.legal}>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.muted}>Last updated {UPDATED}</p>
          {children}
        </article>
      </Paper>
    </div>
  );
}

/** How to reach us. Goes mid-sentence: "Questions? Please <Contact />." */
export function Contact() {
  return <a href={ISSUES} className={styles.link}>open an issue on GitHub</a>;
}
