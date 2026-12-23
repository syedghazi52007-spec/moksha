'use client';
import { formatDateDMY } from '@/lib/format';

import { useCallback, useEffect, useState } from 'react';
import type { TrackResponse } from '@/lib/types';

interface TokenTrackerSectionProps {
  externalToken?: string;
}

export default function TokenTrackerSection({ externalToken }: TokenTrackerSectionProps) {
  const [input, setInput] = useState(externalToken || '');
  const [data, setData] = useState<TrackResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [recentTokens, setRecentTokens] = useState<{ token: string; date?: string; savedAt: number }[]>([]);
  const [paying, setPaying] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [actionErr, setActionErr] = useState('');

  async function retryOnlinePay(tok: string) {
    setPaying(true);
    setActionErr('');
    try {
      const r = await fetch('/api/payments/safepay/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token_code: tok }),
      });
      const d = await r.json().catch(() => ({}));
      if (d?.already_paid) { await check(tok); return; }
      if (!r.ok || !d?.checkout_url) {
        setActionErr(d?.error || 'Could not open checkout right now.');
        return;
      }
      window.location.href = d.checkout_url;
    } catch {
      setActionErr('Network error opening checkout.');
    } finally {
      setPaying(false);
    }
  }

  async function switchPayLater(tok: string) {
    setSwitching(true);
    setActionErr('');
    try {
      const r = await fetch('/api/bookings/switch-pay-later', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token_code: tok }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d?.ok) {
        setActionErr(d?.error || 'Could not switch to Pay Later.');
        return;
      }
      await check(tok);
    } catch {
      setActionErr('Network error switching payment option.');
    } finally {
      setSwitching(false);
    }
  }

  const check = useCallback(async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setSearched(true);
    setLoading(true);
    try {
      const res = await fetch(`/api/bookings/track?token=${encodeURIComponent(clean)}`, { cache: 'no-store' });
      const json: TrackResponse = await res.json();
      setData(json);
    } catch {
      setData({ found: false });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('moksha_recent_tokens');
        if (raw) {
          const parsed = JSON.parse(raw);
          const sevenDays = 7 * 24 * 60 * 60 * 1000;
          const now = Date.now();
          const valid = Array.isArray(parsed)
            ? parsed.filter((t) => t && t.token && now - Number(t.savedAt || 0) < sevenDays).slice(0, 5)
            : [];
          localStorage.setItem('moksha_recent_tokens', JSON.stringify(valid));
          setRecentTokens(valid);
        }
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (externalToken) {
      setInput(externalToken);
      check(externalToken);
      return;
    }
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search).get('token');
      if (q && q.trim()) {
        const clean = q.trim().toUpperCase();
        setInput(clean);
        check(clean);
      }
    }
  }, [externalToken, check]);

  // 10s live polling only when a valid token is actively being tracked
  useEffect(() => {
    if (!searched || !input.trim()) return;
    const id = setInterval(() => { if (document.visibilityState === 'visible') check(input); }, 10000);
    return () => clearInterval(id);
  }, [searched, input, check]);

  return (
    <section
      id="tracker"
      className="relative z-[5] -mt-7 rounded-t-[36px] px-5 py-20 text-[#F6EFE2] shadow-[0_-22px_54px_rgba(10,8,6,0.35)] md:px-14 md:py-24"
      style={{ background: 'linear-gradient(155deg, #1B140E 0%, #0D0906 100%)' }}
    >
      <div className="mx-auto max-w-[1260px]">
        <div className="grid grid-cols-1 items-center gap-7 rounded-[24px] border border-[#CFA660]/30 bg-[#15100B] p-6 shadow-[0_24px_56px_rgba(0,0,0,0.4)] md:grid-cols-2 md:p-10">
          <div>
            <div className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-[#EBD39A]">
              Live Queue
            </div>
            <h2 className="mt-1 font-serif text-[clamp(2.1rem,3.8vw,3.15rem)] font-normal text-[#FFF7E8]">
              Track Your Token
            </h2>
            <p className="mb-5 mt-2 text-[0.88rem] leading-relaxed text-[#E3D3BA]/75">
              Enter your booking code to view live queue position, guests ahead, and estimated wait time. Auto-refreshes every 10 seconds.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && check(input)}
                placeholder="e.g. MK-20261221-001"
                className="min-w-[190px] flex-1 rounded-full border border-[#CFA660]/35 bg-[#0C0906] px-4 py-3 text-[0.9rem] text-white outline-none focus:border-[#EBD39A]"
              />
              <button type="button" onClick={() => check(input)} className="btn-gold">
                {loading ? 'Checking…' : 'Check Status'}
              </button>
            </div>
            {recentTokens.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[0.68rem] uppercase tracking-[0.12em] text-[#EBD39A]/80">
                  Saved on this device:
                </span>
                {recentTokens.map((rt) => (
                  <button
                    key={rt.token}
                    type="button"
                    onClick={() => {
                      setInput(rt.token);
                      check(rt.token);
                    }}
                    className="rounded-full border border-[#CFA660]/40 bg-[#1B140E] px-3 py-1 font-mono text-[0.72rem] text-[#F1DDB0] hover:border-[#EBD39A] hover:bg-[#2A1F15]"
                  >
                    {rt.token}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-[18px] border border-[#CFA660]/25 bg-[#0E0A07] p-6">
            {data?.found && data.booking && (data.booking.status === 'awaiting_payment' || String((data.booking as { payment_status?: string }).payment_status || '') === 'awaiting_payment') && String((data.booking as { payment_status?: string }).payment_status || '') !== 'paid' ? (
              <div className="space-y-3 text-center">
                <div className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-amber-300">
                  Payment Incomplete · Token Locked
                </div>
                <div className="font-serif text-[1.5rem] text-[#FFF7E8]">
                  Complete Payment to Unlock Token
                </div>
                <p className="text-[0.84rem] leading-relaxed text-[#E3D3BA]/80">
                  Your booking is saved, but your token will only be issued after your online payment is confirmed — or switch to Pay Later at the salon counter.
                </p>
                {actionErr && (
                  <p className="rounded-lg border border-red-400/40 bg-red-950/40 px-3 py-2 text-[0.76rem] text-red-200">{actionErr}</p>
                )}
                <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={paying}
                    onClick={() => retryOnlinePay(data.booking!.token_code)}
                    className="btn-gold px-5 py-2.5 text-[0.76rem] disabled:opacity-60"
                  >
                    {paying ? 'Opening Checkout…' : 'Complete Online Payment'}
                  </button>
                  <button
                    type="button"
                    disabled={switching}
                    onClick={() => switchPayLater(data.booking!.token_code)}
                    className="rounded-full border border-[#CFA660]/45 px-5 py-2.5 text-[0.76rem] font-semibold text-[#F1DDB0] hover:bg-[#CFA660]/15 disabled:opacity-60"
                  >
                    {switching ? 'Switching…' : 'Pay Later at Salon'}
                  </button>
                </div>
              </div>
            ) : data?.found && data.booking ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[0.68rem] uppercase tracking-[0.2em] text-[#EBD39A]">
                    {data.booking.status.replace('_', ' ')}
                  </span>
                  {String((data.booking as { payment_status?: string }).payment_status || '') === 'paid' ? (
                    <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-[0.64rem] font-bold uppercase tracking-[0.08em] text-emerald-300">
                      Paid Online
                    </span>
                  ) : (
                    <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[0.64rem] font-semibold uppercase tracking-[0.08em] text-amber-200">
                      Pay at Counter
                    </span>
                  )}
                </div>
                <div className="mt-1 font-serif text-[2.1rem] tracking-[0.06em] text-[#F1DDB0]">
                  {data.booking.token_code}
                </div>
                <div className="mt-1 text-[0.84rem] text-[#F4E9D6]/80">
                  {data.booking.client_name} · {formatDateDMY(data.booking.booking_date)} · Window: {data.window_label}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl bg-[#1D1610] p-2.5 text-center">
                    <b className="block text-[1rem] text-white">{data.position && data.position > 0 ? `#${data.position}` : '—'}</b>
                    <small className="text-[0.64rem] uppercase tracking-[0.12em] text-[#EBD39A]">Queue</small>
                  </div>
                  <div className="rounded-xl bg-[#1D1610] p-2.5 text-center">
                    <b className="block text-[1rem] text-white">{data.position && data.position > 0 ? data.ahead : '—'}</b>
                    <small className="text-[0.64rem] uppercase tracking-[0.12em] text-[#EBD39A]">Ahead</small>
                  </div>
                  <div className="rounded-xl bg-[#1D1610] p-2.5 text-center">
                    <b className="block text-[1rem] text-white">{data.est_wait}</b>
                    <small className="text-[0.64rem] uppercase tracking-[0.12em] text-[#EBD39A]">Est. Wait</small>
                  </div>
                </div>
              </>
            ) : searched ? (
              <p className="text-[0.9rem] text-[#E4D4BA]/80">
                Token not found. Double-check your code or message us on WhatsApp.
              </p>
            ) : (
              <div>
                <div className="text-[0.68rem] uppercase tracking-[0.2em] text-[#EBD39A]">
                  Ready to Track
                </div>
                <p className="mt-2 text-[0.9rem] leading-relaxed text-[#E4D4BA]/80">
                  Enter the token code sent to you after booking (for example, <span className="text-[#F1DDB0]">MK-20261221-001</span>) to see live status.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
