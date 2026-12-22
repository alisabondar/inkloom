import { afterEach, describe, expect, it, vi } from 'vitest';
import { guestLimits, isDemoEnabled, isDemoUser, isRetiredGuestAccount } from '../demo';

afterEach(() => { vi.unstubAllEnvs(); });

describe('guest demo', () => {
  it('is on only when GUEST_DEMO is true', () => {
    vi.stubEnv('GUEST_DEMO', '');
    expect(isDemoEnabled()).toBe(false);
    vi.stubEnv('GUEST_DEMO', 'true');
    expect(isDemoEnabled()).toBe(true);
  });

  it('is not turned on by the old shared-account settings', () => {
    vi.stubEnv('GUEST_DEMO', '');
    vi.stubEnv('DEMO_USER_EMAIL', 'guest@example.com');
    vi.stubEnv('DEMO_USER_PASSWORD', 'secret');
    expect(isDemoEnabled()).toBe(false);
  });

  it('recognises guests by their anonymous account', () => {
    expect(isDemoUser({ is_anonymous: true })).toBe(true);
    expect(isDemoUser({ is_anonymous: false })).toBe(false);
    expect(isDemoUser({})).toBe(false);
    expect(isDemoUser(null)).toBe(false);
  });
});

describe('isRetiredGuestAccount', () => {
  it('matches the old shared account, ignoring email case', () => {
    vi.stubEnv('DEMO_USER_EMAIL', 'Guest@Example.com');
    expect(isRetiredGuestAccount({ email: 'guest@example.com' })).toBe(true);
    expect(isRetiredGuestAccount({ email: 'someone@example.com' })).toBe(false);
  });

  it('matches nobody when no shared account was configured', () => {
    vi.stubEnv('DEMO_USER_EMAIL', '');
    expect(isRetiredGuestAccount({ email: '' })).toBe(false);
    expect(isRetiredGuestAccount({})).toBe(false);
  });
});

describe('guestLimits', () => {
  it('defaults to 8 concepts per visitor and 80 for all guests an hour', () => {
    expect(guestLimits()).toEqual({ perVisitor: 8, allGuests: 80 });
  });

  it('reads both limits from the environment', () => {
    vi.stubEnv('GUEST_RATE_LIMIT_PER_HOUR', '12');
    vi.stubEnv('GUEST_TOTAL_RATE_LIMIT_PER_HOUR', '200');
    expect(guestLimits()).toEqual({ perVisitor: 12, allGuests: 200 });
  });
});
