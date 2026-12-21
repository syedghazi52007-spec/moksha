import { clearSessionCookie, json } from '../../_lib/helpers.js';

export async function onRequestPost() {
  return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie() });
}
