'use client';

import { useEffect, useRef } from 'react';

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export default function StudioParallax() {
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    let raf = 0;
    let cur = 0;

    const tick = () => {
      if (frameRef.current) {
        const sr = frameRef.current.getBoundingClientRect();
        if (sr.top < window.innerHeight * 1.2 && sr.bottom > -120) {
          const raw = clamp((window.innerHeight - sr.top) / (window.innerHeight + sr.height * 0.4));
          cur = lerp(cur, raw, 0.12);
          const scale = lerp(0.86, 1, clamp(cur * 1.45));
          const rad = lerp(48, 24, clamp(cur * 1.45));
          frameRef.current.style.transform = `scale(${scale.toFixed(3)})`;
          frameRef.current.style.borderRadius = `${rad.toFixed(1)}px`;
          if (imgRef.current) {
            imgRef.current.style.transform = `translateY(${((cur - 0.5) * 64).toFixed(1)}px)`;
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <section id="studio" className="relative overflow-hidden bg-obsidian px-5 pb-28 pt-20 text-ivory md:px-14 md:pb-36 md:pt-28">
      <div className="mx-auto max-w-[1260px]">
        <div
          ref={frameRef}
          className="relative min-h-[440px] overflow-hidden rounded-[36px] border border-gold/30 shadow-[0_34px_80px_rgba(0,0,0,0.52)] will-change-transform"
        >
          <img
            ref={imgRef}
            src="/assets/salon_interior.jpg"
            alt="Moksha by Adeela Studio Interior"
            className="absolute inset-0 -top-[13%] h-[126%] w-full object-cover brightness-[0.72] will-change-transform"
          />
          <div
            className="relative z-[2] flex min-h-[440px] flex-col justify-between gap-7 p-7 md:p-14"
            style={{ background: 'linear-gradient(to top, rgba(15,13,11,0.9), rgba(15,13,11,0.18))' }}
          >
            <div>
              <div className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-gold">
                The Studio
              </div>
              <h2 className="mt-2 max-w-[640px] font-serif text-[clamp(2rem,3.8vw,3.2rem)] font-normal leading-[1.1] text-white">
                A quiet, sunlit sanctuary built around calm, unhurried luxury.
              </h2>
            </div>

            <div className="grid max-w-[720px] grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-[18px] border border-gold/30 bg-white/10 px-5 py-4 backdrop-blur-lg">
                <div className="font-serif text-[1.85rem] text-gold-bright">4.9 ★</div>
                <div className="mt-1 text-[0.68rem] uppercase tracking-[0.16em] text-white/75">94 Reviews</div>
              </div>
              <div className="rounded-[18px] border border-gold/30 bg-white/10 px-5 py-4 backdrop-blur-lg">
                <div className="font-serif text-[1.85rem] text-gold-bright">Wed–Mon</div>
                <div className="mt-1 text-[0.68rem] uppercase tracking-[0.16em] text-white/75">11AM – 7:30PM</div>
              </div>
              <div className="rounded-[18px] border border-gold/30 bg-white/10 px-5 py-4 backdrop-blur-lg">
                <div className="font-serif text-[1.85rem] text-gold-bright">Gujrat</div>
                <div className="mt-1 text-[0.68rem] uppercase tracking-[0.16em] text-white/75">River Garden</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
