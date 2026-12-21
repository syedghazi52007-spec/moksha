import { getTodayPKT, isTuesdayPKT, json, SEED_BOOKINGS } from '../_lib/helpers.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const todayPKT = getTodayPKT();
  const date = (url.searchParams.get('date') || todayPKT).trim();

  if (!DATE_RE.test(date)) {
    return json({ error: 'Invalid date format. Use YYYY-MM-DD.' }, 400);
  }
  if (date < todayPKT) {
    return json({
      date,
      timezone: 'Asia/Karachi',
      open: false,
      reason: 'Selected date is in the past. Please choose today or a future date.',
      hours: '11:00 AM – 7:30 PM',
      active_bookings: 0,
      booked_pct: 0,
      open_pct: 0,
    });
  }

  let closedWeekday = 2; // Default Tuesday
  let holidayReason = null;

  if (env?.DB) {
    try {
      const setting = await env.DB.prepare("SELECT value FROM settings WHERE key = 'closed_weekday'").first();
      if (setting && setting.value !== undefined && setting.value !== null && setting.value !== '') {
        closedWeekday = Number(setting.value);
      }
    } catch {}
    try {
      const hol = await env.DB.prepare('SELECT reason FROM holidays WHERE date = ?').bind(date).first();
      if (hol) holidayReason = hol.reason || 'Studio Holiday';
    } catch {}
  }

  const weekday = new Date(`${date}T12:00:00+05:00`).getDay();
  const isWeeklyOff = closedWeekday >= 0 && closedWeekday <= 6 ? weekday === closedWeekday : isTuesdayPKT(date);
  const closed = isWeeklyOff || Boolean(holidayReason);

  let bookings = SEED_BOOKINGS;
  if (env?.DB) {
    try {
      const res = await env.DB.prepare('SELECT booking_date, status FROM bookings WHERE booking_date = ?').bind(date).all();
      bookings = res.results || [];
    } catch {
      bookings = SEED_BOOKINGS;
    }
  }

  const active = bookings.filter((b) => b.booking_date === date && !['cancelled', 'expired', 'no_show'].includes(b.status));
  const bookedPct = Math.min(85, active.length * 16);

  return json({
    date,
    timezone: 'Asia/Karachi',
    open: !closed,
    reason: holidayReason
      ? `Studio closed for ${holidayReason}. Please choose another date.`
      : isWeeklyOff
        ? 'Closed on Tuesdays — please choose Wed–Mon.'
        : null,
    hours: '11:00 AM – 7:30 PM',
    active_bookings: active.length,
    booked_pct: bookedPct,
    open_pct: 100 - bookedPct,
  });
}
