'use client';

import { useEffect, useState } from 'react';
import { formatPKR, getTodayPKT } from '@/lib/format';
import type { BridalPackage, ServiceItem } from '@/lib/types';

interface BookingBuilderProps {
  services: ServiceItem[];
  packages: BridalPackage[];
  selectedIds: number[];
  selectedPackageIds: number[];
  onRemovePackage: (id: number) => void;
  formOpen: boolean;
  onToggle: (id: number) => void;
  onTokenCreated: (token: string) => void;
}

const CATEGORIES = ['All', 'Hair', 'Makeup', 'Aesthetics', 'Nails', 'Mehendi'];

export default function BookingBuilder({
  services,
  packages,
  selectedIds,
  selectedPackageIds,
  onRemovePackage,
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
  interface SlotWindow { start: string; end: string; label: string; }
  const [avail, setAvail] = useState<{
    open: boolean;
    reason?: string;
    hours?: string;
    active_bookings?: number;
    pending_unslotted?: number;
    booked_slots?: SlotWindow[];
    free_slots?: SlotWindow[];
    booked_pct: number;
    open_pct: number;
  } | null>(null);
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

  const pickedPkgs = packages.filter((p) => selectedPackageIds.includes(p.id));
  const pickedSvcs = services.filter((s) => selectedIds.includes(s.id));

  const pkgSubtotal = pickedPkgs.reduce((sum, p) => sum + p.base_price_pkr, 0);
  const svcSubtotal = pickedSvcs.reduce((sum, s) => sum + s.price_pkr, 0);
  const discount = pickedSvcs.length >= 3 ? Math.round(svcSubtotal * 0.1) : 0;
  const total = pkgSubtotal + svcSubtotal - discount;
  const hasAny = pickedPkgs.length > 0 || pickedSvcs.length > 0;

  async function handleSubmit() {
    setErr('');
    if (!name.trim() || !phone.trim()) {
      setErr('Please enter your name and WhatsApp phone number.');
      return;
    }
    if (!hasAny) {
      setErr('Please select at least 1 package or service.');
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
          package_ids: selectedPackageIds,
          service_ids: selectedIds,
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
    <section
      id="builder"
      className="relative px-5 pb-28 pt-20 text-[#18120C] md:px-14 md:pb-36 md:pt-24"
      style={{ background: 'linear-gradient(180deg, #F5EDE1 0%, #EFE3D1 100%)' }}
    >
      <div className="mx-auto max-w-[1260px]">
        <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-gold-dark">
              Simple Booking
            </div>
            <h2 className="mt-1 font-serif text-[clamp(2.1rem,3.8vw,3.15rem)] font-normal leading-[1.06]">
              Book Packages & Services
            </h2>
          </div>
          <p className="max-w-[400px] text-[0.88rem] leading-relaxed text-muted">
            Select multiple bridal packages above and/or add individual services below in one booking.
          </p>
        </div>

        <div className="rounded-[24px] border border-ink/10 bg-[#FFFBF4] p-5 shadow-[0_16px_42px_rgba(28,24,20,0.05)] md:p-9">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search individual services (e.g. Keratin, Facial, Nails)..."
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
                          isSel ? 'border-obsidian bg-obsidian text-gold' : 'border-ink/20 text-ink'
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

          {/* Unified Bill: Packages (Multiple!) + Custom Services */}
          <div className="mt-5">
            {hasAny ? (
              <div className="overflow-hidden rounded-2xl border border-[#CFA660]/60 bg-[#FBF6EC]">
                <button
                  type="button"
                  onClick={() => setSummaryOpen((v) => !v)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#F5ECD9]"
                >
                  <div className="flex flex-wrap items-center gap-2 text-[0.88rem]">
                    <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-obsidian px-1.5 text-[0.72rem] font-bold text-gold">
                      {pickedPkgs.length + pickedSvcs.length}
                    </span>
                    <strong className="text-ink">
                      Booking Bill
                      {pickedPkgs.length > 0 && ` · ${pickedPkgs.length} Package${pickedPkgs.length > 1 ? 's' : ''}`}
                      {pickedSvcs.length > 0 && ` · ${pickedSvcs.length} Service${pickedSvcs.length > 1 ? 's' : ''}`}
                    </strong>
                    {discount > 0 && (
                      <span className="rounded-full bg-[#22542b] px-2 py-0.5 text-[0.66rem] font-semibold text-white">
                        10% OFF (-{formatPKR(discount)})
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <strong className="text-[0.98rem] text-ink">{formatPKR(total)}</strong>
                    <span className="text-[0.74rem] font-medium text-gold-dark">
                      {summaryOpen ? 'Hide ▴' : 'View Bill ▾'}
                    </span>
                  </div>
                </button>

                {summaryOpen && (
                  <div className="space-y-3 border-t border-ink/10 bg-white/85 px-4 py-3.5">
                    {pickedPkgs.length > 0 && (
                      <div>
                        <div className="mb-1.5 text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-[#7D5B2B]">
                          Selected Packages ({pickedPkgs.length})
                        </div>
                        <div className="space-y-2">
                          {pickedPkgs.map((p) => (
                            <div
                              key={p.id}
                              className="rounded-xl border border-[#CFA660]/45 bg-[#FFFBF2] px-3.5 py-2.5 text-[0.84rem]"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-full bg-[#18120C] px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[#EBD39A]">
                                      Package
                                    </span>
                                    <strong className="text-[#16100B]">{p.name}</strong>
                                    <span className="text-[0.72rem] text-[#7D5B2B]">
                                      {p.days_count}d · Book {p.min_lead_days}d ahead
                                    </span>
                                  </div>
                                  <div className="mt-1 text-[0.75rem] leading-snug text-[#5A4632]">{p.summary}</div>
                                </div>
                                <div className="flex shrink-0 items-center gap-2.5">
                                  <strong className="text-[#16100B]">{formatPKR(p.base_price_pkr)}</strong>
                                  <button
                                    type="button"
                                    onClick={() => onRemovePackage(p.id)}
                                    aria-label={`Remove ${p.name}`}
                                    className="flex h-6 w-6 items-center justify-center rounded-full border border-ink/15 text-[0.84rem] text-muted transition hover:border-[#8c2d23] hover:text-[#8c2d23]"
                                  >
                                    ×
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {pickedSvcs.length > 0 && (
                      <div>
                        <div className="mb-1 text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-muted">
                          Individual Services ({pickedSvcs.length})
                        </div>
                        <div className="divide-y divide-ink/5">
                          {pickedSvcs.map((s) => (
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
                                  className="flex h-6 w-6 items-center justify-center rounded-full border border-ink/15 text-[0.84rem] text-muted transition hover:border-[#8c2d23] hover:text-[#8c2d23]"
                                >
                                  ×
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1 border-t border-dashed border-ink/15 pt-2.5 text-[0.82rem] text-muted">
                      {pickedPkgs.length > 0 && (
                        <div className="flex justify-between">
                          <span>Packages Subtotal</span>
                          <span>{formatPKR(pkgSubtotal)}</span>
                        </div>
                      )}
                      {pickedSvcs.length > 0 && (
                        <div className="flex justify-between">
                          <span>Custom Services Subtotal</span>
                          <span>{formatPKR(svcSubtotal)}</span>
                        </div>
                      )}
                      {discount > 0 ? (
                        <div className="flex justify-between font-semibold text-[#22542b]">
                          <span>10% Custom Services Bundle Discount</span>
                          <span>-{formatPKR(discount)}</span>
                        </div>
                      ) : pickedSvcs.length > 0 && pickedSvcs.length < 3 ? (
                        <div className="text-[0.74rem] text-gold-dark">
                          Add {3 - pickedSvcs.length} more individual service(s) for 10% off services.
                        </div>
                      ) : null}
                      <div className="flex justify-between pt-1 text-[0.96rem] font-semibold text-ink">
                        <span>Total</span>
                        <span>{formatPKR(total)}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-[0.86rem] text-muted">
                Select one or more packages above, or pick 3+ individual services for 10% off.
              </div>
            )}
          </div>

          {(hasAny || formOpen) && (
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

              <div className="mb-3.5 rounded-xl border border-ink/10 bg-white p-4">
                {avail && !avail.open ? (
                  <span className="text-[0.84rem] font-medium text-[#8c2d23]">{avail.reason}</span>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[0.74rem] font-medium text-muted">
                      <span>Time Availability · {date} ({avail?.hours || '11:00 AM – 7:30 PM'} PKT)</span>
                      {typeof avail?.active_bookings === 'number' && (
                        <span>
                          {avail.active_bookings} active booking{avail.active_bookings === 1 ? '' : 's'}
                          {avail.pending_unslotted ? ` (${avail.pending_unslotted} awaiting slot)` : ''}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex h-2.5 gap-1 overflow-hidden rounded-full bg-[#efe7d8]">
                      <div className="bg-[#b08968]" style={{ width: `${avail?.booked_pct ?? 0}%` }} />
                      <div className="flex-1 bg-[#9fc5a2]" />
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <div className="mb-1 text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-[#8c2d23]">
                          Already Booked
                        </div>
                        {avail?.booked_slots?.length ? (
                          <div className="flex flex-wrap gap-1.5">
                            {avail.booked_slots.map((slot) => (
                              <span key={slot.label} className="rounded-full border border-[#d7b59a] bg-[#fdf2e9] px-2.5 py-0.5 text-[0.72rem] font-medium text-[#7c4a26]">
                                {slot.label}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[0.74rem] text-muted">No exact slots booked yet.</div>
                        )}
                      </div>

                      <div>
                        <div className="mb-1 text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-[#2f6f3e]">
                          Available Windows
                        </div>
                        {avail?.free_slots?.length ? (
                          <div className="flex flex-wrap gap-1.5">
                            {avail.free_slots.map((slot) => (
                              <span key={slot.label} className="rounded-full border border-[#a9d0ad] bg-[#eef7ef] px-2.5 py-0.5 text-[0.72rem] font-medium text-[#245931]">
                                {slot.label}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[0.74rem] font-medium text-[#8c2d23]">Day looks full — receptionist will advise.</div>
                        )}
                      </div>
                    </div>

                    <p className="mt-2.5 text-[0.73rem] leading-snug text-muted">
                      Agree with the open windows above? Click <strong>Confirm &amp; Request Token</strong> — our receptionist will allot your exact confirmed time slot and message you on WhatsApp with your token &amp; tracking link.
                    </p>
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
                <button onClick={handleSubmit} disabled={submitting} className="btn-dark">
                  {submitting ? 'Generating Token…' : 'Confirm & Request Token'}
                </button>
              </div>

              {result && (
                <div className="mt-4 rounded-2xl border border-[#CFA660]/40 bg-obsidian p-5 text-white">
                  <div className="text-[0.68rem] uppercase tracking-[0.2em] text-[#EBD39A]">
                    Booking Request Received
                  </div>
                  <div className="mt-1 font-serif text-[1.6rem] tracking-[0.06em] text-[#F1DDB0]">
                    {result.token}
                  </div>
                  <p className="mt-1 text-[0.8rem] text-[#E4D4BA]/85">
                    Our receptionist will confirm your exact time slot for <strong>{date}</strong> and message you on WhatsApp.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    <a
                      href={result.waUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-gold px-4 py-2 text-[0.72rem]"
                    >
                      Open WhatsApp
                    </a>
                    <a
                      href={`/track?token=${encodeURIComponent(result.token)}`}
                      className="inline-flex items-center rounded-full border border-[#CFA660]/45 px-4 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-[#F1DDB0] transition hover:bg-[#CFA660]/15"
                    >
                      Track Token
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
