import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { Field, Select, Textarea } from '@/components/studio';

interface Common { label: string; hint?: string; error?: string; announceError?: boolean; id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }

describe.each<[string, (props: Common) => ReactElement]>([
  ['Field', (props) => <Field {...props} />],
  ['Textarea', (props) => <Textarea {...props} />],
  ['Select', (props) => <Select {...props}><option>Pencil</option></Select>],
])('%s', (_name, make) => {
  it('is described by its hint', () => {
    render(make({ label: 'Medium', hint: 'You can change it later' }));
    expect(screen.getByLabelText('Medium')).toHaveAccessibleDescription('You can change it later');
    expect(screen.getByLabelText('Medium')).toHaveAttribute('aria-invalid', 'false');
  });

  it('keeps a description from outside, after its own', () => {
    render(<><p id="count">12 of 80</p>{make({ label: 'Medium', error: 'Choose one', 'aria-describedby': 'count' })}</>);
    expect(screen.getByLabelText('Medium')).toHaveAccessibleDescription('Choose one 12 of 80');
  });

  it('can be marked invalid from outside, but an error always wins', () => {
    const { rerender } = render(make({ label: 'Medium', 'aria-invalid': true }));
    expect(screen.getByLabelText('Medium')).toHaveAttribute('aria-invalid', 'true');
    rerender(make({ label: 'Medium', error: 'Choose one', 'aria-invalid': false }));
    expect(screen.getByLabelText('Medium')).toHaveAttribute('aria-invalid', 'true');
  });

  it('has no description when there is nothing to say', () => {
    render(make({ label: 'Medium' }));
    expect(screen.getByLabelText('Medium')).not.toHaveAttribute('aria-describedby');
  });

  it('replaces the hint with the error', () => {
    render(make({ label: 'Medium', hint: 'You can change it later', error: 'Choose one' }));
    const control = screen.getByLabelText('Medium');
    expect(control).toHaveAccessibleDescription('Choose one');
    expect(control).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('You can change it later')).toBeNull();
    for (const id of control.getAttribute('aria-describedby')!.split(' ')) expect(document.getElementById(id)).not.toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('announces the error only when asked', () => {
    render(make({ label: 'Medium', error: 'Choose one', announceError: true }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose one');
  });

  it('keeps two of the same field apart, and keeps an id it is given', () => {
    render(<>{make({ label: 'One' })}{make({ label: 'Two' })}{make({ label: 'Three', id: 'create-idea' })}</>);
    expect(screen.getByLabelText('One').id).not.toBe(screen.getByLabelText('Two').id);
    expect(screen.getByLabelText('Three').id).toBe('create-idea');
  });
});

describe('Field', () => {
  it('marks optional fields in the label', () => {
    render(<Field label="Title" optional />);
    expect(screen.getByLabelText('Title (optional)')).toBeInTheDocument();
  });

  it('passes input attributes through', () => {
    render(<Field label="Email" name="email" type="email" autoComplete="email" required />);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('name', 'email');
    expect(input).toHaveAttribute('type', 'email');
    expect(input).toHaveAttribute('autocomplete', 'email');
    expect(input).toBeRequired();
  });
});
