'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatPKR } from '@/lib/format';
import type { BookingRecord, BookingStatus, DevTicket, ProductItem, ServiceItem } from '@/lib/types';

type Tab = 'queue' | 'services' | 'products' | 'tickets' | 'settings';

const DEFAULT_CATS = ['Hair', 'Makeup', 'Aesthetics', 'Nails', 'Mehendi'];

export default function ControlDashboard() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [tab, setTab] = useState<Tab>('queue');

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [tickets, setTickets] = useState<DevTicket[]>([]);
  const [msg, setMsg] = useState('');

  // Cloudinary settings stored in D1 settings table
  const [cloudName, setCloudName] = useState('');
  const [uploadPreset, setUploadPreset] = useState('');
  const [uploading, setUploading] = useState(false);

  // Admin password change
  const [newAdminPass, setNewAdminPass] = useState('');
  const [confirmAdminPass, setConfirmAdminPass] = useState('');

  // New Service
  const [newSvcName, setNewSvcName] = useState('');
  const [newSvcCat, setNewSvcCat] = useState('Makeup');
  const [customSvcCat, setCustomSvcCat] = useState('');
  const [newSvcPrice, setNewSvcPrice] = useState('5000');
  const [newSvcDur, setNewSvcDur] = useState('60');
  const [newSvcImg, setNewSvcImg] = useState('');

  // New Product
  const [newProdName, setNewProdName] = useState('');
  const [newProdCat, setNewProdCat] = useState('Skin');
  const [newProdPrice, setNewProdPrice] = useState('2500');
  const [newProdSize, setNewProdSize] = useState('50 ml');
  const [newProdImg, setNewProdImg] = useState('');

  // Dev Tickets
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketMsg, setTicketMsg] = useState('');

  const flash = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(''), 4000);
  };

  const loadAll = useCallback(async () => {
    const [qRes, cRes, tRes, sRes] = await Promise.all([
      fetch('/api/control/queue'),
      fetch('/api/control/catalog'),
      fetch('/api/control/tickets'),
      fetch('/api/control/settings'),
    ]);
    if (qRes.ok) setBookings((await qRes.json()).bookings || []);
    if (cRes.ok) {
      const c = await cRes.json();
      setServices(c.services || []);
      setProducts(c.products || []);
    }
    if (tRes.ok) setTickets((await tRes.json()).tickets || []);
    if (sRes.ok) {
      const st = (await sRes.json()).settings || {};
      if (st.cloudinary_cloud_name) setCloudName(st.cloudinary_cloud_name);
      if (st.cloudinary_upload_preset) setUploadPreset(st.cloudinary_upload_preset);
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
      const res = await fetch('/api/control/upload', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        flash(data?.error || 'Upload failed. Check Cloudflare Cloudinary env variables.');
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
    const finalCat = (newSvcCat === '__custom__' ? customSvcCat : newSvcCat).trim() || 'Makeup';
    const res = await fetch('/api/control/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'service',
        name: newSvcName,
        category: finalCat,
        price_pkr: Number(newSvcPrice),
        duration_min: Number(newSvcDur),
        image_url: newSvcImg,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      flash(err.error || 'Could not add service (check D1 category constraint).');
      return;
    }
    setNewSvcName('');
    setNewSvcImg('');
    setCustomSvcCat('');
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
        category: newProdCat || 'Skin',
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
    if (!image_url.trim()) return;
    const res = await fetch('/api/control/catalog', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, id, image_url }),
    });
    if (res.ok) {
      flash('Image updated!');
      loadAll();
    }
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

  async function saveCloudinary() {
    const res = await fetch('/api/control/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cloudinary_cloud_name: cloudName.trim(),
        cloudinary_upload_preset: uploadPreset.trim(),
      }),
    });
    const d = await res.json().catch(() => ({}));
    flash(res.ok ? 'Cloudinary settings saved!' : d.error || 'Failed to save.');
  }

  async function changePassword() {
    if (newAdminPass.length < 4) {
      flash('Password kam az kam 4 characters ka ho.');
      return;
    }
    if (newAdminPass !== confirmAdminPass) {
      flash('Dono passwords match nahi kar rahe.');
      return;
    }
    const res = await fetch('/api/control/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ new_password: newAdminPass }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      setNewAdminPass('');
      setConfirmAdminPass('');
      flash('Password updated! Next login pe naya password chalega.');
    } else {
      flash(d.error || 'Password update failed.');
    }
  }

  const allCats = Array.from(new Set([...DEFAULT_CATS, ...services.map((s) => s.category)]));

  if (authed === null) {
    return <div className="flex min-h-screen items-center justify-center bg-[#f0f0f1] text-sm">Checking session…</div>;
  }

  if (!authed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A0806] px-5">
        <div className="w-full max-w-[380px] rounded-2xl border border-[#CFA660]/30 bg-[#17110C] p-8 text-center text-white shadow-2xl">
          <div className="text-[0.68rem] uppercase tracking-[0.22em] text-[#EBD39A]">Restricted Access</div>
          <h1 className="mt-2 font-serif text-[2rem]">Studio Control</h1>
          <p className="mt-1 text-[0.84rem] text-white/65">Enter admin password to manage Moksha.</p>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && login()}
            placeholder="Password / PIN"
            className="mt-5 w-full rounded-xl border border-[#CFA660]/35 bg-[#0C0906] px-4 py-3 text-center text-white outline-none focus:border-[#EBD39A]"
          />
          {loginErr && <p className="mt-2 text-[0.8rem] text-red-400">{loginErr}</p>}
          <button onClick={login} className="btn-gold mt-4 w-full">Unlock Panel</button>
          <Link href="/" className="mt-4 inline-block text-[0.76rem] text-white/50 hover:text-[#EBD39A]">← Back to Site</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f0f0f1] text-[#1d2327]">
      <header className="flex items-center justify-between bg-[#1d2327] px-5 py-3 text-white">
        <div className="flex items-center gap-4">
          <strong className="font-serif text-[1.25rem] tracking-wide">Moksha Control</strong>
          <span className="hidden rounded bg-[#2271b1] px-2 py-0.5 text-[0.68rem] font-semibold uppercase sm:inline">
            Live · D1 Connected
          </span>
        </div>
        <div className="flex items-center gap-3 text-[0.8rem]">
          <Link href="/" className="text-white/80 hover:text-white">View Site</Link>
          <button onClick={logout} className="rounded bg-white/10 px-3 py-1 hover:bg-white/20">Logout</button>
        </div>
      </header>

      {msg && (
        <div className="mx-auto mt-3 max-w-[1280px] px-5">
          <div className="rounded border border-[#2271b1]/40 bg-[#e8f2fa] px-4 py-2 text-sm text-[#135e96]">
            {msg}
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-[1280px] flex-col gap-5 p-5 md:flex-row">
        <aside className="flex flex-row gap-2 overflow-x-auto md:w-[215px] md:flex-col">
          {([
            ['queue', `Live Queue (${bookings.length})`],
            ['services', `Services (${services.length})`],
            ['products', `Products (${products.length})`],
            ['tickets', `Dev Tickets (${tickets.length})`],
            ['settings', 'Settings & Security'],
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
              <div className="mb-5 space-y-2.5 rounded border border-[#dcdcde] bg-[#f6f7f7] p-3.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <input value={newSvcName} onChange={(e) => setNewSvcName(e.target.value)} placeholder="Service name" className="rounded border px-2.5 py-1.5 text-sm sm:col-span-2" />
                  <select value={newSvcCat} onChange={(e) => setNewSvcCat(e.target.value)} className="rounded border px-2 py-1.5 text-sm">
                    {allCats.map((c) => <option key={c} value={c}>{c}</option>)}
                    <option value="__custom__">+ New Category...</option>
                  </select>
                  <input value={newSvcPrice} onChange={(e) => setNewSvcPrice(e.target.value)} placeholder="Price PKR" type="number" className="rounded border px-2.5 py-1.5 text-sm" />
                </div>

                {newSvcCat === '__custom__' && (
                  <input value={customSvcCat} onChange={(e) => setCustomSvcCat(e.target.value)} placeholder="Type new category name (e.g. Skincare, Waxing)" className="w-full rounded border px-2.5 py-1.5 text-sm" />
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <input value={newSvcDur} onChange={(e) => setNewSvcDur(e.target.value)} placeholder="Duration (min)" type="number" className="rounded border px-2.5 py-1.5 text-sm" />
                  <input value={newSvcImg} onChange={(e) => setNewSvcImg(e.target.value)} placeholder="Image URL (optional)" className="rounded border px-2.5 py-1.5 text-sm sm:col-span-2" />
                  <label className="flex cursor-pointer items-center justify-center rounded border border-[#2271b1] bg-white px-3 py-1.5 text-xs font-medium text-[#2271b1] hover:bg-[#e8f2fa]">
                    {uploading ? 'Uploading…' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await uploadToCloudinary(f);
                        if (url) setNewSvcImg(url);
                      }}
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between pt-1">
                  {newSvcImg ? (
                    <img src={newSvcImg} alt="Preview" className="h-12 w-16 rounded border object-cover" />
                  ) : (
                    <span className="text-xs text-slate-500">Default category image will be used if left blank.</span>
                  )}
                  <button onClick={addService} className="rounded bg-[#2271b1] px-4 py-1.5 text-sm font-medium text-white">+ Add Service</button>
                </div>
              </div>

              <div className="space-y-2">
                {services.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#dcdcde] px-3 py-2.5 text-[0.86rem]">
                    <div className="flex items-center gap-3">
                      <img src={s.image_url || '/assets/salon_interior.jpg'} alt={s.name} className="h-11 w-14 rounded object-cover" />
                      <div>
                        <strong>{s.name}</strong>
                        <div className="text-xs text-slate-500">{s.category} · {s.duration_min}m</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <strong>{formatPKR(s.price_pkr)}</strong>
                      <label className="cursor-pointer rounded border border-[#2271b1]/40 px-2 py-1 text-xs text-[#2271b1] hover:bg-[#e8f2fa]">
                        Change Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const url = await uploadToCloudinary(f);
                            if (url) await updateItemImage('service', s.id, url);
                          }}
                        />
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
              <h2 className="mb-4 text-[1.2rem] font-semibold">Manage Beauty Products</h2>
              <div className="mb-5 space-y-2.5 rounded border border-[#dcdcde] bg-[#f6f7f7] p-3.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <input value={newProdName} onChange={(e) => setNewProdName(e.target.value)} placeholder="Product name" className="rounded border px-2.5 py-1.5 text-sm" />
                  <input value={newProdCat} onChange={(e) => setNewProdCat(e.target.value)} placeholder="Category (e.g. Hair, Skin)" className="rounded border px-2.5 py-1.5 text-sm" />
                  <input value={newProdSize} onChange={(e) => setNewProdSize(e.target.value)} placeholder="Size (e.g. 50 ml)" className="rounded border px-2.5 py-1.5 text-sm" />
                  <input value={newProdPrice} onChange={(e) => setNewProdPrice(e.target.value)} placeholder="PKR" type="number" className="rounded border px-2.5 py-1.5 text-sm" />
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input value={newProdImg} onChange={(e) => setNewProdImg(e.target.value)} placeholder="Image URL (optional)" className="rounded border px-2.5 py-1.5 text-sm sm:col-span-2" />
                  <label className="flex cursor-pointer items-center justify-center rounded border border-[#2271b1] bg-white px-3 py-1.5 text-xs font-medium text-[#2271b1] hover:bg-[#e8f2fa]">
                    {uploading ? 'Uploading…' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await uploadToCloudinary(f);
                        if (url) setNewProdImg(url);
                      }}
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between pt-1">
                  {newProdImg ? (
                    <img src={newProdImg} alt="Preview" className="h-12 w-16 rounded border object-cover" />
                  ) : (
                    <span className="text-xs text-slate-500">Default product image will be used if left blank.</span>
                  )}
                  <button onClick={addProduct} className="rounded bg-[#2271b1] px-4 py-1.5 text-sm font-medium text-white">+ Add Product</button>
                </div>
              </div>

              <div className="space-y-2">
                {products.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#dcdcde] px-3 py-2.5 text-[0.86rem]">
                    <div className="flex items-center gap-3">
                      <img src={p.image_url || '/assets/beauty_products.jpg'} alt={p.name} className="h-11 w-14 rounded object-cover" />
                      <div>
                        <strong>{p.name}</strong>
                        <div className="text-xs text-slate-500">{p.category} · {p.size_label}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <strong>{formatPKR(p.price_pkr)}</strong>
                      <label className="cursor-pointer rounded border border-[#2271b1]/40 px-2 py-1 text-xs text-[#2271b1] hover:bg-[#e8f2fa]">
                        Change Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const url = await uploadToCloudinary(f);
                            if (url) await updateItemImage('product', p.id, url);
                          }}
                        />
                      </label>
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

          {tab === 'settings' && (
            <div className="space-y-6">
              <div>
                <h2 className="mb-2 text-[1.2rem] font-semibold">Change Admin Password</h2>
                <p className="mb-3 text-xs text-slate-500">Yahan se password badalne par foran Cloudflare D1 mein save ho jata hai — Dashboard kholne ki zaroorat nahi.</p>
                <div className="grid max-w-[520px] grid-cols-1 gap-2 sm:grid-cols-2">
                  <input type="password" value={newAdminPass} onChange={(e) => setNewAdminPass(e.target.value)} placeholder="New password" className="rounded border px-3 py-2 text-sm" />
                  <input type="password" value={confirmAdminPass} onChange={(e) => setConfirmAdminPass(e.target.value)} placeholder="Confirm password" className="rounded border px-3 py-2 text-sm" />
                </div>
                <button onClick={changePassword} className="mt-2.5 rounded bg-[#2271b1] px-4 py-1.5 text-sm font-medium text-white">Update Password</button>
              </div>

              <div className="border-t border-[#dcdcde] pt-5">
                <h2 className="mb-2 text-[1.1rem] font-semibold">Media Storage (Backend Configured)</h2>
                <p className="text-xs text-slate-600">
                  Cloudinary credentials Cloudflare Pages ke backend environment variables mein securely configured hote hain. Services aur Products tabs mein direct <strong>Upload Photo</strong> button use karein.
                </p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
