import { createSessionCookie, getAdminPasswordFromDB, json } from '../../_lib/helpers.js';

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const password = String(body.password || '').trim();
    const expected = await getAdminPasswordFromDB(env);
    if (password !== expected) {
      return json({ error: 'Invalid password / PIN.' }, 401);
    }
    const cookie = await createSessionCookie(env);
    return json({ authenticated: true }, 200, { 'Set-Cookie': cookie });
  } catch {
    return json({ error: 'Login failed.' }, 500);
  }
}
