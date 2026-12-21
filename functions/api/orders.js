import { checkRateLimit, checkSpamShield, looksLikeSpam, sanitizeText } from '../_lib/security.js';
import { ensureExtraTables, formatPKR, json, logSecurityEvent, normalizePKPhone, SEED_PRODUCTS, waLink } from '../_lib/helpers.js';

export async function onRequestPost({ request, env }) {
  try {
    const limited = await checkRateLimit(env, request, 'order_ip', 20, 600);
    if (limited) return limited;
    const body = await request.json();
    const spamHit = checkSpamShield(body);
    if (spamHit) return spamHit;
    const name = sanitizeText(body.name || '', 120);
    if (looksLikeSpam(name)) return json({ error: 'Invalid name.' }, 400);
    const phone = normalizePKPhone(body.phone);
    const address = String(body.address || '').trim().slice(0, 300);
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!name || phone.length < 10 || !rawItems.length) {
      return json({ error: 'Name, valid WhatsApp phone, and at least one product are required.' }, 400);
    }

    // ALWAYS fetch authoritative product prices from D1 backend — never trust client prices!
    let catalog = SEED_PRODUCTS;
    if (env?.DB) {
      await ensureExtraTables(env);
      try {
        const res = await env.DB.prepare('SELECT id, name, size_label, price_pkr FROM products WHERE active = 1').all();
        if (res.results?.length) catalog = res.results;
      } catch {}
    }

    const byId = new Map(catalog.map((p) => [Number(p.id), p]));
    const byName = new Map(catalog.map((p) => [String(p.name).toLowerCase(), p]));

    const verified = [];
    for (const r of rawItems) {
      const qty = Math.floor(Number(r.qty));
      if (!Number.isFinite(qty) || qty < 1 || qty > 25) continue;
      const prod = (r.id && byId.get(Number(r.id))) || byName.get(String(r.name || '').toLowerCase());
      if (!prod) continue;
      verified.push({
        id: Number(prod.id),
        name: String(prod.name),
        size_label: String(prod.size_label || ''),
        price_pkr: Number(prod.price_pkr),
        qty,
      });
    }

    if (!verified.length) {
      return json({ error: 'No valid products found in catalog.' }, 400);
    }

    const total_pkr = verified.reduce((s, i) => s + i.price_pkr * i.qty, 0);
    const rand = String(Math.floor(100 + Math.random() * 900));
    const order_code = `ORD-${Date.now().toString().slice(-5)}${rand}`;

    if (env?.DB) {
      try {
        await env.DB.prepare(
          'INSERT INTO orders (order_code, customer_name, customer_phone, customer_address, items_json, total_pkr, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
          .bind(order_code, name, phone, address, JSON.stringify(verified), total_pkr, 'pending')
          .run();
        await logSecurityEvent(env, 'ORDER_CREATED', `${order_code} · ${name} · ${formatPKR(total_pkr)}`, request);
      } catch {}
    }

    const lines = verified.map((i) => `• ${i.name} × ${i.qty} = ${formatPKR(i.price_pkr * i.qty)}`).join('\n');
    const whatsapp_url = waLink(
      `Assalam o Alaikum Moksha by Adeela!\nProduct Order: ${order_code}\nName: ${name}\nPhone: ${phone}${address ? `\nAddress: ${address}` : ''}\n\n${lines}\n\nTotal: ${formatPKR(total_pkr)}`
    );

    return json({ order_code, total_pkr, items: verified, whatsapp_url }, 201);
  } catch {
    return json({ error: 'Unable to place order.' }, 500);
  }
}
