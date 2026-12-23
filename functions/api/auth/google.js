import { json } from '../../_lib/helpers.js';
import { checkRateLimit, sanitizeText } from '../../_lib/security.js';
import {
  createCustomerSessionCookie,
  ensureCustomerTables,
  linkLegacyRecordsByEmail,
} from '../../_lib/customerAuth.js';

export async function onRequestPost({ request, env }) {
  try {
    const limited = await checkRateLimit(env, request, 'cust_google', 15, 600);
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const credential = String(body.credential || '').trim();
    if (!credential) return json({ error: 'Missing Google sign-in token.' }, 400);

    // Verify token directly against Google's official tokeninfo endpoint
    const vRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!vRes.ok) {
      return json({ error: 'Google verification failed. Please try again.' }, 401);
    }
    const info = await vRes.json();

    const expectedAud = String(env?.GOOGLE_CLIENT_ID || env?.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '').trim();
    if (expectedAud && info.aud !== expectedAud) {
      return json({ error: 'Google token audience mismatch.' }, 401);
    }
    if (String(info.email_verified) !== 'true' || !info.email) {
      return json({ error: 'Google email is not verified.' }, 401);
    }

    const email = sanitizeText(info.email, 160).toLowerCase();
    const name = sanitizeText(info.name || email.split('@')[0], 80);
    const sub = sanitizeText(info.sub || '', 120);

    await ensureCustomerTables(env);
    let user = await env.DB.prepare('SELECT * FROM customers WHERE LOWER(email) = ? LIMIT 1').bind(email).first();

    if (!user) {
      const ins = await env.DB.prepare(
        'INSERT INTO customers (email, name, google_sub, email_verified) VALUES (?, ?, ?, 1)'
      ).bind(email, name, sub).run();
      user = { id: Number(ins?.meta?.last_row_id || 0), email, name, phone: '', email_verified: 1 };
    } else {
      await env.DB.prepare(
        "UPDATE customers SET google_sub = ?, email_verified = 1, last_login_at = datetime('now') WHERE id = ?"
      ).bind(sub || user.google_sub || '', user.id).run();
    }

    await linkLegacyRecordsByEmail(env, user.id, email);
    const cookie = await createCustomerSessionCookie(env, user.id, email);
    return json(
      { ok: true, needs_phone: !String(user.phone || '').trim(), customer: { id: user.id, email: user.email, name: user.name, phone: user.phone || '', email_verified: 1 } },
      200,
      { 'Set-Cookie': cookie }
    );
  } catch {
    return json({ error: 'Google sign-in failed. Please try again.' }, 500);
  }
}
