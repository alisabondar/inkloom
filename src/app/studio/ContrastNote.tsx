'use client';

import { useSyncExternalStore } from 'react';
import { CONTRAST_PAIRS, contrastRatio } from '@/components/studio/contrast';
import { studioToken } from '@/components/studio/tokens';

const never = () => () => {};

function describe(text: string) {
  return CONTRAST_PAIRS.filter((pair) => pair.text === text)
    // Rounded down, so a ratio never looks better than it is.
    .map(({ background }) => `${(Math.floor(contrastRatio(studioToken(text), studioToken(background)) * 10) / 10).toFixed(1)}:1 on ${background}`)
    .join(' · ');
}

/** The contrast of a text color on each background it's used with, read from the live tokens. */
export function ContrastNote({ text }: { text: string }) {
  const note = useSyncExternalStore(never, () => describe(text), () => '');
  return <span>{note}</span>;
}
