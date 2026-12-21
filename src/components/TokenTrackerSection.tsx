'use client';

import { useCallback, useEffect, useState } from 'react';
import type { TrackResponse } from '@/lib/types';

interface TokenTrackerSectionProps {
  externalToken?: string;
}

export default function TokenTrackerSection({ externalToken }: TokenTrackerSectionProps) {
  const [input, setInput] = useState(externalToken || 'MK-20261221-002');
  const [data, setData] = useState<TrackResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const check = useCallback(async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/bookings/track?token=${encodeURIComponent(clean)}`);
      const json: TrackResponse = await res.json();
      setData(json);
    } catch {
      setData({ found: false });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (externalToken) {
      setInput(externalToken);
      check(externalToken);
    }
  }, [externalToken, check]);

  // Initial load + 10s live polling
  useEffect(() => {
    check(input);
    const id = setInterval(() => check(input), 10000);
    return () => clearInterval(id);
  }, [input, check]);

  return (
    <section
      id="tracker"
      className="relative z-[5] -mt-7 rounded-t-[36px] px-5 py-20 text-ivory shadow-[0_-22px_54px_rgba(15,13,11,0.24)] md:px-14 md:py-24"
      style={{ background: 'linear-gradient(155deg, #1B1612 0%, #100D0B 100%)' }}
    >
      <div className="mx-auto max-w-[1260px]">
        <div className="grid grid-cols-1 items-center gap-7 rounded-[24px] border border-gold/30 bg-white/[0.06] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.3)] backdrop-blur-xl md:grid-cols-2 md:p-10">
          <div>
            <div className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-gold">
              Live Queue
            </div>
            <h2 className="mt-1 font-serif text-[clamp(2.1rem,3.8vw,3.15rem)] font-normal text-white">
              Track Your Token
            </h2>
            <p className="mb-5 mt-2 text-[0.88rem] leading-relaxed text-ivory/75">
              Auto-refreshes every 10 seconds with your queue position, guests ahead, and estimated wait time.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Enter token code"
                className="min-w-[190px] flex-1 rounded-full border border-gold/35 bg-obsidian/60 px-4 py-3 text-[0.9rem] text-white outline-none focus:border-gold"
              />
              <button onClick={() => check(input)} className="btn-gold">
                {loading ? 'Checking…' : 'Check Status'}
              </button>
            </div>
          </div>

          <div className="rounded-[18px] border border-gold/25 bg-obsidian/60 p-6">
            {data?.found && data.booking ? (
              <>
                <div className="text-[0.68rem] uppercase tracking-[0.2em] text-gold">
                  {data.booking.status.replace('_', ' ')}
                </div>
                <div className="mt-1 font-serif text-[2.1rem] tracking-[0.06em] text-gold-bright">
                  {data.booking.token_code}
                </div>
                <div className="mt-1 text-[0.84rem] text-white/80">
                  {data.booking.client_name} · Window: {data.window_label}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl bg-white/[0.06] p-2.5 text-center">
                    <b className="block text-[1rem] text-white">#{data.position}</b>
                    <small className="text-[0.64rem] uppercase tracking-[0.12em] text-gold">Number</small>
                  </div>
                  <div className="rounded-xl bg-white/[0.06] p-2.5 text-center">
                    <b className="block text-[1rem] text-white">{data.ahead}</b>
                    <small className="text-[0.64rem] uppercase tracking-[0.12em] text-gold">Ahead</small>
                  </div>
                  <div className="rounded-xl bg-white/[0.06] p-2.5 text-center">
                    <b className="block text-[1rem] text-white">{data.est_wait}</b>
                    <small className="text-[0.64rem] uppercase tracking-[0.12em] text-gold">Est. Wait</small>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-[0.9rem] text-white/75">
                Token not found. Check your code or message us on WhatsApp.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
