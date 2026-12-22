import { Caveat, Fraunces, Inter } from 'next/font/google';

// Next downloads these at build time and serves them from this site. src/styles/globals.css uses the
// variables in its --studio-font-* tokens.
//
// preload is off because together the fonts are about 385 KB, and preloading them holds back the
// home page's main image on slow phones (1.8s to 3.2s in Lighthouse with a throttled network).
//
// adjustFontFallback is off because it slips a resized Times or Arial in front of our own fallbacks,
// and that is what letters missing from Fraunces and Caveat (Cyrillic, for example) would use.
const fraunces = Fraunces({
  weight: 'variable',
  style: ['normal', 'italic'],
  axes: ['opsz', 'SOFT', 'WONK'],
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  variable: '--font-fraunces',
});
const inter = Inter({ weight: 'variable', display: 'swap', preload: false, adjustFontFallback: false, variable: '--font-inter' });
const caveat = Caveat({ weight: 'variable', display: 'swap', preload: false, adjustFontFallback: false, variable: '--font-caveat' });

export const fontVariables = [fraunces.variable, inter.variable, caveat.variable].join(' ');
