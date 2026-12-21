import { checkRateLimit } from '../../_lib/security.js';
import { getTodayPKT, json, SEED_BOOKINGS } from '../../_lib/helpers.js';

function fmt12(hhmm) {
  const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return hhmm || '';
  const h24 = Number(m[1]);
  const min = m[2];
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${min} ${suffix}`;
}

function cutoffDatePKT(daysAgo = 3) {
  const today = getTodayPKT();
  const ms = new Date(`${today}T00:00:00+05:00`).getTime() - daysAgo * 86400000;
  return new Date(ms + 5 * 3600000).toISOString().slice(0, 10);
}

export async function onRequestGet({ request, env }) {
  const limited = await checkRateLimit(env, request, 'track_ip', 30, 60);
  if (limited) return limited;
  const url = new URL(request.url);
  const token = (url.searchParams.get('token') || '').trim().toUpperCase();
  if (!token) return json({ found: false }, 400);

  let match = null;
  let sameDayActive = [];

  if (env?.DB) {
    try {
      // Indexed single-row lookup for ultra-low D1 read cost
      match = await env.DB.prepare('SELECT * FROM bookings WHERE token_code = ? LIMIT 1').bind(token).first();
      if (match) {
        if (match.booking_date < cutoffDatePKT(3)) {
          return json({ found: false, expired: true });
        }
        const dayRes = await env.DB.prepare(
          "SELECT id, status FROM bookings WHERE booking_date = ? AND status IN ('pending','confirmed','waiting','in_chair') ORDER BY id ASC"
        ).bind(match.booking_date).all();
        sameDayActive = dayRes.results || [];
      }
    } catch {}
  }

  if (!match && !env?.DB) {
    match = SEED_BOOKINGS.find((b) => String(b.token_code).toUpperCase() === token) || null;
    if (match) {
      sameDayActive = SEED_BOOKINGS.filter(
        (b) => b.booking_date === match.booking_date && ['pending', 'confirmed', 'waiting', 'in_chair'].includes(b.status)
      );
    }
  }

  if (!match) return json({ found: false });

  const idx = sameDayActive.findIndex((b) => b.id === match.id);
  const pos = idx >= 0 ? idx + 1 : 1;
  const ahead = Math.max(0, pos - 1);
  const est_wait =
    match.status === 'in_chair'
      ? 'In Chair'
      : match.status === 'completed'
        ? 'Done'
        : ahead === 0
          ? 'Next Up'
          : `~${ahead * 45} min`;
  const window_label =
    match.assigned_window_start && match.assigned_window_end
      ? `${fmt12(match.assigned_window_start)} – ${fmt12(match.assigned_window_end)}`
      : 'Pending salon time slot';

  return json({ found: true, booking: match, position: pos, ahead, est_wait, window_label });
}
