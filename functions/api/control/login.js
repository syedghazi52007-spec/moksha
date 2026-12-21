import { createSessionCookie, getAdminSecret, json } from '../../_lib/helpers.js';

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const password = String(body.password || '').trim();
    if (password !== getAdminSecret(env)) {
      return json({ error: 'Invalid password / PIN.' }, 401);
    }
    const cookie = await createSessionCookie(env);
    return json({ authenticated: true }, 200, { 'Set-Cookie': cookie });
  } catch {
    return json({ error: 'Login failed.' }, 500);
  }
}
