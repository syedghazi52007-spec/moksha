'use client';

import { useEffect, type RefObject } from 'react';

function applyDesktopSpotlight(el: HTMLDivElement, idx: number, scrollIntoView = true) {
  const cards = Array.from(el.querySelectorAll<HTMLElement>('.spot-item'));
  if (!cards.length) return;
  const clamped = Math.max(0, Math.min(cards.length - 1, idx));
  el.dataset.activeIdx = String(clamped);
  el.classList.add('has-kbd-spotlight');

  cards.forEach((card, i) => {
    if (i === clamped) {
      card.classList.add('is-active-center');
      card.classList.remove('is-dim-sibling');
    } else {
      card.classList.remove('is-active-center');
      card.classList.add('is-dim-sibling');
    }
  });

  if (scrollIntoView) {
    const target = cards[clamped];
    const pad = 40;
    const leftEdge = target.offsetLeft - pad;
    const rightEdge = target.offsetLeft + target.offsetWidth + pad;
    if (leftEdge < el.scrollLeft) {
      el.scrollTo({ left: Math.max(0, leftEdge), behavior: 'smooth' });
    } else if (rightEdge > el.scrollLeft + el.clientWidth) {
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      el.scrollTo({ left: Math.min(maxScroll, rightEdge - el.clientWidth), behavior: 'smooth' });
    }
  }
}

function clearDesktopSpotlight(el: HTMLDivElement) {
  el.classList.remove('has-kbd-spotlight');
  delete el.dataset.activeIdx;
  const cards = Array.from(el.querySelectorAll<HTMLElement>('.spot-item'));
  for (const c of cards) {
    c.classList.remove('is-active-center', 'is-dim-sibling');
  }
}

/**
 * - Mobile/touch: auto-lifts & spotlights whichever card sits closest to viewport center while swiping.
 * - Desktop: hovering a card focuses it; pressing ArrowLeft/ArrowRight OR clicking the on-screen
 *   ‹ / › buttons shifts the actual lifted spotlight highlight from card to card!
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

    const applyMobileSpotlight = () => {
      rafId = 0;
      const cards = Array.from(el.querySelectorAll<HTMLElement>('.spot-item'));
      if (!cards.length) return;

      if (!isMobileLike()) {
        // Keep desktop spotlight if user is navigating with buttons/arrows
        if (!el.classList.contains('has-kbd-spotlight')) {
          for (const c of cards) {
            c.classList.remove('is-active-center', 'is-dim-sibling');
          }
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
      if (!rafId) rafId = window.requestAnimationFrame(applyMobileSpotlight);
    };

    // Track hovered card so keyboard arrows always start from whichever card mouse is on
    const cardCleanups: Array<() => void> = [];
    const bindCardHover = () => {
      if (isMobileLike()) return;
      const cards = Array.from(el.querySelectorAll<HTMLElement>('.spot-item'));
      cards.forEach((card, idx) => {
        const onCardEnter = () => {
          applyDesktopSpotlight(el, idx, false);
        };
        card.addEventListener('mouseenter', onCardEnter);
        cardCleanups.push(() => card.removeEventListener('mouseenter', onCardEnter));
      });
    };

    const onShelfEnter = () => { isHovered = true; };
    const onShelfLeave = () => {
      isHovered = false;
      if (!isMobileLike()) clearDesktopSpotlight(el);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isMobileLike()) return;
      if (!isHovered && !el.classList.contains('has-kbd-spotlight')) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepShelfCard(el, 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepShelfCard(el, -1);
      } else if (e.key === 'Escape') {
        clearDesktopSpotlight(el);
      }
    };

    bindCardHover();
    applyMobileSpotlight();
    const initTimer = window.setTimeout(applyMobileSpotlight, 80);

    el.addEventListener('scroll', schedule, { passive: true });
    el.addEventListener('mouseenter', onShelfEnter);
    el.addEventListener('mouseleave', onShelfLeave);
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(initTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', schedule);
      el.removeEventListener('mouseenter', onShelfEnter);
      el.removeEventListener('mouseleave', onShelfLeave);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('keydown', onKeyDown);
      for (const fn of cardCleanups) fn();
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

  if (isMobile) {
    const containerRect = el.getBoundingClientRect();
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

  // Desktop: move the ACTUAL lifted hover/spotlight highlight to the next/previous card!
  const stored = el.dataset.activeIdx;
  let currentIdx = stored !== undefined ? Number(stored) : -1;
  if (Number.isNaN(currentIdx)) currentIdx = -1;

  // If no card is currently highlighted, start from the first visible card
  if (currentIdx === -1) {
    const firstVis = cards.findIndex((c) => c.offsetLeft + c.offsetWidth > el.scrollLeft + 24);
    currentIdx = firstVis >= 0 ? firstVis : 0;
    applyDesktopSpotlight(el, currentIdx, true);
    return;
  }

  const nextIdx = Math.max(0, Math.min(cards.length - 1, currentIdx + dir));
  applyDesktopSpotlight(el, nextIdx, true);
}
