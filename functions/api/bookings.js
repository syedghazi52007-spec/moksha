import { checkRateLimit, checkSpamShield, getIdempotentResult, looksLikeSpam, sanitizeText, saveIdempotentResult } from '../_lib/security.js';
import { ensureCustomerTables, getAuthedCustomer } from '../_lib/customerAuth.js';
import { getSubscriptionState } from '../_lib/subscription.js';
import { ensurePaymentTables } from '../_lib/safepay.js';
import { bumpDataVersion, formatDateDMY, formatPKR, getTodayPKT, isTuesdayPKT, json, normalizePKPhone, SEED_BOOKINGS, SEED_PACKAGES, SEED_SERVICES, waLink } from '../_lib/helpers.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function isValidCalendarDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}


function daysBetweenPKT(fromDate, toDate) {
  const a = new Date(`${fromDate}T00:00:00+05:00`).getTime();
  const b = new Date(`${toDate}T00:00:00+05:00`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export async function onRequestPost({ request, env }) {
  try {
    await ensureCustomerTables(env);
    const subState = await getSubscriptionState(env);
    if (!subState.bookings_allowed) {
      return json(
        {
          error: 'Online booking is temporarily paused while this salon renews its subscription. Please contact the studio on WhatsApp.',
          code: 'SUBSCRIPTION_EXPIRED',
        },
        402
      );
    }

    const authedCustomer = await getAuthedCustomer(request, env);
    if (subState.require_login_to_book && !authedCustomer) {
      return json(
        {
          error: 'Please sign in with your verified email or Google account before requesting a booking token.',
          code: 'LOGIN_REQUIRED',
        },
        401
      );
    }

    const ipLimited = await checkRateLimit(env, request, 'booking_ip', 25, 600);
    if (ipLimited) return ipLimited;

    const body = await request.json();
    const spamHit = checkSpamShield(body);
    if (spamHit) return spamHit;

    const idempotencyKey = sanitizeText(body.idempotency_key || '', 64);
    if (idempotencyKey) {
      const cached = await getIdempotentResult(env, idempotencyKey);
      if (cached) return json({ ...cached, duplicate_click: true }, 200);
    }

    const client_name = sanitizeText(body.client_name || '', 80);
    if (looksLikeSpam(client_name)) {
      return json({ error: 'Please enter a valid name without links or spam text.' }, 400);
    }
    const client_phone = normalizePKPhone(body.client_phone);
    const booking_date = String(body.booking_date || '').trim();
    const preferred_artist = String(body.preferred_artist || 'Any Senior Artist').trim();
    const preferred_slot = String(body.preferred_slot || '').trim().slice(0, 120);

    const rawPkgIds = Array.isArray(body.package_ids)
      ? body.package_ids
      : body.package_id
        ? [body.package_id]
        : [];
    const packageIds = Array.from(new Set(rawPkgIds.map(Number).filter(Number.isFinite)));
    const serviceIds = Array.from(
      new Set((Array.isArray(body.service_ids) ? body.service_ids : []).map(Number).filter(Number.isFinite))
    );

    if (!client_name || client_phone.length < 10 || !isValidCalendarDate(booking_date)) {
      return json({ error: 'Name, valid WhatsApp phone, and valid date are required.' }, 400);
    }

    const todayPKT = getTodayPKT();
    if (booking_date < todayPKT) {
      return json({ error: 'Cannot book a past date. Please choose today or a future date.' }, 400);
    }

    let closedWeekday = 2;
    let holidayReason = null;
    if (env?.DB) {
      try {
        const setting = await env.DB.prepare("SELECT value FROM settings WHERE key = 'closed_weekday'").first();
        if (setting && setting.value !== undefined && setting.value !== null && setting.value !== '') {
          closedWeekday = Number(setting.value);
        }
      } catch {}
      try {
        const hol = await env.DB.prepare('SELECT reason FROM holidays WHERE date = ?').bind(booking_date).first();
        if (hol) holidayReason = hol.reason || 'Studio Holiday';
      } catch {}
    }

    const weekday = new Date(`${booking_date}T12:00:00+05:00`).getDay();
    const isWeeklyOff = closedWeekday >= 0 && closedWeekday <= 6 ? weekday === closedWeekday : isTuesdayPKT(booking_date);
    if (isWeeklyOff) {
      return json({ error: 'Closed on Tuesdays. Please choose Wed–Mon.' }, 400);
    }
    if (holidayReason) {
      return json({ error: `Studio closed for ${holidayReason}. Please choose another date.` }, 400);
    }
    if (!packageIds.length && !serviceIds.length) {
      return json({ error: 'Please select at least 1 package or service.' }, 400);
    }

    let pickedPkgs = [];
    if (packageIds.length) {
      let pkgList = SEED_PACKAGES;
      if (env?.DB) {
        try {
          const res = await env.DB.prepare('SELECT * FROM packages WHERE active = 1').all();
          if (res.results?.length) pkgList = res.results;
        } catch {}
      }
      pickedPkgs = pkgList.filter((p) => packageIds.includes(Number(p.id)));
      if (!pickedPkgs.length) return json({ error: 'Selected package(s) not found.' }, 404);

      const maxLead = Math.max(...pickedPkgs.map((p) => Math.max(0, Number(p.min_lead_days || 0))));
      const daysAhead = daysBetweenPKT(todayPKT, booking_date);
      if (daysAhead < maxLead) {
        return json({ error: `Selected package(s) require booking at least ${maxLead} day(s) in advance.` }, 400);
      }
    }

    let pickedSvcs = [];
    if (serviceIds.length) {
      let catalog = SEED_SERVICES;
      if (env?.DB) {
        try {
          const res = await env.DB.prepare('SELECT * FROM services WHERE active = 1').all();
          if (res.results?.length) catalog = res.results;
        } catch {}
      }
      pickedSvcs = catalog.filter((s) => serviceIds.includes(Number(s.id)));
      if (!pickedSvcs.length && !pickedPkgs.length) {
        return json({ error: 'Selected services not found.' }, 400);
      }
    }

    const pkgSubtotal = pickedPkgs.reduce((a, p) => a + Number(p.base_price_pkr || 0), 0);
    const svcSubtotal = pickedSvcs.reduce((a, s) => a + Number(s.price_pkr || 0), 0);
    const discount_pkr = pickedSvcs.length >= 3 ? Math.round(svcSubtotal * 0.1) : 0;
    const subtotal_pkr = pkgSubtotal + svcSubtotal;
    const total_pkr = subtotal_pkr - discount_pkr;

    const pkgDuration = pickedPkgs.reduce((a, p) => a + Math.max(120, Number(p.days_count || 1) * 120), 0);
    const svcDuration = pickedSvcs.reduce((a, s) => a + Number(s.duration_min || 0), 0);
    const total_duration_min = pkgDuration + svcDuration;

    const noteParts = [];
    if (pickedPkgs.length) {
      const pkgText = pickedPkgs.map((p) => `${p.name} (${p.days_count}d: ${p.summary})`).join('; ');
      noteParts.push(
        pickedPkgs.length === 1 ? `PACKAGE: ${pkgText}` : `PACKAGES (${pickedPkgs.length}): ${pkgText}`
      );
    }
    if (pickedSvcs.length) {
      noteParts.push(`SERVICES: ${pickedSvcs.map((s) => s.name).join(', ')}`);
    }
    if (preferred_slot && preferred_slot !== 'No Preference') {
      noteParts.push(`PREF SLOT: ${preferred_slot}`);
    }
    const notes = noteParts.join(' | ');
    const primaryPackageId = pickedPkgs.length ? Number(pickedPkgs[0].id) : null;

    let token_code = '';
    let merged = false;
    let finalSubtotal = subtotal_pkr;
    let finalDiscount = discount_pkr;
    let finalTotal = total_pkr;
    let finalDuration = total_duration_min;
    let finalNotes = notes;

    const preferredPayMode = body?.preferred_pay_mode === 'online' ? 'online' : 'counter';
    const initialStatus = 'pending';
    const initialPaymentStatus = preferredPayMode === 'online' ? 'awaiting_payment' : 'pending';
    const initialPaymentMethod = preferredPayMode === 'online' ? 'safepay' : 'counter';
    if (env?.DB) {
      await ensurePaymentTables(env);
    }

    if (env?.DB && preferredPayMode === 'counter') {
      // Smart Auto-Merge: Same phone + same name + same date while status is 'pending'
      try {
        const existingPending = await env.DB.prepare(
          `SELECT * FROM bookings
           WHERE client_phone = ? AND LOWER(client_name) = LOWER(?) AND booking_date = ? AND status = 'pending' AND COALESCE(payment_status, 'pending') != 'awaiting_payment'
           ORDER BY id DESC LIMIT 1`
        ).bind(client_phone, client_name, booking_date).first();

        if (existingPending) {
          merged = true;
          token_code = existingPending.token_code;
          finalSubtotal = Number(existingPending.subtotal_pkr || 0) + subtotal_pkr;
          finalDiscount = Number(existingPending.discount_pkr || 0) + discount_pkr;
          finalTotal = Number(existingPending.total_pkr || 0) + total_pkr;
          finalDuration = Number(existingPending.total_duration_min || 0) + total_duration_min;
          const prevNotes = String(existingPending.notes || '').trim();
          finalNotes = prevNotes ? (prevNotes.includes(notes) ? prevNotes : `${prevNotes} | + ${notes}`) : notes;

          await env.DB.prepare(
            `UPDATE bookings
             SET subtotal_pkr = ?, discount_pkr = ?, total_pkr = ?, total_duration_min = ?, notes = ?,
                 customer_email = CASE WHEN ? != '' THEN ? ELSE customer_email END,
                 updated_at = datetime('now')
             WHERE id = ?`
          ).bind(finalSubtotal, finalDiscount, finalTotal, finalDuration, finalNotes, authedCustomer?.email || '', authedCustomer?.email || '', existingPending.id).run();
        }
      } catch {}
    }

    if (env?.DB && !merged) {
      let inserted = false;
      const baseDate = booking_date.replace(/-/g, '');
      const prefix = `MK-${baseDate}-`;
      const existingRes = await env.DB.prepare('SELECT token_code FROM bookings WHERE booking_date = ?').bind(booking_date).all();
      let maxSeq = 0;
      for (const row of existingRes.results || []) {
        const code = String(row.token_code || '');
        if (code.startsWith(prefix)) {
          const num = parseInt(code.slice(prefix.length), 10);
          if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
        }
      }
      let seq = maxSeq + 1;

      for (let attempt = 0; attempt < 5; attempt++) {
        token_code = `MK-${baseDate}-${String(seq + attempt).padStart(3, '0')}`;
        try {
          await env.DB.prepare(
            `INSERT INTO bookings (token_code, client_phone, client_name, customer_email, source, booking_date, package_id, preferred_artist, status, total_duration_min, subtotal_pkr, discount_pkr, total_pkr, notes, payment_status, payment_method)
             VALUES (?, ?, ?, ?, 'online', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(token_code, client_phone, client_name, authedCustomer?.email || '', booking_date, primaryPackageId, preferred_artist, initialStatus, total_duration_min, subtotal_pkr, discount_pkr, total_pkr, notes, initialPaymentStatus, initialPaymentMethod).run();
          inserted = true;
          break;
        } catch (err) {
          if (!String(err?.message || '').toLowerCase().includes('unique')) break;
        }
      }
      if (!inserted) {
        return json({ error: 'Could not save booking right now. Please try again.' }, 500);
      }
    } else if (!env?.DB) {
      const sameDayCount = SEED_BOOKINGS.filter((b) => b.booking_date === booking_date).length;
      token_code = `MK-${booking_date.replace(/-/g, '')}-${String(sameDayCount + 1).padStart(3, '0')}`;
    }

    await bumpDataVersion(env);
    const origin = new URL(request.url).origin;
    const trackUrl = `${origin}/track?token=${encodeURIComponent(token_code)}`;
    const bulletLines = [];
    for (const pkg of pickedPkgs) {
      bulletLines.push(`• *${pkg.name}* (${pkg.days_count}d Package)`);
      const dayParts = String(pkg.summary || '').split('·').map((s) => s.trim()).filter(Boolean);
      for (const dp of dayParts) bulletLines.push(`  - ${dp}`);
    }
    for (const svc of pickedSvcs) {
      bulletLines.push(`• ${svc.name}`);
    }
    const waLines = [
      'Assalam o Alaikum *Moksha by Adeela*!',
      merged ? 'I added more items to my existing booking:' : 'I have submitted a booking request:',
      '',
      `*TOKEN:* ${token_code}`,
      `*Name:* ${client_name}`,
      `*Date:* ${formatDateDMY(booking_date)}`,
      `*Artist:* ${preferred_artist}`,
      preferred_slot && preferred_slot !== 'No Preference' ? `*Preferred Slot:* ${preferred_slot}` : '',
      '',
      '*Booked Items:*',
      ...bulletLines,
      '',
      `*Total:* ${formatPKR(finalTotal)}${finalDiscount ? ' (10% custom bundle off)' : ''}`,
      '',
      '*Track Live Status:*',
      trackUrl,
    ].filter((l, i, a) => !(l === '' && a[i - 1] === ''));
    const whatsapp_url = waLink(waLines.join('\n'));

    const responsePayload = {
      merged,
      booking: {
        id: Date.now(),
        token_code,
        client_name,
        client_phone,
        booking_date,
        package_id: primaryPackageId,
        package_ids: packageIds,
        preferred_artist,
        status: initialStatus,
        payment_status: initialPaymentStatus,
        payment_method: initialPaymentMethod,
        total_duration_min: finalDuration,
        subtotal_pkr: finalSubtotal,
        discount_pkr: finalDiscount,
        total_pkr: finalTotal,
        notes: finalNotes,
      },
      whatsapp_url,
    };
    if (idempotencyKey) await saveIdempotentResult(env, idempotencyKey, responsePayload);
    return json(responsePayload, 201);
  } catch {
    return json({ error: 'Unable to submit booking.' }, 500);
  }
}
