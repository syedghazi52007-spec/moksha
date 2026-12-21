'use client';

import { useRef } from 'react';
import { formatPKR } from '@/lib/format';
import { stepShelfCard, useCenterSpotlight } from '@/lib/useCenterSpotlight';
import type { BridalPackage } from '@/lib/types';

interface BridalPackagesProps {
  packages: BridalPackage[];
  selectedPackageIds?: number[];
  onSelectPackage: (pkg: BridalPackage) => void;
}

export default function BridalPackages({ packages, selectedPackageIds = [], onSelectPackage }: BridalPackagesProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  useCenterSpotlight(scrollerRef, packages.length, { defaultActiveIdx: 0 });

  const slide = (dir: -1 | 1) => {
    stepShelfCard(scrollerRef.current, dir, 350);
  };

  return (
    <section
      id="packages"
      className="relative z-[4] -mt-8 rounded-t-[36px] py-16 text-[#18120C] shadow-[0_-24px_60px_rgba(0,0,0,0.45)] md:py-24"
      style={{ background: 'linear-gradient(155deg, #FAF5EB 0%, #EFE2C8 100%)' }}
    >
      <div className="mx-auto max-w-[1260px] px-5 md:px-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-[#7D5B2B]">
              Curated Collections
            </div>
            <h2 className="mt-1 font-serif text-[clamp(2rem,3.8vw,3.15rem)] font-normal leading-[1.06] text-[#150F0A]">
              Bridal & Event Packages
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <p className="hidden max-w-[340px] text-[0.86rem] leading-relaxed text-[#52402F] md:block">
              Multi-day schedules automatically skip Tuesdays and studio holidays.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => slide(-1)}
                aria-label="Previous package"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#18120C]/25 bg-[#FFFBF4] text-lg text-[#18120C] transition hover:bg-[#18120C] hover:text-[#EBD39A]"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => slide(1)}
                aria-label="Next package"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#18120C]/25 bg-[#FFFBF4] text-lg text-[#18120C] transition hover:bg-[#18120C] hover:text-[#EBD39A]"
              >
                ›
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Scroll Track — handles 3 or 30 custom packages seamlessly */}
      <div
        ref={scrollerRef}
        className="spotlight-group no-scrollbar mx-auto flex max-w-[1380px] gap-5 overflow-x-auto -mt-4 px-[calc(50%-150px)] pb-14 pt-12 snap-x snap-mandatory md:px-14 md:pb-14 md:pt-12"
      >
        {packages.map((p, idx) => {
          const featured = idx === 0;
          const isPicked = selectedPackageIds.includes(p.id);
          const steps = p.summary
            .split(/\s*[·+]\s*/)
            .map((s) => s.trim())
            .filter(Boolean);

          return (
            <article
              key={p.id}
              className={`spot-item relative flex w-[300px] shrink-0 snap-center md:snap-start flex-col gap-4 rounded-[24px] p-6 md:w-[340px] md:p-7 ${
                featured
                  ? 'border border-[#CFA660]/60 bg-gradient-to-b from-[#211912] to-[#110D08] text-[#FAF2E4] shadow-[0_20px_46px_rgba(16,11,6,0.34)]'
                  : 'border border-[#A98443]/30 bg-[#FFFBF4] text-[#18120C] shadow-[0_12px_30px_rgba(74,52,26,0.1)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] ${
                    featured ? 'bg-[#EBD39A] text-[#110D08]' : 'bg-[#18120C] text-[#F1DDB0]'
                  }`}
                >
                  {featured ? 'Signature · ' : ''}
                  {p.days_count} Day{p.days_count > 1 ? 's' : ''}
                </span>
                <small
                  className={`text-[0.74rem] font-medium ${
                    featured ? 'text-[#EBD39A]/85' : 'text-[#6A553E]'
                  }`}
                >
                  Book {p.min_lead_days}d ahead
                </small>
              </div>

              <h3
                className={`font-serif text-[1.8rem] font-normal leading-tight ${
                  featured ? 'text-[#FFF7E8]' : 'text-[#16100B]'
                }`}
              >
                {p.name}
              </h3>

              <ul className="space-y-2">
                {steps.map((step, i) => (
                  <li
                    key={i}
                    className={`flex items-start gap-2.5 text-[0.85rem] leading-snug ${
                      featured ? 'text-[#E7D8C0]/85' : 'text-[#52402F]'
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                        featured ? 'bg-[#EBD39A]' : 'bg-[#A98443]'
                      }`}
                    />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>

              <div
                className={`mt-auto flex items-center justify-between border-t pt-4 ${
                  featured ? 'border-[#CFA660]/25' : 'border-[#18120C]/10'
                }`}
              >
                <div>
                  <div
                    className={`text-[0.62rem] uppercase tracking-[0.16em] ${
                      featured ? 'text-[#D6C2A3]' : 'text-[#7A634A]'
                    }`}
                  >
                    Starting from
                  </div>
                  <strong
                    className={`font-serif text-[1.5rem] ${
                      featured ? 'text-[#F1DDB0]' : 'text-[#16100B]'
                    }`}
                  >
                    {formatPKR(p.base_price_pkr)}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPackage(p)}
                  className={`${
                    isPicked
                      ? 'border border-[#22542b] bg-[#22542b] text-white'
                      : featured
                        ? 'btn-gold'
                        : 'btn-dark'
                  } rounded-full px-5 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.1em] transition`}
                >
                  {isPicked ? 'Selected ✓' : '+ Select'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
