import { json } from '../../_lib/helpers.js';
import { ensureCustomerTables, getAuthedCustomer } from '../../_lib/customerAuth.js';
import { getSubscriptionState } from '../../_lib/subscription.js';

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
        `SELECT token_code, booking_date, slot_label, status, total_pkr, total_duration_min, services_json, notes, created_at
         FROM bookings
         WHERE LOWER(customer_email) = ?
         ORDER BY booking_date DESC, id DESC
         LIMIT 50`
      ).bind(String(customer.email).toLowerCase()).all();
      bookings = bRes?.results || [];
    } catch {}

    let imported = null;
    try {
      imported = await env.DB.prepare(
        'SELECT name, phone, source, past_visits, notes FROM imported_clients WHERE LOWER(email) = ? LIMIT 1'
      ).bind(String(customer.email).toLowerCase()).first();
    } catch {}

    return json({ authenticated: true, customer, bookings, imported, subscription });
  } catch {
    return json({ authenticated: false, customer: null, bookings: [], imported: null });
  }
}
