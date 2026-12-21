'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatPKR } from '@/lib/format';
import type { BookingRecord, BookingStatus, DevTicket, ProductItem, ServiceItem } from '@/lib/types';

type Tab = 'queue' | 'services' | 'products' | 'tickets';

export default function ControlDashboard() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [tab, setTab] = useState<Tab>('queue');

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [tickets, setTickets] = useState<DevTicket[]>([]);

  const [newSvcName, setNewSvcName] = useState('');
  const [newSvcCat, setNewSvcCat] = useState<ServiceItem['category']>('Makeup');
  const [newSvcPrice, setNewSvcPrice] = useState('5000');
  const [newSvcDur, setNewSvcDur] = useState('60');

  const [newProdName, setNewProdName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('2500');
  const [newProdSize, setNewProdSize] = useState('50 ml');

  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketMsg, setTicketMsg] = useState('');

  const loadAll = useCallback(async () => {
    const [qRes, cRes, tRes] = await Promise.all([
      fetch('/api/control/queue'),
      fetch('/api/control/catalog'),
      fetch('/api/control/tickets'),
    ]);
    if (qRes.ok) setBookings((await qRes.json()).bookings || []);
    if (cRes.ok) {
      const c = await cRes.json();
      setServices(c.services || []);
      setProducts(c.products || []);
    }
    if (tRes.ok) setTickets((await tRes.json()).tickets || []);
  }, []);

  useEffect(() => {
    fetch('/api/control/me')
      .then((r) => r.json())
      .then((d) => {
        setAuthed(Boolean(d.authenticated));
        if (d.authenticated) loadAll();
      })
      .catch(() => setAuthed(false));
  }, [loadAll]);

  // 10s live queue polling
  useEffect(() => {
    if (!authed) return;
    const id = setInterval(loadAll, 10000);
    return () => clearInterval(id);
  }, [authed, loadAll]);

  async function login() {
    setLoginErr('');
    const res = await fetch('/api/control/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) {
      setLoginErr('Invalid password / PIN.');
      return;
    }
    setAuthed(true);
    loadAll();
  }

  async function logout() {
    await fetch('/api/control/logout', { method: 'POST' });
    setAuthed(false);
    setPassword('');
  }

  async function updateStatus(id: number, status: BookingStatus) {
    await fetch('/api/control/queue', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    loadAll();
  }

  async function addService() {
    if (!newSvcName.trim()) return;
    await fetch('/api/control/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'service',
        name: newSvcName,
        category: newSvcCat,
        price_pkr: Number(newSvcPrice),
        duration_min: Number(newSvcDur),
      }),
    });
    setNewSvcName('');
    loadAll();
  }

  async function addProduct() {
    if (!newProdName.trim()) return;
    await fetch('/api/control/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'product',
        name: newProdName,
        category: 'Skin',
        price_pkr: Number(newProdPrice),
        size_label: newProdSize,
      }),
    });
    setNewProdName('');
    loadAll();
  }

  async function removeItem(kind: 'service' | 'product', id: number) {
    await fetch(`/api/control/catalog?kind=${kind}&id=${id}`, { method: 'DELETE' });
    loadAll();
  }

  async function submitTicket() {
    if (!ticketTitle.trim()) return;
    await fetch('/api/control/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: ticketTitle, category: 'feature', message: ticketMsg }),
    });
    setTicketTitle('');
    setTicketMsg('');
    loadAll();
  }

  if (authed === null) {
    return <div className="flex min-h-screen items-center justify-center bg-[#f0f0f1] text-sm">Checking session…</div>;
  }

  if (!authed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-obsidian px-5">
        <div className="w-full max-w-[380px] rounded-2xl border border-gold/25 bg-obsidian-warm p-8 text-center text-white shadow-2xl">
          <div className="text-[0.68rem] uppercase tracking-[0.22em] text-gold">Restricted Access</div>
          <h1 className="mt-2 font-serif text-[2rem]">Studio Control</h1>
          <p className="mt-1 text-[0.84rem] text-white/65">Enter ADMIN_PASSWORD (local dev PIN: 2026).</p>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && login()}
            placeholder="Password / PIN"
            className="mt-5 w-full rounded-xl border border-gold/30 bg-obsidian px-4 py-3 text-center text-white outline-none focus:border-gold"
          />
          {loginErr && <p className="mt-2 text-[0.8rem] text-red-400">{loginErr}</p>}
          <button onClick={login} className="btn-gold mt-4 w-full">Unlock Panel</button>
          <Link href="/" className="mt-4 inline-block text-[0.76rem] text-white/50 hover:text-gold">← Back to Site</Link>
        </div>
      </div>
    );
  }

  // Clean, fast WordPress-inspired admin dashboard layout
  return (
    <div className="min-h-screen bg-[#f0f0f1] text-[#1d2327]">
      <header className="flex items-center justify-between bg-[#1d2327] px-5 py-3 text-white">
        <div className="flex items-center gap-4">
          <strong className="font-serif text-[1.25rem] tracking-wide">Moksha Control</strong>
          <span className="hidden rounded bg-[#2271b1] px-2 py-0.5 text-[0.68rem] font-semibold uppercase sm:inline">
            Live · 10s Polling
          </span>
        </div>
        <div className="flex items-center gap-3 text-[0.8rem]">
          <Link href="/" className="text-white/80 hover:text-white">View Site</Link>
          <button onClick={logout} className="rounded bg-white/10 px-3 py-1 hover:bg-white/20">Logout</button>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1280px] flex-col gap-5 p-5 md:flex-row">
        <aside className="flex flex-row gap-2 overflow-x-auto md:w-[210px] md:flex-col">
          {([
            ['queue', `Live Queue (${bookings.length})`],
            ['services', `Services (${services.length})`],
            ['products', `Products (${products.length})`],
            ['tickets', `Dev Tickets (${tickets.length})`],
          ] as [Tab, string][]).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`whitespace-nowrap rounded px-3.5 py-2.5 text-left text-[0.84rem] font-medium transition ${
                tab === k ? 'bg-[#2271b1] text-white' : 'bg-white text-[#1d2327] hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </aside>

        <main className="flex-1 rounded border border-[#c3c4c7] bg-white p-5">
          {tab === 'queue' && (
            <div>
              <h2 className="mb-4 text-[1.2rem] font-semibold">Live Bookings & Token Queue</h2>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[0.84rem]">
                  <thead>
                    <tr className="border-b border-[#c3c4c7] bg-[#f6f7f7]">
                      <th className="p-2.5">Token</th>
                      <th className="p-2.5">Client</th>
                      <th className="p-2.5">Date</th>
                      <th className="p-2.5">Total</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.id} className="border-b border-[#dcdcde]">
                        <td className="p-2.5 font-mono font-semibold">{b.token_code}</td>
                        <td className="p-2.5">
                          <div>{b.client_name}</div>
                          <small className="text-slate-500">{b.client_phone}</small>
                        </td>
                        <td className="p-2.5">{b.booking_date}</td>
                        <td className="p-2.5 font-semibold">{formatPKR(b.total_pkr)}</td>
                        <td className="p-2.5">
                          <select
                            value={b.status}
                            onChange={(e) => updateStatus(b.id, e.target.value as BookingStatus)}
                            className="rounded border border-[#8c8f94] px-2 py-1 text-[0.8rem]"
                          >
                            {['pending', 'confirmed', 'waiting', 'in_chair', 'completed', 'late', 'no_show', 'cancelled'].map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'services' && (
            <div>
              <h2 className="mb-4 text-[1.2rem] font-semibold">Manage Services</h2>
              <div className="mb-4 grid grid-cols-1 gap-2 rounded bg-[#f6f7f7] p-3 sm:grid-cols-5">
                <input value={newSvcName} onChange={(e) => setNewSvcName(e.target.value)} placeholder="Service name" className="rounded border px-2.5 py-1.5 text-sm sm:col-span-2" />
                <select value={newSvcCat} onChange={(e) => setNewSvcCat(e.target.value as ServiceItem['category'])} className="rounded border px-2 py-1.5 text-sm">
                  {['Hair', 'Makeup', 'Aesthetics', 'Nails', 'Mehendi'].map((c) => <option key={c}>{c}</option>)}
                </select>
                <input value={newSvcPrice} onChange={(e) => setNewSvcPrice(e.target.value)} placeholder="PKR" type="number" className="rounded border px-2.5 py-1.5 text-sm" />
                <button onClick={addService} className="rounded bg-[#2271b1] px-3 py-1.5 text-sm font-medium text-white">+ Add</button>
              </div>
              <div className="space-y-2">
                {services.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded border border-[#dcdcde] px-3.5 py-2.5 text-[0.86rem]">
                    <span><strong>{s.name}</strong> <small className="text-slate-500">({s.category} · {s.duration_min}m)</small></span>
                    <div className="flex items-center gap-3">
                      <strong>{formatPKR(s.price_pkr)}</strong>
                      <button onClick={() => removeItem('service', s.id)} className="text-xs text-red-600 hover:underline">Remove</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'products' && (
            <div>
              <h2 className="mb-4 text-[1.2rem] font-semibold">Manage Beauty Products</h2>
              <div className="mb-4 grid grid-cols-1 gap-2 rounded bg-[#f6f7f7] p-3 sm:grid-cols-4">
                <input value={newProdName} onChange={(e) => setNewProdName(e.target.value)} placeholder="Product name" className="rounded border px-2.5 py-1.5 text-sm" />
                <input value={newProdSize} onChange={(e) => setNewProdSize(e.target.value)} placeholder="Size (e.g. 50 ml)" className="rounded border px-2.5 py-1.5 text-sm" />
                <input value={newProdPrice} onChange={(e) => setNewProdPrice(e.target.value)} placeholder="PKR" type="number" className="rounded border px-2.5 py-1.5 text-sm" />
                <button onClick={addProduct} className="rounded bg-[#2271b1] px-3 py-1.5 text-sm font-medium text-white">+ Add</button>
              </div>
              <div className="space-y-2">
                {products.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded border border-[#dcdcde] px-3.5 py-2.5 text-[0.86rem]">
                    <span><strong>{p.name}</strong> <small className="text-slate-500">({p.size_label})</small></span>
                    <div className="flex items-center gap-3">
                      <strong>{formatPKR(p.price_pkr)}</strong>
                      <button onClick={() => removeItem('product', p.id)} className="text-xs text-red-600 hover:underline">Remove</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'tickets' && (
            <div>
              <h2 className="mb-4 text-[1.2rem] font-semibold">Developer Requests & Notes</h2>
              <div className="mb-4 space-y-2 rounded bg-[#f6f7f7] p-3">
                <input value={ticketTitle} onChange={(e) => setTicketTitle(e.target.value)} placeholder="Title" className="w-full rounded border px-3 py-1.5 text-sm" />
                <textarea value={ticketMsg} onChange={(e) => setTicketMsg(e.target.value)} placeholder="Describe change or fix…" rows={2} className="w-full rounded border px-3 py-1.5 text-sm" />
                <button onClick={submitTicket} className="rounded bg-[#2271b1] px-4 py-1.5 text-sm font-medium text-white">Submit Ticket</button>
              </div>
              <div className="space-y-2">
                {tickets.map((t) => (
                  <div key={t.id} className="rounded border border-[#dcdcde] p-3 text-[0.86rem]">
                    <div className="flex items-center justify-between">
                      <strong>{t.title}</strong>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[0.7rem] uppercase">{t.status}</span>
                    </div>
                    <p className="mt-1 text-slate-600">{t.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
