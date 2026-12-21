import { NextRequest, NextResponse } from 'next/server';
import { getBookings } from '@/lib/db';
import { getTodayPKT, isTuesdayPKT } from '@/lib/format';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const date = req.nextUrl.searchParams.get('date') || getTodayPKT();
  const closedTuesday = isTuesdayPKT(date);
  const bookings = await getBookings();
  const dayBookings = bookings.filter(
    (b) => b.booking_date === date && !['cancelled', 'expired', 'no_show'].includes(b.status)
  );
  const bookedPct = Math.min(85, dayBookings.length * 16);

  return NextResponse.json({
    date,
    timezone: 'Asia/Karachi',
    open: !closedTuesday,
    reason: closedTuesday ? 'Closed on Tuesdays — please choose Wed–Mon.' : null,
    hours: '11:00 AM – 7:30 PM',
    active_bookings: dayBookings.length,
    booked_pct: bookedPct,
    open_pct: 100 - bookedPct,
  });
}
