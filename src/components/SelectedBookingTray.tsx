'use client';

import { useState } from 'react';
import { formatPKR } from '@/lib/format';
import type { ServiceItem } from '@/lib/types';

interface SelectedBookingTrayProps {
  services: ServiceItem[];
  selectedIds: number[];
  onRemove: (id: number) => void;
  onClearAll: () => void;
  onBookNow: () => void;
}

export default function SelectedBookingTray({
  services,
  selectedIds,
  onRemove,
  onClearAll,
  onBookNow,
}: SelectedBookingTrayProps) {
  const [expanded, setExpanded] = useState(false);

  const picked = services.filter((s) => selectedIds.includes(s.id));
  if (!picked.length) return null;

  const subtotal = picked.reduce((sum, s) => sum + s.price_pkr, 0);
  const discount = picked.length >= 3 ? Math.round(subtotal * 0.1) : 0;
  const total = subtotal - discount;

  function handleBookClick() {
    setExpanded(false);
    onBookNow();
    document.getElementById('builder')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="fixed inset-x-3 bottom-4 z-50 mx-auto max-w-[680px] sm:inset-x-6">
      {expanded && (
        <div className="mb-2.5 overflow-hidden rounded-2xl border border-gold/30 bg-[#14100B] text-[#FAF5EB] shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div>
              <div className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-gold">
                Your Custom Package
              </div>
              <div className="text-[0.86rem] font-medium text-white">
                {picked.length} {picked.length === 1 ? 'Service' : 'Services'} Selected
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={onClearAll}
                className="text-[0.72rem] text-white/60 transition hover:text-gold"
              >
                Clear All
              </button>
              <button
                onClick={() => setExpanded(false)}
                aria-label="Close bill preview"
                className="rounded-full border border-white/15 px-2.5 py-0.5 text-[0.75rem] text-white/80 transition hover:border-gold hover:text-gold"
              >
                ×
              </button>
            </div>
          </div>

          <div className="max-h-[240px] divide-y divide-white/10 overflow-y-auto px-4">
            {picked.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-[0.86rem] font-medium text-white">{s.name}</div>
                  <div className="text-[0.72rem] text-white/55">
                    {s.category} · {s.duration_min} min
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  <span className="text-[0.84rem] font-semibold text-gold-bright">
                    {formatPKR(s.price_pkr)}
                  </span>
                  <button
                    onClick={() => onRemove(s.id)}
                    aria-label={`Remove ${s.name}`}
                    className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 text-[0.8rem] text-white/70 transition hover:border-red-400/60 hover:text-red-300"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1 border-t border-white/10 bg-[#1B150E] px-4 py-3 text-[0.82rem]">
            <div className="flex justify-between text-white/70">
              <span>Subtotal</span>
              <span>{formatPKR(subtotal)}</span>
            </div>
            {discount > 0 ? (
              <div className="flex justify-between font-medium text-[#8CE09A]">
                <span>10% Bundle Discount (3+ services)</span>
                <span>-{formatPKR(discount)}</span>
              </div>
            ) : (
              <div className="text-[0.72rem] text-gold/80">
                Add {3 - picked.length} more {3 - picked.length === 1 ? 'service' : 'services'} to unlock 10% off automatically.
              </div>
            )}
            <div className="flex justify-between border-t border-white/10 pt-2 text-[0.94rem] font-semibold text-white">
              <span>Estimated Total</span>
              <span className="text-gold">{formatPKR(total)}</span>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 rounded-full border border-gold/35 bg-[#14100B] px-4 py-2.5 text-[#FAF5EB] shadow-[0_18px_45px_rgba(0,0,0,0.5)] sm:px-5">
        <button
          onClick={() => setExpanded((v) => !v)}
          className="flex min-w-0 items-center gap-2.5 text-left"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold text-[0.78rem] font-bold text-[#14100B]">
            {picked.length}
          </span>
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-[0.86rem] font-semibold text-white">
                {formatPKR(total)}
              </span>
              {discount > 0 && (
                <span className="rounded-full bg-[#22542b] px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-[#a7f3b5]">
                  10% OFF
                </span>
              )}
            </div>
            <span className="text-[0.7rem] text-gold/85 underline decoration-gold/40 underline-offset-2">
              {expanded ? 'Hide Bill ▴' : 'View Bill ▾'}
            </span>
          </div>
        </button>

        <button
          onClick={handleBookClick}
          className="btn-gold shrink-0 px-4 py-2 text-[0.72rem] sm:px-5"
        >
          Book Now →
        </button>
      </div>
    </div>
  );
}
