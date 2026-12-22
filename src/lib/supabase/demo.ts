import type { User } from '@supabase/supabase-js';

// The guest demo: visitors can try the app without signing up. Each one gets their own anonymous
// Supabase account, so Row Level Security keeps guests' work apart like anyone else's. It is on
// only when GUEST_DEMO=true, and needs anonymous sign-ins enabled in Supabase Auth. Guests can
// make, edit and delete templates, but can't change profile details or publish to the gallery.
export const isDemoEnabled = () => process.env.GUEST_DEMO === 'true';

export function isDemoUser(user: Pick<User, 'is_anonymous'> | null | undefined) {
  return user?.is_anonymous === true;
}

/**
 * Guests used to share one account, named by DEMO_USER_EMAIL, and could see each other's work.
 * Sessions still open on it are treated as signed out. Keep the variable set until that account
 * has been deleted from Supabase.
 */
export function isRetiredGuestAccount(user: Pick<User, 'email'>) {
  const shared = process.env.DEMO_USER_EMAIL?.toLowerCase();
  return Boolean(shared && user.email?.toLowerCase() === shared);
}

export const GUEST_LOCKED = "Guests can't change this. Create your own account to do that.";

/**
 * Signing in as a guest again makes a new account, so the hourly allowance also follows the
 * browser (a random id in a cookie). All guests together get a larger cap, so a busy day can't
 * spend the whole free AI allowance.
 */
export const GUEST_VISITOR_COOKIE = 'inkloom_guest_visitor';

const positive = (value: string | undefined, fallback: number) => {
  const n = parseInt(value || '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export function guestLimits() {
  return {
    perVisitor: positive(process.env.GUEST_RATE_LIMIT_PER_HOUR, 8),
    allGuests: positive(process.env.GUEST_TOTAL_RATE_LIMIT_PER_HOUR, 80),
  };
}
