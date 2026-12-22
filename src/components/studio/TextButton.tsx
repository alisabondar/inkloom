import type { ButtonHTMLAttributes } from 'react';
import styles from './studio.module.css';

export interface TextButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `inherit` takes the font and color of the sentence it sits in. */
  tone?: 'teal' | 'muted' | 'inherit';
}

const toneClass = { teal: styles.textTeal, muted: styles.textMuted, inherit: styles.textInherit };

/** A button that looks like a link, for small actions that don't go anywhere. */
export function TextButton({ tone = 'teal', type = 'button', className, ...props }: TextButtonProps) {
  return <button {...props} type={type} className={[styles.textButton, toneClass[tone], className].filter(Boolean).join(' ')} />;
}
