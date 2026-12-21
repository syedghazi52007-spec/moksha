'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';

interface NavbarProps {
  cartCount: number;
  onOpenCart: () => void;
  onBookNow?: () => void;
}

export default function Navbar({ cartCount, onOpenCart, onBookNow }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav
      className={`fixed left-1/2 top-3.5 z-[60] flex w-[min(94vw,1200px)] -translate-x-1/2 items-center justify-between rounded-full border px-5 py-2.5 transition-all duration-300 ${
        scrolled
          ? 'border-gold/35 bg-obsidian/85 shadow-[0_16px_38px_rgba(0,0,0,0.34)]'
          : 'border-white/15 bg-obsidian/35 shadow-[0_10px_30px_rgba(0,0,0,0.22)]'
      }`}
      style={{ backdropFilter: 'blur(22px) saturate(145%)' }}
    >
      <Link href="/" className="flex items-center gap-2.5 text-white">
        <img
          src="/favicon-96x96.png"
          alt="Moksha by Adeela logo"
          width={28}
          height={28}
          className="h-7 w-7 rounded-full border border-gold/40 object-cover"
        />
        <span className="flex items-baseline gap-2 font-serif text-[1.38rem] uppercase tracking-[0.08em]">
          Moksha <span className="font-sans text-[0.6rem] tracking-[0.2em] text-gold">by Adeela</span>
        </span>
      </Link>

      <div className="hidden items-center gap-5 md:flex">
        <a href="/#services" className="text-[0.74rem] uppercase tracking-[0.08em] text-white/80 transition hover:text-gold">Services</a>
        <a href="/#studio" className="text-[0.74rem] uppercase tracking-[0.08em] text-white/80 transition hover:text-gold">Studio</a>
        <a href="/#packages" className="text-[0.74rem] uppercase tracking-[0.08em] text-white/80 transition hover:text-gold">Bridal</a>
        <a href="/#builder" className="text-[0.74rem] uppercase tracking-[0.08em] text-white/80 transition hover:text-gold">Book</a>
        <Link href="/track" className="text-[0.74rem] uppercase tracking-[0.08em] text-white/80 transition hover:text-gold">Track</Link>
        <a href="/#products" className="text-[0.74rem] uppercase tracking-[0.08em] text-white/80 transition hover:text-gold">Products</a>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          onClick={onOpenCart}
          aria-label="Open Cart"
          className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition hover:border-gold hover:text-gold"
        >
          <ShoppingBag className="h-4 w-4" />
          {cartCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gold px-1 text-[0.62rem] font-bold text-obsidian">
              {cartCount}
            </span>
          )}
        </button>
        <a
          href="/#builder"
          onClick={onBookNow}
          className="btn-gold px-4 py-2 text-[0.7rem]"
        >
          Book Now
        </a>
      </div>
    </nav>
  );
}
