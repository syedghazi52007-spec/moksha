'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatPKR, waLink } from '@/lib/format';
import type { BookingRecord, BookingStatus, ProductItem, ServiceItem } from '@/lib/types';

type Tab = 'overview' | 'queue' | 'orders' | 'categories' | 'services' | 'products' | 'settings';

interface OrderRecord {
  id: number;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  items: { name: string; size_label?: string; qty: number; price_pkr: number }[];
  total_pkr: number;
  status: string;
  created_at: string;
}

interface SecurityLog {
  id: number;
  action: string;
  detail: string;
  ip: string;
  created_at: string;
}

export default function ControlDashboard() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [tab, setTab] = useState<Tab>('overview');

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [svcCats, setSvcCats] = useState<string[]>(['Hair', 'Makeup', 'Aesthetics', 'Nails', 'Mehendi']);
  const [prodCats, setProdCats] = useState<string[]>(['Hair', 'Skin', 'Makeup', 'Nails']);
  const [logs, setLogs] = useState<SecurityLog[]>([]);

  const [msg, setMsg] = useState('');
  const [uploading, setUploading] = useState(false);

  // Category inputs
  const [newSvcCatInput, setNewSvcCatInput] = useState('');
  const [newProdCatInput, setNewProdCatInput] = useState('');

  // Password change
  const [newAdminPass, setNewAdminPass] = useState('');
  const [confirmAdminPass, setConfirmAdminPass] = useState('');

  // Owner / About Moksha editor
  const [ownerName, setOwnerName] = useState('Adeela');
  const [ownerRole, setOwnerRole] = useState('Founder & Lead Bridal Artist');
  const [ownerBio, setOwnerBio] = useState('');
  const [ownerImg, setOwnerImg] = useState('/assets/bridal_makeup.jpg');

  // New Service
  const [newSvcName, setNewSvcName] = useState('');
  const [newSvcCat, setNewSvcCat] = useState('Makeup');
  const [newSvcPrice, setNewSvcPrice] = useState('5000');
  const [newSvcDur, setNewSvcDur] = useState('60');
  const [newSvcImg, setNewSvcImg] = useState('');

  // New Product
  const [newProdName, setNewProdName] = useState('');
  const [newProdCat, setNewProdCat] = useState('Skin');
  const [newProdPrice, setNewProdPrice] = useState('2500');
  const [newProdSize, setNewProdSize] = useState('50 ml');
  const [newProdImg, setNewProdImg] = useState('');

  const flash = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(''), 4500);
  };

  const loadAll = useCallback(async () => {
    const [qRes, oRes, cRes, catRes, lRes, stRes] = await Promise.all([
      fetch('/api/control/queue'),
      fetch('/api/control/orders'),
      fetch('/api/control/catalog'),
      fetch('/api/control/categories'),
      fetch('/api/control/security'),
      fetch('/api/control/settings'),
    ]);
    if (qRes.ok) setBookings((await qRes.json()).bookings || []);
    if (oRes.ok) setOrders((await oRes.json()).orders || []);
    if (cRes.ok) {
      const c = await cRes.json();
      setServices(c.services || []);
      setProducts(c.products || []);
    }
    if (catRes.ok) {
      const ct = await catRes.json();
      if (ct.service_categories?.length) setSvcCats(ct.service_categories);
      if (ct.product_categories?.length) setProdCats(ct.product_categories);
    }
    if (lRes.ok) setLogs((await lRes.json()).logs || []);
    if (stRes?.ok) {
      const st = (await stRes.json()).settings || {};
      if (st.owner_name) setOwnerName(st.owner_name);
      if (st.owner_role) setOwnerRole(st.owner_role);
      if (st.owner_bio) setOwnerBio(st.owner_bio);
      if (st.owner_image_url) setOwnerImg(st.owner_image_url);
    }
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

  useEffect(() => {
    if (!authed) return;
    const id = setInterval(loadAll, 15000);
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

  async function uploadToCloudinary(file: File): Promise<string | null> {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/control/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok || !data.url) {
        flash(data?.error || 'Upload failed.');
        return null;
      }
      flash('Photo uploaded to Cloudinary!');
      return data.url;
    } catch {
      flash('Network error during upload.');
      return null;
    } finally {
      setUploading(false);
    }
  }

  async function addCategory(kind: 'service' | 'product', name: string) {
    const clean = name.trim();
    if (!clean) return;
    const res = await fetch('/api/control/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, name: clean }),
    });
    if (res.ok) {
      if (kind === 'service') setNewSvcCatInput('');
      else setNewProdCatInput('');
      flash(`Added ${kind} category: ${clean}`);
      loadAll();
    }
  }

  async function removeCategory(kind: 'service' | 'product', name: string) {
    await fetch(`/api/control/categories?kind=${kind}&name=${encodeURIComponent(name)}`, { method: 'DELETE' });
    flash(`Removed category: ${name}`);
    loadAll();
  }

  async function updateBookingStatus(id: number, status: BookingStatus) {
    await fetch('/api/control/queue', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    loadAll();
  }

  async function updateOrderStatus(id: number, status: string) {
    await fetch('/api/control/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    loadAll();
  }

  async function deleteOrder(id: number) {
    await fetch(`/api/control/orders?id=${id}`, { method: 'DELETE' });
    flash('Order deleted.');
    loadAll();
  }

  async function addService() {
    if (!newSvcName.trim()) return;
    const res = await fetch('/api/control/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'service',
        name: newSvcName,
        category: newSvcCat,
        price_pkr: Number(newSvcPrice),
        duration_min: Number(newSvcDur),
        image_url: newSvcImg,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      flash(err.error || 'Could not add service.');
      return;
    }
    setNewSvcName('');
    setNewSvcImg('');
    flash('Service added!');
    loadAll();
  }

  async function addProduct() {
    if (!newProdName.trim()) return;
    const res = await fetch('/api/control/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'product',
        name: newProdName,
        category: newProdCat,
        price_pkr: Number(newProdPrice),
        size_label: newProdSize,
        image_url: newProdImg,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      flash(err.error || 'Could not add product.');
      return;
    }
    setNewProdName('');
    setNewProdImg('');
    flash('Product added!');
    loadAll();
  }

  async function updateItemImage(kind: 'service' | 'product', id: number, image_url: string) {
    const res = await fetch('/api/control/catalog', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, id, image_url }),
    });
    if (res.ok) {
      flash('Photo updated!');
      loadAll();
    }
  }

  async function removeItem(kind: 'service' | 'product', id: number) {
    await fetch(`/api/control/catalog?kind=${kind}&id=${id}`, { method: 'DELETE' });
    loadAll();
  }

  async function changePassword() {
    if (newAdminPass.length < 4) return flash('Password must be at least 4 characters.');
    if (newAdminPass !== confirmAdminPass) return flash('Passwords do not match.');
    const res = await fetch('/api/control/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ new_password: newAdminPass }),
    });
    if (res.ok) {
      setNewAdminPass('');
      setConfirmAdminPass('');
      flash('Admin password updated in D1!');
    }
  }

  async function saveOwner() {
    const res = await fetch('/api/control/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        owner_name: ownerName,
        owner_role: ownerRole,
        owner_bio: ownerBio,
        owner_image_url: ownerImg,
      }),
    });
    if (res.ok) flash('About Moksha owner details updated!');
  }

  async function clearDemoData() {
    if (!window.confirm('Clear ALL test bookings, orders, and tickets from D1? Services & Products will stay safe.')) return;
    const res = await fetch('/api/control/security', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'clear_demo_data' }),
    });
    if (res.ok) {
      flash('All test bookings, orders, and tickets cleared!');
      loadAll();
    }
  }

  const bookingsByDate = bookings.reduce<Record<string, BookingRecord[]>>((acc, b) => {
    const d = b.booking_date || 'Undated';
    (acc[d] = acc[d] || []).push(b);
    return acc;
  }, {});
  const sortedBookingDates = Object.keys(bookingsByDate).sort((a, b) => b.localeCompare(a));

  const ordersByDate = orders.reduce<Record<string, OrderRecord[]>>((acc, o) => {
    const d = (o.created_at || '').slice(0, 10) || 'Today';
    (acc[d] = acc[d] || []).push(o);
    return acc;
  }, {});
  const sortedOrderDates = Object.keys(ordersByDate).sort((a, b) => b.localeCompare(a));

  if (authed === null) {
    return <div className="flex min-h-screen items-center justify-center bg-[#FAF5EB] text-sm text-[#7D5B2B]">Checking session…</div>;
  }

  if (!authed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#FAF5EB] to-[#EBD8AE] px-5">
        <div className="w-full max-w-[390px] rounded-2xl border border-[#C7A15E]/40 bg-[#FFFBF4] p-8 text-center text-[#18120C] shadow-2xl">
          <div className="text-[0.68rem] uppercase tracking-[0.24em] text-[#7D5B2B]">Restricted Studio Access</div>
          <h1 className="mt-2 font-serif text-[2.1rem]">Moksha Control</h1>
          <p className="mt-1 text-[0.84rem] text-[#6A553E]">Protected by HTTP-only signed session.</p>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && login()}
            placeholder="Admin Password"
            className="mt-5 w-full rounded-xl border border-[#CFA660]/35 bg-white px-4 py-3 text-center text-[#18120C] outline-none focus:border-[#EBD39A]"
          />
          {loginErr && <p className="mt-2 text-[0.8rem] text-red-400">{loginErr}</p>}
          <button onClick={login} className="btn-gold mt-4 w-full">Unlock Control Panel</button>
          <Link href="/" className="mt-4 inline-block text-[0.76rem] text-[#7D5B2B] hover:underline">← Back to Site</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4efe7] text-[#18120C]">
      <header className="flex items-center justify-between bg-[#FFFBF4] px-5 py-3.5 text-[#1A130D] border-b border-[#C7A15E]/35 shadow-sm">
        <div className="flex items-center gap-3">
          <strong className="font-serif text-[1.35rem] tracking-wide text-[#7D5B2B]">Moksha Control</strong>
          <span className="hidden rounded-full border border-[#CFA660]/40 bg-[#F5E8CE] px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-[#7D5B2B] sm:inline">
            Secure · Server-Verified
          </span>
        </div>
        <div className="flex items-center gap-3 text-[0.8rem]">
          <Link href="/" className="text-[#5A4632] hover:text-[#7D5B2B] font-medium">View Site</Link>
          <button onClick={logout} className="rounded-full border border-[#C7A15E]/50 px-3.5 py-1 text-[#7D5B2B] hover:bg-[#F5E8CE]">Logout</button>
        </div>
      </header>

      {msg && (
        <div className="mx-auto mt-3 max-w-[1320px] px-5">
          <div className="rounded-xl border border-[#CFA660] bg-[#F4E7CC] border-[#C7A15E] px-4 py-2.5 text-sm font-medium text-[#5C411D]">
            {msg}
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-[1320px] flex-col gap-5 p-5 md:flex-row">
        <aside className="flex flex-row gap-2 overflow-x-auto md:w-[225px] md:flex-col">
          {([
            ['overview', 'Overview & Logs'],
            ['queue', `Live Queue (${bookings.length})`],
            ['orders', `Product Orders (${orders.length})`],
            ['categories', 'Categories'],
            ['services', `Services (${services.length})`],
            ['products', `Products (${products.length})`],
            ['settings', 'Settings & Reset'],
          ] as [Tab, string][]).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`whitespace-nowrap rounded-xl px-4 py-2.5 text-left text-[0.84rem] font-medium transition ${
                tab === k
                  ? 'bg-gradient-to-r from-[#EBD39A] to-[#DEC07D] text-[#18120C] shadow-sm font-semibold'
                  : 'border border-[#CFA660]/25 bg-white text-[#18120C] hover:bg-[#EFE3CC]'
              }`}
            >
              {label}
            </button>
          ))}
        </aside>

        <main className="flex-1 rounded-2xl border border-[#CFA660]/30 bg-white p-5 shadow-sm">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-xl bg-[#FBF3E2] border border-[#C7A15E]/35 p-4 text-[#18120C]">
                  <div className="text-[0.68rem] uppercase tracking-[0.14em] text-[#7D5B2B]">Bookings</div>
                  <div className="mt-1 font-serif text-[2rem]">{bookings.length}</div>
                </div>
                <div className="rounded-xl bg-[#FBF3E2] border border-[#C7A15E]/35 p-4 text-[#18120C]">
                  <div className="text-[0.68rem] uppercase tracking-[0.14em] text-[#7D5B2B]">Product Orders</div>
                  <div className="mt-1 font-serif text-[2rem]">{orders.length}</div>
                </div>
                <div className="rounded-xl bg-[#F4E9D2] p-4 text-[#120D09]">
                  <div className="text-[0.68rem] uppercase tracking-[0.14em] text-[#7D5B2B]">Services</div>
                  <div className="mt-1 font-serif text-[2rem]">{services.length}</div>
                </div>
                <div className="rounded-xl bg-[#F4E9D2] p-4 text-[#120D09]">
                  <div className="text-[0.68rem] uppercase tracking-[0.14em] text-[#7D5B2B]">Products</div>
                  <div className="mt-1 font-serif text-[2rem]">{products.length}</div>
                </div>
              </div>

              <div>
                <h2 className="mb-3 font-serif text-[1.5rem]">Security Audit Logs</h2>
                <div className="max-h-[340px] overflow-y-auto rounded-xl border border-[#e5dccb]">
                  <table className="w-full text-left text-[0.8rem]">
                    <thead className="bg-[#f8f3e9]">
                      <tr>
                        <th className="p-2.5">Action</th>
                        <th className="p-2.5">Detail</th>
                        <th className="p-2.5">IP</th>
                        <th className="p-2.5">Time (UTC)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.length ? logs.map((l) => (
                        <tr key={l.id} className="border-t border-[#efe7d8]">
                          <td className="p-2.5 font-mono font-semibold text-[#7D5B2B]">{l.action}</td>
                          <td className="p-2.5">{l.detail}</td>
                          <td className="p-2.5 font-mono text-slate-500">{l.ip || '—'}</td>
                          <td className="p-2.5 text-slate-500">{l.created_at}</td>
                        </tr>
                      )) : (
                        <tr><td colSpan={4} className="p-4 text-center text-slate-500">No security events logged yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'queue' && (
            <div>
              <h2 className="mb-4 font-serif text-[1.6rem]">Live Bookings & Queue (Date-Wise)</h2>
              {sortedBookingDates.length ? sortedBookingDates.map((d) => (
                <div key={d} className="mb-5">
                  <div className="mb-2 flex items-center justify-between rounded-lg bg-[#F5E8CE] px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">
                    <span>{d}</span>
                    <span>{bookingsByDate[d].length} Booking{bookingsByDate[d].length > 1 ? 's' : ''}</span>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-[#e5dccb]">
                    <table className="w-full border-collapse text-left text-[0.84rem]">
                      <tbody>
                        {bookingsByDate[d].map((b) => (
                          <tr key={b.id} className="border-t border-[#efe7d8] first:border-t-0">
                            <td className="p-2.5 font-mono font-semibold text-[#7D5B2B]">{b.token_code}</td>
                            <td className="p-2.5">
                              <div className="font-medium">{b.client_name}</div>
                              <a href={waLink(`Hi ${b.client_name}, regarding your Moksha token ${b.token_code}`, b.client_phone)} target="_blank" rel="noreferrer" className="text-xs text-[#7D5B2B] underline">
                                {b.client_phone}
                              </a>
                            </td>
                            <td className="p-2.5 font-semibold">{formatPKR(b.total_pkr)}</td>
                            <td className="p-2.5">
                              <select value={b.status} onChange={(e) => updateBookingStatus(b.id, e.target.value as BookingStatus)} className="rounded border border-[#C7A15E]/50 bg-[#FFFBF4] px-2 py-1 text-[0.8rem]">
                                {['pending', 'confirmed', 'waiting', 'in_chair', 'completed', 'late', 'no_show', 'cancelled'].map((st) => <option key={st}>{st}</option>)}
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )) : (
                <p className="py-8 text-center text-sm text-slate-500">No bookings yet.</p>
              )}
            </div>
          )}

          {tab === 'orders' && (
            <div>
              <h2 className="mb-4 font-serif text-[1.6rem]">Product Orders (Date-Wise)</h2>
              {sortedOrderDates.length ? sortedOrderDates.map((d) => (
                <div key={d} className="mb-5">
                  <div className="mb-2 flex items-center justify-between rounded-lg bg-[#F5E8CE] px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">
                    <span>{d}</span>
                    <span>{ordersByDate[d].length} Order{ordersByDate[d].length > 1 ? 's' : ''}</span>
                  </div>
                  <div className="space-y-2.5">
                    {ordersByDate[d].map((o) => (
                      <div key={o.id} className="rounded-xl border border-[#e5dccb] bg-[#fcf9f3] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <strong className="font-mono text-[#7D5B2B]">{o.order_code}</strong>
                            <span className="ml-2 font-semibold">{o.customer_name}</span>
                            <span className="ml-2 text-xs text-slate-500">· {o.customer_phone}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <strong>{formatPKR(o.total_pkr)}</strong>
                            <select value={o.status} onChange={(e) => updateOrderStatus(o.id, e.target.value)} className="rounded border border-[#C7A15E]/50 bg-white px-2 py-1 text-xs">
                              {['pending', 'confirmed', 'dispatched', 'delivered', 'cancelled'].map((s) => <option key={s}>{s}</option>)}
                            </select>
                            <button onClick={() => deleteOrder(o.id)} className="text-xs text-red-600 hover:underline">Delete</button>
                          </div>
                        </div>
                        {o.customer_address && <div className="mt-1 text-xs text-slate-600">Address: {o.customer_address}</div>}
                        <ul className="mt-2 space-y-0.5 text-xs text-slate-700">
                          {o.items?.map((it, idx) => (
                            <li key={idx}>• {it.name} {it.size_label ? `(${it.size_label})` : ''} × {it.qty} = {formatPKR(it.price_pkr * it.qty)}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )) : (
                <p className="py-8 text-center text-sm text-slate-500">No product orders yet. Cart checkouts appear here automatically with server-verified prices.</p>
              )}
            </div>
          )}

          {tab === 'categories' && (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-xl border border-[#e5dccb] bg-[#fcf9f3] p-4">
                <h2 className="mb-3 font-serif text-[1.45rem]">Service Categories</h2>
                <div className="mb-3 flex gap-2">
                  <input value={newSvcCatInput} onChange={(e) => setNewSvcCatInput(e.target.value)} placeholder="New category (e.g. Waxing)" className="flex-1 rounded border px-3 py-1.5 text-sm" />
                  <button onClick={() => addCategory('service', newSvcCatInput)} className="rounded bg-[#EBD39A] border border-[#C7A15E] px-4 py-1.5 text-sm font-semibold text-[#18120C] hover:bg-[#DEC07D]">+ Add</button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {svcCats.map((c) => (
                    <span key={c} className="inline-flex items-center gap-2 rounded-full border border-[#CFA660]/40 bg-white px-3 py-1 text-xs font-medium">
                      {c}
                      <button onClick={() => removeCategory('service', c)} className="text-red-500 hover:font-bold">×</button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#e5dccb] bg-[#fcf9f3] p-4">
                <h2 className="mb-3 font-serif text-[1.45rem]">Product Categories</h2>
                <div className="mb-3 flex gap-2">
                  <input value={newProdCatInput} onChange={(e) => setNewProdCatInput(e.target.value)} placeholder="New category (e.g. Serums)" className="flex-1 rounded border px-3 py-1.5 text-sm" />
                  <button onClick={() => addCategory('product', newProdCatInput)} className="rounded bg-[#EBD39A] border border-[#C7A15E] px-4 py-1.5 text-sm font-semibold text-[#18120C] hover:bg-[#DEC07D]">+ Add</button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {prodCats.map((c) => (
                    <span key={c} className="inline-flex items-center gap-2 rounded-full border border-[#CFA660]/40 bg-white px-3 py-1 text-xs font-medium">
                      {c}
                      <button onClick={() => removeCategory('product', c)} className="text-red-500 hover:font-bold">×</button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'services' && (
            <div>
              <h2 className="mb-4 font-serif text-[1.6rem]">Manage Services</h2>
              <div className="mb-5 space-y-2.5 rounded-xl border border-[#e5dccb] bg-[#fcf9f3] p-4">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <input value={newSvcName} onChange={(e) => setNewSvcName(e.target.value)} placeholder="Service name" className="rounded border px-2.5 py-1.5 text-sm sm:col-span-2" />
                  <select value={newSvcCat} onChange={(e) => setNewSvcCat(e.target.value)} className="rounded border px-2 py-1.5 text-sm">
                    {svcCats.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input value={newSvcPrice} onChange={(e) => setNewSvcPrice(e.target.value)} placeholder="PKR" type="number" className="rounded border px-2.5 py-1.5 text-sm" />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <input value={newSvcDur} onChange={(e) => setNewSvcDur(e.target.value)} placeholder="Minutes" type="number" className="rounded border px-2.5 py-1.5 text-sm" />
                  <input value={newSvcImg} onChange={(e) => setNewSvcImg(e.target.value)} placeholder="Image URL (optional)" className="rounded border px-2.5 py-1.5 text-sm sm:col-span-2" />
                  <label className="flex cursor-pointer items-center justify-center rounded border border-[#120D09] bg-white px-3 py-1.5 text-xs font-medium hover:bg-[#EFE3CC]">
                    {uploading ? 'Uploading…' : 'Upload Photo'}
                    <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const u = await uploadToCloudinary(f); if (u) setNewSvcImg(u); } }} />
                  </label>
                </div>
                <div className="flex items-center justify-between pt-1">
                  {newSvcImg ? <img src={newSvcImg} alt="Preview" className="h-12 w-16 rounded object-cover" /> : <span className="text-xs text-slate-500">Add categories from Categories tab anytime.</span>}
                  <button onClick={addService} className="rounded bg-[#EBD39A] border border-[#C7A15E] px-4 py-1.5 text-sm font-semibold text-[#18120C] hover:bg-[#DEC07D]">+ Add Service</button>
                </div>
              </div>
              <div className="space-y-2">
                {services.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5dccb] px-3 py-2 text-[0.86rem]">
                    <div className="flex items-center gap-3">
                      <img src={s.image_url || '/assets/salon_interior.jpg'} alt={s.name} className="h-11 w-14 rounded object-cover" />
                      <div><strong>{s.name}</strong><div className="text-xs text-slate-500">{s.category} · {s.duration_min}m</div></div>
                    </div>
                    <div className="flex items-center gap-3">
                      <strong>{formatPKR(s.price_pkr)}</strong>
                      <label className="cursor-pointer rounded border border-[#CFA660] px-2.5 py-1 text-xs hover:bg-[#EFE3CC]">
                        Change Photo
                        <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const u = await uploadToCloudinary(f); if (u) await updateItemImage('service', s.id, u); } }} />
                      </label>
                      <button onClick={() => removeItem('service', s.id)} className="text-xs text-red-600 hover:underline">Remove</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'products' && (
            <div>
              <h2 className="mb-4 font-serif text-[1.6rem]">Manage Beauty Products</h2>
              <div className="mb-5 space-y-2.5 rounded-xl border border-[#e5dccb] bg-[#fcf9f3] p-4">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <input value={newProdName} onChange={(e) => setNewProdName(e.target.value)} placeholder="Product name" className="rounded border px-2.5 py-1.5 text-sm" />
                  <select value={newProdCat} onChange={(e) => setNewProdCat(e.target.value)} className="rounded border px-2.5 py-1.5 text-sm">
                    {prodCats.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input value={newProdSize} onChange={(e) => setNewProdSize(e.target.value)} placeholder="Size (50 ml)" className="rounded border px-2.5 py-1.5 text-sm" />
                  <input value={newProdPrice} onChange={(e) => setNewProdPrice(e.target.value)} placeholder="PKR" type="number" className="rounded border px-2.5 py-1.5 text-sm" />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input value={newProdImg} onChange={(e) => setNewProdImg(e.target.value)} placeholder="Image URL (optional)" className="rounded border px-2.5 py-1.5 text-sm sm:col-span-2" />
                  <label className="flex cursor-pointer items-center justify-center rounded border border-[#120D09] bg-white px-3 py-1.5 text-xs font-medium hover:bg-[#EFE3CC]">
                    {uploading ? 'Uploading…' : 'Upload Photo'}
                    <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const u = await uploadToCloudinary(f); if (u) setNewProdImg(u); } }} />
                  </label>
                </div>
                <div className="flex items-center justify-between pt-1">
                  {newProdImg ? <img src={newProdImg} alt="Preview" className="h-12 w-16 rounded object-cover" /> : <span className="text-xs text-slate-500">Manage product categories from Categories tab.</span>}
                  <button onClick={addProduct} className="rounded bg-[#EBD39A] border border-[#C7A15E] px-4 py-1.5 text-sm font-semibold text-[#18120C] hover:bg-[#DEC07D]">+ Add Product</button>
                </div>
              </div>
              <div className="space-y-2">
                {products.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5dccb] px-3 py-2 text-[0.86rem]">
                    <div className="flex items-center gap-3">
                      <img src={p.image_url || '/assets/beauty_products.jpg'} alt={p.name} className="h-11 w-14 rounded object-cover" />
                      <div><strong>{p.name}</strong><div className="text-xs text-slate-500">{p.category} · {p.size_label}</div></div>
                    </div>
                    <div className="flex items-center gap-3">
                      <strong>{formatPKR(p.price_pkr)}</strong>
                      <label className="cursor-pointer rounded border border-[#CFA660] px-2.5 py-1 text-xs hover:bg-[#EFE3CC]">
                        Change Photo
                        <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const u = await uploadToCloudinary(f); if (u) await updateItemImage('product', p.id, u); } }} />
                      </label>
                      <button onClick={() => removeItem('product', p.id)} className="text-xs text-red-600 hover:underline">Remove</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <div className="space-y-6">
              <div>
                <h2 className="mb-2 font-serif text-[1.5rem]">Change Admin Password</h2>
                <div className="grid max-w-[520px] grid-cols-1 gap-2 sm:grid-cols-2">
                  <input type="password" value={newAdminPass} onChange={(e) => setNewAdminPass(e.target.value)} placeholder="New password" className="rounded border px-3 py-2 text-sm" />
                  <input type="password" value={confirmAdminPass} onChange={(e) => setConfirmAdminPass(e.target.value)} placeholder="Confirm password" className="rounded border px-3 py-2 text-sm" />
                </div>
                <button onClick={changePassword} className="mt-2.5 rounded bg-[#EBD39A] border border-[#C7A15E] px-5 py-2 text-sm font-semibold text-[#18120C] hover:bg-[#DEC07D]">Update Password</button>
              </div>

              <div className="border-t border-[#e5dccb] pt-5">
                <h2 className="mb-2 font-serif text-[1.5rem]">About Moksha — Owner Profile</h2>
                <p className="mb-3 text-xs text-slate-600">Shows on <strong>/about</strong> (Owner photo on left, bio on right).</p>
                <div className="grid max-w-[620px] grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Owner Name" className="rounded border px-3 py-2 text-sm" />
                  <input value={ownerRole} onChange={(e) => setOwnerRole(e.target.value)} placeholder="Role / Title" className="rounded border px-3 py-2 text-sm" />
                </div>
                <textarea value={ownerBio} onChange={(e) => setOwnerBio(e.target.value)} placeholder="Owner bio / story..." rows={3} className="mt-2.5 w-full max-w-[620px] rounded border px-3 py-2 text-sm" />
                <div className="mt-2.5 flex flex-wrap items-center gap-3">
                  <img src={ownerImg || '/assets/bridal_makeup.jpg'} alt="Owner" className="h-14 w-12 rounded-lg border object-cover" />
                  <label className="cursor-pointer rounded border border-[#C7A15E] bg-[#FFFBF4] px-3 py-1.5 text-xs font-medium text-[#7D5B2B] hover:bg-[#F5E8CE]">
                    {uploading ? 'Uploading…' : 'Upload Owner Photo'}
                    <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const u = await uploadToCloudinary(f); if (u) setOwnerImg(u); } }} />
                  </label>
                  <button onClick={saveOwner} className="rounded bg-[#EBD39A] border border-[#C7A15E] px-5 py-1.5 text-sm font-semibold text-[#18120C]">Save Owner Info</button>
                </div>
              </div>

              <div className="border-t border-[#e5dccb] pt-5">
                <h2 className="mb-2 font-serif text-[1.5rem] text-red-700">One-Click Reset Test Data</h2>
                <p className="mb-3 text-xs text-slate-600">Deletes all test bookings, product orders, and tickets so you can hand over a clean database. Services, products, categories, and password stay untouched.</p>
                <button onClick={clearDemoData} className="rounded bg-red-600 px-5 py-2 text-sm font-medium text-white hover:bg-red-700">
                  Clear Test Bookings & Orders
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
