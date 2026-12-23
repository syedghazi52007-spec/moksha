'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, MessageCircle, RefreshCw, Search, UserCheck } from 'lucide-react';
import { formatDateDMY, formatPKR } from '@/lib/format';

interface ClientBooking {
  id: number;
  token_code: string;
  booking_date: string;
  slot_label: string;
  status: string;
  total_pkr: number;
  notes?: string;
  created_at?: string;
}

interface ClientRecord {
  id: number;
  name: string;
  email: string;
  phone: string;
  auth_type: 'google' | 'email';
  email_verified: boolean;
  created_at: string;
  last_login_at: string;
  total_bookings: number;
  active_bookings: number;
  completed_bookings: number;
  total_spend: number;
  bookings: ClientBooking[];
}

interface ClientStats {
  total_accounts: number;
  with_phone: number;
  google_accounts: number;
  imported_clients: number;
}

function statusBadge(status: string) {
  const s = String(status || '').toLowerCase();
  if (s === 'completed') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (s === 'confirmed' || s === 'serving' || s === 'in_progress') return 'bg-blue-50 text-blue-700 border-blue-200';
  if (s === 'pending') return 'bg-amber-50 text-amber-800 border-amber-200';
  if (s === 'cancelled' || s === 'expired' || s === 'no_show') return 'bg-red-50 text-red-700 border-red-200';
  return 'bg-gray-50 text-gray-700 border-gray-200';
}

function waHref(phone: string, name: string) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = '92' + digits.slice(1);
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(`Assalam-o-Alaikum ${name}, Moksha by Adeela se rabta kar rahe hain.`)}`;
}

export default function ClientsAdminPanel() {
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [stats, setStats] = useState<ClientStats>({
    total_accounts: 0,
    with_phone: 0,
    google_accounts: 0,
    imported_clients: 0,
  });
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const loadClients = useCallback(async (search = '') => {
    setLoading(true);
    setErr('');
    try {
      const url = search.trim()
        ? `/api/control/clients?q=${encodeURIComponent(search.trim())}`
        : '/api/control/clients';
      const r = await fetch(url, { cache: 'no-store' });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(d?.error || 'Could not load client accounts.');
        return;
      }
      setClients(Array.isArray(d.clients) ? d.clients : []);
      if (d.stats) setStats(d.stats);
    } catch {
      setErr('Network error while loading client accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClients('');
  }, [loadClients]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-[#18120C]">Registered Clients &amp; Accounts</h2>
          <p className="text-[0.8rem] text-[#6B6358]">
            Search by name, phone, email, or token number to see any customer&apos;s full account &amp; token history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadClients(query)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-[0.78rem] font-semibold text-[#18120C] hover:bg-[#F7F3EA]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E5E1D8] bg-white p-3.5">
          <div className="text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-[#7D756A]">Total Accounts</div>
          <div className="mt-1 font-serif text-2xl text-[#18120C]">{stats.total_accounts}</div>
        </div>
        <div className="rounded-xl border border-[#E5E1D8] bg-white p-3.5">
          <div className="text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-[#7D756A]">Phone Saved</div>
          <div className="mt-1 font-serif text-2xl text-emerald-700">{stats.with_phone}</div>
        </div>
        <div className="rounded-xl border border-[#E5E1D8] bg-white p-3.5">
          <div className="text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-[#7D756A]">Google Sign-Ins</div>
          <div className="mt-1 font-serif text-2xl text-[#7D5B2B]">{stats.google_accounts}</div>
        </div>
        <div className="rounded-xl border border-[#E5E1D8] bg-white p-3.5">
          <div className="text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-[#7D756A]">Legacy Imported</div>
          <div className="mt-1 font-serif text-2xl text-[#524B41]">{stats.imported_clients}</div>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadClients(query);
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8578]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, phone (03XX...), email, or token (MK-...)"
            className="w-full rounded-xl border border-[#DCD6C8] bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#7D5B2B]"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-[#18120C] px-4 py-2.5 text-[0.78rem] font-semibold text-[#F1DDB0] hover:bg-[#2A2016]"
        >
          Search
        </button>
      </form>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>}

      {loading ? (
        <div className="rounded-xl border border-[#E5E1D8] bg-white p-6 text-center text-sm text-[#6B6358]">
          Loading client accounts...
        </div>
      ) : clients.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D6CEBF] bg-white p-8 text-center text-sm text-[#6B6358]">
          No registered client accounts found{query ? ` for "${query}"` : ' yet'}.
        </div>
      ) : (
        <div className="space-y-2.5">
          {clients.map((c) => {
            const isOpen = expandedId === c.id;
            const wa = c.phone ? waHref(c.phone, c.name) : '';
            return (
              <div key={c.id} className="overflow-hidden rounded-xl border border-[#E5E1D8] bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : c.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#FBF8F2]"
                >
                  <div className="min-w-[200px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#18120C]">{c.name}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[0.64rem] font-semibold uppercase tracking-[0.06em] ${
                          c.auth_type === 'google'
                            ? 'border-blue-200 bg-blue-50 text-blue-700'
                            : 'border-[#E0D6C4] bg-[#F7F2E8] text-[#6B5434]'
                        }`}
                      >
                        {c.auth_type === 'google' ? 'Google' : 'Email'}
                      </span>
                      {c.active_bookings > 0 && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[0.64rem] font-semibold text-amber-800">
                          {c.active_bookings} Active
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[0.76rem] text-[#6B6358]">
                      {c.email}
                      {c.phone ? ` · ${c.phone}` : ' · No phone saved yet'}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="text-[0.8rem] font-semibold text-[#18120C]">
                        {c.total_bookings} token{c.total_bookings === 1 ? '' : 's'}
                      </div>
                      <div className="text-[0.72rem] text-[#7D5B2B]">{formatPKR(c.total_spend)}</div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-[#7D756A]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#7D756A]" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-[#EFECE4] bg-[#FCFBF7] px-4 py-3.5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[0.76rem] text-[#524B41]">
                      <div className="inline-flex items-center gap-1.5">
                        <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                        <span>
                          Account ID #{c.id} · Completed visits: <strong>{c.completed_bookings}</strong>
                        </span>
                      </div>
                      {wa && (
                        <a
                          href={wa}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[0.72rem] font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp Client
                        </a>
                      )}
                    </div>

                    {c.bookings.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#DDD6C7] bg-white p-3 text-[0.78rem] text-[#7D756A]">
                        No tokens booked under this account yet.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {c.bookings.map((b) => (
                          <div
                            key={b.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E7E1D5] bg-white px-3 py-2.5 text-[0.78rem]"
                          >
                            <div>
                              <span className="font-mono font-bold text-[#18120C]">{b.token_code}</span>
                              <span className="mx-2 text-[#C8C0B2]">|</span>
                              <span className="text-[#524B41]">{formatDateDMY(b.booking_date)}</span>
                              {b.slot_label && (
                                <span className="ml-2 text-[#7D756A]">({b.slot_label})</span>
                              )}
                              {b.notes && <div className="mt-0.5 text-[0.72rem] text-[#7D756A]">{b.notes}</div>}
                            </div>
                            <div className="flex items-center gap-2.5">
                              <span className="font-semibold text-[#18120C]">{formatPKR(b.total_pkr)}</span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[0.66rem] font-semibold uppercase ${statusBadge(
                                  b.status
                                )}`}
                              >
                                {b.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
