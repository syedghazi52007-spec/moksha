import { json } from '../../_lib/helpers.js';
import { checkRateLimit, clearRateLimit, sanitizeText } from '../../_lib/security.js';
import {
  createCustomerSessionCookie,
  ensureCustomerTables,
  linkLegacyRecordsByEmail,
  verifyPassword,
} from '../../_lib/customerAuth.js';

export async function onRequestPost({ request, env }) {
  try {
    const limited = await checkRateLimit(env, request, 'cust_login', 8, 900);
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const email = sanitizeText(body.email, 160).toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) return json({ error: 'Email and password are required.' }, 400);

    await ensureCustomerTables(env);
    const user = await env.DB.prepare('SELECT * FROM customers WHERE LOWER(email) = ? LIMIT 1').bind(email).first();
    if (!user || !user.password_hash) {
      return json({ error: 'Invalid email or password. (If you signed up with Google, use Continue with Google.)' }, 401);
    }

    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) {
      return json({ error: 'Invalid email or password.' }, 401);
    }

    await clearRateLimit(env, request, 'cust_login');
    await env.DB.prepare("UPDATE customers SET last_login_at = datetime('now') WHERE id = ?").bind(user.id).run();
    await linkLegacyRecordsByEmail(env, user.id, user.email);

    const cookie = await createCustomerSessionCookie(env, user.id, user.email);
    return json(
      {
        ok: true,
        customer: {
          id: user.id,
          email: user.email,
          name: user.name,
          phone: user.phone,
          email_verified: user.email_verified,
        },
      },
      200,
      { 'Set-Cookie': cookie }
    );
  } catch {
    return json({ error: 'Login failed. Please try again.' }, 500);
  }
}
