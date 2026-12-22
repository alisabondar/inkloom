import type { Metadata } from 'next';
import { StudioBackground } from '@/components/studio';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import styles from '@/components/site/site.module.css';
import '@/styles/globals.css';

import { fontVariables } from './fonts';
import { siteOpenGraph } from './siteOpenGraph';

export const metadata: Metadata = {
  title: { default: 'Inkloom — templates for your next piece', template: '%s · Inkloom' },
  description: 'Can’t draw? Type an idea and get a sketch to work from, the paints or threads to buy, and step-by-step instructions.',
  // Absolute base for the link-preview image (src/app/opengraph-image.png).
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://inkloom.vercel.app'),
  openGraph: siteOpenGraph,
  twitter: { card: 'summary_large_image' },
  icons: {
    icon: '/favicon.png',
    shortcut: '/favicon.png',
    apple: '/favicon.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <body suppressHydrationWarning>
        <StudioBackground light>
          <SiteHeader />
          <main className={styles.main}>{children}</main>
          <SiteFooter />
        </StudioBackground>
      </body>
    </html>
  );
}
