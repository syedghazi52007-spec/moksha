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
        await env.DB.prepare(
          'INSERT INTO products (category, name, size_label, price_pkr, in_stock, image_url, active) VALUES (?, ?, ?, ?, 1, ?, 1)'
        ).bind(
          String(body.category || 'Skin').trim(),
          String(body.name).trim(),
          String(body.size_label || '50 ml').trim(),
          Number(body.price_pkr || 0),
          String(body.image_url || '').trim() || '/assets/beauty_products.jpg'
        ).run();
      } else {
        const cat = String(body.category || 'Makeup').trim();
        await env.DB.prepare(
          'INSERT INTO services (category, name, description, price_pkr, duration_min, image_url, active) VALUES (?, ?, ?, ?, ?, ?, 1)'
        ).bind(
          cat,
          String(body.name).trim(),
          String(body.description || '').trim(),
          Number(body.price_pkr || 0),
          Number(body.duration_min || 60),
          String(body.image_url || '').trim() || fallbackServiceImg(cat)
        ).run();
      }
      return json({ ok: true }, 201);
    } catch (e) {
      return json({ error: String(e?.message || 'Database insert failed.') }, 400);
    }
  }
  return json({ ok: true }, 201);
}

export async function onRequestPatch({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const body = await request.json();
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);
  try {
    const table = body.kind === 'product' ? 'products' : 'services';
    const id = Number(body.id);
    if (body.image_url !== undefined) {
      await env.DB.prepare(`UPDATE ${table} SET image_url = ? WHERE id = ?`)
        .bind(String(body.image_url).trim(), id)
        .run();
    }
    if (body.price_pkr !== undefined) {
      await env.DB.prepare(`UPDATE ${table} SET price_pkr = ? WHERE id = ?`)
        .bind(Number(body.price_pkr), id)
        .run();
    }
    if (body.name !== undefined) {
      await env.DB.prepare(`UPDATE ${table} SET name = ? WHERE id = ?`)
        .bind(String(body.name).trim(), id)
        .run();
    }
    if (body.category !== undefined) {
      await env.DB.prepare(`UPDATE ${table} SET category = ? WHERE id = ?`)
        .bind(String(body.category).trim(), id)
        .run();
    }
    return json({ ok: true });
  } catch (e) {
    return json({ error: String(e?.message || 'Update failed.') }, 400);
  }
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
