'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { formatDateDMY } from '@/lib/format';

interface ClosureEntry {
  date: string;
  date_dmy: string;
  reason: string;
}

interface LiveState {
  version: string;
  today: string;
  today_closed: boolean;
  today_closure_reason: string | null;
  banner: string;
  closures: ClosureEntry[];
}

export default function LiveClosureNotice() {
  const [state, setState] = useState<LiveState | null>(null);
  const [popupDismissed, setPopupDismissed] = useState(true);
  const lastVersionRef = useRef<string>('');

  const syncState = useCallback(async () => {
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (!res.ok) return;
      const data: LiveState = await res.json();
      setState(data);

      if (data.version && data.version !== lastVersionRef.current) {
        const isFirstLoad = lastVersionRef.current === '';
        lastVersionRef.current = data.version;
        if (!isFirstLoad) {
          window.dispatchEvent(new CustomEvent('moksha:state-updated', { detail: data }));
        }
        if (data.today_closed) {
          const seenKey = `moksha_closure_seen_${data.version}`;
          try {
            if (!sessionStorage.getItem(seenKey)) {
              setPopupDismissed(false);
            }
          } catch {
            setPopupDismissed(false);
          }
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    syncState();
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') syncState();
    }, 8000);
    const onFocus = () => syncState();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [syncState]);

  function dismissPopup() {
    setPopupDismissed(true);
    if (state?.version) {
      try {
        sessionStorage.setItem(`moksha_closure_seen_${state.version}`, '1');
      } catch {}
    }
  }

  if (!state || (!state.banner && !state.today_closed)) return null;

  return (
    <>
      {state.banner && (
        <div
          className="fixed inset-x-0 top-0 z-[120] overflow-hidden border-b border-[#CFA660]/45 bg-[#120D09] py-2 text-[0.74rem] font-medium tracking-[0.06em] text-[#F1DDB0] shadow-md"
          role="status"
          aria-live="polite"
        >
          <div className="moksha-marquee flex whitespace-nowrap">
            <span className="mx-8 inline-flex items-center gap-2">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#EBD39A]" />
              {state.banner}
            </span>
            <span className="mx-8 inline-flex items-center gap-2">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#EBD39A]" />
              {state.banner}
            </span>
            <span className="mx-8 inline-flex items-center gap-2">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#EBD39A]" />
              {state.banner}
            </span>
          </div>
        </div>
      )}

      {state.today_closed && !popupDismissed && (
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[3px]"
          onClick={dismissPopup}
        >
          <div
            className="moksha-pop w-full max-w-[460px] rounded-[24px] border border-[#CFA660]/50 bg-[#15100B] p-6 text-center text-[#F6EFE2] shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-[#CFA660]/45 bg-[#231A12] px-3 py-1 text-[0.66rem] font-semibold uppercase tracking-[0.18em] text-[#EBD39A]">
              Studio Notice · {formatDateDMY(state.today)}
            </div>
            <h3 className="font-serif text-[1.85rem] leading-tight text-[#FFF7E8]">
              Bookings Temporarily Closed
            </h3>
            <p className="mt-2.5 text-[0.86rem] leading-relaxed text-[#E3D3BA]/85">
              {state.today_closure_reason || 'Our studio is closed today for an urgent schedule adjustment.'}
            </p>
            {state.closures.length > 0 && (
              <div className="mt-4 rounded-xl border border-[#CFA660]/25 bg-[#0D0906] px-4 py-3 text-[0.76rem] text-[#EBD39A]">
                Closed date{state.closures.length > 1 ? 's' : ''}:{' '}
                <strong>{state.closures.map((c) => c.date_dmy).join(' · ')}</strong>
              </div>
            )}
            <p className="mt-3 text-[0.74rem] text-[#E3D3BA]/70">
              Existing clients will receive a WhatsApp update with rescheduled options. You can still browse services or book upcoming open dates.
            </p>
            <button
              type="button"
              onClick={dismissPopup}
              className="btn-gold mt-5 px-6 py-2.5 text-[0.74rem]"
            >
              Understood
            </button>
          </div>
        </div>
      )}
    </>
  );
}
