import { NextRequest, NextResponse } from 'next/server';
import { isControlAuthenticated } from '@/lib/auth';
import { getBookings, updateBookingStatus } from '@/lib/db';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isControlAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const bookings = await getBookings();
  return NextResponse.json({ bookings });
}

export async function PATCH(req: NextRequest) {
  if (!(await isControlAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await req.json();
  const updated = await updateBookingStatus(
    Number(body.id),
    body.status,
    body.assigned_window_start,
    body.assigned_window_end
  );
  if (!updated) return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  return NextResponse.json({ booking: updated });
}
