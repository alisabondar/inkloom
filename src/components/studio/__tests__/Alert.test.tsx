import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { Alert, TextButton } from '@/components/studio';

describe('Alert', () => {
  it('interrupts for errors and waits its turn for success', () => {
    render(<><Alert tone="danger">Wrong email or password.</Alert><Alert tone="success">Profile saved.</Alert></>);
    expect(screen.getByRole('alert')).toHaveTextContent('Wrong email or password.');
    expect(screen.getByRole('status')).toHaveTextContent('Profile saved.');
  });

  it('can take focus from code', () => {
    const ref = createRef<HTMLDivElement>();
    render(<Alert tone="danger" ref={ref} tabIndex={-1}>No</Alert>);
    ref.current!.focus();
    expect(ref.current).toHaveFocus();
  });
});

describe('TextButton', () => {
  it('is a button that never submits by accident', () => {
    render(<TextButton>change medium</TextButton>);
    expect(screen.getByRole('button', { name: 'change medium' })).toHaveAttribute('type', 'button');
  });

  it('submits when asked', () => {
    render(<TextButton type="submit" tone="muted">Sign out</TextButton>);
    expect(screen.getByRole('button', { name: 'Sign out' })).toHaveAttribute('type', 'submit');
  });
});
