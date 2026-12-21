import { NextRequest, NextResponse } from 'next/server';
import { formatPKR, waLink } from '@/lib/format';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const address = String(body.address || '').trim();
    const items: { name: string; price_pkr: number; qty: number }[] = Array.isArray(body.items) ? body.items : [];

    if (!name || !phone || !items.length) {
      return NextResponse.json({ error: 'Name, phone, and at least one product are required.' }, { status: 400 });
    }

    const total = items.reduce((sum, i) => sum + Number(i.price_pkr) * Number(i.qty), 0);
    const orderCode = `ORD-${Date.now().toString().slice(-6)}`;
    const lines = items.map((i) => `• ${i.name} × ${i.qty} = ${formatPKR(i.price_pkr * i.qty)}`).join('\n');
    const whatsapp_url = waLink(
      `Assalam o Alaikum Moksha by Adeela!\nProduct Order: ${orderCode}\nName: ${name}\nPhone: ${phone}${address ? `\nAddress: ${address}` : ''}\n\n${lines}\n\nTotal: ${formatPKR(total)}`
    );

    return NextResponse.json({ order_code: orderCode, total_pkr: total, whatsapp_url }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to place order.' }, { status: 500 });
  }
}
