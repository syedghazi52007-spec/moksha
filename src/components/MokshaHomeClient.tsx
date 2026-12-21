'use client';

import { useEffect, useState } from 'react';
import type { BridalPackage, CartItem, ProductItem, ServiceItem } from '@/lib/types';
import Navbar from './Navbar';
import ScrollProgress from './ScrollProgress';
import HeroPortal from './HeroPortal';
import ScrollShelf from './ScrollShelf';
import StudioParallax from './StudioParallax';
import BridalPackages from './BridalPackages';
import BookingBuilder from './BookingBuilder';
import TokenTrackerSection from './TokenTrackerSection';
import CartDrawer from './CartDrawer';
import Footer from './Footer';

interface MokshaHomeClientProps {
  services: ServiceItem[];
  products: ProductItem[];
  packages: BridalPackage[];
}

export default function MokshaHomeClient({
  services: initialServices,
  products: initialProducts,
  packages: initialPackages,
}: MokshaHomeClientProps) {
  const [services, setServices] = useState<ServiceItem[]>(initialServices);
  const [products, setProducts] = useState<ProductItem[]>(initialProducts);
  const [packages, setPackages] = useState<BridalPackage[]>(initialPackages);
  const [selectedServiceIds, setSelectedServiceIds] = useState<number[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [lastToken, setLastToken] = useState<string | undefined>(undefined);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    fetch('/api/catalog')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.services?.length) setServices(d.services);
        if (d?.products?.length) setProducts(d.products);
        if (d?.packages?.length) setPackages(d.packages);
      })
      .catch(() => {});
  }, []);

  function toggleService(id: number) {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function handleSelectPackage(pkg: BridalPackage) {
    if (pkg.included_service_ids?.length) {
      setSelectedServiceIds(pkg.included_service_ids);
    }
    setFormOpen(true);
    document.getElementById('builder')?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleAddProduct(product: ProductItem) {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { product, qty: 1 }];
    });
    setCartOpen(true);
  }

  function handleQtyChange(productId: number, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => (i.product.id === productId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  }

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);

  return (
    <main className="bg-[#0A0806]">
      <ScrollProgress />
      <Navbar
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onBookNow={() => setFormOpen(true)}
      />

      <HeroPortal onBookNow={() => setFormOpen(true)} />

      {/* 3-Color Luxury Palette: Antique Champagne Gold (#EBD39A) + Espresso (#120D09) + Warm White (#FAF5EB) */}
      <ScrollShelf
        id="services"
        kicker="Signature Menu"
        title="Signature Services"
        note="Swipe, scroll, or use arrows to browse every treatment at your own pace."
        hint="Browse Services"
        bgClass="bg-gradient-to-b from-[#F5EBD4] via-[#EBD8AE] to-[#E2C890]"
        variant="warm"
        services={services}
        selectedServiceIds={selectedServiceIds}
        onToggleService={toggleService}
      />

      <StudioParallax />

      <BridalPackages packages={packages} onSelectPackage={handleSelectPackage} />

      <BookingBuilder
        services={services}
        selectedIds={selectedServiceIds}
        formOpen={formOpen}
        onToggle={toggleService}
        onTokenCreated={(token) => setLastToken(token)}
      />

      <TokenTrackerSection externalToken={lastToken} />

      <ScrollShelf
        id="products"
        kicker="Salon Retail"
        title="Beauty Products"
        note="Curated hair, skin, and nail essentials to keep your glow lasting longer."
        hint="Browse Products"
        bgClass="bg-gradient-to-b from-[#F8F1E2] to-[#EBD8AE]"
        variant="warm"
        products={products}
        onAddProduct={handleAddProduct}
      />

      <Footer />

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onQtyChange={handleQtyChange}
        onRemove={(id) => setCart((prev) => prev.filter((i) => i.product.id !== id))}
        onClear={() => setCart([])}
      />
    </main>
  );
}
