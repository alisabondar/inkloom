import { Caveat, Fraunces, Inter } from 'next/font/google';

// Next downloads these at build time and serves them from this site. `subsets` only picks what is
// preloaded; other alphabets still load when a page needs them. src/styles/globals.css uses the
// variables in its --studio-font-* tokens.
const fraunces = Fraunces({
  subsets: ['latin'],
  weight: 'variable',
  style: ['normal', 'italic'],
  axes: ['opsz', 'SOFT', 'WONK'],
  display: 'swap',
  variable: '--font-fraunces',
});
const inter = Inter({ subsets: ['latin'], weight: 'variable', display: 'swap', variable: '--font-inter' });
const caveat = Caveat({ subsets: ['latin'], weight: 'variable', display: 'swap', variable: '--font-caveat' });

export const fontVariables = [fraunces.variable, inter.variable, caveat.variable].join(' ');
