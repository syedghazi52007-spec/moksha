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
  return json({ services, products, packages, owner });
}
