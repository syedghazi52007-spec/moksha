export default function SeoStructuredData() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://mokshabyaddela.pages.dev';

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Moksha by Adeela',
      alternateName: ['Moksha', 'Moksha Salon Gujrat'],
      url: siteUrl,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BeautySalon',
      name: 'Moksha by Adeela',
      logo: `${siteUrl}/icon-512.png`,
      image: `${siteUrl}/og-image.jpg?v=2`,
      description:
        'Luxury bridal makeup, hair artistry, keratin smoothing, hydra facials, skin aesthetics, spa nails, and organic bridal mehendi salon in River Garden, Gujrat, Punjab, Pakistan.',
      url: siteUrl,
      telephone: '+923046996103',
      priceRange: 'PKR',
      areaServed: [
        { '@type': 'City', name: 'Gujrat' },
        { '@type': 'AdministrativeArea', name: 'Punjab' },
        { '@type': 'Country', name: 'Pakistan' },
      ],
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
      sameAs: ['https://www.instagram.com/mokshabyadeela/'],
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Moksha by Adeela Salon Services',
        itemListElement: [
          { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Signature Bridal Makeup' } },
          { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Nikkah & Engagement Makeup' } },
          { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Soft Party Glam' } },
          { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Keratin Smoothing Treatment' } },
          { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Hydra Glow Facial' } },
          { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Luxury Spa Manicure & Pedicure' } },
          { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Organic Bridal Mehendi Art' } },
        ],
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Which luxury bridal and beauty salon is located in River Garden, Gujrat?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Moksha by Adeela is a top-rated (4.9 stars, 94 reviews) luxury bridal makeup, hair artistry, skin aesthetics, nails, and organic mehendi salon located on Main Boulevard, A Block, River Garden, Gujrat, Punjab, Pakistan.',
          },
        },
        {
          '@type': 'Question',
          name: 'What are the opening hours of Moksha by Adeela in Gujrat?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Moksha by Adeela is open Wednesday through Monday from 11:00 AM to 7:30 PM PKT. The studio is closed on Tuesdays.',
          },
        },
        {
          '@type': 'Question',
          name: 'How can I book an appointment or bridal package at Moksha by Adeela?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Clients can build a custom package online (3 or more services automatically unlock a 10% discount), request a live booking token at mokshabyaddela.pages.dev, and confirm via WhatsApp at +92 304 6996103.',
          },
        },
        {
          '@type': 'Question',
          name: 'Does Moksha by Adeela offer online live token tracking?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes, clients receive a unique token code after booking online and can track their appointment status live at mokshabyaddela.pages.dev/track.',
          },
        },
      ],
    },
  ];

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
