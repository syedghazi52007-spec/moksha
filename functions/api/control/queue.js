import { bumpDataVersion, formatDateDMY, formatPKR, getTodayPKT, isAuthed, json, normalizePKPhone, SEED_BOOKINGS, SEED_PACKAGES, SEED_SERVICES, waLink } from '../../_lib/helpers.js';

const TIME_RE = /^(\d{1,2}):(\d{2})$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function isValidCalendarDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}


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

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json();
    const client_name = String(body.client_name || '').trim();
    if (!client_name) return json({ error: 'Client name is required.' }, 400);

    const rawPhone = String(body.client_phone || '').trim();
    const client_phone = rawPhone ? normalizePKPhone(rawPhone) : 'walkin';
    const booking_date = String(body.booking_date || getTodayPKT()).trim();
    if (!isValidCalendarDate(booking_date)) return json({ error: 'Valid booking date (YYYY-MM-DD) is required.' }, 400);

    const source = body.source === 'vip' ? 'vip' : 'walkin';
    const allowedStatuses = ['pending', 'confirmed', 'waiting', 'in_chair'];
    const status = allowedStatuses.includes(body.status) ? body.status : 'waiting';
    const preferred_artist = String(body.preferred_artist || 'Any Senior Artist').trim();
    const custom_note = String(body.custom_note || '').trim().slice(0, 200);

    const packageIds = Array.from(
      new Set((Array.isArray(body.package_ids) ? body.package_ids : []).map(Number).filter(Number.isFinite))
    );
    const serviceIds = Array.from(
      new Set((Array.isArray(body.service_ids) ? body.service_ids : []).map(Number).filter(Number.isFinite))
    );
    if (!packageIds.length && !serviceIds.length) {
      return json({ error: 'Select at least 1 package or service.' }, 400);
    }

    const start = body.assigned_window_start ? String(body.assigned_window_start).trim() : null;
    const end = body.assigned_window_end ? String(body.assigned_window_end).trim() : null;
    const resolveAction = body.resolve_action || '';

    if ((start || end)) {
      const sm = toMinutes(start);
      const em = toMinutes(end);
      if (sm === null || em === null || em <= sm) {
        return json({ error: 'Invalid time slot. End time must be after start time.' }, 400);
      }
    }

    let pkgList = SEED_PACKAGES;
    let svcList = SEED_SERVICES;
    if (env?.DB) {
      try {
        const [pRes, sRes] = await Promise.all([
          env.DB.prepare('SELECT * FROM packages WHERE active = 1').all(),
          env.DB.prepare('SELECT * FROM services WHERE active = 1').all(),
        ]);
        if (pRes.results?.length) pkgList = pRes.results;
        if (sRes.results?.length) svcList = sRes.results;
      } catch {}
    }

    const pickedPkgs = pkgList.filter((p) => packageIds.includes(Number(p.id)));
    const pickedSvcs = svcList.filter((s) => serviceIds.includes(Number(s.id)));
    if (!pickedPkgs.length && !pickedSvcs.length) {
      return json({ error: 'Selected package/service not found.' }, 404);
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
      noteParts.push(pickedPkgs.length === 1 ? `PACKAGE: ${pkgText}` : `PACKAGES (${pickedPkgs.length}): ${pkgText}`);
    }
    if (pickedSvcs.length) noteParts.push(`SERVICES: ${pickedSvcs.map((s) => s.name).join(', ')}`);
    if (custom_note) noteParts.push(`NOTE: ${custom_note}`);
    const notes = noteParts.join(' | ');
    const primaryPackageId = pickedPkgs.length ? Number(pickedPkgs[0].id) : null;

    if (env?.DB) {
      // Check slot conflict BEFORE inserting walk-in booking
      if (start && end) {
        const sm = toMinutes(start);
        const em = toMinutes(end);
        const sameDay = await env.DB.prepare(
          `SELECT id, token_code, client_name, assigned_window_start, assigned_window_end, status
           FROM bookings
           WHERE booking_date = ?
             AND status NOT IN ('cancelled','expired','no_show')
             AND assigned_window_start IS NOT NULL AND assigned_window_end IS NOT NULL`
        ).bind(booking_date).all();
        const conflicts = (sameDay.results || []).filter((other) => {
          const os = toMinutes(other.assigned_window_start);
          const oe = toMinutes(other.assigned_window_end);
          return os !== null && oe !== null && sm < oe && em > os;
        });
        if (conflicts.length > 0) {
          if (resolveAction === 'unslot_conflicts') {
            const bumpReason = String(body.bump_reason || '').trim().slice(0, 160);
            for (const c of conflicts) {
              if (bumpReason) {
                const cRow = await env.DB.prepare('SELECT notes FROM bookings WHERE id = ?').bind(Number(c.id)).first();
                const nextNotes = cRow?.notes ? `${cRow.notes} | BUMPED: ${bumpReason}` : `BUMPED: ${bumpReason}`;
                await env.DB.prepare(
                  `UPDATE bookings SET assigned_window_start = NULL, assigned_window_end = NULL, status = 'pending', notes = ?, updated_at = datetime('now') WHERE id = ?`
                ).bind(nextNotes, Number(c.id)).run();
              } else {
                await env.DB.prepare(
                  `UPDATE bookings SET assigned_window_start = NULL, assigned_window_end = NULL, status = 'pending', updated_at = datetime('now') WHERE id = ?`
                ).bind(Number(c.id)).run();
              }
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
      let token_code = '';
      let inserted = false;

      for (let attempt = 0; attempt < 5; attempt++) {
        token_code = `${prefix}${String(seq + attempt).padStart(3, '0')}`;
        try {
          await env.DB.prepare(
            `INSERT INTO bookings (token_code, client_phone, client_name, source, booking_date, package_id, preferred_artist, status, assigned_window_start, assigned_window_end, total_duration_min, subtotal_pkr, discount_pkr, total_pkr, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(
            token_code, client_phone, client_name, source, booking_date, primaryPackageId,
            preferred_artist, status, start, end, total_duration_min, subtotal_pkr, discount_pkr, total_pkr, notes
          ).run();
          inserted = true;
          break;
        } catch (err) {
          if (!String(err?.message || '').toLowerCase().includes('unique')) {
            return json({ error: String(err?.message || 'Insert failed.') }, 500);
          }
        }
      }
      if (!inserted) return json({ error: 'Could not assign a unique token. Please retry.' }, 500);

      const origin = new URL(request.url).origin;
      const trackUrl = `${origin}/track?token=${encodeURIComponent(token_code)}`;
      const waUrl = client_phone !== 'walkin'
        ? waLink(`Assalam o Alaikum *${client_name}*!
Your ${source.toUpperCase()} booking at *Moksha by Adeela* is registered.

*TOKEN:* ${token_code}
*Date:* ${formatDateDMY(booking_date)}
${start && end ? `*Time Slot:* ${start} – ${end}
` : ''}*Total:* ${formatPKR(total_pkr)}

*Track Status:*
${trackUrl}`, client_phone)
        : null;

      return json({
        ok: true,
        booking: { token_code, client_name, client_phone, source, booking_date, status, assigned_window_start: start, assigned_window_end: end, total_pkr, notes },
        whatsapp_url: waUrl,
      }, 201);
    }

    return json({ ok: true, booking: { token_code: `MK-${booking_date.replace(/-/g, '')}-099`, client_name, booking_date, total_pkr } }, 201);
  } catch (e) {
    return json({ error: String(e?.message || 'Could not create walk-in booking.') }, 500);
  }
}

export async function onRequestPatch({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const body = await request.json();
  const id = Number(body.id);
  if (!Number.isFinite(id) || id <= 0) return json({ error: 'Invalid booking id.' }, 400);

  const start = body.assigned_window_start ? String(body.assigned_window_start).trim() : null;
  const end = body.assigned_window_end ? String(body.assigned_window_end).trim() : null;
  const clearSlot = Boolean(body.clear_slot);
  const resolveAction = body.resolve_action || '';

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
        await bumpDataVersion(env);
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
            const bumpReason = String(body.bump_reason || '').trim().slice(0, 160);
            for (const c of conflicts) {
              if (bumpReason) {
                const cRow = await env.DB.prepare('SELECT notes FROM bookings WHERE id = ?').bind(Number(c.id)).first();
                const nextNotes = cRow?.notes ? `${cRow.notes} | BUMPED: ${bumpReason}` : `BUMPED: ${bumpReason}`;
                await env.DB.prepare(
                  `UPDATE bookings SET assigned_window_start = NULL, assigned_window_end = NULL, status = 'pending', notes = ?, updated_at = datetime('now') WHERE id = ?`
                ).bind(nextNotes, Number(c.id)).run();
              } else {
                await env.DB.prepare(
                  `UPDATE bookings SET assigned_window_start = NULL, assigned_window_end = NULL, status = 'pending', updated_at = datetime('now') WHERE id = ?`
                ).bind(Number(c.id)).run();
              }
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
  await bumpDataVersion(env);
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const url = new URL(request.url);
  if (!env?.DB) await bumpDataVersion(env);
      return json({ ok: true, deleted: 0 });
  try {
    if (url.searchParams.get('cleanup') === 'expired') {
      const cutoff = cutoffDatePKT(3);
      const res = await env.DB.prepare(
        'DELETE FROM bookings WHERE booking_date < ?'
      ).bind(cutoff).run();
      await bumpDataVersion(env);
      return json({ ok: true, deleted: res?.meta?.changes ?? 0, cutoff });
    }
    const id = Number(url.searchParams.get('id'));
    if (!Number.isFinite(id) || id <= 0) return json({ error: 'Invalid booking id.' }, 400);
    await env.DB.prepare('DELETE FROM bookings WHERE id = ?').bind(id).run();
    await bumpDataVersion(env);
  return json({ ok: true });
  } catch (e) {
    return json({ error: String(e?.message || 'Delete failed.') }, 500);
  }
}
