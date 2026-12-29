import Link from 'next/link';
import styles from '@/app/pages.module.css';

/** Sits by each button that starts an account, so nobody starts one without seeing the terms. */
export function Agreement({ by }: { by: string }) {
  return (
    <p className={styles.agreement}>
      By {by}, you agree to the <Link href="/terms" className={styles.link}>Terms</Link> and confirm that you’re 18 or older.
      {' '}<Link href="/privacy" className={styles.link}>Privacy</Link> explains what we keep.
    </p>
  );
}
