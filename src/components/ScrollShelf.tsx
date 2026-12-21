'use client';

import { useEffect, useRef } from 'react';
import { formatPKR } from '@/lib/format';
import type { ProductItem, ServiceItem } from '@/lib/types';

interface ScrollShelfProps {
  id: string;
  kicker: string;
  title: string;
  note: string;
  hint: string;
  bgClass: string;
  direction?: 'left' | 'right';
  services?: ServiceItem[];
  products?: ProductItem[];
  selectedServiceIds?: number[];
  onToggleService?: (id: number) => void;
  onAddProduct?: (product: ProductItem) => void;
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export default function ScrollShelf({
  id,
  kicker,
  title,
  note,
  hint,
  bgClass,
  direction = 'left',
  services,
  products,
  selectedServiceIds = [],
  onToggleService,
  onAddProduct,
}: ScrollShelfProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let raf = 0;
    let cur = 0;

    const tick = () => {
      if (window.innerWidth > 768 && sectionRef.current && trackRef.current) {
        const r = sectionRef.current.getBoundingClientRect();
        const total = Math.max(1, sectionRef.current.offsetHeight - window.innerHeight);
        const tgt = clamp(-r.top / total, 0, 1);
        cur = lerp(cur, tgt, 0.12);

        const maxShift = Math.max(0, trackRef.current.scrollWidth - window.innerWidth + 110);
        const x = direction === 'left' ? -cur * maxShift : -maxShift + cur * maxShift;
        trackRef.current.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;

        if (barRef.current) barRef.current.style.width = `${(cur * 100).toFixed(1)}%`;
        if (pctRef.current) pctRef.current.textContent = `${Math.round(cur * 100)}%`;
      } else if (trackRef.current) {
        trackRef.current.style.transform = 'none';
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [direction]);

  return (
    <section
      ref={sectionRef}
      id={id}
      className={`relative ${bgClass} h-auto md:h-[220vh]`}
    >
      <div className="relative flex h-auto flex-col justify-center overflow-hidden px-5 py-16 md:sticky md:top-0 md:h-screen md:px-14 md:py-0">
        <div className="mx-auto mb-5 w-full max-w-[1260px]">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-gold-dark">
                {kicker}
              </div>
              <h2 className="mt-1 font-serif text-[clamp(2.1rem,3.8vw,3.15rem)] font-normal leading-[1.06] text-ink">
                {title}
              </h2>
            </div>
            <p className="max-w-[390px] text-[0.88rem] leading-relaxed text-muted">{note}</p>
          </div>
        </div>

        <div className="w-full overflow-x-auto pb-5 pt-4 md:overflow-visible snap-x snap-mandatory">
          <div ref={trackRef} className="spot-track flex w-max gap-6 will-change-transform">
            {services?.map((s) => {
              const active = selectedServiceIds.includes(s.id);
              return (
                <article key={s.id} className="spot-card snap-start">
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <img src={s.image_url} alt={s.name} loading="lazy" className="h-full w-full object-cover" />
                    <span className="absolute left-3 top-3 rounded-full bg-obsidian/70 px-3 py-1 text-[0.64rem] uppercase tracking-[0.14em] text-gold backdrop-blur-md">
                      {s.category}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 p-4">
                    <h3 className="font-serif text-[1.48rem] font-medium leading-tight text-ink">{s.name}</h3>
                    <span className="text-[0.78rem] text-muted">{s.duration_min} min</span>
                    <div className="mt-auto flex items-center justify-between border-t border-ink/10 pt-2.5">
                      <strong className="text-[0.95rem] text-ink">{formatPKR(s.price_pkr)}</strong>
                      <button
                        onClick={() => onToggleService?.(s.id)}
                        className={`rounded-full border px-3.5 py-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.08em] transition ${
                          active
                            ? 'border-obsidian bg-obsidian text-gold'
                            : 'border-ink/20 text-ink hover:border-obsidian hover:bg-obsidian hover:text-gold'
                        }`}
                      >
                        {active ? 'Added' : '+ Add'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}

            {products?.map((p) => (
              <article key={p.id} className="spot-card w-[285px] snap-start">
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img src={p.image_url} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
                  <span className="absolute left-3 top-3 rounded-full bg-obsidian/70 px-3 py-1 text-[0.64rem] uppercase tracking-[0.14em] text-gold backdrop-blur-md">
                    {p.category} · {p.size_label}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-4">
                  <h3 className="font-serif text-[1.45rem] font-medium leading-tight text-ink">{p.name}</h3>
                  <div className="mt-auto flex items-center justify-between border-t border-ink/10 pt-2.5">
                    <strong className="text-[0.95rem] text-ink">{formatPKR(p.price_pkr)}</strong>
                    <button
                      onClick={() => onAddProduct?.(p)}
                      className="rounded-full border border-ink/20 px-3.5 py-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-ink transition hover:border-obsidian hover:bg-obsidian hover:text-gold"
                    >
                      + Cart
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="mx-auto mt-3 hidden w-full max-w-[1260px] items-center gap-3.5 md:flex">
          <span className="whitespace-nowrap text-[0.68rem] uppercase tracking-[0.16em] text-muted">
            {hint}
          </span>
          <div className="h-[2px] flex-1 overflow-hidden rounded-full bg-ink/15">
            <div ref={barRef} className="h-full w-0 bg-gradient-to-r from-gold-dark to-obsidian" />
          </div>
          <span ref={pctRef} className="text-[0.68rem] uppercase tracking-[0.16em] text-muted">
            0%
          </span>
        </div>
      </div>
    </section>
  );
}
