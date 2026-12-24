import type { ReactNode } from 'react';
import styles from './studio.module.css';

export interface StudioBackgroundProps { children?: ReactNode; light?: boolean; className?: string }

/** Desk paper-grain backdrop with optional soft-light window stripes. */
export function StudioBackground({ children, light = false, className }: StudioBackgroundProps) {
  return (
    <div className={[styles.background, className].filter(Boolean).join(' ')} data-studio-texture="grain">
      <div className={styles.backgroundContent}>{children}</div>
      {light && <div className={styles.light} data-studio-texture="light" aria-hidden="true" />}
    </div>
  );
}
