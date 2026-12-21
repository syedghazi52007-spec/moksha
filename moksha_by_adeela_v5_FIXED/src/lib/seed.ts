import type { BookingRecord, BridalPackage, DevTicket, ProductItem, ServiceItem } from './types';

export const SEED_SERVICES: ServiceItem[] = [
  { id: 1, category: 'Hair', name: 'Signature Blowdry & Styling', description: 'Volume blowout or soft waves tailored to face framing.', price_pkr: 2800, duration_min: 50, image_url: '/assets/hair_styling.jpg', active: 1, sort_order: 1 },
  { id: 2, category: 'Hair', name: 'Keratin Smoothing Treatment', description: 'Frizz-control gloss therapy with heat-seal finish.', price_pkr: 18500, duration_min: 150, image_url: '/assets/hair_styling.jpg', active: 1, sort_order: 2 },
  { id: 3, category: 'Hair', name: 'Precision Haircut & Layers', description: 'Custom cut with scalp cleanse and finish.', price_pkr: 3200, duration_min: 60, image_url: '/assets/hair_styling.jpg', active: 1, sort_order: 3 },
  { id: 4, category: 'Makeup', name: 'Signature Bridal Makeup', description: 'Full HD luminous bridal glam, lashes, and dupatta drape.', price_pkr: 38000, duration_min: 150, image_url: '/assets/bridal_makeup.jpg', active: 1, sort_order: 1 },
  { id: 5, category: 'Makeup', name: 'Soft Party Glam', description: 'Skin-focused evening look with neutral or bronze eyes.', price_pkr: 7500, duration_min: 75, image_url: '/assets/bridal_makeup.jpg', active: 1, sort_order: 2 },
  { id: 6, category: 'Makeup', name: 'Nikkah / Engagement Look', description: 'Dewy soft-focus artistry with subtle pearl accents.', price_pkr: 18000, duration_min: 110, image_url: '/assets/bridal_makeup.jpg', active: 1, sort_order: 3 },
  { id: 7, category: 'Aesthetics', name: 'Hydra Glow Facial', description: 'Deep cleanse, enzymatic polish, and cooling serum mask.', price_pkr: 6500, duration_min: 60, image_url: '/assets/aesthetics_room.jpg', active: 1, sort_order: 1 },
  { id: 8, category: 'Aesthetics', name: 'Gold Radiance Therapy', description: 'Brightening infusion for pre-event luminous skin.', price_pkr: 8500, duration_min: 75, image_url: '/assets/aesthetics_room.jpg', active: 1, sort_order: 2 },
  { id: 9, category: 'Nails', name: 'Luxury Spa Manicure & Pedicure', description: 'Exfoliation, hydration massage, and neutral polish.', price_pkr: 4200, duration_min: 75, image_url: '/assets/nails_spa.jpg', active: 1, sort_order: 1 },
  { id: 10, category: 'Nails', name: 'Minimalist Gel Nail Art', description: 'Long-wear gel finish with subtle champagne detailing.', price_pkr: 3800, duration_min: 60, image_url: '/assets/nails_spa.jpg', active: 1, sort_order: 2 },
  { id: 11, category: 'Mehendi', name: 'Bridal Mehendi Art', description: 'Fine-line intricate organic henna for hands and arms.', price_pkr: 12000, duration_min: 120, image_url: '/assets/mehendi_art.jpg', active: 1, sort_order: 1 },
  { id: 12, category: 'Mehendi', name: 'Party Minimalist Henna', description: 'Modern delicate wrist and finger motifs.', price_pkr: 2500, duration_min: 35, image_url: '/assets/mehendi_art.jpg', active: 1, sort_order: 2 },
];

export const SEED_PRODUCTS: ProductItem[] = [
  { id: 1, category: 'Hair', name: 'Silk Repair Argan Elixir', size_label: '50 ml', price_pkr: 3400, in_stock: 1, image_url: '/assets/beauty_products.jpg', active: 1, sort_order: 1 },
  { id: 2, category: 'Skin', name: 'Champagne Glow Serum', size_label: '30 ml', price_pkr: 4200, in_stock: 1, image_url: '/assets/aesthetics_room.jpg', active: 1, sort_order: 2 },
  { id: 3, category: 'Hair', name: 'Keratin Gloss Hair Mask', size_label: '200 ml', price_pkr: 3900, in_stock: 1, image_url: '/assets/hair_styling.jpg', active: 1, sort_order: 3 },
  { id: 4, category: 'Makeup', name: 'Velvet Dew Setting Mist', size_label: '100 ml', price_pkr: 2600, in_stock: 1, image_url: '/assets/bridal_makeup.jpg', active: 1, sort_order: 4 },
  { id: 5, category: 'Nails', name: 'Botanical Cuticle Oil', size_label: '15 ml', price_pkr: 1450, in_stock: 1, image_url: '/assets/nails_spa.jpg', active: 1, sort_order: 5 },
];

export const SEED_PACKAGES: BridalPackage[] = [
  { id: 1, name: 'Royal Bridal 3-Day', days_count: 3, min_lead_days: 14, base_price_pkr: 62000, summary: 'Day 1 Mehendi & Glow · Day 2 Nikkah/Barat Bridal · Day 3 Walima Soft Glam', image_url: '/assets/bridal_makeup.jpg', active: 1, included_service_ids: [11, 7, 4, 6] },
  { id: 2, name: 'Nikkah & Glow Duo', days_count: 2, min_lead_days: 7, base_price_pkr: 29500, summary: 'Day 1 Hydra Facial & Nails · Day 2 Nikkah Soft-Focus Makeup & Hair', image_url: '/assets/aesthetics_room.jpg', active: 1, included_service_ids: [7, 9, 6, 1] },
  { id: 3, name: 'Party Luxe Edit', days_count: 1, min_lead_days: 1, base_price_pkr: 11500, summary: 'Soft Party Glam + Signature Blowdry + Express Nail Polish', image_url: '/assets/hair_styling.jpg', active: 1, included_service_ids: [5, 1, 10] },
];

export const SEED_BOOKINGS: BookingRecord[] = [
  {
    id: 1,
    token_code: 'MK-20261221-001',
    client_phone: '923001112233',
    client_name: 'Maha Tariq',
    source: 'online',
    booking_date: '2026-12-21',
    preferred_artist: 'Adeela (Lead)',
    status: 'in_chair',
    assigned_window_start: '11:30',
    assigned_window_end: '13:00',
    total_duration_min: 75,
    subtotal_pkr: 7500,
    discount_pkr: 0,
    total_pkr: 7500,
    notes: 'Soft Party Glam',
    created_at: '2026-12-21T06:00:00Z',
  },
  {
    id: 2,
    token_code: 'MK-20261221-002',
    client_phone: '923004445566',
    client_name: 'Zara Ahmed',
    source: 'online',
    booking_date: '2026-12-21',
    preferred_artist: 'Sana (Hair & Keratin)',
    status: 'confirmed',
    assigned_window_start: '14:30',
    assigned_window_end: '16:00',
    total_duration_min: 110,
    subtotal_pkr: 18000,
    discount_pkr: 0,
    total_pkr: 18000,
    notes: 'Nikkah / Engagement Look',
    created_at: '2026-12-21T06:15:00Z',
  },
];

export const SEED_TICKETS: DevTicket[] = [
  {
    id: 1,
    title: 'Confirm Final Bridal Rate Card',
    category: 'design',
    message: 'Client rates are currently sample PKR values. Update via Services & Packages tabs once approved.',
    status: 'open',
    created_at: '2026-12-21T05:00:00Z',
  },
];
