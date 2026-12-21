import { formatPKR, isTuesdayPKT, json, normalizePKPhone, SEED_BOOKINGS, SEED_SERVICES, waLink } from '../_lib/helpers.js';

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const client_name = String(body.client_name || '').trim();
    const client_phone = normalizePKPhone(body.client_phone);
    const booking_date = String(body.booking_date || '').trim();
    const preferred_artist = String(body.preferred_artist || 'Any Senior Artist').trim();
    const serviceIds = Array.isArray(body.service_ids) ? body.service_ids.map(Number) : [];

    if (!client_name || client_phone.length < 10 || !booking_date) {
      return json({ error: 'Name, valid WhatsApp phone, and date are required.' }, 400);
    }
    if (isTuesdayPKT(booking_date)) {
      return json({ error: 'Closed on Tuesdays. Please choose Wed–Mon.' }, 400);
    }
    if (!serviceIds.length) {
      return json({ error: 'Please select at least 1 service.' }, 400);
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

    const subtotal_pkr = picked.reduce((a, b) => a + Number(b.price_pkr), 0);
    const total_duration_min = picked.reduce((a, b) => a + Number(b.duration_min), 0);
    const discount_pkr = picked.length >= 3 ? Math.round(subtotal_pkr * 0.1) : 0;
    const total_pkr = subtotal_pkr - discount_pkr;

    let sameDayCount = SEED_BOOKINGS.filter((b) => b.booking_date === booking_date).length;
    if (env?.DB) {
      try {
        const c = await env.DB.prepare('SELECT COUNT(*) as cnt FROM bookings WHERE booking_date = ?').bind(booking_date).first();
        sameDayCount = Number(c?.cnt || 0);
      } catch {}
    }

    const token_code = `MK-${booking_date.replace(/-/g, '')}-${String(sameDayCount + 1).padStart(3, '0')}`;
    const notes = picked.map((s) => s.name).join(', ');

    if (env?.DB) {
      try {
        await env.DB.prepare(
          `INSERT INTO bookings (token_code, client_phone, client_name, source, booking_date, preferred_artist, status, total_duration_min, subtotal_pkr, discount_pkr, total_pkr, notes)
           VALUES (?, ?, ?, 'online', ?, ?, 'pending', ?, ?, ?, ?, ?)`
        ).bind(token_code, client_phone, client_name, booking_date, preferred_artist, total_duration_min, subtotal_pkr, discount_pkr, total_pkr, notes).run();
      } catch {}
    }

    const whatsapp_url = waLink(
      `Assalam o Alaikum Moksha by Adeela!\nToken: ${token_code}\nName: ${client_name}\nDate: ${booking_date}\nArtist: ${preferred_artist}\nServices: ${notes}\nTotal: ${formatPKR(total_pkr)}${discount_pkr ? ' (10% bundle off applied)' : ''}`
    );

    return json({
      booking: { id: Date.now(), token_code, client_name, client_phone, booking_date, preferred_artist, status: 'pending', total_duration_min, subtotal_pkr, discount_pkr, total_pkr, notes },
      whatsapp_url,
    }, 201);
  } catch {
    return json({ error: 'Unable to submit booking.' }, 500);
  }
}
