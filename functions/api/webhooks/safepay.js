import { bumpDataVersion, json } from '../../_lib/helpers.js';
import { ensurePaymentTables, verifySafepaySignature } from '../../_lib/safepay.js';

export async function onRequestPost({ request, env }) {
  try {
    await ensurePaymentTables(env);

    const rawBody = await request.text();
    const sigHeader = request.headers.get('X-SFPY-SIGNATURE') || request.headers.get('x-sfpy-signature') || '';
    const tsHeader = request.headers.get('X-SFPY-TIMESTAMP') || request.headers.get('x-sfpy-timestamp') || '';
    const eventId = (request.headers.get('X-SFPY-EVENT-ID') || request.headers.get('x-sfpy-event-id') || '').trim();
    const secret = String(env?.SAFEPAY_WEBHOOK_SECRET || env?.SAFEPAY_SECRET_KEY || '').trim();

    // STRICT cryptographic signature check — reject forged/tampered requests immediately!
    const valid = await verifySafepaySignature({
      rawBody,
      signatureHeader: sigHeader,
      timestampHeader: tsHeader,
      secret,
    });
    if (!valid) {
      return json({ error: 'Invalid webhook signature.' }, 401);
    }

    let payload = {};
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return json({ error: 'Invalid JSON body.' }, 400);
    }

    const dedupeId = eventId || String(payload?.identifier || payload?.data?.tracker || '').trim();
    if (dedupeId) {
      const seen = await env.DB.prepare('SELECT event_id FROM webhook_events WHERE event_id = ? LIMIT 1')
        .bind(dedupeId)
        .first();
      if (seen) {
        return json({ ok: true, duplicate: true });
      }
      await env.DB.prepare('INSERT INTO webhook_events (event_id, provider) VALUES (?, ?)')
        .bind(dedupeId, 'safepay')
        .run();
    }

    const eventType = String(
      request.headers.get('X-SFPY-EVENT-TYPE') ||
      payload?.webhook_event_type ||
      payload?.type ||
      payload?.data?.state ||
      ''
    ).toLowerCase();

    const tracker = String(
      payload?.data?.tracker?.token ||
      payload?.data?.tracker ||
      payload?.subject?.payment?.tracker ||
      payload?.tracker ||
      ''
    ).trim();

    const orderId = String(
      payload?.data?.order_id ||
      payload?.subject?.payment?.order_id ||
      payload?.data?.metadata?.order_id ||
      payload?.order_id ||
      ''
    ).trim().toUpperCase();

    const isPaidEvent =
      eventType.includes('completed') ||
      eventType.includes('succeeded') ||
      eventType.includes('paid') ||
      eventType.includes('tracker_ended') ||
      eventType.includes('payment.done');

    if (isPaidEvent && (tracker || orderId)) {
      let booking = null;
      if (tracker) {
        booking = await env.DB.prepare('SELECT * FROM bookings WHERE safepay_tracker = ? LIMIT 1')
          .bind(tracker)
          .first();
      }
      if (!booking && orderId) {
        booking = await env.DB.prepare('SELECT * FROM bookings WHERE token_code = ? LIMIT 1')
          .bind(orderId)
          .first();
      }

      if (booking) {
        const txnId = dedupeId || tracker || `sp_${Date.now()}`;
        const paidAmt = Number(booking.total_pkr || 0);
        await env.DB.prepare(
          `UPDATE bookings
           SET payment_status = 'paid',
               paid_amount = ?,
               payment_method = 'safepay',
               gateway_txn_id = ?,
               paid_at = datetime('now'),
               status = CASE WHEN status IN ('pending', 'awaiting_payment') THEN 'confirmed' ELSE status END,
               updated_at = datetime('now')
           WHERE id = ?`
        ).bind(paidAmt, txnId, booking.id).run();
        await bumpDataVersion(env);
      }
    }

    return json({ ok: true });
  } catch {
    return json({ error: 'Webhook processing error.' }, 500);
  }
}
