import { json, SEED_BOOKINGS } from '../../_lib/helpers.js';

function fmt12(hhmm) {
  const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return hhmm || '';
  const h24 = Number(m[1]);
  const min = m[2];
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${min} ${suffix}`;
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const token = (url.searchParams.get('token') || '').trim().toUpperCase();
  if (!token) return json({ found: false }, 400);

  let all = SEED_BOOKINGS;
  if (env?.DB) {
    try {
      const res = await env.DB.prepare('SELECT * FROM bookings ORDER BY id ASC').all();
      if (res.results?.length) all = res.results;
    } catch {}
  }

  const match = all.find((b) => String(b.token_code).toUpperCase() === token);
  if (!match) return json({ found: false });

  const active = all.filter(
    (b) => b.booking_date === match.booking_date && ['pending', 'confirmed', 'waiting', 'in_chair'].includes(b.status)
  );
  const idx = active.findIndex((b) => b.id === match.id);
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
