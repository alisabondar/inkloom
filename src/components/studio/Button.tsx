import Link from 'next/link';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react';
import styles from './studio.module.css';

interface ButtonLook {
  /** `ink` is the main action on a page. `danger` is for deleting things. */
  variant?: 'ink' | 'mint' | 'paper' | 'danger';
  size?: 'sm' | 'md';
}

/** With `href` it's a link and takes link props, so it can't be `disabled`. */
export type ButtonProps =
  | (ButtonLook & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined })
  | (ButtonLook & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'type'> & { href: string });

const variantClass = { ink: styles.ink, mint: styles.mint, paper: styles.paperVariant, danger: styles.danger };

export function Button({ variant = 'ink', size = 'md', className, ...props }: ButtonProps) {
  const cls = [styles.button, variantClass[variant], styles[size], className].filter(Boolean).join(' ');
  const look = { className: cls, 'data-studio-gradient': variant === 'mint' ? '' : undefined };
  if (props.href !== undefined) return <Link {...props} {...look} />;
  const { type = 'button', ...button } = props;
  return <button {...button} type={type} {...look} />;
}
