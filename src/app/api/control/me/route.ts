import { NextResponse } from 'next/server';
import { isControlAuthenticated } from '@/lib/auth';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function GET() {
  const authenticated = await isControlAuthenticated();
  return NextResponse.json({ authenticated });
}
