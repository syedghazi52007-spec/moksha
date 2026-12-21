import { isAuthed, json, SEED_BOOKINGS } from '../../_lib/helpers.js';

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (env?.DB) {
    try {
      const res = await env.DB.prepare('SELECT * FROM bookings ORDER BY created_at DESC, id DESC LIMIT 150').all();
      return json({ bookings: res.results || [] });
    } catch {}
  }
  return json({ bookings: SEED_BOOKINGS });
}

export async function onRequestPatch({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const body = await request.json();
  if (env?.DB) {
    try {
      await env.DB.prepare(
        `UPDATE bookings SET status = ?, assigned_window_start = COALESCE(?, assigned_window_start), assigned_window_end = COALESCE(?, assigned_window_end), updated_at = datetime('now') WHERE id = ?`
      ).bind(body.status, body.assigned_window_start ?? null, body.assigned_window_end ?? null, Number(body.id)).run();
    } catch {}
  }
  return json({ ok: true });
}
