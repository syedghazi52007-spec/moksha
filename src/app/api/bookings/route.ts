import { NextRequest, NextResponse } from 'next/server';
import { createBooking, getBookings, getServices } from '@/lib/db';
import { isTuesdayPKT, normalizePKPhone, waLink, formatPKR } from '@/lib/format';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function GET() {
  const list = await getBookings();
  return NextResponse.json({ bookings: list });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const client_name = String(body.client_name || '').trim();
    const client_phone = normalizePKPhone(String(body.client_phone || ''));
    const booking_date = String(body.booking_date || '').trim();
    const preferred_artist = String(body.preferred_artist || 'Any Senior Artist').trim();
    const serviceIds: number[] = Array.isArray(body.service_ids) ? body.service_ids.map(Number) : [];

    if (!client_name || client_phone.length < 10 || !booking_date) {
      return NextResponse.json({ error: 'Name, valid WhatsApp phone, and date are required.' }, { status: 400 });
    }
    if (isTuesdayPKT(booking_date)) {
      return NextResponse.json({ error: 'Closed on Tuesdays. Please choose Wed–Mon.' }, { status: 400 });
    }
    if (!serviceIds.length) {
      return NextResponse.json({ error: 'Please select at least 1 service.' }, { status: 400 });
    }

    const catalog = await getServices();
    const picked = catalog.filter((s) => serviceIds.includes(s.id));
    if (!picked.length) {
      return NextResponse.json({ error: 'Selected services not found.' }, { status: 400 });
    }

    const subtotal_pkr = picked.reduce((acc, s) => acc + s.price_pkr, 0);
    const total_duration_min = picked.reduce((acc, s) => acc + s.duration_min, 0);
    const discount_pkr = picked.length >= 3 ? Math.round(subtotal_pkr * 0.1) : 0;
    const total_pkr = subtotal_pkr - discount_pkr;

    const booking = await createBooking({
      client_name,
      client_phone,
      source: 'online',
      booking_date,
      preferred_artist,
      status: 'pending',
      total_duration_min,
      subtotal_pkr,
      discount_pkr,
      total_pkr,
      notes: picked.map((s) => s.name).join(', '),
    });

    const whatsapp_url = waLink(
      `Assalam o Alaikum Moksha by Adeela!\nToken: ${booking.token_code}\nName: ${client_name}\nDate: ${booking_date}\nArtist: ${preferred_artist}\nServices: ${picked.map((s) => s.name).join(', ')}\nTotal: ${formatPKR(total_pkr)}${discount_pkr ? ` (10% bundle off applied)` : ''}`
    );

    return NextResponse.json({ booking, whatsapp_url }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to process booking request.' }, { status: 500 });
  }
}
