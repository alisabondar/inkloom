'use client';
import { useEffect, useRef } from 'react';
import { Alert, Field as StudioField, type FieldProps } from '@/components/studio';
import type { FormState } from './useFormAction';
import styles from '@/app/pages.module.css';

type FormFieldProps = Omit<FieldProps, 'error' | 'announceError'> & { name: string; state?: FormState };

/** The studio's Field, showing this form's error and keeping what was typed when the form fails. */
export function Field({ name, state, id, defaultValue, ...field }: FormFieldProps) {
  return (
    <StudioField
      id={id ?? `field-${name}`}
      name={name}
      error={state?.fieldErrors?.[name]}
      defaultValue={field.type === 'file' ? undefined : state?.values?.[name] ?? defaultValue}
      {...field}
    />
  );
}

/**
 * The form's overall message. After a failed submit it also moves focus to the first field with
 * an error (or to the message itself), so keyboard and screen-reader users land on the problem.
 */
export function FormStatus({ state }: { state: FormState }) {
  const anchor = useRef<HTMLDivElement>(null);
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const form = anchor.current?.closest('form');
    const invalid = form?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (invalid) invalid.focus();
    else if (state.error) alert.current?.focus();
  }, [state]);

  return (
    <>
      {/* Always on the page: a screen reader can miss a status box that arrives with its text. */}
      <div ref={anchor} role="status" className={styles.status}>
        {!state.error && state.message && <Alert tone="success" role={undefined}>{state.message}</Alert>}
      </div>
      {state.error && <Alert tone="danger" ref={alert} tabIndex={-1}>{state.error}</Alert>}
    </>
  );
}
