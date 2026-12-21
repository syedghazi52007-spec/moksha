import { isAuthed, json } from '../../_lib/helpers.js';

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (env?.DB) {
    try {
      const res = await env.DB.prepare('SELECT * FROM dev_tickets ORDER BY id DESC').all();
      return json({ tickets: res.results || [] });
    } catch {}
  }
  return json({ tickets: [] });
}

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const body = await request.json();
  if (env?.DB) {
    try {
      await env.DB.prepare('INSERT INTO dev_tickets (title, category, message, status) VALUES (?, ?, ?, ?)')
        .bind(String(body.title || ''), String(body.category || 'feature'), String(body.message || ''), 'open').run();
    } catch {}
  }
  return json({ ok: true }, 201);
}
