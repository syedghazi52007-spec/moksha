import { getTodayPKT, isTuesdayPKT, json, SEED_BOOKINGS } from '../_lib/helpers.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const date = url.searchParams.get('date') || getTodayPKT();
  const closed = isTuesdayPKT(date);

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
    reason: closed ? 'Closed on Tuesdays — please choose Wed–Mon.' : null,
    hours: '11:00 AM – 7:30 PM',
    active_bookings: active.length,
    booked_pct: bookedPct,
    open_pct: 100 - bookedPct,
  });
}
