import { isAuthed, json, normalizePKPhone } from '../../_lib/helpers.js';
import { ensureCustomerTables } from '../../_lib/customerAuth.js';
import { sanitizeText } from '../../_lib/security.js';

function fmt12(hhmm) {
  const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return hhmm || '';
  const h24 = Number(m[1]);
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${m[2]} ${suffix}`;
}

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) {
    return json({ error: 'Unauthorized' }, 401);
  }

  try {
    await ensureCustomerTables(env);
    const url = new URL(request.url);
    const q = sanitizeText(url.searchParams.get('q') || '', 80).toLowerCase();

    const [cRes, bRes, iRes] = await Promise.all([
      env.DB.prepare(
        'SELECT id, email, name, phone, google_sub, email_verified, created_at, last_login_at FROM customers ORDER BY id DESC LIMIT 300'
      ).all(),
      env.DB.prepare(
        'SELECT * FROM bookings ORDER BY booking_date DESC, id DESC LIMIT 1000'
      ).all(),
      env.DB.prepare(
        'SELECT id, email, name, phone, source, past_visits, notes, linked_customer_id, created_at FROM imported_clients ORDER BY id DESC LIMIT 300'
      ).all().catch(() => ({ results: [] })),
    ]);

    const customersRaw = cRes?.results || [];
    const bookingsRaw = bRes?.results || [];
    const importedRaw = iRes?.results || [];

    // Group bookings by lowercase email AND normalized phone for fast lookup
    const byEmail = new Map();
    const byPhone = new Map();
    for (const b of bookingsRaw) {
      const em = String(b.customer_email || '').trim().toLowerCase();
      const ph = normalizePKPhone(String(b.client_phone || ''));
      if (em) {
        if (!byEmail.has(em)) byEmail.set(em, []);
        byEmail.get(em).push(b);
      }
      if (ph) {
        if (!byPhone.has(ph)) byPhone.set(ph, []);
        byPhone.get(ph).push(b);
      }
    }

    const clients = customersRaw
      .map((c) => {
        const em = String(c.email || '').trim().toLowerCase();
        const ph = normalizePKPhone(String(c.phone || ''));
        const seenIds = new Set();
        const merged = [];

        for (const row of [...(byEmail.get(em) || []), ...(ph ? byPhone.get(ph) || [] : [])]) {
          if (seenIds.has(row.id)) continue;
          seenIds.add(row.id);
          const s = row.slot_label || (row.start_time ? `${fmt12(row.start_time)}${row.end_time ? ` - ${fmt12(row.end_time)}` : ''}` : '');
          merged.push({
            id: row.id,
            token_code: row.token_code,
            booking_date: row.booking_date,
            slot_label: s,
            status: row.status || 'pending',
            total_pkr: Number(row.total_pkr || 0),
            notes: row.notes || '',
            created_at: row.created_at || '',
          });
        }

        merged.sort((a, b) => String(b.booking_date || '').localeCompare(String(a.booking_date || '')) || b.id - a.id);

        const activeCount = merged.filter((m) => ['pending', 'confirmed', 'in_progress', 'serving'].includes(m.status)).length;
        const completedCount = merged.filter((m) => m.status === 'completed').length;
        const totalSpend = merged
          .filter((m) => m.status !== 'cancelled' && m.status !== 'expired')
          .reduce((acc, m) => acc + Number(m.total_pkr || 0), 0);

        return {
          id: c.id,
          name: c.name || em.split('@')[0],
          email: c.email,
          phone: c.phone || '',
          auth_type: c.google_sub ? 'google' : 'email',
          email_verified: Boolean(c.email_verified),
          created_at: c.created_at || '',
          last_login_at: c.last_login_at || '',
          total_bookings: merged.length,
          active_bookings: activeCount,
          completed_bookings: completedCount,
          total_spend: totalSpend,
          bookings: merged,
        };
      })
      .filter((c) => {
        if (!q) return true;
        return (
          String(c.name || '').toLowerCase().includes(q) ||
          String(c.email || '').toLowerCase().includes(q) ||
          String(c.phone || '').toLowerCase().includes(q) ||
          c.bookings.some((b) => String(b.token_code || '').toLowerCase().includes(q))
        );
      });

    const stats = {
      total_accounts: customersRaw.length,
      with_phone: customersRaw.filter((c) => String(c.phone || '').trim().length > 0).length,
      google_accounts: customersRaw.filter((c) => Boolean(c.google_sub)).length,
      imported_clients: importedRaw.length,
    };

    return json({ clients, stats, imported: importedRaw });
  } catch (err) {
    return json({ error: 'Could not load client accounts.', detail: String(err?.message || '') }, 500);
  }
}
