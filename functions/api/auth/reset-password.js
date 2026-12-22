import { json } from '../../_lib/helpers.js';
import { checkRateLimit, sanitizeText } from '../../_lib/security.js';
import { ensureCustomerTables, hashPassword, verifyOtpRecord } from '../../_lib/customerAuth.js';

export async function onRequestPost({ request, env }) {
  try {
    const limited = await checkRateLimit(env, request, 'cust_reset', 8, 900);
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const email = sanitizeText(body.email, 160).toLowerCase();
    const otp = String(body.otp || '').trim();
    const newPassword = String(body.new_password || '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Invalid email address.' }, 400);
    if (newPassword.length < 6) return json({ error: 'New password must be at least 6 characters.' }, 400);

    const otpRes = await verifyOtpRecord(env, email, 'reset_password', otp);
    if (!otpRes.ok) return json({ error: otpRes.error }, 400);

    await ensureCustomerTables(env);
    const user = await env.DB.prepare('SELECT id FROM customers WHERE LOWER(email) = ? LIMIT 1').bind(email).first();
    if (!user) return json({ error: 'No account found for this email.' }, 404);

    const passwordHash = await hashPassword(newPassword);
    await env.DB.prepare('UPDATE customers SET password_hash = ?, email_verified = 1 WHERE id = ?')
      .bind(passwordHash, user.id).run();

    return json({ ok: true, message: 'Password updated successfully. You can now sign in.' });
  } catch {
    return json({ error: 'Password reset failed. Please try again.' }, 500);
  }
}
