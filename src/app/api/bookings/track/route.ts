import { NextRequest, NextResponse } from 'next/server';
import { getBookings } from '@/lib/db';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const token = (req.nextUrl.searchParams.get('token') || '').trim().toUpperCase();
  if (!token) {
    return NextResponse.json({ found: false }, { status: 400 });
  }

  const all = await getBookings();
  const match = all.find((b) => b.token_code.toUpperCase() === token);
  if (!match) {
    return NextResponse.json({ found: false });
  }

  const activeSameDay = all
    .filter(
      (b) =>
        b.booking_date === match.booking_date &&
        ['pending', 'confirmed', 'waiting', 'in_chair'].includes(b.status)
    )
    .sort((a, b) => a.id - b.id);

  const idx = activeSameDay.findIndex((b) => b.id === match.id);
  const pos = idx >= 0 ? idx + 1 : 1;
  const ahead = Math.max(0, pos - 1);
  const est_wait =
    match.status === 'in_chair'
      ? 'In Chair'
      : match.status === 'completed'
      ? 'Done'
      : ahead === 0
      ? 'Next Up'
      : `~${ahead * 45} min`;

  const window_label =
    match.assigned_window_start && match.assigned_window_end
      ? `${match.assigned_window_start} – ${match.assigned_window_end}`
      : 'Pending salon window';

  return NextResponse.json({
    found: true,
    booking: match,
    position: pos,
    ahead,
    est_wait,
    window_label,
  });
}
