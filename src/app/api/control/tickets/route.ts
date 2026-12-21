import { NextRequest, NextResponse } from 'next/server';
import { isControlAuthenticated } from '@/lib/auth';
import { addTicket, getTickets } from '@/lib/db';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isControlAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const tickets = await getTickets();
  return NextResponse.json({ tickets });
}

export async function POST(req: NextRequest) {
  if (!(await isControlAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await req.json();
  const ticket = await addTicket({
    title: String(body.title || '').trim(),
    category: body.category || 'feature',
    message: String(body.message || '').trim(),
  });
  return NextResponse.json({ ticket }, { status: 201 });
}
