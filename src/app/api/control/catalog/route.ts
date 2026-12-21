import { NextRequest, NextResponse } from 'next/server';
import { isControlAuthenticated } from '@/lib/auth';
import { deleteProduct, deleteService, getProducts, getServices, upsertProduct, upsertService } from '@/lib/db';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isControlAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const [services, products] = await Promise.all([getServices(), getProducts()]);
  return NextResponse.json({ services, products });
}

export async function POST(req: NextRequest) {
  if (!(await isControlAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await req.json();
  if (body.kind === 'product') {
    const product = await upsertProduct({
      name: String(body.name),
      category: String(body.category || 'Hair'),
      size_label: String(body.size_label || '50 ml'),
      price_pkr: Number(body.price_pkr || 0),
      image_url: body.image_url ? String(body.image_url) : undefined,
    });
    return NextResponse.json({ product }, { status: 201 });
  }
  const service = await upsertService({
    name: String(body.name),
    category: body.category || 'Makeup',
    description: String(body.description || ''),
    price_pkr: Number(body.price_pkr || 0),
    duration_min: Number(body.duration_min || 60),
    image_url: body.image_url ? String(body.image_url) : undefined,
  });
  return NextResponse.json({ service }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  if (!(await isControlAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const kind = req.nextUrl.searchParams.get('kind');
  const id = Number(req.nextUrl.searchParams.get('id'));
  if (kind === 'product') await deleteProduct(id);
  else await deleteService(id);
  return NextResponse.json({ ok: true });
}
