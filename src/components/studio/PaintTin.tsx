'use client';
import { isLight } from './contrast';
import styles from './studio.module.css';

export interface PaintTinProps {
  colors: { hex: string; name: string }[];
  label?: string;
  /** Turns the colors into buttons. Without it the tin is a picture, named by its colors. */
  onSelect?: (hex: string) => void;
  /** Numbers the colors from 1, for a key. */
  numbered?: boolean;
}

/** Black or white, whichever is easier to read on this color. One of them always has enough contrast. */
const numberStyle = (hex: string) => (isLight(hex) ? styles.panDark : styles.panLight);

export function PaintTin({ colors, label, onSelect, numbered = false }: PaintTinProps) {
  const name = label ?? 'Palette';
  const semantics = onSelect
    ? { role: 'group', 'aria-label': name }
    : { role: 'img', 'aria-label': `${name}: ${colors.map((c, i) => (numbered ? `${i + 1} ${c.name}` : c.name)).join(', ')}` };
  return (
    <div className={styles.tin} data-studio-gradient {...semantics}>
      <div className={[styles.pans, numbered && styles.pansNumbered].filter(Boolean).join(' ')}>
        {colors.map((c, i) => {
          const pan = {
            className: [styles.pan, numbered && numberStyle(c.hex)].filter(Boolean).join(' '),
            title: `${c.name} ${c.hex}`,
            style: { ['--c' as string]: c.hex },
          };
          const key = `${c.hex}-${c.name}`;
          return onSelect
            ? <button key={key} type="button" aria-label={c.name} onClick={() => onSelect(c.hex)} {...pan}>{numbered && i + 1}</button>
            : <span key={key} {...pan}>{numbered && i + 1}</span>;
        })}
      </div>
      {label && <div className={styles.tinLabel}>{label}</div>}
    </div>
  );
}
