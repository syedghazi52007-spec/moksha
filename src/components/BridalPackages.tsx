'use client';

import { formatPKR } from '@/lib/format';
import type { BridalPackage } from '@/lib/types';

interface BridalPackagesProps {
  packages: BridalPackage[];
  onSelectPackage: (pkg: BridalPackage) => void;
}

export default function BridalPackages({ packages, onSelectPackage }: BridalPackagesProps) {
  return (
    <section
      id="packages"
      className="relative z-[4] -mt-8 rounded-t-[36px] px-5 py-20 text-ink shadow-[0_-24px_60px_rgba(0,0,0,0.35)] md:px-14 md:py-24"
      style={{ background: 'linear-gradient(160deg, #F5EADA 0%, #E7D5BA 100%)' }}
    >
      <div className="mx-auto max-w-[1260px]">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-gold-dark">
              Curated
            </div>
            <h2 className="mt-1 font-serif text-[clamp(2.1rem,3.8vw,3.15rem)] font-normal leading-[1.06]">
              Bridal & Event Packages
            </h2>
          </div>
          <p className="max-w-[390px] text-[0.88rem] leading-relaxed text-muted">
            Multi-day schedules automatically skip Tuesdays and studio holidays.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {packages.map((p) => (
            <article
              key={p.id}
              className="flex flex-col gap-3 rounded-[22px] border border-white/90 bg-white/75 p-7 shadow-[0_14px_36px_rgba(92,68,38,0.08)] backdrop-blur-lg transition duration-300 hover:-translate-y-2 hover:shadow-[0_26px_52px_rgba(92,68,38,0.16)]"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-obsidian px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-gold-bright">
                  {p.days_count} Day{p.days_count > 1 ? 's' : ''}
                </span>
                <small className="text-[0.78rem] text-muted">{p.min_lead_days}d lead</small>
              </div>
              <h3 className="font-serif text-[1.85rem] font-normal leading-tight text-ink">{p.name}</h3>
              <p className="text-[0.86rem] leading-relaxed text-muted">{p.summary}</p>
              <div className="mt-auto flex items-center justify-between border-t border-ink/10 pt-3.5">
                <strong className="font-serif text-[1.5rem]">{formatPKR(p.base_price_pkr)}</strong>
                <button
                  onClick={() => onSelectPackage(p)}
                  className="btn-dark px-4 py-2 text-[0.7rem]"
                >
                  Select
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
