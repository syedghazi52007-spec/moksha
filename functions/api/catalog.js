import { fallbackServiceImg, json, SEED_PACKAGES, SEED_PRODUCTS, SEED_SERVICES } from '../_lib/helpers.js';

export async function onRequestGet({ env }) {
  let services = SEED_SERVICES;
  let products = SEED_PRODUCTS;
  let packages = SEED_PACKAGES;

  if (env?.DB) {
    try {
      const [sRes, pRes, kRes] = await Promise.all([
        env.DB.prepare('SELECT * FROM services WHERE active = 1 ORDER BY category, sort_order, id').all(),
        env.DB.prepare('SELECT * FROM products WHERE active = 1 ORDER BY sort_order, id').all(),
        env.DB.prepare('SELECT * FROM packages WHERE active = 1 ORDER BY id').all(),
      ]);
      if (sRes.results?.length) services = sRes.results.map((r) => ({ ...r, image_url: r.image_url || fallbackServiceImg(r.category) }));
      if (pRes.results?.length) products = pRes.results.map((r) => ({ ...r, image_url: r.image_url || '/assets/beauty_products.jpg' }));
      if (kRes.results?.length) packages = kRes.results.map((r, i) => ({ ...r, image_url: r.image_url || SEED_PACKAGES[i % SEED_PACKAGES.length].image_url, included_service_ids: SEED_PACKAGES[i % SEED_PACKAGES.length].included_service_ids }));
    } catch {
      // fall back cleanly to seed
    }
  }

  let owner = {
    name: 'Adeela',
    role: 'Founder & Lead Bridal Artist',
    bio: 'At Moksha by Adeela in River Garden, Gujrat, every appointment is crafted around calm, unhurried luxury. With years of experience in HD bridal artistry, hair transformation, skin aesthetics, and organic mehendi, our studio blends timeless elegance with modern skin-first beauty.',
    image_url: '/assets/bridal_makeup.jpg',
  };
  if (env?.DB) {
    try {
      const oRes = await env.DB.prepare("SELECT key, value FROM settings WHERE key IN ('owner_name','owner_role','owner_bio','owner_image_url')").all();
      for (const r of oRes.results || []) {
        if (r.key === 'owner_name' && r.value) owner.name = r.value;
        if (r.key === 'owner_role' && r.value) owner.role = r.value;
        if (r.key === 'owner_bio' && r.value) owner.bio = r.value;
        if (r.key === 'owner_image_url' && r.value) owner.image_url = r.value;
      }
    } catch {}
  }
  let gallery = [
    { id: 1, title: 'Signature Bridal Glam', tag: 'Bridal', image_url: '/assets/bridal_makeup.jpg' },
    { id: 2, title: 'Sunlit Studio Sanctuary', tag: 'Studio', image_url: '/assets/salon_interior.jpg' },
    { id: 3, title: 'Silk Keratin & Waves', tag: 'Hair', image_url: '/assets/hair_styling.jpg' },
    { id: 4, title: 'Hydra Glow Ritual', tag: 'Aesthetics', image_url: '/assets/aesthetics_room.jpg' },
    { id: 5, title: 'Champagne Nail Art', tag: 'Nails', image_url: '/assets/nails_spa.jpg' },
    { id: 6, title: 'Organic Bridal Henna', tag: 'Mehendi', image_url: '/assets/mehendi_art.jpg' },
  ];
  let google = {
    maps_url: 'https://www.google.com/maps/search/?api=1&query=Moksha+by+Adeela+River+Garden+Gujrat',
    review_url: 'https://www.google.com/maps/search/?api=1&query=Moksha+by+Adeela+River+Garden+Gujrat',
    rating: '4.9',
    review_count: '94',
  };
  if (env?.DB) {
    try {
      const gRes = await env.DB.prepare('SELECT id, title, tag, image_url FROM gallery WHERE active = 1 ORDER BY id DESC').all();
      if (gRes.results?.length) gallery = gRes.results;
      const mRes = await env.DB.prepare("SELECT key, value FROM settings WHERE key IN ('google_maps_url','google_review_url','google_rating','google_review_count')").all();
      for (const r of mRes.results || []) {
        if (r.key === 'google_maps_url' && r.value) google.maps_url = r.value;
        if (r.key === 'google_review_url' && r.value) google.review_url = r.value;
        if (r.key === 'google_rating' && r.value) google.rating = r.value;
        if (r.key === 'google_review_count' && r.value) google.review_count = r.value;
      }
    } catch {}
  }
  let staff = [
    { name: 'Adeela', role: 'Lead Bridal Artist', active: true },
    { name: 'Sana', role: 'Hair & Keratin', active: true },
    { name: 'Hira', role: 'Aesthetics & Nails', active: true },
  ];
  let hours = { open_time: '11:00', close_time: '19:30', closed_weekday: '2' };
  if (env?.DB) {
    try {
      const shRes = await env.DB.prepare(
        "SELECT key, value FROM settings WHERE key IN ('staff_list','open_time','close_time','closed_weekday')"
      ).all();
      for (const r of shRes.results || []) {
        if (r.key === 'staff_list' && r.value) {
          try {
            const parsed = JSON.parse(r.value);
            if (Array.isArray(parsed)) staff = parsed;
          } catch {}
        }
        if (r.key === 'open_time' && r.value) hours.open_time = r.value;
        if (r.key === 'close_time' && r.value) hours.close_time = r.value;
        if (r.key === 'closed_weekday' && r.value !== '') hours.closed_weekday = String(r.value);
      }
    } catch {}
  }
  return json({ services, products, packages, owner, gallery, google, staff, hours });
}
