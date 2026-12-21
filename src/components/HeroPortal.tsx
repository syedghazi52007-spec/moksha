'use client';

import { useEffect, useRef } from 'react';
import { waLink } from '@/lib/format';

interface HeroPortalProps {
  onBookNow: () => void;
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export default function HeroPortal({ onBookNow }: HeroPortalProps) {
  const stageRef = useRef<HTMLElement>(null);
  const videoWrapRef = useRef<HTMLDivElement>(null);
  const embedRef = useRef<HTMLDivElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);
  const portalInnerRef = useRef<HTMLDivElement>(null);
  const edgeLeftRef = useRef<HTMLDivElement>(null);
  const edgeRightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    let cur = 0;

    const tick = () => {
      const stage = stageRef.current;
      if (stage) {
        const r = stage.getBoundingClientRect();
        const total = Math.max(1, stage.offsetHeight - window.innerHeight);
        const tgt = clamp(-r.top / total, 0, 1);
        cur = lerp(cur, tgt, 0.14);

        const textFade = 1 - clamp(cur / 0.34);
        if (embedRef.current) {
          embedRef.current.style.opacity = textFade.toFixed(3);
          embedRef.current.style.transform = `translateY(${(-cur * 90).toFixed(1)}px) scale(${(1 + cur * 0.06).toFixed(3)})`;
        }
        if (videoWrapRef.current) {
          videoWrapRef.current.style.transform = `scale(${(1 + cur * 0.12).toFixed(3)})`;
          videoWrapRef.current.style.filter = `brightness(${(1 - cur * 0.42).toFixed(3)})`;
        }

        const openP = clamp((cur - 0.12) / 0.84);
        const eased = openP * openP * (3 - 2 * openP);
        const insetX = (1 - eased) * 50;
        const insetY = (1 - eased) * 10;
        const rad = Math.round((1 - eased) * 120);

        if (portalRef.current) {
          portalRef.current.style.clipPath = `inset(${insetY.toFixed(2)}% ${insetX.toFixed(2)}% ${insetY.toFixed(2)}% ${insetX.toFixed(2)}% round ${rad}px)`;
        }
        const innerP = clamp((openP - 0.2) / 0.65);
        if (portalInnerRef.current) {
          portalInnerRef.current.style.opacity = innerP.toFixed(3);
          portalInnerRef.current.style.transform = `scale(${lerp(0.84, 1, innerP).toFixed(3)})`;
        }
        const seamOpacity = openP > 0.02 && openP < 0.98 ? Math.sin(openP * Math.PI) * 0.95 : 0;
        if (edgeLeftRef.current) {
          edgeLeftRef.current.style.opacity = seamOpacity.toFixed(3);
          edgeLeftRef.current.style.left = `${insetX.toFixed(2)}%`;
        }
        if (edgeRightRef.current) {
          edgeRightRef.current.style.opacity = seamOpacity.toFixed(3);
          edgeRightRef.current.style.right = `${insetX.toFixed(2)}%`;
        }
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <section ref={stageRef} id="top" className="relative h-[165vh] md:h-[195vh] bg-obsidian">
      <div className="sticky top-0 h-screen w-full overflow-hidden bg-obsidian">
        <div ref={videoWrapRef} className="absolute inset-0 z-[1] will-change-transform">
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            poster="/assets/hero_poster.jpg"
            className="h-full w-full object-cover"
            style={{ objectPosition: 'center 22%' }}
          >
            <source src="/assets/hero_1080p.mp4" type="video/mp4" />
          </video>
        </div>

        <div
          className="pointer-events-none absolute inset-0 z-[2]"
          style={{
            background:
              'linear-gradient(to bottom, rgba(15,13,11,0.42) 0%, transparent 26%, transparent 56%, rgba(15,13,11,0.92) 96%, #0F0D0B 100%)',
          }}
        />

        <div
          ref={embedRef}
          className="absolute inset-0 z-[4] flex flex-col items-center justify-end px-5 pb-12 text-center md:pb-20 will-change-transform"
          style={{ textShadow: '0 10px 34px rgba(0,0,0,0.72)' }}
        >
          <div className="mb-2.5 text-[0.72rem] uppercase tracking-[0.3em] text-gold">
            River Garden · Gujrat
          </div>
          <h1 className="font-serif text-[clamp(2.9rem,6.4vw,5.4rem)] font-normal leading-[0.98] tracking-[0.05em] text-white">
            Moksha by Adeela
          </h1>
          <p className="mx-auto mb-6 mt-3 max-w-[500px] text-[clamp(0.92rem,1.3vw,1.06rem)] font-light text-white/85">
            Where beauty meets elegance.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <a href="#builder" onClick={onBookNow} className="btn-gold">
              Book Appointment
            </a>
            <a href="#builder" className="btn-outline-hero">
              Build Package
            </a>
            <a href="#tracker" className="btn-outline-hero">
              Track Token
            </a>
            <a
              href={waLink('Assalam o Alaikum Moksha by Adeela! I would like to inquire about booking.')}
              target="_blank"
              rel="noreferrer"
              className="btn-outline-hero"
            >
              WhatsApp
            </a>
          </div>
          <div className="mt-6 flex flex-col items-center gap-1.5 text-[0.64rem] uppercase tracking-[0.24em] text-gold-bright/85">
            <span>Scroll to Open</span>
            <span className="h-7 w-px bg-gradient-to-b from-gold to-transparent animate-pulse" />
          </div>
        </div>

        {/* Center Silk Ivory Portal Split Reveal */}
        <div
          ref={portalRef}
          className="pointer-events-none absolute inset-0 z-[6] flex items-center justify-center px-6"
          style={{
            background: 'radial-gradient(circle at 50% 35%, #FFFBF5 0%, #FAF6F0 55%, #EFE4D4 100%)',
            clipPath: 'inset(10% 50% 10% 50% round 120px)',
          }}
        >
          <div ref={portalInnerRef} className="max-w-[680px] text-center">
            <div className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-gold-dark">
              Signature Menu
            </div>
            <h2 className="mt-2 font-serif text-[clamp(2.4rem,5.2vw,4.4rem)] font-normal leading-[1.04] text-ink">
              Crafted Around
              <br />
              Unhurried Luxury
            </h2>
            <p className="mt-3.5 text-[0.96rem] leading-relaxed text-muted">
              Keep scrolling to glide through our signature hair, bridal makeup, skin aesthetics, nails, and mehendi menu.
            </p>
          </div>
        </div>

        <div ref={edgeLeftRef} className="portal-edge left-1/2" />
        <div ref={edgeRightRef} className="portal-edge right-1/2" />
      </div>
    </section>
  );
}
