import { json } from '../../_lib/helpers.js';
import { clearCustomerSessionCookie } from '../../_lib/customerAuth.js';

export async function onRequestPost() {
  return json({ ok: true }, 200, { 'Set-Cookie': clearCustomerSessionCookie() });
}
