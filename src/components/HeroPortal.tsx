'use client';

import { useEffect, useRef } from 'react';
import { waLink } from '@/lib/format';

interface HeroPortalProps {
  onBookNow: () => void;
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export default function HeroPortal({ onBookNow }: HeroPortalProps) {
  const stageRef = useRef<HTMLElement>(null);
  const videoWrapRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const embedRef = useRef<HTMLDivElement>(null);
  const leftDoorRef = useRef<HTMLDivElement>(null);
  const rightDoorRef = useRef<HTMLDivElement>(null);
  const portalInnerRef = useRef<HTMLDivElement>(null);
  const edgeLeftRef = useRef<HTMLDivElement>(null);
  const edgeRightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    let cur = 0;
    let target = 0;

    const updateTarget = () => {
      const stage = stageRef.current;
      if (!stage) return;
      const r = stage.getBoundingClientRect();
      const total = Math.max(1, stage.offsetHeight - window.innerHeight);
      target = clamp(-r.top / total, 0, 1);
    };

    const apply = (p: number) => {
      const textFade = 1 - clamp(p / 0.34);
      if (embedRef.current) {
        embedRef.current.style.opacity = textFade.toFixed(3);
        embedRef.current.style.transform = `translate3d(0, ${(-p * 56).toFixed(1)}px, 0)`;
      }

      if (videoWrapRef.current) {
        videoWrapRef.current.style.transform = `scale(${(1 + p * 0.05).toFixed(3)})`;
      }
      if (dimRef.current) {
        dimRef.current.style.opacity = (p * 0.45).toFixed(3);
      }

      const openP = clamp((p - 0.14) / 0.8);
      const eased = openP * openP * (3 - 2 * openP);
      const slidePct = (1 - eased) * 100;

      if (leftDoorRef.current) {
        leftDoorRef.current.style.transform = `translate3d(-${slidePct.toFixed(2)}%, 0, 0)`;
      }
      if (rightDoorRef.current) {
        rightDoorRef.current.style.transform = `translate3d(${slidePct.toFixed(2)}%, 0, 0)`;
      }

      const innerP = clamp((openP - 0.25) / 0.6);
      if (portalInnerRef.current) {
        portalInnerRef.current.style.opacity = innerP.toFixed(3);
        portalInnerRef.current.style.transform = `translate3d(0, ${((1 - innerP) * 24).toFixed(1)}px, 0)`;
      }

      const seamOpacity = openP > 0.02 && openP < 0.96 ? Math.sin(openP * Math.PI) * 0.9 : 0;
      if (edgeLeftRef.current) {
        edgeLeftRef.current.style.opacity = seamOpacity.toFixed(3);
        edgeLeftRef.current.style.transform = `translate3d(${(-eased * 50).toFixed(2)}vw, 0, 0)`;
      }
      if (edgeRightRef.current) {
        edgeRightRef.current.style.opacity = seamOpacity.toFixed(3);
        edgeRightRef.current.style.transform = `translate3d(${(eased * 50).toFixed(2)}vw, 0, 0)`;
      }
    };

    const tick = () => {
      cur += (target - cur) * 0.16;
      if (Math.abs(target - cur) < 0.001) {
        cur = target;
        apply(cur);
        raf = 0;
        return;
      }
      apply(cur);
      raf = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      updateTarget();
      if (!raf) raf = requestAnimationFrame(tick);
    };

    updateTarget();
    cur = target;
    apply(cur);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const secondaryHeroBtn =
    'inline-flex items-center justify-center rounded-full border border-[#EBD39A]/60 bg-[#1D150D]/90 font-semibold uppercase tracking-[0.14em] text-[#FFF8EA] shadow-[0_8px_22px_rgba(0,0,0,0.45)] transition hover:border-[#EBD39A] hover:bg-[#2C2014] hover:text-[#EBD39A]';

  return (
    <section ref={stageRef} id="top" className="relative h-[142svh] md:h-[165vh] bg-[#0A0806]">
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden bg-[#0A0806]">
        {/* ================= DESKTOP FULL-BLEED BACKGROUND VIDEO ================= */}
        <div
          ref={videoWrapRef}
          className="absolute inset-0 z-[1] hidden md:block will-change-transform"
        >
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster="/assets/hero_poster.jpg"
            className="h-full w-full object-cover"
            style={{ objectPosition: 'center 14%' }}
          >
            <source src="/assets/hero_1080p.mp4" type="video/mp4" />
          </video>
        </div>

        {/* Minimal scroll-dim layer (no heavy blackness on desktop idle!) */}
        <div
          ref={dimRef}
          className="pointer-events-none absolute inset-0 z-[2] hidden bg-[#090704] opacity-0 md:block will-change-[opacity]"
        />

        {/* Light desktop-only bottom vignette so video stays bright, rich, and vivid */}
        <div
          className="pointer-events-none absolute inset-0 z-[3] hidden md:block"
          style={{
            background:
              'linear-gradient(to bottom, rgba(10,8,6,0.28) 0%, transparent 16%, transparent 62%, rgba(10,8,6,0.72) 86%, rgba(10,8,6,0.95) 100%)',
          }}
        />

        {/* ================= HERO FOREGROUND (MOBILE STACK + DESKTOP OVERLAY) ================= */}
        <div
          ref={embedRef}
          className="absolute inset-0 z-[4] flex flex-col items-center justify-between pt-[64px] pb-5 text-center md:justify-end md:px-5 md:pt-0 md:pb-7 will-change-transform"
        >
          {/* Mobile-only warm champagne-gold & espresso ambient hero showcase (desktop untouched!) */}
          <div
            className="pointer-events-none absolute inset-0 -z-[1] md:hidden"
            style={{
              background:
                'radial-gradient(ellipse 96% 58% at 50% 35%, rgba(207,166,96,0.28) 0%, rgba(138,99,44,0.16) 36%, rgba(28,19,11,0.92) 70%, #0A0806 100%)',
            }}
          />
          <div className="relative flex w-full flex-1 flex-col items-center justify-center px-3 pt-4 pb-2 md:hidden">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#EBD39A]/35 bg-[#231910]/75 px-3.5 py-1 text-[0.58rem] font-semibold uppercase tracking-[0.24em] text-[#EBD39A] shadow-[0_6px_18px_rgba(0,0,0,0.4)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#EBD39A]" />
              Luxury Bridal &amp; Beauty Studio
            </div>

            <div className="relative w-full max-w-[440px]">
              {/* Soft warm gold halo behind video matched to golden sparkles */}
              <div
                className="pointer-events-none absolute -inset-3 -z-[1] rounded-3xl opacity-80 blur-2xl"
                style={{
                  background:
                    'radial-gradient(circle at 50% 50%, rgba(226,186,112,0.42) 0%, rgba(154,112,48,0.18) 52%, transparent 78%)',
                }}
              />
              <div className="relative w-full overflow-hidden rounded-[22px] border border-[#EBD39A]/35 bg-[#120D08] shadow-[0_18px_48px_rgba(0,0,0,0.62),0_0_0_1px_rgba(235,211,154,0.15)]">
                <video
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  poster="/assets/hero_poster.jpg"
                  className="block h-auto w-full object-contain"
                >
                  <source src="/assets/hero_1080p.mp4" type="video/mp4" />
                </video>
                {/* Gentle warm vignette melting video edges seamlessly into gold border */}
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-10"
                  style={{ background: 'linear-gradient(to top, rgba(20,14,9,0.72) 0%, transparent 100%)' }}
                />
              </div>
            </div>

            {/* Subtle luxury divider ornament connecting video to title */}
            <div className="mt-4 flex items-center gap-3 opacity-90">
              <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#EBD39A]/70" />
              <img
                src="/favicon-96x96.png"
                alt=""
                aria-hidden="true"
                className="h-6 w-6 rounded-full border border-[#EBD39A]/60 object-cover shadow-[0_0_12px_rgba(235,211,154,0.35)]"
              />
              <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#EBD39A]/70" />
            </div>
          </div>

          {/* Text + Solid High-Contrast Action Buttons */}
          <div
            className="w-full px-4 pb-1 pt-2 md:w-auto md:px-0 md:pb-0 md:pt-0"
            style={{ textShadow: '0 4px 20px rgba(0,0,0,0.92), 0 1px 4px rgba(0,0,0,0.9)' }}
          >
            <div className="mb-1.5 text-[0.68rem] font-medium uppercase tracking-[0.28em] text-[#EBD39A] md:mb-2 md:text-[0.72rem]">
              River Garden · Gujrat
            </div>
            <h1 className="font-serif text-[clamp(2.35rem,8.4vw,4.35rem)] font-normal leading-[0.98] tracking-[0.04em] text-[#FFF8EA]">
              Moksha by Adeela
            </h1>
            <p className="mx-auto mb-5 mt-2 max-w-[460px] text-[clamp(0.9rem,1.3vw,1.06rem)] font-light text-[#F4EAD5]/95 md:mb-5 md:mt-2.5">
              Where beauty meets elegance.
            </p>

            {/* Symmetric 2x2 grid on mobile with thick crisp backgrounds; inline row on desktop */}
            <div className="mx-auto grid w-full max-w-[360px] grid-cols-2 gap-2.5 md:flex md:max-w-none md:flex-wrap md:justify-center md:gap-3">
              <a
                href="#builder"
                onClick={onBookNow}
                className="btn-gold justify-center px-3 py-3 text-[0.7rem] font-bold shadow-[0_8px_22px_rgba(207,166,96,0.3)] md:px-6 md:py-3 md:text-[0.74rem]"
              >
                Book Appointment
              </a>
              <a
                href="#builder"
                className={`${secondaryHeroBtn} px-3 py-3 text-[0.7rem] md:px-6 md:py-3 md:text-[0.74rem]`}
              >
                Build Package
              </a>
              <a
                href="#tracker"
                className={`${secondaryHeroBtn} px-3 py-3 text-[0.7rem] md:px-6 md:py-3 md:text-[0.74rem]`}
              >
                Track Token
              </a>
              <a
                href={waLink('Assalam o Alaikum Moksha by Adeela! I would like to inquire about booking.')}
                target="_blank"
                rel="noreferrer"
                className={`${secondaryHeroBtn} px-3 py-3 text-[0.7rem] md:px-6 md:py-3 md:text-[0.74rem]`}
              >
                WhatsApp
              </a>
            </div>

            <div className="mt-5 flex flex-col items-center gap-1 text-[0.6rem] uppercase tracking-[0.24em] text-[#EBD39A]/90 md:mt-5 md:text-[0.64rem]">
              <span>Scroll to Explore</span>
              <span className="h-5 w-px bg-gradient-to-b from-[#CFA660] to-transparent animate-pulse md:h-6" />
            </div>
          </div>
        </div>

        {/* Left & Right Salon-Backed Espresso-Gold Split Curtains */}
        <div
          ref={leftDoorRef}
          className="pointer-events-none absolute inset-y-0 left-0 z-[5] w-1/2 overflow-hidden will-change-transform"
          style={{
            background: '#120D09',
            transform: 'translate3d(-100%, 0, 0)',
          }}
        >
          <img
            src="/assets/salon_interior.jpg"
            alt=""
            aria-hidden="true"
            className="h-full w-[200%] max-w-none object-cover opacity-35"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(125deg, rgba(13,9,6,0.88) 0%, rgba(28,20,13,0.78) 65%, rgba(44,32,20,0.85) 100%)',
            }}
          />
        </div>

        <div
          ref={rightDoorRef}
          className="pointer-events-none absolute inset-y-0 right-0 z-[5] w-1/2 overflow-hidden will-change-transform"
          style={{
            background: '#120D09',
            transform: 'translate3d(100%, 0, 0)',
          }}
        >
          <img
            src="/assets/salon_interior.jpg"
            alt=""
            aria-hidden="true"
            className="h-full w-[200%] max-w-none -translate-x-1/2 object-cover opacity-35"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(235deg, rgba(13,9,6,0.88) 0%, rgba(28,20,13,0.78) 65%, rgba(44,32,20,0.85) 100%)',
            }}
          />
        </div>

        {/* Curtain Content — Warm Antique Gold & Crisp Ivory */}
        <div
          ref={portalInnerRef}
          className="pointer-events-none absolute inset-0 z-[6] flex items-center justify-center px-6 opacity-0 will-change-transform"
          style={{ textShadow: '0 8px 30px rgba(0,0,0,0.65)' }}
        >
          <div className="max-w-[700px] text-center">
            <div className="inline-block rounded-full border border-[#EBD39A]/50 bg-[#1A130C]/75 px-4 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-[#EBD39A]">
              Signature Menu
            </div>
            <h2 className="mt-4 font-serif text-[clamp(2.1rem,5.2vw,4.5rem)] font-normal leading-[1.04] text-[#FAF5EB]">
              Crafted Around
              <br />
              <span className="text-[#EBD39A]">Unhurried Luxury</span>
            </h2>
            <p className="mx-auto mt-4 max-w-[500px] text-[0.92rem] leading-relaxed text-[#EFE3CC]/90 md:text-[0.98rem]">
              Explore our signature hair, bridal makeup, skin aesthetics, nails, and organic mehendi menu.
            </p>
          </div>
        </div>

        <div ref={edgeLeftRef} className="portal-edge left-1/2" />
        <div ref={edgeRightRef} className="portal-edge right-1/2" />
      </div>
    </section>
  );
}
