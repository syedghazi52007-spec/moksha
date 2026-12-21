import { getTodayPKT, isAuthed, json, SEED_BOOKINGS } from '../../_lib/helpers.js';

const TIME_RE = /^(\d{1,2}):(\d{2})$/;

function toMinutes(hhmm) {
  const m = String(hhmm || '').trim().match(TIME_RE);
  if (!m) return null;
  const h = Number(m[1]);
  const mn = Number(m[2]);
  if (h < 0 || h > 23 || mn < 0 || mn > 59) return null;
  return h * 60 + mn;
}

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
      await env.DB.prepare(
        "DELETE FROM bookings WHERE booking_date < ? AND status IN ('completed','cancelled','expired','no_show')"
      ).bind(cutoff).run();
    } catch {}
    try {
      const res = await env.DB.prepare('SELECT * FROM bookings ORDER BY created_at DESC, id DESC LIMIT 150').all();
      return json({ bookings: res.results || [], cutoff_date: cutoffDatePKT(3), server_time: Date.now() });
    } catch {}
  }
  return json({ bookings: SEED_BOOKINGS, cutoff_date: cutoffDatePKT(3), server_time: Date.now() });
}

export async function onRequestPatch({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const body = await request.json();
  const id = Number(body.id);
  if (!Number.isFinite(id) || id <= 0) return json({ error: 'Invalid booking id.' }, 400);

  const start = body.assigned_window_start ? String(body.assigned_window_start).trim() : null;
  const end = body.assigned_window_end ? String(body.assigned_window_end).trim() : null;
  const clearSlot = Boolean(body.clear_slot);
  const resolveAction = body.resolve_action || ''; // 'unslot_conflicts' | 'force_overlap'

  if (!clearSlot && (start || end)) {
    const sm = toMinutes(start);
    const em = toMinutes(end);
    if (sm === null || em === null || em <= sm) {
      return json({ error: 'Invalid time range. End time must be after start time.' }, 400);
    }
  }

  if (env?.DB) {
    try {
      const current = await env.DB.prepare('SELECT * FROM bookings WHERE id = ? LIMIT 1').bind(id).first();
      if (!current) return json({ error: 'Booking not found.' }, 404);

      if (clearSlot) {
        await env.DB.prepare(
          `UPDATE bookings SET status = ?, assigned_window_start = NULL, assigned_window_end = NULL, updated_at = datetime('now') WHERE id = ?`
        ).bind(body.status || 'pending', id).run();
        return json({ ok: true });
      }

      const nextStatus = body.status || current.status;
      const checkSlot = start && end && !['cancelled', 'expired', 'no_show'].includes(nextStatus);

      if (checkSlot) {
        const sm = toMinutes(start);
        const em = toMinutes(end);
        const sameDay = await env.DB.prepare(
          `SELECT id, token_code, client_name, assigned_window_start, assigned_window_end, status
           FROM bookings
           WHERE booking_date = ? AND id != ?
             AND status NOT IN ('cancelled','expired','no_show')
             AND assigned_window_start IS NOT NULL AND assigned_window_end IS NOT NULL`
        ).bind(current.booking_date, id).all();

        const conflicts = (sameDay.results || []).filter((other) => {
          const os = toMinutes(other.assigned_window_start);
          const oe = toMinutes(other.assigned_window_end);
          return os !== null && oe !== null && sm < oe && em > os;
        });

        if (conflicts.length > 0 && resolveAction !== 'force_overlap') {
          if (resolveAction === 'unslot_conflicts') {
            for (const c of conflicts) {
              await env.DB.prepare(
                `UPDATE bookings SET assigned_window_start = NULL, assigned_window_end = NULL, status = 'pending', updated_at = datetime('now') WHERE id = ?`
              ).bind(Number(c.id)).run();
            }
          } else {
            return json({
              error: `Time slot conflicts with ${conflicts.map((c) => c.token_code).join(', ')}.`,
              code: 'SLOT_CONFLICT',
              conflicts,
            }, 409);
          }
        }
      }

      await env.DB.prepare(
        `UPDATE bookings
         SET status = ?,
             assigned_window_start = COALESCE(?, assigned_window_start),
             assigned_window_end = COALESCE(?, assigned_window_end),
             updated_at = datetime('now')
         WHERE id = ?`
      ).bind(nextStatus, start, end, id).run();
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
