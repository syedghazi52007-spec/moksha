import { formatDateDMY, getTodayPKT } from '../_lib/helpers.js';

export async function onRequestGet({ env }) {
  const todayPKT = getTodayPKT();
  let version = '0';
  let open_time = '11:00';
  let close_time = '19:30';
  let closed_weekday = 2;
  let closure_banner = '';
  let closures = [];

  if (env?.DB) {
    try {
      const [sRes, hRes] = await Promise.all([
        env.DB.prepare(
          "SELECT key, value FROM settings WHERE key IN ('data_version','open_time','close_time','closed_weekday','closure_banner')"
        ).all(),
        env.DB.prepare(
          'SELECT date, reason FROM holidays WHERE date >= ? ORDER BY date ASC LIMIT 30'
        ).bind(todayPKT).all(),
      ]);
      for (const r of sRes.results || []) {
        if (r.key === 'data_version' && r.value) version = String(r.value);
        if (r.key === 'open_time' && r.value) open_time = r.value;
        if (r.key === 'close_time' && r.value) close_time = r.value;
        if (r.key === 'closed_weekday' && r.value !== '') closed_weekday = Number(r.value);
        if (r.key === 'closure_banner' && r.value) closure_banner = r.value;
      }
      closures = (hRes.results || []).map((c) => ({
        date: c.date,
        date_dmy: formatDateDMY(c.date),
        reason: c.reason || 'Temporary Studio Closure',
      }));
    } catch {}
  }

  const todayClosure = closures.find((c) => c.date === todayPKT) || null;
  let banner = closure_banner;
  if (!banner && closures.length > 0) {
    const first = closures[0];
    const last = closures[closures.length - 1];
    banner =
      closures.length === 1
        ? `Studio closed on ${first.date_dmy} — ${first.reason}. Online bookings for this date are paused.`
        : `Studio closed from ${first.date_dmy} to ${last.date_dmy} — ${first.reason}. Affected clients will be contacted shortly.`;
  }

  return new Response(
    JSON.stringify({
      version,
      today: todayPKT,
      open_time,
      close_time,
      closed_weekday,
      today_closed: Boolean(todayClosure),
      today_closure_reason: todayClosure ? todayClosure.reason : null,
      banner: closures.length > 0 ? banner : '',
      closures,
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3, stale-while-revalidate=5',
      },
    }
  );
}
