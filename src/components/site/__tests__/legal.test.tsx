import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { TemplateCard } from '@/lib/db/queries';

vi.mock('@/app/actions/auth', () => ({ guestSignInAction: vi.fn(), signUpAction: vi.fn(), signInAction: vi.fn(), requestPasswordResetAction: vi.fn(), setNewPasswordAction: vi.fn() }));

import { GuestSignIn } from '../GuestSignIn';
import { SignUpForm } from '../AuthForms';
import { SiteFooter } from '../SiteFooter';
import { TemplateGrid } from '../TemplateGrid';
import PrivacyPage from '@/app/privacy/page';
import TermsPage from '@/app/terms/page';

afterEach(() => vi.unstubAllEnvs());

const expectLinks = (within_: HTMLElement) => {
  expect(within(within_).getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
  expect(within(within_).getByRole('link', { name: /^Privacy/ })).toHaveAttribute('href', '/privacy');
};

describe('terms and privacy links', () => {
  it('are in the footer of every page', () => {
    render(<SiteFooter />);
    expectLinks(screen.getByRole('contentinfo'));
  });

  it('come with the button that creates an account', () => {
    const { container } = render(<SignUpForm next="/create" />);
    expect(container).toHaveTextContent(/By creating an account, you agree to the Terms and confirm that you’re 18 or older/);
    expectLinks(container);
  });

  it('come with the guest button', () => {
    vi.stubEnv('GUEST_DEMO', 'true');
    const { container } = render(<GuestSignIn />);
    expect(container).toHaveTextContent(/By continuing as a guest, you agree to the Terms and confirm that you’re 18 or older/);
    expectLinks(container);
  });
});

it.each([['terms', TermsPage], ['privacy', PrivacyPage]])('the %s page says how to reach us, and that issues are public', (_name, Page) => {
  const { container } = render(<Page />);
  for (const link of screen.getAllByRole('link', { name: 'open an issue on GitHub' })) expect(link).toHaveAttribute('href', 'https://github.com/alisabondar/inkloom/issues');
  expect(container).toHaveTextContent(/Issues are public, so leave out anything private/);
  expect(container).not.toHaveTextContent('to be added');
});

it('marks AI pictures on cards, and never someone’s own photo', () => {
  const card = (id: string, file: string) => ({ id, title: id, medium: 'watercolor', difficulty: 'beginner', concept_path: `u/concepts/${file}`, conceptUrl: null, makerUsername: 'maker', is_public: true }) as TemplateCard;
  render(<TemplateGrid templates={[card('painted', '1234.jpg'), card('photo', 'upload-1234.jpg')]} />);
  expect(screen.getByRole('link', { name: /^.*painted/ })).toHaveTextContent('AI-generated');
  expect(screen.getByRole('link', { name: /photo/ })).not.toHaveTextContent('AI-generated');
});
