'use client';
import Link from 'next/link';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react';
import styles from './studio.module.css';

/**
 * Three forms: with `active` it's an on/off toggle, without it a plain button, and with `href` a
 * link, where `active` marks the current one.
 */
export type ChipProps =
  | (ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; href?: undefined })
  | (Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'type'> & { active?: boolean; href: string });

export function Chip({ active, className, ...props }: ChipProps) {
  const cls = [styles.chip, active && styles.chipActive, className].filter(Boolean).join(' ');
  if (props.href !== undefined) return <Link aria-current={active ? 'true' : undefined} {...props} className={cls} />;
  const { type = 'button', ...button } = props;
  return <button aria-pressed={active} {...button} type={type} className={cls} />;
}
