import { fallbackServiceImg, isAuthed, json, SEED_PRODUCTS, SEED_SERVICES } from '../../_lib/helpers.js';

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (env?.DB) {
    try {
      const [s, p] = await Promise.all([
        env.DB.prepare('SELECT * FROM services WHERE active = 1 ORDER BY category, sort_order, id').all(),
        env.DB.prepare('SELECT * FROM products WHERE active = 1 ORDER BY sort_order, id').all(),
      ]);
      return json({ services: s.results || [], products: p.results || [] });
    } catch {}
  }
  return json({ services: SEED_SERVICES, products: SEED_PRODUCTS });
}

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const body = await request.json();
  if (env?.DB) {
    try {
      if (body.kind === 'product') {
        await env.DB.prepare('INSERT INTO products (category, name, size_label, price_pkr, in_stock, image_url, active) VALUES (?, ?, ?, ?, 1, ?, 1)')
          .bind(String(body.category || 'Skin'), String(body.name), String(body.size_label || '50 ml'), Number(body.price_pkr || 0), String(body.image_url || '/assets/beauty_products.jpg')).run();
      } else {
        await env.DB.prepare('INSERT INTO services (category, name, description, price_pkr, duration_min, image_url, active) VALUES (?, ?, ?, ?, ?, ?, 1)')
          .bind(String(body.category || 'Makeup'), String(body.name), String(body.description || ''), Number(body.price_pkr || 0), Number(body.duration_min || 60), String(body.image_url || fallbackServiceImg(body.category))).run();
      }
    } catch {}
  }
  return json({ ok: true }, 201);
}

export async function onRequestDelete({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const url = new URL(request.url);
  const kind = url.searchParams.get('kind');
  const id = Number(url.searchParams.get('id'));
  if (env?.DB) {
    try {
      const table = kind === 'product' ? 'products' : 'services';
      await env.DB.prepare(`UPDATE ${table} SET active = 0 WHERE id = ?`).bind(id).run();
    } catch {}
  }
  return json({ ok: true });
}
