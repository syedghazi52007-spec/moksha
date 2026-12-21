import type { Metadata } from 'next';
import SeoStructuredData from '@/components/SeoStructuredData';
import './globals.css';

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
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Plus+Jakarta+Sans:wght@300;400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        className="font-sans"
        style={{
          ['--font-serif' as string]: "'Cormorant Garamond', Georgia, serif",
          ['--font-sans' as string]: "'Plus Jakarta Sans', system-ui, sans-serif",
        }}
      >
        <SeoStructuredData />
        {children}
      </body>
    </html>
  );
}
