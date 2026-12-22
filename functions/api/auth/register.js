import { json } from '../../_lib/helpers.js';
import { checkRateLimit, sanitizeText } from '../../_lib/security.js';
import {
  createCustomerSessionCookie,
  ensureCustomerTables,
  hashPassword,
  linkLegacyRecordsByEmail,
  verifyOtpRecord,
} from '../../_lib/customerAuth.js';

export async function onRequestPost({ request, env }) {
  try {
    const limited = await checkRateLimit(env, request, 'cust_register', 10, 900);
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const name = sanitizeText(body.name, 80);
    const email = sanitizeText(body.email, 160).toLowerCase();
    const phone = sanitizeText(body.phone, 24);
    const password = String(body.password || '');
    const otp = String(body.otp || '').trim();

    if (name.length < 2) return json({ error: 'Please enter your full name.' }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Please enter a valid email.' }, 400);
    if (password.length < 6) return json({ error: 'Password must be at least 6 characters.' }, 400);

    const otpRes = await verifyOtpRecord(env, email, 'verify_signup', otp);
    if (!otpRes.ok) return json({ error: otpRes.error }, 400);

    await ensureCustomerTables(env);
    const exists = await env.DB.prepare('SELECT id FROM customers WHERE LOWER(email) = ? LIMIT 1').bind(email).first();
    if (exists) return json({ error: 'Account already exists. Please sign in.' }, 409);

    const passwordHash = await hashPassword(password);
    const ins = await env.DB.prepare(
      'INSERT INTO customers (email, name, phone, password_hash, email_verified) VALUES (?, ?, ?, ?, 1)'
    ).bind(email, name, phone, passwordHash).run();

    const customerId = Number(ins?.meta?.last_row_id || 0);
    await linkLegacyRecordsByEmail(env, customerId, email);

    const cookie = await createCustomerSessionCookie(env, customerId, email);
    return json(
      { ok: true, customer: { id: customerId, email, name, phone, email_verified: 1 } },
      200,
      { 'Set-Cookie': cookie }
    );
  } catch {
    return json({ error: 'Registration failed. Please try again.' }, 500);
  }
}
