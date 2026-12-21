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
      className="relative z-[4] -mt-8 rounded-t-[36px] px-5 py-20 text-[#18120C] shadow-[0_-24px_60px_rgba(0,0,0,0.45)] md:px-14 md:py-24"
      style={{ background: 'linear-gradient(155deg, #EDE1CE 0%, #DCC6A6 100%)' }}
    >
      <div className="mx-auto max-w-[1260px]">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-[#7D5B2B]">
              Curated Collections
            </div>
            <h2 className="mt-1 font-serif text-[clamp(2.1rem,3.8vw,3.15rem)] font-normal leading-[1.06] text-[#150F0A]">
              Bridal & Event Packages
            </h2>
          </div>
          <p className="max-w-[390px] text-[0.88rem] leading-relaxed text-[#52402F]">
            Multi-day schedules automatically skip Tuesdays and studio holidays.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {packages.map((p, idx) => {
            const featured = idx === 0;
            const steps = p.summary
              .split(/\s*[·+]\s*/)
              .map((s) => s.trim())
              .filter(Boolean);

            return (
              <article
                key={p.id}
                className={`relative flex flex-col gap-4 rounded-[24px] p-7 transition duration-200 hover:-translate-y-1.5 ${
                  featured
                    ? 'border border-[#CFA660]/55 bg-gradient-to-b from-[#211912] to-[#110D08] text-[#FAF2E4] shadow-[0_24px_54px_rgba(16,11,6,0.38)]'
                    : 'border border-[#A98443]/30 bg-[#FCF7EF] text-[#18120C] shadow-[0_14px_34px_rgba(74,52,26,0.12)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] ${
                      featured
                        ? 'bg-[#EBD39A] text-[#110D08]'
                        : 'bg-[#18120C] text-[#F1DDB0]'
                    }`}
                  >
                    {featured ? 'Signature · ' : ''}
                    {p.days_count} Day{p.days_count > 1 ? 's' : ''}
                  </span>
                  <small
                    className={`text-[0.76rem] font-medium ${
                      featured ? 'text-[#EBD39A]/85' : 'text-[#6A553E]'
                    }`}
                  >
                    {p.min_lead_days}d lead
                  </small>
                </div>

                <h3
                  className={`font-serif text-[1.9rem] font-normal leading-tight ${
                    featured ? 'text-[#FFF7E8]' : 'text-[#16100B]'
                  }`}
                >
                  {p.name}
                </h3>

                <ul className="space-y-2">
                  {steps.map((step, i) => (
                    <li
                      key={i}
                      className={`flex items-start gap-2.5 text-[0.86rem] leading-snug ${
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
                      className={`font-serif text-[1.55rem] ${
                        featured ? 'text-[#F1DDB0]' : 'text-[#16100B]'
                      }`}
                    >
                      {formatPKR(p.base_price_pkr)}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectPackage(p)}
                    className={featured ? 'btn-gold px-5 py-2.5 text-[0.72rem]' : 'btn-dark px-5 py-2.5 text-[0.72rem]'}
                  >
                    Select
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
