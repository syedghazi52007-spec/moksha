import { ensureExtraTables, isAuthed, json, logSecurityEvent } from '../../_lib/helpers.js';

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ gallery: [] });
  await ensureExtraTables(env);
  try {
    const res = await env.DB.prepare('SELECT * FROM gallery WHERE active = 1 ORDER BY id DESC').all();
    return json({ gallery: res.results || [] });
  } catch {
    return json({ gallery: [] });
  }
}

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);
  await ensureExtraTables(env);
  const b = await request.json();
  const image_url = String(b.image_url || '').trim();
  if (!image_url) return json({ error: 'Image URL required.' }, 400);
  await env.DB.prepare('INSERT INTO gallery (title, tag, image_url, active) VALUES (?, ?, ?, 1)')
    .bind(String(b.title || 'Moksha Look').trim(), String(b.tag || 'Bridal').trim(), image_url)
    .run();
  await logSecurityEvent(env, 'GALLERY_ADDED', String(b.title || 'Photo'), request);
  return json({ ok: true }, 201);
}

export async function onRequestDelete({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);
  await ensureExtraTables(env);
  const id = Number(new URL(request.url).searchParams.get('id'));
  await env.DB.prepare('UPDATE gallery SET active = 0 WHERE id = ?').bind(id).run();
  await logSecurityEvent(env, 'GALLERY_DELETED', `#${id}`, request);
  return json({ ok: true });
}
