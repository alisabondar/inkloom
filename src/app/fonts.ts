import { Caveat, Fraunces, Inter } from 'next/font/google';

// Next downloads these at build time and serves them from this site. `subsets` only picks what is
// preloaded; other alphabets still load when a page needs them. src/styles/globals.css uses the
// variables in its --studio-font-* tokens.
//
// adjustFontFallback is off because it slips a resized Times or Arial in front of our own fallbacks,
// and that is what letters missing from Fraunces and Caveat (Cyrillic, for example) would use.
const fraunces = Fraunces({
  subsets: ['latin'],
  weight: 'variable',
  style: ['normal', 'italic'],
  axes: ['opsz', 'SOFT', 'WONK'],
  display: 'swap',
  adjustFontFallback: false,
  variable: '--font-fraunces',
});
const inter = Inter({ subsets: ['latin'], weight: 'variable', display: 'swap', adjustFontFallback: false, variable: '--font-inter' });
const caveat = Caveat({ subsets: ['latin'], weight: 'variable', display: 'swap', adjustFontFallback: false, variable: '--font-caveat' });

export const fontVariables = [fraunces.variable, inter.variable, caveat.variable].join(' ');
