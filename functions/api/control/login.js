import { createSessionCookie, getAdminPasswordFromDB, json, logSecurityEvent } from '../../_lib/helpers.js';
import { checkRateLimit, clearRateLimit, getRemainingAttempts } from '../../_lib/security.js';

const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_WINDOW_SEC = 900; // 15 minutes

export async function onRequestPost({ request, env }) {
  try {
    const limited = await checkRateLimit(env, request, 'login', LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_SEC);
    if (limited) {
      await logSecurityEvent(env, 'LOGIN_LOCKED', 'Brute-force lockout triggered (5/15m)', request);
      return limited;
    }
    const body = await request.json().catch(() => ({}));
    const password = String(body.password || '').trim();
    const expected = await getAdminPasswordFromDB(env);
    if (password !== expected) {
      await logSecurityEvent(env, 'LOGIN_FAILED', 'Invalid admin password attempt', request);
      const attemptsLeft = await getRemainingAttempts(env, request, 'login', LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_SEC);
      const msg = attemptsLeft > 0
        ? `Invalid password / PIN. (${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} remaining before 15-min lock)`
        : 'Too many failed attempts. Login locked for 15 minutes.';
      return json(
        { error: msg, attempts_left: attemptsLeft },
        attemptsLeft > 0 ? 401 : 429,
        attemptsLeft > 0 ? {} : { 'Retry-After': String(LOGIN_WINDOW_SEC) }
      );
    }
    await clearRateLimit(env, request, 'login');
    await logSecurityEvent(env, 'LOGIN_OK', 'Admin unlocked /control', request);
    const cookie = await createSessionCookie(env);
    return json({ authenticated: true }, 200, { 'Set-Cookie': cookie });
  } catch {
    return json({ error: 'Login failed.' }, 500);
  }
}
