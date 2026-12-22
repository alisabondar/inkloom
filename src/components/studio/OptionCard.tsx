'use client';
import type { ReactNode } from 'react';
import { moveFocus } from './roving';
import styles from './studio.module.css';

type Layout = 'text' | 'compact' | 'picture';

export interface OptionCardProps {
  title: string;
  description?: string;
  image?: ReactNode;
  /** Anything else on the card, such as what a medium produces. */
  children?: ReactNode;
  /** `text` is a paper card, `compact` a small preview, `picture` an image with its name on top. */
  layout?: Layout;
  selected: boolean;
  onSelect: () => void;
  'aria-label'?: string;
}

const layoutClass: Record<Layout, string> = { text: styles.optionText, compact: styles.optionCompact, picture: styles.optionPicture };

/** `tabIndex` is only set for a card in a radio group, where one card holds the tab stop. */
function Card({ title, description, image, children, layout = 'text', selected, onSelect, 'aria-label': ariaLabel, tabIndex }: OptionCardProps & { tabIndex?: number }) {
  const state = tabIndex === undefined ? { 'aria-pressed': selected } : { role: 'radio', 'aria-checked': selected, tabIndex };
  const tick = selected && layout !== 'compact';
  return (
    <button
      type="button"
      {...state}
      aria-label={ariaLabel}
      onClick={onSelect}
      className={[styles.option, layoutClass[layout], selected && styles.optionSelected].filter(Boolean).join(' ')}
    >
      {tick && layout === 'text' && <span className={styles.optionTick} aria-hidden="true">✓</span>}
      {image && <span className={styles.optionImage}>{image}</span>}
      <span className={styles.optionTitle}>
        {tick && layout === 'picture' && <span aria-hidden="true">✓ </span>}
        {title}
      </span>
      {description && <span className={styles.optionDescription}>{description}</span>}
      {children}
    </button>
  );
}

/** One selectable card. On its own it's a toggle button; use OptionGroup for a whole set. */
export function OptionCard(props: OptionCardProps) {
  return <Card {...props} />;
}

export interface Option { id: string; title: string; description?: string; image?: ReactNode; children?: ReactNode }

export interface OptionGroupProps {
  label: string;
  /**
   * `radio` picks one, and arrow keys choose as they move. `toggle` keeps the arrow keys out of it,
   * for choices that overwrite something.
   */
  kind: 'radio' | 'toggle';
  options: Option[];
  value: string | null;
  onChange: (id: string) => void;
  layout?: Layout;
  className?: string;
}

export function OptionGroup({ label, kind, options, value, onChange, layout = 'text', className }: OptionGroupProps) {
  const radio = kind === 'radio';
  const chosen = options.findIndex((option) => option.id === value);
  const tabStop = Math.max(0, chosen);
  return (
    <div
      role={radio ? 'radiogroup' : 'group'}
      aria-label={label}
      className={[layout === 'compact' ? styles.optionsCompact : styles.options, className].filter(Boolean).join(' ')}
      onKeyDown={radio ? (event) => {
        const next = moveFocus(event, 'radio', ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']);
        if (next !== null) onChange(options[next].id);
      } : undefined}
    >
      {options.map(({ id, ...option }, index) => (
        <Card
          key={id}
          {...option}
          layout={layout}
          selected={index === chosen}
          onSelect={() => onChange(id)}
          tabIndex={radio ? (index === tabStop ? 0 : -1) : undefined}
        />
      ))}
    </div>
  );
}
