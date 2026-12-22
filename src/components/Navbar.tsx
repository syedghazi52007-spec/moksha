'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, Moon, ShoppingBag, Sun, User, X } from 'lucide-react';

interface NavbarProps {
  cartCount: number;
  onOpenCart: () => void;
  onBookNow?: () => void;
}

const NAV_LINKS = [
  { href: '/#services', label: 'Services', isNext: false },
  { href: '/#studio', label: 'Studio', isNext: false },
  { href: '/#packages', label: 'Bridal', isNext: false },
  { href: '/#builder', label: 'Book', isNext: false },
  { href: '/track', label: 'Track Token', isNext: true, highlight: true },
  { href: '/#products', label: 'Products', isNext: false },
];

export default function Navbar({ cartCount, onOpenCart, onBookNow }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('moksha_theme');
      const dark = saved === 'dark';
      setIsDark(dark);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    } catch {
      document.documentElement.dataset.theme = 'light';
    }
  }, []);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.dataset.theme = next ? 'dark' : 'light';
      try { window.localStorage.setItem('moksha_theme', next ? 'dark' : 'light'); } catch {}
      return next;
    });
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className="fixed left-1/2 top-3 z-[60] w-[min(95vw,1200px)] -translate-x-1/2">
      <nav
        className={`flex items-center justify-between gap-2 rounded-full border px-3.5 py-2 transition-all duration-300 md:px-5 md:py-2.5 ${
          scrolled || menuOpen
            ? 'border-gold/40 bg-[#120D09]/95 shadow-[0_16px_38px_rgba(0,0,0,0.42)]'
            : 'border-white/15 bg-[#120D09]/65 shadow-[0_10px_30px_rgba(0,0,0,0.28)]'
        }`}
      >
        <Link href="/" className="flex shrink-0 items-center gap-2 text-white" onClick={() => setMenuOpen(false)}>
          <img
            src="/favicon-96x96.png"
            alt="Moksha by Adeela logo"
            width={28}
            height={28}
            className="h-7 w-7 rounded-full border border-gold/45 object-cover"
          />
          <span className="flex items-baseline gap-1.5 font-serif text-[1.18rem] uppercase tracking-[0.07em] md:gap-2 md:text-[1.38rem]">
            Moksha <span className="hidden font-sans text-[0.58rem] tracking-[0.18em] text-gold sm:inline">by Adeela</span>
          </span>
        </Link>

        <div className="hidden items-center gap-5 md:flex">
          <a href="/#services" className="text-[0.74rem] uppercase tracking-[0.08em] text-white/80 transition hover:text-gold">Services</a>
          <a href="/#studio" className="text-[0.74rem] uppercase tracking-[0.08em] text-white/80 transition hover:text-gold">Studio</a>
          <a href="/#packages" className="text-[0.74rem] uppercase tracking-[0.08em] text-white/80 transition hover:text-gold">Bridal</a>
          <a href="/#builder" className="text-[0.74rem] uppercase tracking-[0.08em] text-white/80 transition hover:text-gold">Book</a>
          <Link href="/track" className="text-[0.74rem] font-medium uppercase tracking-[0.08em] text-gold transition hover:text-white">Track</Link>
          <a href="/#products" className="text-[0.74rem] uppercase tracking-[0.08em] text-white/80 transition hover:text-gold">Products</a>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 md:gap-2.5">
          <Link
            href="/my-bookings"
            aria-label="My Bookings & Account"
            title="My Bookings"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-[#EBD39A] transition hover:border-gold hover:bg-white/20"
          >
            <User className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Light Mode' : 'Dark Mode'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-[#EBD39A] transition hover:border-gold hover:bg-white/20"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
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
            className="btn-gold px-3.5 py-2 text-[0.68rem] md:px-4 md:text-[0.7rem]"
          >
            Book Now
          </a>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-gold/35 bg-white/10 text-gold transition hover:bg-gold hover:text-obsidian md:hidden"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile Dropdown Navigation Menu */}
      {menuOpen && (
        <div className="mt-2 overflow-hidden rounded-2xl border border-gold/30 bg-[#120D09]/98 p-3 text-white shadow-[0_24px_60px_rgba(0,0,0,0.6)] md:hidden">
          <div className="grid grid-cols-2 gap-2">
            {NAV_LINKS.map((item) =>
              item.isNext ? (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center justify-center rounded-xl border px-3 py-2.5 text-[0.78rem] font-medium uppercase tracking-[0.1em] transition ${
                    item.highlight
                      ? 'border-gold/50 bg-gold/15 text-gold'
                      : 'border-white/10 bg-white/5 text-white/90 hover:border-gold/40 hover:text-gold'
                  }`}
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-center rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[0.78rem] font-medium uppercase tracking-[0.1em] text-white/90 transition hover:border-gold/40 hover:text-gold"
                >
                  {item.label}
                </a>
              )
            )}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-white/10 px-2 pt-2.5 text-[0.74rem] text-white/65">
            <Link href="/about" onClick={() => setMenuOpen(false)} className="hover:text-gold">
              About & Policies
            </Link>
            <a
              href="/#builder"
              onClick={() => {
                setMenuOpen(false);
                onBookNow?.();
              }}
              className="font-semibold text-gold"
            >
              Book Appointment →
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
