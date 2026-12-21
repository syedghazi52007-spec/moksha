import MokshaHomeClient from '@/components/MokshaHomeClient';
import { SEED_PACKAGES, SEED_PRODUCTS, SEED_SERVICES } from '@/lib/seed';

export default function HomePage() {
  return (
    <MokshaHomeClient
      services={SEED_SERVICES}
      products={SEED_PRODUCTS}
      packages={SEED_PACKAGES}
    />
  );
}
