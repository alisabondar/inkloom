import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createUrl } from '../createUrl';
import { SignInCard } from '../SignInCard';

describe('createUrl', () => {
  it('keeps the idea, medium and title for after sign-in', () => {
    expect(createUrl({ medium: 'embroidery', idea: 'A fox & a teacup', title: 'Fox' }))
      .toBe('/create?medium=embroidery&idea=A+fox+%26+a+teacup&title=Fox');
  });
  it('is plain /create when nothing was typed', () => {
    expect(createUrl({ medium: null, idea: '', title: '' })).toBe('/create');
  });
  it('passes the typed idea to sign-up and sign-in', () => {
    const next = createUrl({ medium: null, idea: 'A fox in a teacup', title: '' });
    render(<SignInCard next={next} />);
    for (const name of ['Create an account', 'Sign in']) {
      const href = screen.getByRole('link', { name }).getAttribute('href') ?? '';
      expect(decodeURIComponent(href.split('next=')[1])).toBe(next);
    }
  });
});
