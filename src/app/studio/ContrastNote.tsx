'use client';

import { useSyncExternalStore } from 'react';
import { CONTRAST_PAIRS, contrastRatio } from '@/components/studio/contrast';

const never = () => () => {};

function describe(text: string) {
  const tokens = getComputedStyle(document.documentElement);
  const value = (name: string) => tokens.getPropertyValue(`--studio-${name}`).trim();
  return CONTRAST_PAIRS.filter((pair) => pair.text === text)
    // Rounded down, so a ratio never looks better than it is.
    .map(({ background }) => `${(Math.floor(contrastRatio(value(text), value(background)) * 10) / 10).toFixed(1)}:1 on ${background}`)
    .join(' · ');
}

/** The contrast of a text color on each background it's used with, read from the live tokens. */
export function ContrastNote({ text }: { text: string }) {
  const note = useSyncExternalStore(never, () => describe(text), () => '');
  return <span>{note}</span>;
}
