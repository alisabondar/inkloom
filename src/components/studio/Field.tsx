'use client';
import { useId, type AriaAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import styles from './studio.module.css';

export interface FieldText {
  label: string;
  /** Shown until there is an error, e.g. "At least 8 characters". */
  hint?: string;
  error?: string;
  /** Adds "(optional)" to the label. */
  optional?: boolean;
  /** Reads the error out as soon as it appears. Leave off when the form moves focus to the field. */
  announceError?: boolean;
}

export type FieldProps = FieldText & InputHTMLAttributes<HTMLInputElement>;
export type TextareaProps = FieldText & TextareaHTMLAttributes<HTMLTextAreaElement> & {
  /** Large display type, for the one question a page is about. */
  display?: boolean;
};
/** The options are its children. */
export type SelectProps = FieldText & SelectHTMLAttributes<HTMLSelectElement>;

type Described = Pick<AriaAttributes, 'aria-describedby' | 'aria-invalid'>;
type Wiring = Described & { id: string };

/**
 * The label, hint and error around a control, and the attributes that link them to it. `own` is what
 * the control was given: its description is kept after ours, and an error always makes it invalid.
 */
function FieldFrame({ label, hint, error, optional, announceError, id, own, control }: FieldText & { id?: string; own: Described; control: (wiring: Wiring) => ReactNode }) {
  const autoId = useId();
  const fieldId = id ?? `field-${autoId}`;
  const noteId = `${fieldId}-${error ? 'error' : 'hint'}`;
  const describedBy = [(error || hint) && noteId, own['aria-describedby']].filter(Boolean).join(' ');
  return (
    <div className={styles.field}>
      <label htmlFor={fieldId} className={styles.fieldLabel}>
        {label}{optional && <small> (optional)</small>}
      </label>
      {control({ id: fieldId, 'aria-invalid': error ? true : own['aria-invalid'] ?? false, 'aria-describedby': describedBy || undefined })}
      {error
        ? <span id={noteId} className={styles.fieldError} role={announceError ? 'alert' : undefined}>{error}</span>
        : hint && <span id={noteId} className={styles.fieldHint}>{hint}</span>}
    </div>
  );
}

const classes = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

export function Field({ label, hint, error, optional, announceError, id, className, ...input }: FieldProps) {
  return (
    <FieldFrame {...{ label, hint, error, optional, announceError, id }} own={input} control={(wiring) => (
      <input {...input} {...wiring} className={classes(styles.control, className)} />
    )} />
  );
}

export function Textarea({ label, hint, error, optional, announceError, id, className, display, ...textarea }: TextareaProps) {
  return (
    <FieldFrame {...{ label, hint, error, optional, announceError, id }} own={textarea} control={(wiring) => (
      <textarea {...textarea} {...wiring} className={classes(styles.control, styles.textarea, display && styles.textareaDisplay, className)} />
    )} />
  );
}

export function Select({ label, hint, error, optional, announceError, id, className, ...select }: SelectProps) {
  return (
    <FieldFrame {...{ label, hint, error, optional, announceError, id }} own={select} control={(wiring) => (
      <select {...select} {...wiring} className={classes(styles.control, className)} />
    )} />
  );
}
