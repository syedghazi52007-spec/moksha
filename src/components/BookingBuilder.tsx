'use client';

import { useEffect, useState } from 'react';
import { formatDateDMY, formatPKR, getTodayPKT } from '@/lib/format';
import type { BridalPackage, ServiceItem } from '@/lib/types';
import CustomerAuthModal, { type CustomerProfile } from './CustomerAuthModal';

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
  const [result, setResult] = useState<{ token: string; waUrl: string; merged?: boolean; duplicateClick?: boolean; totalPkr?: number } | null>(null);
  const [err, setErr] = useState('');
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [slotPickerOpen, setSlotPickerOpen] = useState(false);
  const [preferredSlot, setPreferredSlot] = useState('No Preference');
  const [staffList, setStaffList] = useState<{ name: string; role: string; active: boolean }[]>([
    { name: 'Adeela', role: 'Lead Bridal Artist', active: true },
    { name: 'Sana', role: 'Hair & Keratin', active: true },
    { name: 'Hira', role: 'Aesthetics & Nails', active: true },
  ]);
  const [copiedToken, setCopiedToken] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [formLoadedAt, setFormLoadedAt] = useState<number>(() => Date.now());
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');
  const [offlineQueuedMsg, setOfflineQueuedMsg] = useState('');
  const [authedUser, setAuthedUser] = useState<{ name: string; phone?: string; email: string } | null>(null);
  const [bookingForMode, setBookingForMode] = useState<'self' | 'other'>('self');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [guestMode, setGuestMode] = useState(false);
  const [payingOnline, setPayingOnline] = useState(false);
  const [preferredPayMode, setPreferredPayMode] = useState<'counter' | 'online'>('counter');
  const [payErr, setPayErr] = useState('');
  const [pendingOnline, setPendingOnline] = useState<{ token: string; totalPkr: number; waUrl: string } | null>(null);
  const [switchingPayLater, setSwitchingPayLater] = useState(false);

  async function handleSwitchToPayLater(tokenCode: string) {
    setSwitchingPayLater(true);
    setPayErr('');
    try {
      const r = await fetch('/api/bookings/switch-pay-later', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token_code: tokenCode }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d?.ok) {
        setPayErr(d?.error || 'Could not switch to Pay Later right now.');
        return;
      }
      saveRecentToken(tokenCode);
      setPendingOnline(null);
      setResult({
        token: tokenCode,
        waUrl: d.whatsapp_url || pendingOnline?.waUrl || '',
        merged: false,
        duplicateClick: false,
        totalPkr: d.booking?.total_pkr ?? pendingOnline?.totalPkr ?? total,
      });
      onTokenCreated(tokenCode);
    } catch {
      setPayErr('Network error switching payment option.');
    } finally {
      setSwitchingPayLater(false);
    }
  }

  function saveRecentToken(tok: string) {
    try {
      const raw = localStorage.getItem('moksha_recent_tokens');
      const prev = raw ? JSON.parse(raw) : [];
      const sevenDays = 7 * 24 * 60 * 60 * 1000;
      const now = Date.now();
      const cleaned = (Array.isArray(prev) ? prev : [])
        .filter((t) => t && t.token && t.token !== tok && now - Number(t.savedAt || 0) < sevenDays);
      cleaned.unshift({ token: tok, date, savedAt: now });
      localStorage.setItem('moksha_recent_tokens', JSON.stringify(cleaned.slice(0, 5)));
    } catch {}
  }

  async function startSafepayPayment(tokenCode: string) {
    setPayingOnline(true);
    setPayErr('');
    try {
      const r = await fetch('/api/payments/safepay/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token_code: tokenCode }),
      });
      const d = await r.json().catch(() => ({}));
      if (d?.already_paid) {
        window.location.href = `/track?token=${encodeURIComponent(tokenCode)}`;
        return;
      }
      if (!r.ok || !d?.checkout_url) {
        setPayErr(d?.error || 'Online payment unavailable right now. You can pay at the salon counter.');
        return;
      }
      window.location.href = d.checkout_url;
    } catch {
      setPayErr('Network error starting online payment.');
    } finally {
      setPayingOnline(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (!active || !d?.authenticated || !d?.customer) return;
        const u = {
          name: String(d.customer.name || ''),
          phone: String(d.customer.phone || ''),
          email: String(d.customer.email || ''),
        };
        setAuthedUser(u);
        if (bookingForMode === 'self') {
          setName((prev) => prev || u.name);
          setPhone((prev) => prev || (u.phone || ''));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [modalOpen]);

  useEffect(() => {
    const flushOfflineQueue = async () => {
      try {
        const raw = localStorage.getItem('moksha_offline_queue');
        if (!raw) return;
        const queue = JSON.parse(raw);
        if (!Array.isArray(queue) || !queue.length) return;
        const remaining = [];
        for (const item of queue) {
          try {
            const res = await fetch('/api/bookings', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(item),
            });
            if (res.ok) {
              const d = await res.json();
              if (d?.booking?.token_code) {
                setResult({ token: d.booking.token_code, waUrl: d.whatsapp_url });
                onTokenCreated(d.booking.token_code);
                setOfflineQueuedMsg('');
              }
            } else if (res.status >= 500) {
              remaining.push(item);
            }
          } catch {
            remaining.push(item);
          }
        }
        localStorage.setItem('moksha_offline_queue', JSON.stringify(remaining));
      } catch {}
    };
    window.addEventListener('online', flushOfflineQueue);
    return () => window.removeEventListener('online', flushOfflineQueue);
  }, [onTokenCreated]);

  useEffect(() => {
    fetch('/api/catalog')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.staff) && d.staff.length) setStaffList(d.staff);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const fetchAvail = () => {
      fetch(`/api/availability?date=${encodeURIComponent(date)}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then(setAvail)
        .catch(() => setAvail(null));
    };
    fetchAvail();
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchAvail();
      }
    }, 10000);
    const onFocus = () => fetchAvail();
    window.addEventListener('focus', onFocus);
    window.addEventListener('moksha:state-updated', onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('moksha:state-updated', onFocus);
    };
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

  useEffect(() => {
    if (formOpen && hasAny) { setFormLoadedAt(Date.now()); setIdempotencyKey(typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`); setModalOpen(true); }
  }, [formOpen, hasAny]);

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
          preferred_slot: preferredSlot,
          preferred_pay_mode: preferredPayMode,
          website_url: honeypot,
          form_loaded_at: formLoadedAt,
          idempotency_key: idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || 'Could not submit booking.');
      } else {
        const tok = data.booking.token_code;
        setCopiedToken(false);
        if (preferredPayMode === 'online' && data.booking?.status === 'awaiting_payment') {
          // Do NOT issue/show token before online payment is confirmed!
          setPendingOnline({ token: tok, totalPkr: data.booking?.total_pkr ?? total, waUrl: data.whatsapp_url });
          await startSafepayPayment(tok);
        } else {
          saveRecentToken(tok);
          setPendingOnline(null);
          setResult({ token: tok, waUrl: data.whatsapp_url, merged: Boolean(data.merged), duplicateClick: Boolean(data.duplicate_click), totalPkr: data.booking?.total_pkr });
          onTokenCreated(tok);
        }
      }
    } catch {
      try {
        const payload = {
          client_name: name,
          client_phone: phone,
          booking_date: date,
          preferred_artist: artist,
          package_ids: selectedPackageIds,
          service_ids: selectedIds,
          preferred_slot: preferredSlot,
          website_url: honeypot,
          form_loaded_at: formLoadedAt,
          idempotency_key: idempotencyKey,
        };
        const raw = localStorage.getItem('moksha_offline_queue');
        const q = raw ? JSON.parse(raw) : [];
        localStorage.setItem('moksha_offline_queue', JSON.stringify([...(Array.isArray(q) ? q : []), payload].slice(-3)));
        setOfflineQueuedMsg('Connection lost — your booking is safely saved offline and will auto-send once your internet is back!');
      } catch {
        setErr('Network error. Please check your connection and try again.');
      }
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

          {hasAny && (
            <div className="mt-7 rounded-2xl border border-gold/35 bg-[#FBF7EF] p-4 shadow-sm sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-gold-dark">
                    Selected ({pickedPkgs.length + pickedSvcs.length} item{pickedPkgs.length + pickedSvcs.length === 1 ? '' : 's'})
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {pickedPkgs.map((p) => (
                      <span
                        key={`pkg-${p.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#18120C] px-3 py-1 text-[0.74rem] font-medium text-[#EBD39A]"
                      >
                        <span>{p.name}</span>
                        <button
                          type="button"
                          onClick={() => onRemovePackage(p.id)}
                          aria-label={`Remove ${p.name}`}
                          className="ml-0.5 text-[#EBD39A]/70 hover:text-white"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    {pickedSvcs.map((s) => (
                      <span
                        key={`svc-${s.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-white px-3 py-1 text-[0.74rem] font-medium text-ink"
                      >
                        <span>{s.name}</span>
                        <button
                          type="button"
                          onClick={() => onToggle(s.id)}
                          aria-label={`Remove ${s.name}`}
                          className="ml-0.5 text-muted hover:text-ink"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-t border-ink/10 pt-3 sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <div className="text-[0.66rem] uppercase tracking-[0.14em] text-muted">
                      Estimated Total
                    </div>
                    <div className="font-serif text-[1.45rem] leading-tight text-ink">
                      {formatPKR(total)}
                    </div>
                    {discount > 0 && (
                      <div className="text-[0.7rem] font-medium text-[#245931]">
                        10% custom bundle off (-{formatPKR(discount)})
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setErr('');
                      setResult(null);
                      setPendingOnline(null);
                      setPayErr('');
                      setFormLoadedAt(Date.now());
                      setIdempotencyKey(typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
                      setOfflineQueuedMsg('');
                      setModalOpen(true);
                    }}
                    className="btn-dark w-full px-6 py-3 text-[0.78rem] sm:w-auto"
                  >
                    Book Now / Apply
                  </button>
                </div>
              </div>
            </div>
          )}

          {modalOpen && (
            <div
              className="fixed inset-0 z-[100] flex items-end justify-center bg-black/65 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
              onClick={() => setModalOpen(false)}
            >
              <div
                className="moksha-pop max-h-[92vh] w-full max-w-[580px] overflow-y-auto rounded-t-[26px] border border-gold/30 bg-[#FFFDF9] p-5 shadow-2xl sm:rounded-[24px] sm:p-7"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-4 flex items-start justify-between gap-3 border-b border-ink/10 pb-3.5">
                  <div>
                    <div className="text-[0.66rem] font-semibold uppercase tracking-[0.18em] text-gold-dark">
                      Moksha by Adeela
                    </div>
                    <h3 className="mt-0.5 font-serif text-[1.6rem] leading-tight text-ink">
                      Complete Booking Request
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    aria-label="Close booking form"
                    className="rounded-full border border-ink/15 px-3 py-1 text-sm text-ink/70 hover:bg-ink/5 hover:text-ink"
                  >
                    ×
                  </button>
                </div>

                {pendingOnline ? (
                  <div className="moksha-pop rounded-2xl border border-[#CFA660]/40 bg-[#FFFBF2] p-6 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-[1.3rem] text-amber-800">
                      •
                    </div>
                    <div className="mt-3 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-[#7D5B2B]">
                      Payment Required First
                    </div>
                    <h4 className="mt-1 font-serif text-[1.45rem] text-[#18120C]">
                      Complete Payment to Unlock Token
                    </h4>
                    <p className="mx-auto mt-1.5 max-w-[380px] text-[0.84rem] leading-relaxed text-[#4E4234]">
                      Your booking total is <strong>{formatPKR(pendingOnline.totalPkr)}</strong>. Your token will be issued immediately once your online payment is confirmed.
                    </p>
                    {payErr && (
                      <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[0.78rem] text-red-700">
                        {payErr}
                      </p>
                    )}
                    <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                      <button
                        type="button"
                        disabled={payingOnline}
                        onClick={() => startSafepayPayment(pendingOnline.token)}
                        className="btn-dark px-6 py-2.5 text-[0.78rem] disabled:opacity-60"
                      >
                        {payingOnline ? 'Opening Checkout…' : 'Continue to Online Payment'}
                      </button>
                      <button
                        type="button"
                        disabled={switchingPayLater}
                        onClick={() => handleSwitchToPayLater(pendingOnline.token)}
                        className="rounded-full border border-ink/20 bg-white px-5 py-2.5 text-[0.78rem] font-semibold text-[#18120C] hover:bg-[#F3EDE2] disabled:opacity-60"
                      >
                        {switchingPayLater ? 'Switching…' : 'Pay Later at Salon'}
                      </button>
                    </div>
                  </div>
                ) : result ? (
                  <div className="moksha-pop rounded-2xl border border-[#CFA660]/35 bg-obsidian p-6 text-center text-white shadow-xl">
                    <div className="moksha-check mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#EBD39A]/60 bg-[#EBD39A]/15 text-[1.6rem] text-[#F1DDB0]">
                      ✓
                    </div>
                    <div className="mt-3 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#EBD39A]">
                      {result.merged
                        ? 'Added to Your Existing Token'
                        : result.duplicateClick
                          ? 'Already Submitted'
                          : 'Request Received'}
                    </div>
                    <p className="mx-auto mt-1.5 max-w-[380px] text-[0.84rem] leading-relaxed text-[#F2E6D2]/90">
                      {result.merged ? (
                        <>We merged these new items into your existing request for <strong>{formatDateDMY(date)}</strong> so you only have 1 token and 1 combined bill.</>
                      ) : result.duplicateClick ? (
                        <>You already tapped Confirm for this exact request — no duplicate was created. Here is your token for <strong>{formatDateDMY(date)}</strong>.</>
                      ) : (
                        <>Soon you&apos;ll get an update on WhatsApp confirming your appointment and exact time slot for <strong>{formatDateDMY(date)}</strong>.</>
                      )}
                    </p>
                    <div className="mx-auto mt-4 flex max-w-[340px] items-center justify-between gap-2 rounded-xl border border-[#CFA660]/40 bg-[#1B140E] px-4 py-3">
                      <div className="text-left">
                        <div className="text-[0.6rem] uppercase tracking-[0.16em] text-[#EBD39A]/80">Your Token</div>
                        <div className="font-mono text-[1.15rem] font-bold tracking-[0.06em] text-[#F1DDB0]">
                          {result.token}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(result.token).catch(() => {});
                          setCopiedToken(true);
                          setTimeout(() => setCopiedToken(false), 2000);
                        }}
                        className="rounded-lg border border-[#CFA660]/50 bg-[#2A1F15] px-3 py-1.5 text-[0.72rem] font-semibold text-[#F1DDB0] hover:bg-[#3A2B1D]"
                      >
                        {copiedToken ? 'Copied ✓' : 'Copy'}
                      </button>
                    </div>
                    <div className="mt-2 text-[0.72rem] text-[#E4D4BA]/70">
                      Saved on this device for 7 days · Total: {formatPKR(result.totalPkr ?? total)}
                    </div>
                    <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                      <a
                        href={result.waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-gold px-5 py-2.5 text-[0.74rem]"
                      >
                        Send Details on WhatsApp
                      </a>
                      <button
                        type="button"
                        disabled={payingOnline}
                        onClick={() => startSafepayPayment(result.token)}
                        className="inline-flex items-center rounded-full border border-emerald-400/50 bg-emerald-600 px-5 py-2.5 text-[0.74rem] font-bold uppercase tracking-[0.1em] text-white transition hover:bg-emerald-500 disabled:opacity-60"
                      >
                        {payingOnline ? 'Opening Safepay…' : 'Pay Online Now'}
                      </button>
                      <a
                        href={`/track?token=${encodeURIComponent(result.token)}`}
                        className="inline-flex items-center rounded-full border border-[#CFA660]/45 px-5 py-2.5 text-[0.74rem] font-semibold uppercase tracking-[0.1em] text-[#F1DDB0] transition hover:bg-[#CFA660]/15"
                      >
                        Track Token
                      </a>
                    </div>
                    {payErr && (
                      <p className="mt-2 rounded-lg border border-red-400/30 bg-red-950/40 px-3 py-2 text-[0.76rem] text-red-200">
                        {payErr}
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="mb-4 rounded-xl border border-ink/10 bg-[#FBF7EF] p-3 text-[0.78rem]">
                      <div className="flex items-center justify-between font-medium text-ink">
                        <span>{pickedPkgs.length} package{pickedPkgs.length === 1 ? '' : 's'} · {pickedSvcs.length} service{pickedSvcs.length === 1 ? '' : 's'}</span>
                        <strong className="text-[0.9rem]">{formatPKR(total)}</strong>
                      </div>
                      <div className="mt-1 text-[0.72rem] text-muted">
                        {[...pickedPkgs.map((p) => p.name), ...pickedSvcs.map((s) => s.name)].join(' · ')}
                      </div>
                    </div>

                    {!authedUser && (
                      <div className="mb-4 rounded-xl border border-[#CFA660]/45 bg-[#FBF7EF] p-3.5 text-center">
                        <div className="text-[0.78rem] font-semibold text-[#18120C]">
                          Sign in to save your details &amp; track every token
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => setAuthModalOpen(true)}
                            className="rounded-lg bg-[#18120C] px-4 py-2 text-[0.76rem] font-semibold text-[#EBD39A] hover:bg-[#2B2016]"
                          >
                            Continue with Google / Account
                          </button>
                          <button
                            type="button"
                            onClick={() => setGuestMode((g) => !g)}
                            className="rounded-lg border border-[#D4CBB8] bg-white px-3.5 py-2 text-[0.74rem] font-medium text-[#524B41] hover:bg-[#F3ECE0]"
                          >
                            {guestMode ? 'Hide Guest Note' : 'Continue as Guest'}
                          </button>
                        </div>
                      </div>
                    )}

                    {authedUser && (
                      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-gold/30 bg-[#FBF7EF] p-2">
                        <button
                          type="button"
                          onClick={() => {
                            setBookingForMode('self');
                            setName(authedUser.name || '');
                            setPhone(authedUser.phone || '');
                          }}
                          className={`flex-1 rounded-lg px-3 py-2 text-[0.74rem] font-semibold transition ${
                            bookingForMode === 'self'
                              ? 'bg-[#18120C] text-[#EBD39A] shadow-sm'
                              : 'bg-white text-ink hover:bg-[#EFE4CE]'
                          }`}
                        >
                          Continue with My Details
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBookingForMode('other');
                            setName('');
                            setPhone('');
                          }}
                          className={`flex-1 rounded-lg px-3 py-2 text-[0.74rem] font-semibold transition ${
                            bookingForMode === 'other'
                              ? 'bg-[#18120C] text-[#EBD39A] shadow-sm'
                              : 'bg-white text-ink hover:bg-[#EFE4CE]'
                          }`}
                        >
                          New Token / Someone Else
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-muted">
                          Full Name
                        </label>
                        <input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. Ayesha Khan"
                          className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-[0.9rem] outline-none focus:border-gold"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-muted">
                          WhatsApp Phone
                        </label>
                        <input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="03XX-XXXXXXX"
                          className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-[0.9rem] outline-none focus:border-gold"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-muted">
                          Preferred Date · <span className="font-mono text-ink">{formatDateDMY(date)}</span>
                        </label>
                        <input
                          type="date"
                          value={date}
                          min={getTodayPKT()}
                          onChange={(e) => {
                            setDate(e.target.value);
                            setPreferredSlot('No Preference');
                          }}
                          className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-[0.9rem] outline-none focus:border-gold"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-muted">
                          Preferred Artist (Optional)
                        </label>
                        <select
                          value={artist}
                          onChange={(e) => setArtist(e.target.value)}
                          className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-[0.9rem] outline-none focus:border-gold"
                        >
                          <option value="Any Senior Artist">Any Senior Artist</option>
                          {staffList
                            .filter((s) => s.active !== false && s.name?.trim())
                            .map((s) => {
                              const label = s.role ? `${s.name} (${s.role})` : s.name;
                              return (
                                <option key={label} value={label}>
                                  {label}
                                </option>
                              );
                            })}
                        </select>
                      </div>
                    </div>

                    {avail && !avail.open && (
                      <div className="mt-3 rounded-xl border border-[#e6c2bd] bg-[#fdf3f2] px-3.5 py-2.5 text-[0.82rem] font-medium text-[#8c2d23]">
                        {avail.reason}
                      </div>
                    )}

                    <div className="mt-3.5">
                      <button
                        type="button"
                        onClick={() => setSlotPickerOpen((v) => !v)}
                        className="flex w-full items-center justify-between rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-left text-[0.82rem] font-medium text-ink transition hover:border-gold/60"
                      >
                        <span>
                          Preferred Slot (Optional)
                          {preferredSlot !== 'No Preference' && (
                            <span className="ml-2 rounded-full bg-[#18120C] px-2 py-0.5 text-[0.68rem] text-[#EBD39A]">
                              {preferredSlot}
                            </span>
                          )}
                        </span>
                        <span className="text-xs text-muted">{slotPickerOpen ? 'Hide ▲' : 'View Slots ▼'}</span>
                      </button>

                      {slotPickerOpen && avail?.open !== false && (
                        <div className="mt-2 rounded-xl border border-ink/10 bg-[#FAF8F4] p-3.5 text-[0.76rem]">
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-1 text-muted">
                            <span>{formatDateDMY(date)} · {avail?.hours || '11:00 AM – 7:30 PM'} PKT</span>
                            {avail?.active_bookings ? (
                              <span>{avail.active_bookings} active booking{avail.active_bookings === 1 ? '' : 's'}</span>
                            ) : null}
                          </div>

                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div className="rounded-lg bg-white p-2.5">
                              <div className="text-[0.64rem] font-semibold uppercase tracking-[0.12em] text-[#8c2d23]">
                                Already Booked
                              </div>
                              {avail?.booked_slots?.length ? (
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {avail.booked_slots.map((s) => (
                                    <span key={s.label} className="rounded-full border border-[#e3c7b2] bg-[#fcf3eb] px-2 py-0.5 text-[0.7rem] text-[#7c4a26]">
                                      {s.label}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <div className="mt-1 text-[0.72rem] text-muted">No exact slots booked yet.</div>
                              )}
                            </div>

                            <div className="rounded-lg bg-white p-2.5">
                              <div className="text-[0.64rem] font-semibold uppercase tracking-[0.12em] text-[#245931]">
                                Free Windows
                              </div>
                              {avail?.free_slots?.length ? (
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {avail.free_slots.map((s) => (
                                    <span key={s.label} className="rounded-full border border-[#b7d6ba] bg-[#eef7ef] px-2 py-0.5 text-[0.7rem] text-[#245931]">
                                      {s.label}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <div className="mt-1 text-[0.72rem] text-[#8c2d23]">Day looks full.</div>
                              )}
                            </div>
                          </div>

                          <div className="mt-2.5">
                            <div className="mb-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-muted">
                              Which window suits you best? (Final time confirmed on WhatsApp)
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                'No Preference',
                                'Morning (11 AM – 1 PM)',
                                'Afternoon (1 PM – 4 PM)',
                                'Evening (4 PM – 7:30 PM)',
                                ...(avail?.booked_slots?.length
                                  ? [
                                      `Before ${avail.booked_slots[0].label.split('–')[0].trim()}`,
                                      `After ${avail.booked_slots[avail.booked_slots.length - 1].label.split('–')[1].trim()}`,
                                    ]
                                  : []),
                              ].map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setPreferredSlot(opt)}
                                  className={`rounded-full px-3 py-1 text-[0.72rem] font-medium transition ${
                                    preferredSlot === opt
                                      ? 'bg-[#18120C] text-[#EBD39A]'
                                      : 'border border-ink/15 bg-white text-ink hover:border-gold'
                                  }`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 rounded-xl border border-ink/10 bg-[#FBF7EF] px-3.5 py-2.5 text-[0.76rem] leading-snug text-ink/80">
                      <input
                        type="checkbox"
                        checked={consentAccepted}
                        onChange={(e) => setConsentAccepted(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#18120C]"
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
                        , and consent to receive my confirmed time slot &amp; token on WhatsApp.
                      </span>
                    </label>

                    <input
                      type="text"
                      name="website_url"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                      tabIndex={-1}
                      autoComplete="off"
                      aria-hidden="true"
                      style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
                    />
                    {offlineQueuedMsg && (
                      <p className="mt-2.5 rounded-lg border border-[#D5C39F] bg-[#FAF4E8] px-3 py-2 text-[0.8rem] font-medium text-[#6E5220]">
                        {offlineQueuedMsg}
                      </p>
                    )}
                    {err && <p className="mt-2.5 text-[0.82rem] font-medium text-[#8c2d23]">{err}</p>}

                    <div className="mt-4 rounded-2xl border border-[#DFD6C7] bg-[#FAF6EE] p-4">
                      <div className="mb-2.5 text-[0.78rem] font-semibold text-[#18120C]">
                        How would you like to pay?
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setPreferredPayMode('online')}
                          className={`rounded-xl border p-3.5 text-left transition ${
                            preferredPayMode === 'online'
                              ? 'border-[#18120C] bg-[#18120C] text-white shadow-sm'
                              : 'border-[#D8CFC0] bg-white text-[#18120C] hover:border-[#C7A15E]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[0.82rem] font-semibold">Pay Online First</span>
                            <span className={`h-3.5 w-3.5 rounded-full border-2 ${preferredPayMode === 'online' ? 'border-[#EBD39A] bg-[#EBD39A]' : 'border-[#BDB2A1]'}`} />
                          </div>
                          <span className="mt-1 block text-[0.71rem] leading-snug opacity-80">
                            Visa, Mastercard or Google Pay via Safepay. Token is issued only after payment confirms.
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreferredPayMode('counter')}
                          className={`rounded-xl border p-3.5 text-left transition ${
                            preferredPayMode === 'counter'
                              ? 'border-[#18120C] bg-[#18120C] text-white shadow-sm'
                              : 'border-[#D8CFC0] bg-white text-[#18120C] hover:border-[#C7A15E]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[0.82rem] font-semibold">Pay Later at Salon</span>
                            <span className={`h-3.5 w-3.5 rounded-full border-2 ${preferredPayMode === 'counter' ? 'border-[#EBD39A] bg-[#EBD39A]' : 'border-[#BDB2A1]'}`} />
                          </div>
                          <span className="mt-1 block text-[0.71rem] leading-snug opacity-80">
                            Get your token right now. Payment stays marked Pending until paid at the counter.
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <button
                        type="button"
                        onClick={() => setModalOpen(false)}
                        className="rounded-full border border-ink/15 px-5 py-2.5 text-[0.78rem] font-medium text-muted hover:bg-ink/5"
                      >
                        Back to Services
                      </button>
                      <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={submitting || payingOnline}
                        className="btn-dark w-full px-6 py-2.5 text-[0.78rem] disabled:opacity-60 sm:w-auto"
                      >
                        {submitting || payingOnline
                          ? 'Processing…'
                          : preferredPayMode === 'online'
                            ? 'Pay Online & Get Token'
                            : 'Confirm & Get Token'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
          <CustomerAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthed={(c: CustomerProfile) => {
          setAuthedUser({ name: c.name || '', phone: c.phone || '', email: c.email || '' });
          setBookingForMode('self');
          setName(c.name || '');
          setPhone(c.phone || '');
          setGuestMode(false);
        }}
      />
    </section>
  );
}
