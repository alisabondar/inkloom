import type { HTMLAttributes, Ref } from 'react';
import styles from './studio.module.css';

export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  tone: 'danger' | 'success';
  ref?: Ref<HTMLDivElement>;
}

/** The result of a whole form. Errors interrupt a screen reader; success messages wait their turn. */
export function Alert({ tone, className, ...props }: AlertProps) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      {...props}
      className={[styles.alert, tone === 'danger' ? styles.alertDanger : styles.alertSuccess, className].filter(Boolean).join(' ')}
    />
  );
}
