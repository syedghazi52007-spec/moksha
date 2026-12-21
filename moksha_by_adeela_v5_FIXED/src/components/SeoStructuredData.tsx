export default function SeoStructuredData() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BeautySalon',
    name: 'Moksha by Adeela',
    description:
      'Luxury bridal makeup, hair artistry, skin aesthetics, nails, and organic mehendi salon in River Garden, Gujrat.',
    url: process.env.NEXT_PUBLIC_SITE_URL || 'https://moksha-by-adeela.pages.dev',
    telephone: '+923046996103',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Main Boulevard, A Block, River Garden',
      addressLocality: 'Gujrat',
      addressRegion: 'Punjab',
      addressCountry: 'PK',
    },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Monday'],
        opens: '11:00',
        closes: '19:30',
      },
    ],
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '4.9',
      reviewCount: '94',
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
