import { getTodayPKT, isTuesdayPKT, json, SEED_BOOKINGS } from '../_lib/helpers.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^(\d{1,2}):(\d{2})$/;

function toMinutes(hhmm) {
  const m = String(hhmm || '').trim().match(TIME_RE);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function fmt12(min) {
  const h24 = Math.floor(min / 60) % 24;
  const m = min % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function toHHMM(min) {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function mergeIntervals(intervals) {
  if (!intervals.length) return [];
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const merged = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr[0] <= prev[1]) {
      prev[1] = Math.max(prev[1], curr[1]);
    } else {
      merged.push(curr);
    }
  }
  return merged;
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const todayPKT = getTodayPKT();
  const date = (url.searchParams.get('date') || todayPKT).trim();

  if (!DATE_RE.test(date)) {
    return json({ error: 'Invalid date format. Use YYYY-MM-DD.' }, 400);
  }

  let closedWeekday = 2; // Default Tuesday
  let openTime = '11:00';
  let closeTime = '19:30';
  let holidayReason = null;

  if (env?.DB) {
    try {
      const sRes = await env.DB.prepare(
        "SELECT key, value FROM settings WHERE key IN ('closed_weekday', 'open_time', 'close_time')"
      ).all();
      for (const row of sRes.results || []) {
        if (row.key === 'closed_weekday' && row.value !== '') closedWeekday = Number(row.value);
        if (row.key === 'open_time' && TIME_RE.test(row.value)) openTime = row.value;
        if (row.key === 'close_time' && TIME_RE.test(row.value)) closeTime = row.value;
      }
    } catch {}
    try {
      const hol = await env.DB.prepare('SELECT reason FROM holidays WHERE date = ?').bind(date).first();
      if (hol) holidayReason = hol.reason || 'Studio Holiday';
    } catch {}
  }

  const openMin = toMinutes(openTime) ?? 660;
  const closeMin = toMinutes(closeTime) ?? 1170;
  const hoursLabel = `${fmt12(openMin)} – ${fmt12(closeMin)}`;

  if (date < todayPKT) {
    return json({
      date,
      timezone: 'Asia/Karachi',
      open: false,
      reason: 'Selected date is in the past. Please choose today or a future date.',
      hours: hoursLabel,
      open_time: openTime,
      close_time: closeTime,
      active_bookings: 0,
      pending_unslotted: 0,
      booked_slots: [],
      free_slots: [],
      booked_pct: 0,
      open_pct: 0,
    });
  }

  const weekday = new Date(`${date}T12:00:00+05:00`).getDay();
  const isWeeklyOff = closedWeekday >= 0 && closedWeekday <= 6 ? weekday === closedWeekday : isTuesdayPKT(date);
  const closed = isWeeklyOff || Boolean(holidayReason);

  let bookings = SEED_BOOKINGS;
  if (env?.DB) {
    try {
      const res = await env.DB.prepare(
        'SELECT booking_date, status, assigned_window_start, assigned_window_end, total_duration_min FROM bookings WHERE booking_date = ?'
      ).bind(date).all();
      bookings = res.results || [];
    } catch {
      bookings = SEED_BOOKINGS;
    }
  }

  const active = bookings.filter(
    (b) => b.booking_date === date && !['cancelled', 'expired', 'no_show'].includes(b.status)
  );

  const rawBooked = [];
  let pendingUnslotted = 0;

  for (const b of active) {
    const s = toMinutes(b.assigned_window_start);
    const e = toMinutes(b.assigned_window_end);
    if (s !== null && e !== null && e > s) {
      const clampedS = Math.max(openMin, s);
      const clampedE = Math.min(closeMin, e);
      if (clampedE > clampedS) rawBooked.push([clampedS, clampedE]);
    } else {
      pendingUnslotted += 1;
    }
  }

  const mergedBooked = mergeIntervals(rawBooked);
  const freeIntervals = [];
  let cursor = openMin;
  for (const [bs, be] of mergedBooked) {
    if (bs > cursor) freeIntervals.push([cursor, bs]);
    cursor = Math.max(cursor, be);
  }
  if (cursor < closeMin) freeIntervals.push([cursor, closeMin]);

  const totalOpenMins = Math.max(1, closeMin - openMin);
  const totalBookedMins = mergedBooked.reduce((sum, [s, e]) => sum + (e - s), 0);
  const slotBookedPct = Math.round((totalBookedMins / totalOpenMins) * 100);
  const fallbackPct = Math.min(85, active.length * 16);
  const bookedPct = mergedBooked.length > 0 ? Math.min(100, slotBookedPct) : fallbackPct;

  return json({
    date,
    timezone: 'Asia/Karachi',
    open: !closed,
    reason: holidayReason
      ? `Studio closed for ${holidayReason}. Please choose another date.`
      : isWeeklyOff
        ? 'Closed on Tuesdays — please choose Wed–Mon.'
        : null,
    hours: hoursLabel,
    open_time: openTime,
    close_time: closeTime,
    active_bookings: active.length,
    pending_unslotted: pendingUnslotted,
    booked_slots: mergedBooked.map(([s, e]) => ({
      start: toHHMM(s),
      end: toHHMM(e),
      label: `${fmt12(s)} – ${fmt12(e)}`,
    })),
    free_slots: freeIntervals.map(([s, e]) => ({
      start: toHHMM(s),
      end: toHHMM(e),
      label: `${fmt12(s)} – ${fmt12(e)}`,
    })),
    booked_pct: bookedPct,
    open_pct: 100 - bookedPct,
  }, 200, { 'Cache-Control': 'public, max-age=5, stale-while-revalidate=5' });
}
