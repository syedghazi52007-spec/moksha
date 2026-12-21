'use client';

import { useEffect, useRef } from 'react';

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export default function StudioParallax() {
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    let raf = 0;

    const update = () => {
      raf = 0;
      const frame = frameRef.current;
      if (!frame) return;
      const sr = frame.getBoundingClientRect();
      if (sr.top < window.innerHeight * 1.15 && sr.bottom > -120) {
        const cur = clamp((window.innerHeight - sr.top) / (window.innerHeight + sr.height * 0.4));
        const scale = 0.94 + clamp(cur * 1.35) * 0.06;
        frame.style.transform = `scale(${scale.toFixed(3)})`;
        if (imgRef.current) {
          imgRef.current.style.transform = `translate3d(0, ${((cur - 0.5) * 44).toFixed(1)}px, 0)`;
        }
      }
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section
      id="studio"
      className="relative overflow-hidden bg-[#0A0806] px-5 pb-24 pt-16 text-[#F7EFE2] md:px-14 md:pb-32 md:pt-24"
    >
      <div className="mx-auto max-w-[1260px]">
        <div
          ref={frameRef}
          className="relative min-h-[430px] overflow-hidden rounded-[28px] border border-[#CFA660]/30 shadow-[0_30px_70px_rgba(0,0,0,0.55)] will-change-transform"
        >
          <img
            ref={imgRef}
            src="/assets/salon_interior.jpg"
            alt="Moksha by Adeela Studio Interior"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 -top-[10%] h-[120%] w-full object-cover brightness-[0.72] will-change-transform"
          />
          <div
            className="relative z-[2] flex min-h-[430px] flex-col justify-between gap-7 p-7 md:p-14"
            style={{
              background: 'linear-gradient(to top, rgba(10,8,6,0.92), rgba(10,8,6,0.22))',
            }}
          >
            <div>
              <div className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-[#EBD39A]">
                The Studio
              </div>
              <h2 className="mt-2 max-w-[640px] font-serif text-[clamp(2rem,3.8vw,3.2rem)] font-normal leading-[1.1] text-[#FFF7E8]">
                A quiet, sunlit sanctuary built around calm, unhurried luxury.
              </h2>
            </div>

            <div className="grid max-w-[720px] grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-[18px] border border-[#CFA660]/35 bg-[#120D08]/78 px-5 py-4">
                <div className="font-serif text-[1.85rem] text-[#F1DDB0]">4.9 ★</div>
                <div className="mt-1 text-[0.68rem] uppercase tracking-[0.16em] text-[#E4D5BC]/80">
                  Google Rated
                </div>
              </div>
              <div className="rounded-[18px] border border-[#CFA660]/35 bg-[#120D08]/78 px-5 py-4">
                <div className="font-serif text-[1.85rem] text-[#F1DDB0]">Wed–Mon</div>
                <div className="mt-1 text-[0.68rem] uppercase tracking-[0.16em] text-[#E4D5BC]/80">
                  11AM – 7:30PM
                </div>
              </div>
              <div className="rounded-[18px] border border-[#CFA660]/35 bg-[#120D08]/78 px-5 py-4">
                <div className="font-serif text-[1.85rem] text-[#F1DDB0]">Gujrat</div>
                <div className="mt-1 text-[0.68rem] uppercase tracking-[0.16em] text-[#E4D5BC]/80">
                  River Garden
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
