import { formatPKR, getTodayPKT, isTuesdayPKT, json, normalizePKPhone, SEED_BOOKINGS, SEED_PACKAGES, SEED_SERVICES, waLink } from '../_lib/helpers.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function daysBetweenPKT(fromDate, toDate) {
  const a = new Date(`${fromDate}T00:00:00+05:00`).getTime();
  const b = new Date(`${toDate}T00:00:00+05:00`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const client_name = String(body.client_name || '').trim();
    const client_phone = normalizePKPhone(body.client_phone);
    const booking_date = String(body.booking_date || '').trim();
    const preferred_artist = String(body.preferred_artist || 'Any Senior Artist').trim();
    const packageId = body.package_id ? Number(body.package_id) : null;
    const serviceIds = Array.isArray(body.service_ids) ? body.service_ids.map(Number).filter(Number.isFinite) : [];

    if (!client_name || client_phone.length < 10 || !DATE_RE.test(booking_date)) {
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

    let subtotal_pkr = 0;
    let discount_pkr = 0;
    let total_pkr = 0;
    let total_duration_min = 60;
    let notes = '';
    let savedPackageId = null;

    if (packageId) {
      let pkgList = SEED_PACKAGES;
      if (env?.DB) {
        try {
          const res = await env.DB.prepare('SELECT * FROM packages WHERE active = 1').all();
          if (res.results?.length) pkgList = res.results;
        } catch {}
      }
      const pkg = pkgList.find((p) => Number(p.id) === packageId);
      if (!pkg) return json({ error: 'Selected package not found.' }, 404);

      const leadNeeded = Math.max(0, Number(pkg.min_lead_days || 0));
      const daysAhead = daysBetweenPKT(todayPKT, booking_date);
      if (daysAhead < leadNeeded) {
        return json({ error: `This package requires booking at least ${leadNeeded} day(s) in advance.` }, 400);
      }

      savedPackageId = Number(pkg.id);
      subtotal_pkr = Number(pkg.base_price_pkr);
      discount_pkr = 0;
      total_pkr = subtotal_pkr;
      total_duration_min = Math.max(120, Number(pkg.days_count || 1) * 120);
      notes = `PACKAGE: ${pkg.name} (${pkg.days_count}d) | ${pkg.summary}`;
    } else {
      if (!serviceIds.length) {
        return json({ error: 'Please select a package or at least 1 service.' }, 400);
      }
      let catalog = SEED_SERVICES;
      if (env?.DB) {
        try {
          const res = await env.DB.prepare('SELECT * FROM services WHERE active = 1').all();
          if (res.results?.length) catalog = res.results;
        } catch {}
      }
      const picked = catalog.filter((s) => serviceIds.includes(Number(s.id)));
      if (!picked.length) return json({ error: 'Selected services not found.' }, 400);

      subtotal_pkr = picked.reduce((a, b) => a + Number(b.price_pkr), 0);
      total_duration_min = picked.reduce((a, b) => a + Number(b.duration_min), 0);
      discount_pkr = picked.length >= 3 ? Math.round(subtotal_pkr * 0.1) : 0;
      total_pkr = subtotal_pkr - discount_pkr;
      notes = picked.map((s) => s.name).join(', ');
    }

    let token_code = '';
    if (env?.DB) {
      let inserted = false;
      const baseDate = booking_date.replace(/-/g, '');
      const countRow = await env.DB.prepare('SELECT COUNT(*) as cnt FROM bookings WHERE booking_date = ?').bind(booking_date).first();
      let seq = Number(countRow?.cnt || 0) + 1;

      for (let attempt = 0; attempt < 5; attempt++) {
        token_code = `MK-${baseDate}-${String(seq + attempt).padStart(3, '0')}`;
        try {
          await env.DB.prepare(
            `INSERT INTO bookings (token_code, client_phone, client_name, source, booking_date, package_id, preferred_artist, status, total_duration_min, subtotal_pkr, discount_pkr, total_pkr, notes)
             VALUES (?, ?, ?, 'online', ?, ?, ?, 'pending', ?, ?, ?, ?, ?)`
          ).bind(token_code, client_phone, client_name, booking_date, savedPackageId, preferred_artist, total_duration_min, subtotal_pkr, discount_pkr, total_pkr, notes).run();
          inserted = true;
          break;
        } catch (err) {
          if (!String(err?.message || '').toLowerCase().includes('unique')) break;
        }
      }
      if (!inserted) {
        return json({ error: 'Could not save booking right now. Please try again.' }, 500);
      }
    } else {
      const sameDayCount = SEED_BOOKINGS.filter((b) => b.booking_date === booking_date).length;
      token_code = `MK-${booking_date.replace(/-/g, '')}-${String(sameDayCount + 1).padStart(3, '0')}`;
    }

    const whatsapp_url = waLink(
      `Assalam o Alaikum Moksha by Adeela!\nToken: ${token_code}\nName: ${client_name}\nDate: ${booking_date}\nArtist: ${preferred_artist}\n${savedPackageId ? notes : 'Services: ' + notes}\nTotal: ${formatPKR(total_pkr)}${discount_pkr ? ' (10% bundle off applied)' : ''}`
    );

    return json({
      booking: { id: Date.now(), token_code, client_name, client_phone, booking_date, package_id: savedPackageId, preferred_artist, status: 'pending', total_duration_min, subtotal_pkr, discount_pkr, total_pkr, notes },
      whatsapp_url,
    }, 201);
  } catch {
    return json({ error: 'Unable to submit booking.' }, 500);
  }
}
