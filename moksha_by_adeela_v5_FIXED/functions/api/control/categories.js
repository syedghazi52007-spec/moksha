import {
  DEFAULT_PRODUCT_CATEGORIES,
  DEFAULT_SERVICE_CATEGORIES,
  ensureExtraTables,
  isAuthed,
  json,
  logSecurityEvent,
} from '../../_lib/helpers.js';

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const svc = new Set(DEFAULT_SERVICE_CATEGORIES);
  const prod = new Set(DEFAULT_PRODUCT_CATEGORIES);
  if (env?.DB) {
    await ensureExtraTables(env);
    try {
      const [cRes, sRes, pRes] = await Promise.all([
        env.DB.prepare('SELECT kind, name FROM categories ORDER BY sort_order, name').all(),
        env.DB.prepare('SELECT DISTINCT category FROM services WHERE active = 1').all(),
        env.DB.prepare('SELECT DISTINCT category FROM products WHERE active = 1').all(),
      ]);
      for (const r of cRes.results || []) {
        if (r.kind === 'product') prod.add(r.name);
        else svc.add(r.name);
      }
      for (const r of sRes.results || []) if (r.category) svc.add(r.category);
      for (const r of pRes.results || []) if (r.category) prod.add(r.category);
    } catch {}
  }
  return json({ service_categories: Array.from(svc), product_categories: Array.from(prod) });
}

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);
  await ensureExtraTables(env);
  const body = await request.json();
  const kind = body.kind === 'product' ? 'product' : 'service';
  const name = String(body.name || '').trim().slice(0, 50);
  if (!name) return json({ error: 'Category name is required.' }, 400);
  await env.DB.prepare('INSERT OR IGNORE INTO categories (kind, name) VALUES (?, ?)').bind(kind, name).run();
  await logSecurityEvent(env, 'CATEGORY_ADDED', `${kind}: ${name}`, request);
  return json({ ok: true, kind, name }, 201);
}

export async function onRequestDelete({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);
  await ensureExtraTables(env);
  const url = new URL(request.url);
  const kind = url.searchParams.get('kind') === 'product' ? 'product' : 'service';
  const name = String(url.searchParams.get('name') || '').trim();
  if (!name) return json({ error: 'Missing category name.' }, 400);
  await env.DB.prepare('DELETE FROM categories WHERE kind = ? AND name = ?').bind(kind, name).run();
  await logSecurityEvent(env, 'CATEGORY_REMOVED', `${kind}: ${name}`, request);
  return json({ ok: true });
}
