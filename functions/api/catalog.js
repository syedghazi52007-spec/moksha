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

  return json({ services, products, packages });
}
