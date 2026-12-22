'use client';
import styles from './studio.module.css';

export interface PaintTinProps {
  colors: { hex: string; name: string }[];
  label?: string;
  /** Turns the colors into buttons. Without it the tin is a picture, named by its colors. */
  onSelect?: (hex: string) => void;
}

export function PaintTin({ colors, label, onSelect }: PaintTinProps) {
  const name = label ?? 'Palette';
  const semantics = onSelect
    ? { role: 'group', 'aria-label': name }
    : { role: 'img', 'aria-label': `${name}: ${colors.map((c) => c.name).join(', ')}` };
  return (
    <div className={styles.tin} data-studio-gradient {...semantics}>
      <div className={styles.pans}>
        {colors.map((c) => {
          const pan = {
            className: styles.pan,
            title: `${c.name} ${c.hex}`,
            style: { ['--c' as string]: c.hex },
          };
          const key = `${c.hex}-${c.name}`;
          return onSelect
            ? <button key={key} type="button" aria-label={c.name} onClick={() => onSelect(c.hex)} {...pan} />
            : <span key={key} {...pan} />;
        })}
      </div>
      {label && <div className={styles.tinLabel}>{label}</div>}
    </div>
  );
}
