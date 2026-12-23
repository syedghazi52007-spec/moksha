import { checkRateLimit } from '../../_lib/security.js';
import { bumpDataVersion, getTodayPKT, json, SEED_BOOKINGS } from '../../_lib/helpers.js';
import { ensurePaymentTables, getSafepayBase } from '../../_lib/safepay.js';

const TIME_RE = /^(\d{1,2}):(\d{2})$/;

function toMin(hhmm) {
  const m = String(hhmm || '').trim().match(TIME_RE);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function fmt12(hhmm) {
  const m = String(hhmm || '').trim().match(TIME_RE);
  if (!m) return hhmm || '';
  const h24 = Number(m[1]);
  const min = m[2];
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${min} ${suffix}`;
}

function fmtCountdown(mins) {
  const safe = Math.max(0, Math.round(mins));
  if (safe <= 1) return 'Starting Now';
  if (safe < 60) return `~${safe} min`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `~${h} hr` : `~${h}h ${m}m`;
}

function getNowPKTMinutes() {
  const pkt = new Date(Date.now() + 5 * 3600000);
  return pkt.getUTCHours() * 60 + pkt.getUTCMinutes();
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
      await ensurePaymentTables(env);
      match = await env.DB.prepare('SELECT * FROM bookings WHERE token_code = ? LIMIT 1').bind(token).first();
      // Authoritative server-to-server fallback check if customer just returned from Safepay
      if (match && String(match.payment_status || '') !== 'paid' && match.safepay_tracker && env?.SAFEPAY_SECRET_KEY) {
        try {
          const base = getSafepayBase(env);
          const vRes = await fetch(`${base}/reporter/api/v1/payments/${encodeURIComponent(match.safepay_tracker)}`, {
            headers: { 'X-SFPY-MERCHANT-SECRET': String(env.SAFEPAY_SECRET_KEY).trim() },
          });
          if (vRes.ok) {
            const vData = await vRes.json().catch(() => ({}));
            const st = String(vData?.data?.tracker?.state || vData?.data?.state || '').toUpperCase();
            if (st === 'TRACKER_ENDED') {
              await env.DB.prepare(
                `UPDATE bookings
                 SET payment_status = 'paid',
                     paid_amount = total_pkr,
                     payment_method = 'safepay',
                     paid_at = datetime('now'),
                     status = CASE WHEN status IN ('pending', 'awaiting_payment') THEN 'confirmed' ELSE status END,
                     updated_at = datetime('now')
                 WHERE id = ?`
              ).bind(match.id).run();
              await bumpDataVersion(env);
              match = { ...match, payment_status: 'paid', paid_amount: match.total_pkr, payment_method: 'safepay', status: (match.status === 'pending' || match.status === 'awaiting_payment') ? 'confirmed' : match.status };
            }
          }
        } catch {}
      }
      if (match) {
        if (match.booking_date < cutoffDatePKT(3)) {
          return json({ found: false, expired: true });
        }
        const dayRes = await env.DB.prepare(
          `SELECT id, status, assigned_window_start, assigned_window_end
           FROM bookings
           WHERE booking_date = ?
             AND status IN ('pending','confirmed','waiting','in_chair')
             AND COALESCE(payment_status, 'pending') != 'awaiting_payment'
           ORDER BY id ASC`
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

  const todayPKT = getTodayPKT();
  const nowMin = getNowPKTMinutes();
  const isToday = match.booking_date === todayPKT;
  const isPastDate = match.booking_date < todayPKT;

  const myStart = toMin(match.assigned_window_start);
  const myEnd = toMin(match.assigned_window_end);
  const hasSlot = myStart !== null && myEnd !== null;

  // Strictly order active slotted tokens by assigned time (NOT token creation id!)
  // Exclude late/passed slots on today so a missed booking never blocks people after them.
  const slottedQueue = sameDayActive
    .filter((b) => {
      const s = toMin(b.assigned_window_start);
      const e = toMin(b.assigned_window_end);
      if (s === null || e === null) return false;
      if (b.id === match.id) return true;
      if (b.status === 'in_chair') return true;
      if (isToday && e < nowMin) return false; // Passed/late slot no longer blocks next guest
      return true;
    })
    .sort((a, b) => {
      const sa = toMin(a.assigned_window_start) ?? 9999;
      const sb = toMin(b.assigned_window_start) ?? 9999;
      if (sa !== sb) return sa - sb;
      return a.id - b.id;
    });

  let pos = 0;
  let ahead = 0;
  let est_wait = 'Pending';

  if (match.status === 'in_chair') {
    pos = 1;
    ahead = 0;
    est_wait = 'In Chair';
  } else if (match.status === 'completed') {
    pos = 0;
    ahead = 0;
    est_wait = 'Done';
  } else if (['cancelled', 'expired', 'no_show'].includes(match.status)) {
    pos = 0;
    ahead = 0;
    est_wait = 'Closed';
  } else if (!hasSlot) {
    // Unslotted / pending request — NEVER show a fake 45-min estimate!
    pos = 0;
    ahead = 0;
    est_wait = 'Pending';
  } else {
    const idx = slottedQueue.findIndex((b) => b.id === match.id);
    pos = idx >= 0 ? idx + 1 : 1;
    ahead = Math.max(0, pos - 1);

    if (isPastDate) {
      est_wait = 'Slot Passed';
    } else if (isToday) {
      if (nowMin > myEnd) {
        est_wait = 'Slot Passed';
      } else if (nowMin >= myStart && nowMin <= myEnd) {
        est_wait = 'Your Turn Now';
      } else {
        est_wait = fmtCountdown(myStart - nowMin);
      }
    } else {
      est_wait = fmt12(match.assigned_window_start);
    }
  }

  const window_label = hasSlot
    ? `${fmt12(match.assigned_window_start)} – ${fmt12(match.assigned_window_end)}`
    : 'Pending salon time slot';

  return json({
    found: true,
    booking: match,
    position: pos,
    ahead,
    est_wait,
    window_label,
    has_slot: hasSlot,
  });
}
