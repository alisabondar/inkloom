import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/app/actions/auth', () => ({
  signUpAction: vi.fn(async () => ({ ok: true, message: 'Check your email' })),
  signInAction: vi.fn(), requestPasswordResetAction: vi.fn(), setNewPasswordAction: vi.fn(),
}));

import { SignUpForm } from '../AuthForms';
import { Field, FormStatus } from '../FormBits';
import type { FormState } from '../useFormAction';

function Form({ state }: { state: FormState }) {
  return (
    <form>
      <FormStatus state={state} />
      <Field label="Email" name="email" state={state} />
      <Field label="Password" name="password" hint="At least 8 characters" state={state} />
    </form>
  );
}

describe('Field and FormStatus', () => {
  it('shows a hint until there is an error, and links both to the input', () => {
    const { rerender } = render(<Form state={{}} />);
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('At least 8 characters');
    rerender(<Form state={{ fieldErrors: { password: 'Password is too short' } }} />);
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Password is too short');
    expect(screen.queryByText('At least 8 characters')).toBeNull();
  });

  it('moves focus to the first field with an error after a failed submit', () => {
    render(<Form state={{ fieldErrors: { password: 'Too short' } }} />);
    expect(screen.getByLabelText('Password')).toHaveFocus();
  });

  it('focuses the form message when the error is not about one field', () => {
    render(<Form state={{ error: 'Wrong email or password' }} />);
    expect(screen.getByRole('alert')).toHaveFocus();
  });

  // A screen reader only announces a change to a status box that was already there.
  it('has the success message box on the page before there is a message', () => {
    const { rerender } = render(<Form state={{}} />);
    const box = screen.getByRole('status');
    expect(box).toBeEmptyDOMElement();
    rerender(<Form state={{ ok: true, message: 'Profile saved' }} />);
    expect(screen.getByRole('status')).toBe(box);
    expect(box).toHaveTextContent('Profile saved');
  });

  it('keeps the message box when sign-up replaces the form', async () => {
    render(<SignUpForm next="/create" />);
    const box = screen.getByRole('status');
    fireEvent.submit(box.closest('form')!);
    await waitFor(() => expect(box).toHaveTextContent('Check your email'));
    expect(box).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).toBeNull();
  });
});
