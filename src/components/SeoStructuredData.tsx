export default function SeoStructuredData() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://mokshabyaddela.pages.dev';

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Moksha by Adeela',
      alternateName: 'Moksha',
      url: siteUrl,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BeautySalon',
      name: 'Moksha by Adeela',
      logo: `${siteUrl}/icon-512.png`,
      image: `${siteUrl}/og-image.jpg?v=2`,
      description:
        'Luxury bridal makeup, hair artistry, skin aesthetics, nails, and organic mehendi salon in River Garden, Gujrat.',
      url: siteUrl,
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
    },
  ];

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
