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
import SelectedBookingTray from './SelectedBookingTray';
import GallerySection, { type GalleryItem } from './GallerySection';
import LocationReviewsSection, { type GoogleInfo } from './LocationReviewsSection';
import Footer from './Footer';
import LiveClosureNotice from './LiveClosureNotice';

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
  const [selectedPackageIds, setSelectedPackageIds] = useState<number[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [lastToken, setLastToken] = useState<string | undefined>(undefined);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([
    { id: 1, title: 'Signature Bridal Glam', tag: 'Bridal', image_url: '/assets/bridal_makeup.jpg' },
    { id: 2, title: 'Sunlit Studio Sanctuary', tag: 'Studio', image_url: '/assets/salon_interior.jpg' },
    { id: 3, title: 'Silk Keratin & Waves', tag: 'Hair', image_url: '/assets/hair_styling.jpg' },
    { id: 4, title: 'Hydra Glow Ritual', tag: 'Aesthetics', image_url: '/assets/aesthetics_room.jpg' },
    { id: 5, title: 'Champagne Nail Art', tag: 'Nails', image_url: '/assets/nails_spa.jpg' },
    { id: 6, title: 'Organic Bridal Henna', tag: 'Mehendi', image_url: '/assets/mehendi_art.jpg' },
  ]);
  const [google, setGoogle] = useState<GoogleInfo>({
    maps_url: 'https://www.google.com/maps/search/?api=1&query=Moksha+by+Adeela+River+Garden+Gujrat',
    review_url: 'https://www.google.com/maps/search/?api=1&query=Moksha+by+Adeela+River+Garden+Gujrat',
    rating: '4.9',
    review_count: '94',
  });

  // Restore saved service/package/cart selections from browser until user removes them
  useEffect(() => {
    try {
      const sRaw = localStorage.getItem('moksha_selected_services');
      const pRaw = localStorage.getItem('moksha_selected_packages');
      const cRaw = localStorage.getItem('moksha_cart');
      if (sRaw) {
        const sArr = JSON.parse(sRaw);
        if (Array.isArray(sArr)) setSelectedServiceIds(sArr.filter((x) => typeof x === 'number'));
      }
      if (pRaw) {
        const pArr = JSON.parse(pRaw);
        if (Array.isArray(pArr)) setSelectedPackageIds(pArr.filter((x) => typeof x === 'number'));
      }
      if (cRaw) {
        const cArr = JSON.parse(cRaw);
        if (Array.isArray(cArr)) setCart(cArr);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try { localStorage.setItem('moksha_selected_services', JSON.stringify(selectedServiceIds)); } catch {}
  }, [selectedServiceIds]);

  useEffect(() => {
    try { localStorage.setItem('moksha_selected_packages', JSON.stringify(selectedPackageIds)); } catch {}
  }, [selectedPackageIds]);

  useEffect(() => {
    try { localStorage.setItem('moksha_cart', JSON.stringify(cart)); } catch {}
  }, [cart]);

  useEffect(() => {
    fetch('/api/catalog')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.services?.length) setServices(d.services);
        if (d?.products?.length) setProducts(d.products);
        if (d?.packages?.length) setPackages(d.packages);
        if (d?.gallery?.length) setGallery(d.gallery);
        if (d?.google) setGoogle((g) => ({ ...g, ...d.google }));
      })
      .catch(() => {});
  }, []);

  function toggleService(id: number) {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function handleSelectPackage(pkg: BridalPackage) {
    setSelectedPackageIds((prev) =>
      prev.includes(pkg.id) ? prev.filter((id) => id !== pkg.id) : [...prev, pkg.id]
    );
    setFormOpen(true);
  }

  function removePackage(id: number) {
    setSelectedPackageIds((prev) => prev.filter((x) => x !== id));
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
      <LiveClosureNotice />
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

      <BridalPackages packages={packages} selectedPackageIds={selectedPackageIds} onSelectPackage={handleSelectPackage} />

      <BookingBuilder
        services={services}
        packages={packages}
        selectedIds={selectedServiceIds}
        selectedPackageIds={selectedPackageIds}
        onRemovePackage={removePackage}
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

      <GallerySection items={gallery} />

      <LocationReviewsSection google={google} />

      <Footer />

      <SelectedBookingTray
        services={services}
        selectedIds={selectedServiceIds}
        onRemove={toggleService}
        onClearAll={() => setSelectedServiceIds([])}
        onBookNow={() => setFormOpen(true)}
      />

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
