import { bumpDataVersion, formatDateDMY, getTodayPKT, isAuthed, json } from '../../_lib/helpers.js';

function isValidCalendarDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function listDatesInclusive(fromStr, toStr) {
  const out = [];
  let cur = new Date(`${fromStr}T00:00:00Z`).getTime();
  const end = new Date(`${toStr}T00:00:00Z`).getTime();
  let guard = 0;
  while (cur <= end && guard < 14) {
    out.push(new Date(cur).toISOString().slice(0, 10));
    cur += 86400000;
    guard++;
  }
  return out;
}

function isMultiDayBridal(booking) {
  const n = String(booking.notes || '').toLowerCase();
  return Boolean(
    booking.package_id && (n.includes('bridal') || n.includes('3d') || n.includes('2d') || n.includes('day 2') || n.includes('day 3'))
  );
}

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const todayPKT = getTodayPKT();
  if (!env?.DB) return json({ closures: [], affected_bookings: [], banner: '' });

  try {
    const [hRes, sRow] = await Promise.all([
      env.DB.prepare('SELECT id, date, reason FROM holidays WHERE date >= ? ORDER BY date ASC').bind(todayPKT).all(),
      env.DB.prepare("SELECT value FROM settings WHERE key = 'closure_banner'").first(),
    ]);
    const closures = hRes.results || [];
    let affected = [];
    if (closures.length) {
      const dates = closures.map((c) => c.date);
      const placeholders = dates.map(() => '?').join(',');
      const bRes = await env.DB.prepare(
        `SELECT * FROM bookings WHERE booking_date IN (${placeholders}) AND status NOT IN ('cancelled','expired','no_show','completed') ORDER BY booking_date ASC, assigned_window_start ASC`
      ).bind(...dates).all();
      affected = (bRes.results || []).map((b) => ({
        ...b,
        is_multi_day_bridal: isMultiDayBridal(b),
      }));
    }
    return json({ closures, affected_bookings: affected, banner: sRow?.value || '' });
  } catch (e) {
    return json({ error: String(e?.message || 'Could not load closures.') }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);
  try {
    const body = await request.json();

    // Action: Reschedule a single affected booking to a new date (keeps original token_code!)
    if (body.action === 'reschedule_booking') {
      const id = Number(body.id);
      const newDate = String(body.new_date || '').trim();
      const reason = String(body.reason || 'Emergency reschedule').trim().slice(0, 160);
      if (!Number.isFinite(id) || !isValidCalendarDate(newDate)) {
        return json({ error: 'Valid booking ID and target date are required.' }, 400);
      }
      if (newDate < getTodayPKT()) {
        return json({ error: 'Cannot reschedule to a past date.' }, 400);
      }
      const existing = await env.DB.prepare('SELECT * FROM bookings WHERE id = ? LIMIT 1').bind(id).first();
      if (!existing) return json({ error: 'Booking not found.' }, 404);
      const hol = await env.DB.prepare('SELECT reason FROM holidays WHERE date = ?').bind(newDate).first();
      if (hol) return json({ error: `Target date ${formatDateDMY(newDate)} is also closed (${hol.reason || 'Holiday'}).` }, 400);

      const logTag = `RESCHEDULED from ${formatDateDMY(existing.booking_date)} (${reason})`;
      const nextNotes = existing.notes ? `${existing.notes} | ${logTag}` : logTag;
      await env.DB.prepare(
        `UPDATE bookings
         SET booking_date = ?, assigned_window_start = NULL, assigned_window_end = NULL, status = 'pending', notes = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).bind(newDate, nextNotes, id).run();
      await bumpDataVersion(env);
      return json({ ok: true, token_code: existing.token_code, new_date: newDate });
    }

    // Default Action: Close 1 day or multi-day range
    const fromDate = String(body.from_date || '').trim();
    const toDate = String(body.to_date || fromDate).trim();
    const reason = String(body.reason || 'Emergency studio closure').trim().slice(0, 180);
    const todayPKT = getTodayPKT();

    if (!isValidCalendarDate(fromDate) || !isValidCalendarDate(toDate)) {
      return json({ error: 'Valid From and To dates are required.' }, 400);
    }
    if (fromDate < todayPKT) {
      return json({ error: 'Cannot close a date in the past.' }, 400);
    }
    if (toDate < fromDate) {
      return json({ error: 'To Date must be on or after From Date.' }, 400);
    }

    const dates = listDatesInclusive(fromDate, toDate);
    for (const d of dates) {
      await env.DB.prepare(
        'INSERT INTO holidays (date, reason) VALUES (?, ?) ON CONFLICT(date) DO UPDATE SET reason = excluded.reason'
      ).bind(d, reason).run();
    }

    const bannerText = String(body.banner_text || '').trim() ||
      (dates.length === 1
        ? `Studio closed on ${formatDateDMY(dates[0])} — ${reason}. Online bookings for this date are paused.`
        : `Studio closed from ${formatDateDMY(dates[0])} to ${formatDateDMY(dates[dates.length - 1])} — ${reason}. Affected clients will be contacted shortly.`);

    await env.DB.prepare(
      "INSERT INTO settings (key, value, updated_at) VALUES ('closure_banner', ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')"
    ).bind(bannerText).run();

    await bumpDataVersion(env);

    const placeholders = dates.map(() => '?').join(',');
    const bRes = await env.DB.prepare(
      `SELECT * FROM bookings WHERE booking_date IN (${placeholders}) AND status NOT IN ('cancelled','expired','no_show','completed') ORDER BY booking_date ASC, assigned_window_start ASC`
    ).bind(...dates).all();
    const affected = (bRes.results || []).map((b) => ({
      ...b,
      is_multi_day_bridal: isMultiDayBridal(b),
    }));

    return json({ ok: true, closed_dates: dates, affected_bookings: affected, banner: bannerText });
  } catch (e) {
    return json({ error: String(e?.message || 'Could not save closure.') }, 500);
  }
}

export async function onRequestDelete({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);
  const url = new URL(request.url);
  try {
    const date = url.searchParams.get('date');
    if (date) {
      await env.DB.prepare('DELETE FROM holidays WHERE date = ?').bind(date).run();
    } else if (url.searchParams.get('clear_all') === '1') {
      await env.DB.prepare('DELETE FROM holidays WHERE date >= ?').bind(getTodayPKT()).run();
    }
    const rem = await env.DB.prepare('SELECT COUNT(*) as cnt FROM holidays WHERE date >= ?').bind(getTodayPKT()).first();
    if (!rem || Number(rem.cnt) === 0) {
      await env.DB.prepare("DELETE FROM settings WHERE key = 'closure_banner'").run();
    }
    await bumpDataVersion(env);
    return json({ ok: true });
  } catch (e) {
    return json({ error: String(e?.message || 'Could not reopen date.') }, 500);
  }
}
