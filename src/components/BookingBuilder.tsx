'use client';

import { useEffect, useState } from 'react';
import { formatPKR, getTodayPKT } from '@/lib/format';
import type { BridalPackage, ServiceItem } from '@/lib/types';

interface BookingBuilderProps {
  services: ServiceItem[];
  selectedIds: number[];
  selectedPackage: BridalPackage | null;
  onClearPackage: () => void;
  formOpen: boolean;
  onToggle: (id: number) => void;
  onTokenCreated: (token: string) => void;
}

const CATEGORIES = ['All', 'Hair', 'Makeup', 'Aesthetics', 'Nails', 'Mehendi'];

export default function BookingBuilder({
  services,
  selectedIds,
  selectedPackage,
  onClearPackage,
  formOpen,
  onToggle,
  onTokenCreated,
}: BookingBuilderProps) {
  const [search, setSearch] = useState('');
  const [activeCat, setActiveCat] = useState('Makeup');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState(getTodayPKT());
  const [artist, setArtist] = useState('Any Senior Artist');
  const [avail, setAvail] = useState<{ open: boolean; reason?: string; booked_pct: number; open_pct: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ token: string; waUrl: string } | null>(null);
  const [err, setErr] = useState('');
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [consentAccepted, setConsentAccepted] = useState(false);

  useEffect(() => {
    fetch(`/api/availability?date=${encodeURIComponent(date)}`)
      .then((r) => r.json())
      .then(setAvail)
      .catch(() => setAvail(null));
  }, [date]);

  const filtered = services.filter(
    (s) =>
      (activeCat === 'All' || s.category === activeCat) &&
      (!search.trim() ||
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.category.toLowerCase().includes(search.toLowerCase()))
  );

  const picked = services.filter((s) => selectedIds.includes(s.id));
  const subtotal = picked.reduce((sum, s) => sum + s.price_pkr, 0);
  const discount = picked.length >= 3 ? Math.round(subtotal * 0.1) : 0;
  const total = subtotal - discount;

  async function handleSubmit() {
    setErr('');
    if (!name.trim() || !phone.trim()) {
      setErr('Please enter your name and WhatsApp phone number.');
      return;
    }
    if (!selectedPackage && !picked.length) {
      setErr('Please select a package or at least 1 service above.');
      return;
    }
    if (!consentAccepted) {
      setErr('Please accept the Privacy Policy & Booking Terms to continue.');
      return;
    }
    if (avail && !avail.open) {
      setErr(avail.reason || 'Studio is closed on this date.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: name,
          client_phone: phone,
          booking_date: date,
          preferred_artist: artist,
          package_id: selectedPackage ? selectedPackage.id : null,
          service_ids: selectedPackage ? [] : selectedIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || 'Could not submit booking.');
      } else {
        setResult({ token: data.booking.token_code, waUrl: data.whatsapp_url });
        onTokenCreated(data.booking.token_code);
      }
    } catch {
      setErr('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="builder" className="relative px-5 pb-28 pt-20 text-[#18120C] md:px-14 md:pb-36 md:pt-24" style={{ background: "linear-gradient(180deg, #F5EDE1 0%, #EFE3D1 100%)" }}>
      <div className="mx-auto max-w-[1260px]">
        <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-gold-dark">
              Simple Booking
            </div>
            <h2 className="mt-1 font-serif text-[clamp(2.1rem,3.8vw,3.15rem)] font-normal leading-[1.06]">
              Custom Package & Booking
            </h2>
          </div>
          <p className="max-w-[390px] text-[0.88rem] leading-relaxed text-muted">
            Search or pick a category below to open its menu and select services.
          </p>
        </div>

        <div className="rounded-[24px] border border-ink/10 bg-[#FFFBF4] p-5 shadow-[0_16px_42px_rgba(28,24,20,0.05)] md:p-9">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search services (e.g. Keratin, Bridal, Facial, Nails)..."
            className="mb-4 w-full rounded-full border border-ink/15 bg-white px-5 py-3 text-[0.9rem] outline-none transition focus:border-obsidian"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            {CATEGORIES.map((c) => {
              const cnt =
                c === 'All'
                  ? selectedIds.length
                  : services.filter((s) => s.category === c && selectedIds.includes(s.id)).length;
              return (
                <button
                  key={c}
                  onClick={() => setActiveCat(c)}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[0.8rem] font-medium transition ${
                    activeCat === c
                      ? 'border-obsidian bg-obsidian text-gold-bright'
                      : 'border-ink/15 bg-white text-ink hover:border-obsidian'
                  }`}
                >
                  {c}
                  {cnt > 0 && (
                    <span className="rounded-full bg-gold px-1.5 py-0.5 text-[0.65rem] font-bold text-obsidian">
                      {cnt}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3.5 overflow-hidden rounded-2xl border border-ink/10 bg-white">
            {filtered.length ? (
              filtered.map((s) => {
                const isSel = selectedIds.includes(s.id);
                return (
                  <div
                    key={s.id}
                    onClick={() => onToggle(s.id)}
                    className={`flex cursor-pointer items-center justify-between gap-3 border-b border-ink/5 px-4 py-3.5 transition last:border-b-0 ${
                      isSel ? 'bg-[#ECE2D2]' : 'hover:bg-[#F5EFE6]'
                    }`}
                  >
                    <div>
                      <strong className="text-[0.92rem]">{s.name}</strong>
                      <div className="text-[0.76rem] text-muted">
                        {s.category} · {s.duration_min} min
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <strong className="whitespace-nowrap text-[0.9rem]">{formatPKR(s.price_pkr)}</strong>
                      <span
                        className={`rounded-full border px-3 py-1 text-[0.66rem] font-semibold uppercase tracking-[0.08em] ${
                          isSel
                            ? 'border-obsidian bg-obsidian text-gold'
                            : 'border-ink/20 text-ink'
                        }`}
                      >
                        {isSel ? 'Selected' : 'Select'}
                      </span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-5 text-[0.86rem] text-muted">No matching services found.</div>
            )}
          </div>

          <div className="mt-4">
            {selectedPackage ? (
              <div className="overflow-hidden rounded-2xl border-2 border-[#CFA660] bg-gradient-to-br from-[#FFFBF2] to-[#F5E8CE] p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="mb-1 inline-flex items-center gap-2">
                      <span className="rounded-full bg-[#18120C] px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-[#EBD39A]">
                        Package Booking
                      </span>
                      <span className="text-[0.74rem] font-medium text-[#7D5B2B]">
                        {selectedPackage.days_count} Day{selectedPackage.days_count > 1 ? 's' : ''} · Book {selectedPackage.min_lead_days}d ahead
                      </span>
                    </div>
                    <h3 className="font-serif text-[1.55rem] leading-tight text-[#16100B]">
                      {selectedPackage.name}
                    </h3>
                  </div>
                  <div className="text-right">
                    <div className="text-[0.66rem] uppercase tracking-[0.14em] text-[#7D5B2B]">Package Total</div>
                    <strong className="font-serif text-[1.5rem] text-[#16100B]">
                      {formatPKR(selectedPackage.base_price_pkr)}
                    </strong>
                  </div>
                </div>
                <div className="mt-3 space-y-1 border-t border-[#C7A15E]/35 pt-2.5 text-[0.82rem] text-[#4B3826]">
                  {selectedPackage.summary
                    .split(/\s*·\s*/)
                    .map((line) => line.trim())
                    .filter(Boolean)
                    .map((line, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#A98443]" />
                        <span>{line}</span>
                      </div>
                    ))}
                </div>
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={onClearPackage}
                    className="rounded-full border border-[#8c2d23]/30 bg-white px-3 py-1 text-[0.72rem] font-medium text-[#8c2d23] hover:bg-[#fdf2f0]"
                  >
                    Remove Package
                  </button>
                </div>
              </div>
            ) : picked.length ? (
              <div className="overflow-hidden rounded-2xl border border-gold-dark/25 bg-[#FBF6EC]">
                <button
                  type="button"
                  onClick={() => setSummaryOpen((v) => !v)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#F5ECD9]"
                >
                  <div className="flex flex-wrap items-center gap-2 text-[0.88rem]">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-obsidian text-[0.72rem] font-bold text-gold">
                      {picked.length}
                    </span>
                    <strong className="text-ink">
                      Selected Package ({picked.length} {picked.length === 1 ? 'service' : 'services'})
                    </strong>
                    {discount > 0 && (
                      <span className="rounded-full bg-[#22542b] px-2 py-0.5 text-[0.66rem] font-semibold text-white">
                        10% OFF (-{formatPKR(discount)})
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <strong className="text-[0.94rem] text-ink">{formatPKR(total)}</strong>
                    <span className="text-[0.74rem] font-medium text-gold-dark">
                      {summaryOpen ? 'Hide ▴' : 'View Bill ▾'}
                    </span>
                  </div>
                </button>

                {summaryOpen && (
                  <div className="border-t border-ink/10 bg-white/80 px-4 py-2.5">
                    <div className="divide-y divide-ink/5">
                      {picked.map((s) => (
                        <div key={s.id} className="flex items-center justify-between gap-3 py-2 text-[0.84rem]">
                          <div className="min-w-0">
                            <span className="font-medium text-ink">{s.name}</span>
                            <span className="ml-2 text-[0.72rem] text-muted">
                              {s.category} · {s.duration_min} min
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2.5">
                            <span className="font-semibold text-ink">{formatPKR(s.price_pkr)}</span>
                            <button
                              type="button"
                              onClick={() => onToggle(s.id)}
                              aria-label={`Remove ${s.name}`}
                              className="flex h-6 w-6 items-center justify-center rounded-full border border-ink/15 text-[0.82rem] text-muted transition hover:border-[#8c2d23] hover:text-[#8c2d23]"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 space-y-1 border-t border-dashed border-ink/15 pt-2 text-[0.8rem] text-muted">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span>{formatPKR(subtotal)}</span>
                      </div>
                      {discount > 0 ? (
                        <div className="flex justify-between font-semibold text-[#22542b]">
                          <span>10% Bundle Discount</span>
                          <span>-{formatPKR(discount)}</span>
                        </div>
                      ) : (
                        <div className="text-[0.74rem] text-gold-dark">
                          Add {3 - picked.length} more {3 - picked.length === 1 ? 'service' : 'services'} to unlock 10% off automatically.
                        </div>
                      )}
                      <div className="flex justify-between pt-1 text-[0.9rem] font-semibold text-ink">
                        <span>Total</span>
                        <span>{formatPKR(total)}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-[0.86rem] text-muted">
                Pick 3+ services to unlock 10% off automatically.
              </div>
            )}
          </div>

          {(Boolean(selectedPackage) || picked.length > 0 || formOpen) && (
            <div className="mt-5 border-t border-dashed border-ink/15 pt-5">
              <div className="mb-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-muted">
                    Your Name
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ayesha Khan"
                    className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-[0.9rem]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-muted">
                    WhatsApp Phone
                  </label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="03XX-XXXXXXX"
                    className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-[0.9rem]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-muted">
                    Appointment Date (PKT)
                  </label>
                  <input
                    type="date"
                    value={date}
                    min={getTodayPKT()}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-[0.9rem]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-muted">
                    Preferred Artist (Optional)
                  </label>
                  <select
                    value={artist}
                    onChange={(e) => setArtist(e.target.value)}
                    className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-[0.9rem]"
                  >
                    <option>Any Senior Artist</option>
                    <option>Adeela (Lead)</option>
                    <option>Sana (Hair & Keratin)</option>
                    <option>Hira (Aesthetics & Nails)</option>
                  </select>
                </div>
              </div>

              <div className="mb-3.5 rounded-xl border border-ink/10 bg-white p-3.5">
                {avail && !avail.open ? (
                  <span className="text-[0.84rem] text-[#8c2d23]">{avail.reason}</span>
                ) : (
                  <>
                    <div className="text-[0.74rem] text-muted">
                      Open Windows · {date} (11:00 AM – 7:30 PM PKT)
                    </div>
                    <div className="mt-2 flex h-2.5 gap-1 overflow-hidden rounded-full">
                      <div className="bg-[#cde0cf]" style={{ width: `${Math.max(15, (avail?.open_pct ?? 70) / 2)}%` }} />
                      <div className="bg-[#b08968]" style={{ width: `${Math.max(10, avail?.booked_pct ?? 30)}%` }} />
                      <div className="bg-[#cde0cf] flex-1" />
                    </div>
                  </>
                )}
              </div>

              <label className="mb-3.5 flex cursor-pointer items-start gap-2.5 rounded-xl border border-ink/10 bg-[#FBF6EC] px-3.5 py-2.5 text-[0.78rem] leading-snug text-ink/80">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#120D09]"
                />
                <span>
                  I agree to the{' '}
                  <a href="/about#privacy" target="_blank" rel="noreferrer" className="font-semibold underline hover:text-gold-dark">
                    Privacy Policy
                  </a>{' '}
                  and{' '}
                  <a href="/about#terms" target="_blank" rel="noreferrer" className="font-semibold underline hover:text-gold-dark">
                    Booking Terms
                  </a>
                  , and consent to receive my token status and appointment confirmation on WhatsApp.
                </span>
              </label>

              {err && <p className="mb-3 text-[0.84rem] text-[#8c2d23]">{err}</p>}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[0.82rem] text-muted">
                  The salon assigns your final approximate time window on WhatsApp.
                </span>
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="btn-dark"
                >
                  {submitting ? 'Generating Token…' : 'Request Token'}
                </button>
              </div>

              {result && (
                <div className="mt-4 rounded-2xl bg-obsidian p-5 text-white">
                  <div className="text-[0.88rem]">
                    Token Requested: <strong className="text-gold">{result.token}</strong>
                  </div>
                  <a
                    href={result.waUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-gold mt-3 px-4 py-2 text-[0.72rem]"
                  >
                    Confirm on WhatsApp
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
