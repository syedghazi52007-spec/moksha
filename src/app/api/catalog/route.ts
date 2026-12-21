import { NextResponse } from 'next/server';
import { getPackages, getProducts, getServices } from '@/lib/db';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function GET() {
  const [services, products, packages] = await Promise.all([
    getServices(),
    getProducts(),
    getPackages(),
  ]);
  return NextResponse.json({ services, products, packages });
}
