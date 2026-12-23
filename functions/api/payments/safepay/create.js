import { json } from '../../../_lib/helpers.js';
import { checkRateLimit, sanitizeText } from '../../../_lib/security.js';
import { ensurePaymentTables, getSafepayBase, getSafepayMode } from '../../../_lib/safepay.js';

export async function onRequestPost({ request, env }) {
  try {
    const limited = await checkRateLimit(env, request, 'safepay_init', 25, 600);
    if (limited) return limited;

    const apiKey = String(env?.SAFEPAY_API_KEY || '').trim();
    const secretKey = String(env?.SAFEPAY_SECRET_KEY || '').trim();
    if (!apiKey || !secretKey) {
      return json(
        { error: 'Online payment gateway keys are missing in Cloudflare environment variables.' },
        503
      );
    }

    await ensurePaymentTables(env);
    const body = await request.json().catch(() => ({}));
    const tokenCode = sanitizeText(body.token_code || '', 40).toUpperCase();
    if (!tokenCode) {
      return json({ error: 'Missing booking token code.' }, 400);
    }

    // ALWAYS read authoritative amount from D1 — NEVER trust frontend amount!
    const booking = await env.DB.prepare('SELECT * FROM bookings WHERE token_code = ? LIMIT 1')
      .bind(tokenCode)
      .first();
    if (!booking) {
      return json({ error: 'Booking token not found.' }, 404);
    }
    if (String(booking.payment_status || '') === 'paid') {
      return json({ ok: true, already_paid: true, token_code: tokenCode });
    }

    const totalPkr = Math.max(0, Math.round(Number(booking.total_pkr || 0)));
    if (totalPkr <= 0) {
      return json({ error: 'Booking amount must be greater than PKR 0 for online payment.' }, 400);
    }

    const base = getSafepayBase(env);
    const mode = getSafepayMode(env);
    const origin = new URL(request.url).origin;

    // 1) Official Safepay Express Checkout session setup (/order/payments/v3/)
    const sRes = await fetch(`${base}/order/payments/v3/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SFPY-MERCHANT-SECRET': secretKey,
      },
      body: JSON.stringify({
        merchant_api_key: apiKey,
        intent: 'CYBERSOURCE',
        mode: 'payment',
        currency: 'PKR',
        amount: totalPkr * 100, // paisa (lowest denomination)
        entry_mode: 'raw',
        metadata: { order_id: tokenCode },
      }),
    });

    const sData = await sRes.json().catch(() => ({}));
    const tracker = sData?.data?.tracker?.token || sData?.data?.token || '';
    if (!sRes.ok || !tracker) {
      return json(
        { error: 'Safepay could not create a payment session. Please verify your Sandbox API & Secret keys.' },
        502
      );
    }

    // 2) Official temporary client auth Passport token (/client/passport/v1/token)
    const pRes = await fetch(`${base}/client/passport/v1/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SFPY-MERCHANT-SECRET': secretKey,
      },
    });
    const pData = await pRes.json().catch(() => ({}));
    const tbt = typeof pData?.data === 'string' ? pData.data : (pData?.data?.token || '');
    if (!pRes.ok || !tbt) {
      return json(
        { error: 'Safepay could not generate checkout authentication token (tbt).' },
        502
      );
    }

    // Persist tracker in D1 so webhook + return verification match reliably
    await env.DB.prepare('UPDATE bookings SET safepay_tracker = ? WHERE id = ?')
      .bind(tracker, booking.id)
      .run();

    // Official Express Checkout URL params (tracker + tbt + environment + source=hosted)
    const redirectUrl = `${origin}/track?token=${encodeURIComponent(tokenCode)}&payment=processing`;
    const cancelUrl = `${origin}/track?token=${encodeURIComponent(tokenCode)}&payment=cancelled`;
    const params = new URLSearchParams({
      tracker,
      tbt,
      environment: mode,
      source: 'hosted',
      order_id: tokenCode,
      redirect_url: redirectUrl,
      cancel_url: cancelUrl,
    });

    const checkoutHost =
      mode === 'production'
        ? 'https://getsafepay.com/embedded/'
        : 'https://sandbox.api.getsafepay.com/embedded/';

    return json({
      ok: true,
      mode,
      tracker,
      amount_pkr: totalPkr,
      checkout_url: `${checkoutHost}?${params.toString()}`,
    });
  } catch {
    return json({ error: 'Payment initialization error. Please try again.' }, 500);
  }
}
