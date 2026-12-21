import type { MetadataRoute } from 'next';
export const runtime = 'edge';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://moksha-by-adeela.pages.dev';
  const now = new Date();
  return [
    { url: base, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/track`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/mission`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
  ];
}
