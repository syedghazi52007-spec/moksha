import { createSessionCookie, getAdminPasswordFromDB, json, logSecurityEvent } from '../../_lib/helpers.js';
import { checkRateLimit } from '../../_lib/security.js';

export async function onRequestPost({ request, env }) {
  try {
    const limited = await checkRateLimit(env, request, 'login', 5, 900);
    if (limited) {
      await logSecurityEvent(env, 'LOGIN_LOCKED', 'Brute-force lockout triggered (5/15m)', request);
      return limited;
    }
    const body = await request.json();
    const password = String(body.password || '').trim();
    const expected = await getAdminPasswordFromDB(env);
    if (password !== expected) {
      await logSecurityEvent(env, 'LOGIN_FAILED', 'Invalid admin password attempt', request);
      return json({ error: 'Invalid password / PIN.' }, 401);
    }
    await logSecurityEvent(env, 'LOGIN_OK', 'Admin unlocked /control', request);
    const cookie = await createSessionCookie(env);
    return json({ authenticated: true }, 200, { 'Set-Cookie': cookie });
  } catch {
    return json({ error: 'Login failed.' }, 500);
  }
}
