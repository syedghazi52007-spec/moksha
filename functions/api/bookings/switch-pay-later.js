import { bumpDataVersion, formatDateDMY, formatPKR, json, waLink } from '../../_lib/helpers.js';
import { checkRateLimit, sanitizeText } from '../../_lib/security.js';
import { ensurePaymentTables } from '../../_lib/safepay.js';

export async function onRequestPost({ request, env }) {
  try {
    const limited = await checkRateLimit(env, request, 'switch_pay_later', 20, 600);
    if (limited) return limited;

    if (!env?.DB) {
      return json({ error: 'Database unavailable.' }, 503);
    }

    await ensurePaymentTables(env);
    const body = await request.json().catch(() => ({}));
    const tokenCode = sanitizeText(body.token_code || '', 40).toUpperCase();
    if (!tokenCode) {
      return json({ error: 'Missing booking reference.' }, 400);
    }

    const booking = await env.DB.prepare('SELECT * FROM bookings WHERE token_code = ? LIMIT 1')
      .bind(tokenCode)
      .first();

    if (!booking) {
      return json({ error: 'Booking not found.' }, 404);
    }

    if (String(booking.payment_status || '') === 'paid') {
      return json({ ok: true, already_paid: true, booking });
    }

    if (booking.status === 'awaiting_payment' || booking.payment_status === 'awaiting_payment') {
      await env.DB.prepare(
        `UPDATE bookings
         SET status = 'pending',
             payment_status = 'pending',
             payment_method = 'counter',
             updated_at = datetime('now')
         WHERE id = ?`
      ).bind(booking.id).run();
      await bumpDataVersion(env);
    }

    const updated = {
      ...booking,
      status: booking.status === 'awaiting_payment' ? 'pending' : booking.status,
      payment_status: 'pending',
      payment_method: 'counter',
    };

    const origin = new URL(request.url).origin;
    const trackUrl = `${origin}/track?token=${encodeURIComponent(tokenCode)}`;
    const waText = [
      'Assalam o Alaikum *Moksha by Adeela*!',
      'I have submitted a booking request (Pay at Salon):',
      '',
      `*TOKEN:* ${tokenCode}`,
      `*Name:* ${updated.client_name}`,
      `*Date:* ${formatDateDMY(updated.booking_date)}`,
      `*Total:* ${formatPKR(updated.total_pkr)}`,
      '*Payment:* Pending (Pay at Counter)',
      '',
      '*Track Live Status:*',
      trackUrl,
    ].join('\n');

    return json({
      ok: true,
      booking: updated,
      whatsapp_url: waLink(waText),
    });
  } catch {
    return json({ error: 'Could not switch payment option. Please try again.' }, 500);
  }
}
