import MokshaHomeClient from '@/components/MokshaHomeClient';
import { getPackages, getProducts, getServices } from '@/lib/db';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [services, products, packages] = await Promise.all([
    getServices(),
    getProducts(),
    getPackages(),
  ]);

  return (
    <MokshaHomeClient
      services={services}
      products={products}
      packages={packages}
    />
  );
}
