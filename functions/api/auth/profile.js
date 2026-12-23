import { json, normalizePKPhone } from '../../_lib/helpers.js';
import { checkRateLimit, sanitizeText } from '../../_lib/security.js';
import { ensureCustomerTables, getAuthedCustomer } from '../../_lib/customerAuth.js';

export async function onRequestPost({ request, env }) {
  try {
    await ensureCustomerTables(env);
    const authed = await getAuthedCustomer(request, env);
    if (!authed) {
      return json({ error: 'Please sign in first.' }, 401);
    }

    const limited = await checkRateLimit(env, request, 'cust_profile', 15, 600, String(authed.id));
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const rawName = sanitizeText(body.name || authed.name || '', 80);
    const rawPhone = sanitizeText(body.phone || '', 30);
    const phone = normalizePKPhone(rawPhone);

    if (rawName.length < 2) {
      return json({ error: 'Please enter your full name (at least 2 characters).' }, 400);
    }
    if (!phone || phone.replace(/\D/g, '').length < 10) {
      return json({ error: 'Please enter a valid WhatsApp / mobile number.' }, 400);
    }

    await env.DB.prepare(
      "UPDATE customers SET name = ?, phone = ?, last_login_at = datetime('now') WHERE id = ?"
    ).bind(rawName, phone, authed.id).run();

    return json({
      ok: true,
      customer: {
        id: authed.id,
        email: authed.email,
        name: rawName,
        phone,
        email_verified: authed.email_verified ? 1 : 0,
      },
      needs_phone: false,
    });
  } catch {
    return json({ error: 'Could not save your profile. Please try again.' }, 500);
  }
}
