import type { Metadata } from 'next';

/** Link-preview text shared by every page; the image comes from src/app/opengraph-image.png. */
export const siteOpenGraph = {
  title: 'Inkloom — templates for your next piece',
  description: 'Type an idea and get a sketch to work from on paper, canvas or a hoop, the exact colors to buy, and steps to follow. No drawing skills needed.',
  siteName: 'Inkloom',
  type: 'website',
} satisfies NonNullable<Metadata['openGraph']>;
