'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { formatPKR } from '@/lib/format';
import { stepShelfCard, useCenterSpotlight } from '@/lib/useCenterSpotlight';
import type { ProductItem, ServiceItem } from '@/lib/types';

interface ScrollShelfProps {
  id: string;
  kicker: string;
  title: string;
  note: string;
  hint: string;
  bgClass: string;
  variant?: 'dark' | 'warm';
  services?: ServiceItem[];
  products?: ProductItem[];
  selectedServiceIds?: number[];
  onToggleService?: (id: number) => void;
  onAddProduct?: (product: ProductItem) => void;
}

export default function ScrollShelf({
  id,
  kicker,
  title,
  note,
  hint,
  bgClass,
  variant = 'dark',
  services,
  products,
  selectedServiceIds = [],
  onToggleService,
  onAddProduct,
}: ScrollShelfProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);
  const [activeCat, setActiveCat] = useState('All');

  const isDark = variant === 'dark';

  const categories = useMemo(() => {
    const list = new Set<string>(['All']);
    services?.forEach((s) => list.add(s.category));
    products?.forEach((p) => list.add(p.category));
    return Array.from(list);
  }, [services, products]);

  const shownServices = useMemo(
    () => (activeCat === 'All' ? services : services?.filter((s) => s.category === activeCat)),
    [services, activeCat]
  );

  const shownProducts = useMemo(
    () => (activeCat === 'All' ? products : products?.filter((p) => p.category === activeCat)),
    [products, activeCat]
  );

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const updateBar = () => {
      const max = Math.max(1, el.scrollWidth - el.clientWidth);
      const pct = Math.max(0, Math.min(1, el.scrollLeft / max));
      if (barRef.current) barRef.current.style.width = `${(pct * 100).toFixed(1)}%`;
      if (pctRef.current) pctRef.current.textContent = `${Math.round(pct * 100)}%`;
    };

    el.scrollLeft = 0;
    updateBar();
    el.addEventListener('scroll', updateBar, { passive: true });
    window.addEventListener('resize', updateBar, { passive: true });
    return () => {
      el.removeEventListener('scroll', updateBar);
      window.removeEventListener('resize', updateBar);
    };
  }, [shownServices, shownProducts]);

  useCenterSpotlight(scrollerRef, `${activeCat}-${shownServices?.length ?? 0}-${shownProducts?.length ?? 0}`);

  const slide = (dir: -1 | 1) => {
    stepShelfCard(scrollerRef.current, dir, 340);
  };

  return (
    <section id={id} className={`relative overflow-hidden py-16 md:py-24 ${bgClass}`}>
      <div className="mx-auto mb-5 max-w-[1260px] px-5 md:px-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div
              className={`text-[0.7rem] font-semibold uppercase tracking-[0.24em] ${
                isDark ? 'text-[#EBD39A]' : 'text-[#7D5B2B]'
              }`}
            >
              {kicker}
            </div>
            <h2
              className={`mt-1 font-serif text-[clamp(2.1rem,3.8vw,3.15rem)] font-normal leading-[1.06] ${
                isDark ? 'text-[#FFF7E8]' : 'text-[#150F0A]'
              }`}
            >
              {title}
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <p
              className={`hidden max-w-[340px] text-[0.88rem] leading-relaxed md:block ${
                isDark ? 'text-[#E2D3BC]/75' : 'text-[#52402F]'
              }`}
            >
              {note}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => slide(-1)}
                aria-label="Scroll left"
                className={`flex h-10 w-10 items-center justify-center rounded-full border text-lg transition ${
                  isDark
                    ? 'border-[#CFA660]/45 bg-[#1D1610] text-[#EBD39A] hover:border-[#F1DDB0] hover:bg-[#2C2117]'
                    : 'border-[#18120C]/25 bg-[#FAF5EB] text-[#18120C] hover:bg-[#18120C] hover:text-[#F1DDB0]'
                }`}
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => slide(1)}
                aria-label="Scroll right"
                className={`flex h-10 w-10 items-center justify-center rounded-full border text-lg transition ${
                  isDark
                    ? 'border-[#CFA660]/45 bg-[#1D1610] text-[#EBD39A] hover:border-[#F1DDB0] hover:bg-[#2C2117]'
                    : 'border-[#18120C]/25 bg-[#FAF5EB] text-[#18120C] hover:bg-[#18120C] hover:text-[#F1DDB0]'
                }`}
              >
                ›
              </button>
            </div>
          </div>
        </div>

        {/* Category-wise filter chips */}
        {categories.length > 2 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCat(cat)}
                className={`rounded-full border px-4 py-1.5 text-[0.76rem] font-medium tracking-[0.04em] transition ${
                  activeCat === cat
                    ? 'border-[#150F0A] bg-[#150F0A] text-[#EBD39A]'
                    : isDark
                      ? 'border-[#CFA660]/35 bg-[#1A130D] text-[#EBD39A] hover:border-[#EBD39A]'
                      : 'border-[#150F0A]/20 bg-[#FAF5EB]/90 text-[#150F0A] hover:border-[#150F0A]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Natural horizontal shelf + dramatic zero-lag spotlight pop on hover */}
      <div
        ref={scrollerRef}
        className="spotlight-group no-scrollbar mx-auto flex max-w-[1440px] gap-5 overflow-x-auto -mt-4 px-[calc(50%-134px)] pb-14 pt-12 snap-x snap-mandatory md:px-14 md:pb-14 md:pt-12"
      >
        {shownServices?.map((s) => {
          const active = selectedServiceIds.includes(s.id);
          return (
            <article
              key={s.id}
              className={`spot-card spot-item snap-center md:snap-start ${isDark ? 'spot-card-dark' : 'spot-card-warm'}`}
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-[#1D1610]">
                <img
                  src={s.image_url}
                  alt={s.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-3 top-3 rounded-full bg-[#110C08]/88 px-3 py-1 text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-[#EBD39A]">
                  {s.category}
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-1.5 p-4">
                <h3
                  className={`font-serif text-[1.45rem] font-medium leading-tight ${
                    isDark ? 'text-[#FFF7E8]' : 'text-[#18120C]'
                  }`}
                >
                  {s.name}
                </h3>
                <span
                  className={`text-[0.78rem] ${isDark ? 'text-[#D8C6AB]/75' : 'text-[#665441]'}`}
                >
                  {s.duration_min} min
                </span>
                <div
                  className={`mt-auto flex items-center justify-between border-t pt-3 ${
                    isDark ? 'border-[#CFA660]/20' : 'border-[#18120C]/10'
                  }`}
                >
                  <strong
                    className={`text-[0.95rem] ${isDark ? 'text-[#EBD39A]' : 'text-[#18120C]'}`}
                  >
                    {formatPKR(s.price_pkr)}
                  </strong>
                  <button
                    type="button"
                    onClick={() => onToggleService?.(s.id)}
                    className={`rounded-full border px-3.5 py-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.08em] transition ${
                      active
                        ? 'border-[#150F0A] bg-[#150F0A] text-[#EBD39A]'
                        : isDark
                          ? 'border-[#CFA660]/45 text-[#F6EFE2] hover:border-[#EBD39A] hover:bg-[#EBD39A] hover:text-[#110D08]'
                          : 'border-[#18120C]/25 text-[#18120C] hover:border-[#18120C] hover:bg-[#18120C] hover:text-[#EBD39A]'
                    }`}
                  >
                    {active ? 'Added ✓' : '+ Add'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}

        {shownProducts?.map((p) => (
          <article
            key={p.id}
            className={`spot-card spot-item snap-center md:snap-start ${isDark ? 'spot-card-dark' : 'spot-card-warm'}`}
          >
            <div className="relative aspect-[4/3] overflow-hidden bg-[#1D1610]">
              <img
                src={p.image_url}
                alt={p.name}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              <span className="absolute left-3 top-3 rounded-full bg-[#110C08]/88 px-3 py-1 text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-[#EBD39A]">
                {p.category} · {p.size_label}
              </span>
            </div>
            <div className="flex flex-1 flex-col gap-1.5 p-4">
              <h3
                className={`font-serif text-[1.45rem] font-medium leading-tight ${
                  isDark ? 'text-[#FFF7E8]' : 'text-[#18120C]'
                }`}
              >
                {p.name}
              </h3>
              <div
                className={`mt-auto flex items-center justify-between border-t pt-3 ${
                  isDark ? 'border-[#CFA660]/20' : 'border-[#18120C]/10'
                }`}
              >
                <strong
                  className={`text-[0.95rem] ${isDark ? 'text-[#EBD39A]' : 'text-[#18120C]'}`}
                >
                  {formatPKR(p.price_pkr)}
                </strong>
                <button
                  type="button"
                  onClick={() => onAddProduct?.(p)}
                  className={`rounded-full border px-3.5 py-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.08em] transition ${
                    isDark
                      ? 'border-[#CFA660]/45 text-[#F6EFE2] hover:border-[#EBD39A] hover:bg-[#EBD39A] hover:text-[#110D08]'
                      : 'border-[#18120C]/25 text-[#18120C] hover:border-[#18120C] hover:bg-[#18120C] hover:text-[#EBD39A]'
                  }`}
                >
                  + Cart
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="mx-auto mt-1 flex max-w-[1260px] items-center gap-3.5 px-5 md:px-14">
        <span
          className={`whitespace-nowrap text-[0.68rem] uppercase tracking-[0.16em] ${
            isDark ? 'text-[#D8C6AB]/70' : 'text-[#5C4936]'
          }`}
        >
          {hint}
        </span>
        <div
          className={`h-[2px] flex-1 overflow-hidden rounded-full ${
            isDark ? 'bg-[#CFA660]/20' : 'bg-[#18120C]/15'
          }`}
        >
          <div
            ref={barRef}
            className={`h-full w-0 transition-[width] duration-150 ${
              isDark
                ? 'bg-gradient-to-r from-[#CFA660] to-[#F1DDB0]'
                : 'bg-gradient-to-r from-[#7D5B2B] to-[#18120C]'
            }`}
          />
        </div>
        <span
          ref={pctRef}
          className={`text-[0.68rem] uppercase tracking-[0.16em] ${
            isDark ? 'text-[#EBD39A]' : 'text-[#5C4936]'
          }`}
        >
          0%
        </span>
      </div>
    </section>
  );
}
