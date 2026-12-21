'use client';

import { useEffect, type RefObject } from 'react';

interface SpotlightOptions {
  defaultActiveIdx?: number;
}

function getCards(el: HTMLDivElement): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>('.spot-item'));
}

function revealCard(el: HTMLDivElement, card: HTMLElement, edgeRevealMargin = 96) {
  const cRect = el.getBoundingClientRect();
  const r = card.getBoundingClientRect();
  const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
  if (maxScroll <= 1) return;

  // If card's right side is clipped or near the right viewport edge, pan right smoothly
  const rightOverflow = r.right + edgeRevealMargin - cRect.right;
  if (rightOverflow > 0) {
    const targetLeft = Math.min(maxScroll, el.scrollLeft + rightOverflow);
    if (Math.abs(targetLeft - el.scrollLeft) > 4) {
      el.scrollTo({ left: targetLeft, behavior: 'smooth' });
    }
    return;
  }

  // If card's left side is clipped or near the left viewport edge, pan left smoothly
  const leftOverflow = cRect.left + edgeRevealMargin - r.left;
  if (leftOverflow > 0) {
    const targetLeft = Math.max(0, el.scrollLeft - leftOverflow);
    if (Math.abs(targetLeft - el.scrollLeft) > 4) {
      el.scrollTo({ left: targetLeft, behavior: 'smooth' });
    }
  }
}

function applyDesktopSpotlight(el: HTMLDivElement, idx: number, shouldReveal = true) {
  const cards = getCards(el);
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

  if (shouldReveal) {
    revealCard(el, cards[clamped], 96);
  }
}

function clearDesktopSpotlight(el: HTMLDivElement) {
  el.classList.remove('has-kbd-spotlight');
  delete el.dataset.activeIdx;
  for (const c of getCards(el)) {
    c.classList.remove('is-active-center', 'is-dim-sibling');
  }
}

/**
 * Unified spotlight engine for ALL horizontal card shelves (Services, Products, Bridal Packages, Gallery):
 * 1) Desktop mouse hover lifts card & dims siblings (event-delegated so category filters NEVER break it).
 * 2) Hovering a card near the left/right edge smoothly auto-pans the tray to reveal it and the next card.
 * 3) On-screen ‹ / › buttons & keyboard ArrowLeft/ArrowRight shift the active spotlight 1-by-1.
 * 4) defaultActiveIdx (e.g. 0 on Bridal Packages) pre-highlights that card immediately on load.
 * 5) Mobile/touch automatically lifts whichever card sits closest to viewport center while swiping.
 */
export function useCenterSpotlight(
  scrollerRef: RefObject<HTMLDivElement | null>,
  depsKey: string | number,
  options: SpotlightOptions = {}
) {
  const { defaultActiveIdx } = options;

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
      const cards = getCards(el);
      if (!cards.length) return;

      if (!isMobileLike()) {
        if (!el.classList.contains('has-kbd-spotlight')) {
          if (typeof defaultActiveIdx === 'number' && defaultActiveIdx >= 0 && defaultActiveIdx < cards.length) {
            applyDesktopSpotlight(el, defaultActiveIdx, false);
          } else {
            for (const c of cards) {
              c.classList.remove('is-active-center', 'is-dim-sibling');
            }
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

    // Event-delegated hover so ANY card (including dynamically filtered/loaded Services) works 100%
    const onPointerOver = (e: Event) => {
      if (isMobileLike()) return;
      const target = e.target as HTMLElement | null;
      const card = target?.closest<HTMLElement>('.spot-item');
      if (!card || !el.contains(card)) return;
      const cards = getCards(el);
      const idx = cards.indexOf(card);
      if (idx === -1) return;
      if (el.dataset.activeIdx === String(idx) && el.classList.contains('has-kbd-spotlight')) return;
      applyDesktopSpotlight(el, idx, true);
    };

    const onShelfEnter = () => {
      isHovered = true;
    };

    const onShelfLeave = () => {
      isHovered = false;
      if (isMobileLike()) return;
      if (typeof defaultActiveIdx === 'number' && defaultActiveIdx >= 0) {
        applyDesktopSpotlight(el, defaultActiveIdx, false);
      } else {
        clearDesktopSpotlight(el);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isMobileLike()) return;
      if (!isHovered) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepShelfCard(el, 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepShelfCard(el, -1);
      } else if (e.key === 'Escape') {
        if (typeof defaultActiveIdx === 'number' && defaultActiveIdx >= 0) {
          applyDesktopSpotlight(el, defaultActiveIdx, false);
        } else {
          clearDesktopSpotlight(el);
        }
      }
    };

    // Initialize state (including Bridal Packages defaultActiveIdx = 0)
    if (!isMobileLike() && typeof defaultActiveIdx === 'number' && defaultActiveIdx >= 0) {
      applyDesktopSpotlight(el, defaultActiveIdx, false);
    } else if (!isMobileLike()) {
      clearDesktopSpotlight(el);
    }
    applyMobileSpotlight();
    const initTimer = window.setTimeout(applyMobileSpotlight, 90);

    el.addEventListener('scroll', schedule, { passive: true });
    el.addEventListener('mouseover', onPointerOver);
    el.addEventListener('mouseenter', onShelfEnter);
    el.addEventListener('mouseleave', onShelfLeave);
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(initTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', schedule);
      el.removeEventListener('mouseover', onPointerOver);
      el.removeEventListener('mouseenter', onShelfEnter);
      el.removeEventListener('mouseleave', onShelfLeave);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [scrollerRef, depsKey, defaultActiveIdx]);
}

export function stepShelfCard(el: HTMLDivElement | null, dir: -1 | 1, fallbackPx = 320) {
  if (!el) return;
  const cards = getCards(el);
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

  const stored = el.dataset.activeIdx;
  let currentIdx = stored !== undefined ? Number(stored) : -1;
  if (Number.isNaN(currentIdx)) currentIdx = -1;

  if (currentIdx === -1) {
    const cRect = el.getBoundingClientRect();
    const firstVis = cards.findIndex((c) => c.getBoundingClientRect().right > cRect.left + 24);
    const startIdx = firstVis >= 0 ? firstVis : 0;
    applyDesktopSpotlight(el, startIdx, true);
    return;
  }

  const nextIdx = Math.max(0, Math.min(cards.length - 1, currentIdx + dir));
  applyDesktopSpotlight(el, nextIdx, true);
}
