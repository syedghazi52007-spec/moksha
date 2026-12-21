import type { Metadata } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans } from 'next/font/google';
import SeoStructuredData from '@/components/SeoStructuredData';
import './globals.css';

const serif = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-serif',
});

const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'Moksha by Adeela — River Garden, Gujrat',
  description:
    'Where beauty meets elegance. Luxury bridal makeup, hair artistry, aesthetics, nails, and organic mehendi in River Garden, Gujrat.',
  openGraph: {
    title: 'Moksha by Adeela — River Garden, Gujrat',
    description: 'Luxury bridal studio, booking portal, live token tracker & beauty shop.',
    images: ['/assets/hero_poster.jpg'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body className="font-sans">
        <SeoStructuredData />
        {children}
      </body>
    </html>
  );
}
