import type { Medium } from '@/lib/plan';

/** `/create` with the idea, medium and title still attached, for redirects after sign-in. */
export function createUrl({ medium, idea, title }: { medium: Medium | null; idea: string; title: string }) {
  const query = new URLSearchParams();
  if (medium) query.set('medium', medium);
  if (idea) query.set('idea', idea);
  if (title) query.set('title', title);
  const qs = query.toString();
  return qs ? `/create?${qs}` : '/create';
}
