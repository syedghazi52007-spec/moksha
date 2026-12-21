import { ensureExtraTables, isAuthed, json, logSecurityEvent } from '../../_lib/helpers.js';

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ logs: [] });
  await ensureExtraTables(env);
  try {
    const res = await env.DB.prepare('SELECT * FROM security_logs ORDER BY id DESC LIMIT 60').all();
    return json({ logs: res.results || [] });
  } catch {
    return json({ logs: [] });
  }
}

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);
  await ensureExtraTables(env);
  const body = await request.json();
  if (body.action === 'clear_demo_data') {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM booking_items'),
      env.DB.prepare('DELETE FROM bookings'),
      env.DB.prepare('DELETE FROM orders'),
      env.DB.prepare('DELETE FROM dev_tickets'),
    ]);
    await logSecurityEvent(env, 'DB_RESET', 'Cleared bookings, orders, and tickets', request);
    return json({ ok: true, message: 'All test bookings, orders, and tickets cleared!' });
  }
  return json({ error: 'Unknown action.' }, 400);
}
