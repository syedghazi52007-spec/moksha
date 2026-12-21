'use client';

import { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { stepShelfCard, useCenterSpotlight } from '@/lib/useCenterSpotlight';

export interface GalleryItem {
  id: number;
  title: string;
  tag: string;
  image_url: string;
}

export default function GallerySection({ items }: { items: GalleryItem[] }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<GalleryItem | null>(null);

  useCenterSpotlight(scrollerRef, items.length);

  if (!items.length) return null;

  const slide = (dir: -1 | 1) => {
    stepShelfCard(scrollerRef.current, dir, 320);
  };

  return (
    <section
      id="gallery"
      className="relative overflow-hidden bg-gradient-to-b from-[#120D09] to-[#1A130D] py-16 text-[#FAF5EB] md:py-24"
    >
      <div className="mx-auto max-w-[1260px] px-5 md:px-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-[#EBD39A]">
              Portfolio
            </div>
            <h2 className="mt-1 font-serif text-[clamp(2rem,3.8vw,3.1rem)] font-normal leading-[1.06] text-[#FFF7E8]">
              Brides & Studio Moments
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => slide(-1)}
              aria-label="Previous photo"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#CFA660]/45 bg-[#1D1610] text-lg text-[#EBD39A] hover:bg-[#2E2318]"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => slide(1)}
              aria-label="Next photo"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#CFA660]/45 bg-[#1D1610] text-lg text-[#EBD39A] hover:bg-[#2E2318]"
            >
              ›
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="spotlight-group no-scrollbar mx-auto flex max-w-[1440px] gap-4 overflow-x-auto -mt-4 px-[calc(50%-125px)] pb-14 pt-12 snap-x snap-mandatory md:px-14 md:pb-14 md:pt-12"
      >
        {items.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setActive(g)}
            className="spot-item group relative h-[320px] w-[250px] shrink-0 snap-center md:snap-start overflow-hidden rounded-[22px] border border-[#CFA660]/30 bg-[#1B140E] text-left md:h-[360px] md:w-[285px]"
          >
            <img
              src={g.image_url}
              alt={g.title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D0906]/90 via-transparent to-transparent" />
            <div className="absolute bottom-4 left-4 right-4">
              <span className="inline-block rounded-full bg-[#EBD39A] px-2.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-[#110D08]">
                {g.tag}
              </span>
              <div className="mt-1.5 font-serif text-[1.35rem] leading-tight text-[#FFF7E8]">
                {g.title}
              </div>
            </div>
          </button>
        ))}
      </div>

      {active && (
        <div
          onClick={() => setActive(null)}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4"
        >
          <div className="relative max-h-[90vh] max-w-[780px]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setActive(null)}
              className="absolute -top-11 right-0 rounded-full border border-[#EBD39A]/50 p-2 text-[#EBD39A] hover:bg-[#EBD39A]/20"
            >
              <X className="h-5 w-5" />
            </button>
            <img src={active.image_url} alt={active.title} className="max-h-[80vh] w-auto rounded-2xl border border-[#CFA660]/40 object-contain" />
            <div className="mt-3 text-center font-serif text-[1.4rem] text-[#EBD39A]">{active.title}</div>
          </div>
        </div>
      )}
    </section>
  );
}
