import type { KeyboardEvent } from 'react';

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Arrow keys for a set of controls that share one tab stop. Focuses the control the key leads to,
 * wrapping at the ends, and returns its position, or null when the key isn't for us.
 */
export function moveFocus(event: KeyboardEvent<HTMLElement>, role: string, keys: string[]): number | null {
  // Alt and Command with an arrow go back and forward in the browser.
  if (!keys.includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return null;
  const controls = [...event.currentTarget.querySelectorAll<HTMLElement>(`[role=${role}]`)];
  const from = controls.indexOf(event.target as HTMLElement);
  if (from < 0) return null;
  event.preventDefault();
  const to = event.key === 'Home' ? 0
    : event.key === 'End' ? controls.length - 1
      : (from + STEPS[event.key] + controls.length) % controls.length;
  controls[to].focus();
  return to;
}
