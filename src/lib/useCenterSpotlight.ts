'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Automatically lifts & spotlights whichever .spot-item card is closest to
 * the horizontal center of a scrollable shelf on mobile/touch viewports.
 * Also supports desktop keyboard ArrowLeft / ArrowRight when hovering a shelf.
 */
export function useCenterSpotlight(scrollerRef: RefObject<HTMLDivElement | null>, depsKey: string | number) {
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    let rafId = 0;
    let isHovered = false;

    const isMobileLike = () =>
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 || window.matchMedia('(hover: none)').matches);

    const applySpotlight = () => {
      rafId = 0;
      const cards = Array.from(el.querySelectorAll<HTMLElement>('.spot-item'));
      if (!cards.length) return;

      if (!isMobileLike()) {
        for (const c of cards) {
          c.classList.remove('is-active-center', 'is-dim-sibling');
        }
        return;
      }

      const containerRect = el.getBoundingClientRect();
      const centerX = containerRect.left + containerRect.width / 2;

      let bestIdx = 0;
      let bestDist = Number.POSITIVE_INFINITY;

      cards.forEach((card, idx) => {
        const r = card.getBoundingClientRect();
        const cardCenter = r.left + r.width / 2;
        const dist = Math.abs(cardCenter - centerX);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });

      cards.forEach((card, idx) => {
        if (idx === bestIdx) {
          card.classList.add('is-active-center');
          card.classList.remove('is-dim-sibling');
        } else {
          card.classList.remove('is-active-center');
          card.classList.add('is-dim-sibling');
        }
      });
    };

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(applySpotlight);
    };

    const onEnter = () => { isHovered = true; };
    const onLeave = () => { isHovered = false; };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isHovered) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepShelfCard(el, 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepShelfCard(el, -1);
      }
    };

    applySpotlight();
    const initTimer = window.setTimeout(applySpotlight, 80);

    el.addEventListener('scroll', schedule, { passive: true });
    el.addEventListener('mouseenter', onEnter);
    el.addEventListener('mouseleave', onLeave);
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(initTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', schedule);
      el.removeEventListener('mouseenter', onEnter);
      el.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [scrollerRef, depsKey]);
}

export function stepShelfCard(el: HTMLDivElement | null, dir: -1 | 1, fallbackPx = 320) {
  if (!el) return;
  const cards = Array.from(el.querySelectorAll<HTMLElement>('.spot-item'));
  if (!cards.length) {
    el.scrollBy({ left: dir * fallbackPx, behavior: 'smooth' });
    return;
  }

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const containerRect = el.getBoundingClientRect();

  if (isMobile) {
    const centerX = containerRect.left + containerRect.width / 2;
    let currentIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    cards.forEach((card, idx) => {
      const r = card.getBoundingClientRect();
      const dist = Math.abs(r.left + r.width / 2 - centerX);
      if (dist < bestDist) {
        bestDist = dist;
        currentIdx = idx;
      }
    });
    const targetIdx = Math.max(0, Math.min(cards.length - 1, currentIdx + dir));
    const target = cards[targetIdx];
    const targetLeft = target.offsetLeft - (el.clientWidth - target.offsetWidth) / 2;
    el.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    return;
  }

  // Desktop: step by exactly one card width + gap so arrow buttons/keys shift smoothly card-by-card
  let stepPx = fallbackPx;
  if (cards.length >= 2) {
    const diff = cards[1].offsetLeft - cards[0].offsetLeft;
    if (diff > 100) stepPx = diff;
  } else {
    stepPx = cards[0].offsetWidth + 20;
  }
  const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
  const nextLeft = Math.max(0, Math.min(maxScroll, el.scrollLeft + dir * stepPx));
  el.scrollTo({ left: nextLeft, behavior: 'smooth' });
}
