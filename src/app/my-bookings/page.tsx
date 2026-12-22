'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import CustomerAuthModal, { type CustomerProfile } from '@/components/CustomerAuthModal';
import { formatDateDMY, formatPKR } from '@/lib/format';

interface BookingRow {
  token_code: string;
  booking_date: string;
  slot_label?: string;
  status: string;
  total_pkr: number;
  total_duration_min?: number;
  notes?: string;
}

interface ImportedInfo {
  name: string;
  source: string;
  past_visits: number;
  notes?: string;
}

export default function MyBookingsPage() {
  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [imported, setImported] = useState<ImportedInfo | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/auth/me', { cache: 'no-store' });
      const d = await r.json();
      setCustomer(d?.customer || null);
      setBookings(Array.isArray(d?.bookings) ? d.bookings : []);
      setImported(d?.imported || null);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setCustomer(null);
    setBookings([]);
    setImported(null);
  }

  return (
    <main className="min-h-screen bg-[#FAF5EB] px-5 py-16 text-[#18120C]">
      <div className="mx-auto max-w-[820px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#7D5B2B]">
              Client Portal
            </div>
            <h1 className="mt-1 font-serif text-[2.2rem] leading-tight">My Bookings &amp; History</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" className="rounded-full border border-[#18120C]/20 px-4 py-2 text-[0.74rem] font-medium hover:bg-white">
              ← Home
            </Link>
            {customer ? (
              <button
                type="button"
                onClick={logout}
                className="rounded-full border border-red-300 bg-red-50 px-4 py-2 text-[0.74rem] font-medium text-red-700"
              >
                Sign Out
              </button>
            ) : (
              <button type="button" onClick={() => setAuthOpen(true)} className="btn-gold px-5 py-2 text-[0.74rem]">
                Sign In / Create Account
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="mt-10 rounded-2xl border border-[#CFA660]/25 bg-white p-8 text-center text-sm text-[#7D5B2B]">
            Loading your bookings…
          </div>
        ) : !customer ? (
          <div className="mt-10 rounded-2xl border border-[#CFA660]/30 bg-white p-10 text-center shadow-sm">
            <h2 className="font-serif text-[1.6rem]">View All Your Appointments in One Place</h2>
            <p className="mx-auto mt-2 max-w-[460px] text-sm text-[#665441]">
              Sign in with Google or your verified email to see every past visit, active token, and booking status.
            </p>
            <button type="button" onClick={() => setAuthOpen(true)} className="btn-gold mt-5 px-7 py-2.5 text-[0.78rem]">
              Continue to Sign In
            </button>
          </div>
        ) : (
          <div className="mt-8 space-y-5">
            <div className="rounded-2xl border border-[#CFA660]/30 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-serif text-[1.35rem]">{customer.name}</div>
                  <div className="text-[0.82rem] text-[#665441]">{customer.email} {customer.phone ? `· ${customer.phone}` : ''}</div>
                </div>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-emerald-800">
                  Verified Account ✓
                </span>
              </div>
              {imported && (
                <div className="mt-3 rounded-xl border border-[#CFA660]/25 bg-[#FAF5EB] px-4 py-2.5 text-[0.8rem] text-[#52402F]">
                  Previous studio history linked ({imported.past_visits} past visit{imported.past_visits === 1 ? '' : 's'} imported from {imported.source}).
                </div>
              )}
            </div>

            {bookings.length === 0 ? (
              <div className="rounded-2xl border border-[#CFA660]/25 bg-white p-8 text-center text-sm text-[#665441]">
                No online bookings linked yet.
                <div className="mt-3">
                  <Link href="/#builder" className="btn-gold px-5 py-2 text-[0.74rem]">Book an Appointment</Link>
                </div>
              </div>
            ) : (
              (() => {
                const activeList = bookings.filter((b) => ['pending', 'confirmed', 'accepted', 'in_progress', 'allotted'].includes(String(b.status).toLowerCase()));
                const pastList = bookings.filter((b) => !['pending', 'confirmed', 'accepted', 'in_progress', 'allotted'].includes(String(b.status).toLowerCase()));
                const renderRow = (b: BookingRow) => (
                  <div key={b.token_code} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#CFA660]/25 bg-white p-5 shadow-sm">
                    <div>
                      <div className="font-mono text-[0.95rem] font-bold text-[#18120C]">{b.token_code}</div>
                      <div className="mt-0.5 text-[0.82rem] text-[#665441]">
                        {formatDateDMY(b.booking_date)} {b.slot_label ? `· ${b.slot_label}` : ''}
                      </div>
                      {b.notes && <div className="mt-1 text-[0.76rem] text-[#7D5B2B]">{b.notes}</div>}
                    </div>
                    <div className="flex items-center gap-3">
                      <strong className="text-[0.95rem]">{formatPKR(b.total_pkr)}</strong>
                      <span className={`rounded-full px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.08em] ${
                        String(b.status).toLowerCase() === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : ['confirmed', 'accepted', 'allotted', 'in_progress'].includes(String(b.status).toLowerCase())
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-[#EFE6D4] text-[#52402F]'
                      }`}>
                        {b.status}
                      </span>
                      <Link
                        href={`/track?token=${encodeURIComponent(b.token_code)}`}
                        className="rounded-full border border-[#18120C]/20 px-3 py-1 text-[0.72rem] font-medium hover:bg-[#18120C] hover:text-[#EBD39A]"
                      >
                        Track
                      </Link>
                    </div>
                  </div>
                );
                return (
                  <div className="space-y-6">
                    {activeList.length > 0 && (
                      <div>
                        <h2 className="mb-3 font-serif text-[1.25rem] text-[#18120C]">
                          Pending &amp; Active Bookings ({activeList.length})
                        </h2>
                        <div className="space-y-3">{activeList.map(renderRow)}</div>
                      </div>
                    )}
                    {pastList.length > 0 && (
                      <div>
                        <h2 className="mb-3 font-serif text-[1.25rem] text-[#52402F]">
                          Completed &amp; Past History ({pastList.length})
                        </h2>
                        <div className="space-y-3">{pastList.map(renderRow)}</div>
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        )}
      </div>

      <CustomerAuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthed={() => load()}
      />
    </main>
  );
}
