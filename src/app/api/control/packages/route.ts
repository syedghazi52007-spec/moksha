import { NextResponse } from 'next/server';
import { isControlAuthenticated } from '@/lib/auth';
import { getPackages } from '@/lib/db';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isControlAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const packages = await getPackages();
  return NextResponse.json({ packages });
}
