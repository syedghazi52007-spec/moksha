import type { Metadata, Viewport } from 'next';
import SeoStructuredData from '@/components/SeoStructuredData';
import './globals.css';

const SITE_URL = 'https://mokshabyaddela.pages.dev';

export const viewport: Viewport = {
  themeColor: '#120D09',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: 'Moksha by Adeela',
  title: {
    default: 'Moksha by Adeela — Luxury Bridal & Beauty Salon in Gujrat',
    template: '%s | Moksha by Adeela',
  },
  description:
    'Where beauty meets elegance. Luxury bridal makeup, hair artistry, keratin, skin aesthetics, nails, and organic mehendi in River Garden, Gujrat. Book online and track your live token.',
  keywords: [
    'Moksha by Adeela',
    'bridal makeup Gujrat',
    'best salon in Gujrat',
    'beauty parlour River Garden Gujrat',
    'Nikkah makeup Gujrat',
    'keratin treatment Gujrat',
    'hydra facial Gujrat',
    'mehendi artist Gujrat',
  ],
  alternates: { canonical: '/' },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
      { url: '/favicon-48x48.png', sizes: '48x48', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    shortcut: [{ url: '/favicon.ico' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  manifest: '/manifest.json',
  openGraph: {
    type: 'website',
    locale: 'en_PK',
    url: SITE_URL,
    siteName: 'Moksha by Adeela',
    title: 'Moksha by Adeela — Luxury Bridal & Beauty Salon in Gujrat',
    description:
      'Bridal & party makeup, hair styling, skin aesthetics, nails, and organic mehendi in River Garden, Gujrat. Book online & track your live token.',
    images: [{ url: '/og-image.jpg?v=2', width: 1200, height: 630, type: 'image/jpeg', alt: 'Moksha by Adeela Logo' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Moksha by Adeela — Luxury Salon in Gujrat',
    description: 'Bridal makeup, hair, aesthetics, nails & live token tracking in River Garden, Gujrat.',
    images: ['/og-image.jpg?v=2'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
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
