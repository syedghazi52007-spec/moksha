import { getTodayPKT, isAuthed, json, SEED_BOOKINGS } from '../../_lib/helpers.js';

function cutoffDatePKT(daysAgo = 3) {
  const today = getTodayPKT();
  const ms = new Date(`${today}T00:00:00+05:00`).getTime() - daysAgo * 86400000;
  return new Date(ms + 5 * 3600000).toISOString().slice(0, 10);
}

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (env?.DB) {
    try {
      const cutoff = cutoffDatePKT(3);
      // Lightweight auto-cleanup of old finalized bookings (>3 days past appointment date)
      await env.DB.prepare(
        "DELETE FROM bookings WHERE booking_date < ? AND status IN ('completed','cancelled','expired','no_show')"
      ).bind(cutoff).run();
    } catch {}
    try {
      const res = await env.DB.prepare('SELECT * FROM bookings ORDER BY created_at DESC, id DESC LIMIT 150').all();
      return json({ bookings: res.results || [], cutoff_date: cutoffDatePKT(3) });
    } catch {}
  }
  return json({ bookings: SEED_BOOKINGS, cutoff_date: cutoffDatePKT(3) });
}

export async function onRequestPatch({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const body = await request.json();
  if (env?.DB) {
    try {
      if (body.assigned_window_start === null && body.assigned_window_end === null && body.clear_slot) {
        await env.DB.prepare(
          `UPDATE bookings SET status = ?, assigned_window_start = NULL, assigned_window_end = NULL, updated_at = datetime('now') WHERE id = ?`
        ).bind(body.status, Number(body.id)).run();
      } else {
        await env.DB.prepare(
          `UPDATE bookings SET status = ?, assigned_window_start = COALESCE(?, assigned_window_start), assigned_window_end = COALESCE(?, assigned_window_end), updated_at = datetime('now') WHERE id = ?`
        ).bind(body.status, body.assigned_window_start ?? null, body.assigned_window_end ?? null, Number(body.id)).run();
      }
    } catch (e) {
      return json({ error: String(e?.message || 'Could not update booking.') }, 500);
    }
  }
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const url = new URL(request.url);
  if (!env?.DB) return json({ ok: true, deleted: 0 });
  try {
    if (url.searchParams.get('cleanup') === 'expired') {
      const cutoff = cutoffDatePKT(3);
      const res = await env.DB.prepare(
        'DELETE FROM bookings WHERE booking_date < ?'
      ).bind(cutoff).run();
      return json({ ok: true, deleted: res?.meta?.changes ?? 0, cutoff });
    }
    const id = Number(url.searchParams.get('id'));
    if (!Number.isFinite(id) || id <= 0) return json({ error: 'Invalid booking id.' }, 400);
    await env.DB.prepare('DELETE FROM bookings WHERE id = ?').bind(id).run();
    return json({ ok: true });
  } catch (e) {
    return json({ error: String(e?.message || 'Delete failed.') }, 500);
  }
}
