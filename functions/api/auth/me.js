import { json } from '../../_lib/helpers.js';
import { ensureCustomerTables, getAuthedCustomer } from '../../_lib/customerAuth.js';
import { getSubscriptionState } from '../../_lib/subscription.js';

function fmt12(hhmm) {
  const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return hhmm || '';
  const h24 = Number(m[1]);
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${m[2]} ${suffix}`;
}

export async function onRequestGet({ request, env }) {
  try {
    await ensureCustomerTables(env);
    const customer = await getAuthedCustomer(request, env);
    const subscription = await getSubscriptionState(env);

    if (!customer) {
      return json({ authenticated: false, customer: null, bookings: [], imported: null, subscription });
    }

    let bookings = [];
    try {
      const bRes = await env.DB.prepare(
        `SELECT * FROM bookings
         WHERE LOWER(COALESCE(customer_email, '')) = ?
         ORDER BY booking_date DESC, id DESC
         LIMIT 50`
      ).bind(String(customer.email).toLowerCase()).all();

      bookings = (bRes?.results || []).map((row) => {
        const s = row.slot_label || (row.start_time ? `${fmt12(row.start_time)}${row.end_time ? ` - ${fmt12(row.end_time)}` : ''}` : '');
        return {
          token_code: row.token_code,
          booking_date: row.booking_date,
          slot_label: s,
          status: row.status || 'pending',
          total_pkr: Number(row.total_pkr || 0),
          total_duration_min: Number(row.total_duration_min || 0),
          notes: row.notes || '',
          created_at: row.created_at || '',
        };
      });
    } catch {}

    let imported = null;
    try {
      imported = await env.DB.prepare(
        'SELECT name, phone, source, past_visits, notes FROM imported_clients WHERE LOWER(email) = ? LIMIT 1'
      ).bind(String(customer.email).toLowerCase()).first();
    } catch {}

    return json({ authenticated: true, needs_phone: !String(customer.phone || '').trim(), customer, bookings, imported, subscription });
  } catch {
    return json({ authenticated: false, customer: null, bookings: [], imported: null });
  }
}
