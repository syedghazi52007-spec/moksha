import { formatPKR, json, waLink } from '../_lib/helpers.js';

export async function onRequestPost({ request }) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const address = String(body.address || '').trim();
    const items = Array.isArray(body.items) ? body.items : [];
    if (!name || !phone || !items.length) return json({ error: 'Name, phone, and at least one product are required.' }, 400);

    const total = items.reduce((s, i) => s + Number(i.price_pkr) * Number(i.qty), 0);
    const order_code = `ORD-${Date.now().toString().slice(-6)}`;
    const lines = items.map((i) => `• ${i.name} × ${i.qty} = ${formatPKR(i.price_pkr * i.qty)}`).join('\n');
    const whatsapp_url = waLink(
      `Assalam o Alaikum Moksha by Adeela!\nProduct Order: ${order_code}\nName: ${name}\nPhone: ${phone}${address ? `\nAddress: ${address}` : ''}\n\n${lines}\n\nTotal: ${formatPKR(total)}`
    );
    return json({ order_code, total_pkr: total, whatsapp_url }, 201);
  } catch {
    return json({ error: 'Unable to place order.' }, 500);
  }
}
