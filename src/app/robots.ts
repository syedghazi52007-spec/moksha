import type { MetadataRoute } from 'next';
export const runtime = 'edge';

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://moksha-by-adeela.pages.dev';
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/control', '/api/control/'],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
