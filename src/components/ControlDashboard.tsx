'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatPKR, waLink } from '@/lib/format';
import type { BookingRecord, BookingStatus, BridalPackage, ProductItem, ServiceItem } from '@/lib/types';

type Tab = 'overview' | 'queue' | 'orders' | 'packages' | 'gallery' | 'categories' | 'services' | 'products' | 'settings';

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

interface DaySlot {
  title: string;
  items: string[];
  customDraft: string;
  svcPick: string;
}

const makeDaySlots = (count: number, prev: DaySlot[] = []): DaySlot[] => {
  const n = Math.max(1, Math.min(7, Number(count) || 1));
  return Array.from({ length: n }, (_, i) => prev[i] || { title: '', items: [], customDraft: '', svcPick: '' });
};

const parseSummaryToSlots = (summary: string, count: number): DaySlot[] => {
  const parts = String(summary || '').split('·').map((s) => s.trim()).filter(Boolean);
  const n = Math.max(1, Math.min(7, Number(count) || parts.length || 1));
  return Array.from({ length: n }, (_, i) => {
    const raw = parts[i] || '';
    const cleaned = raw.replace(new RegExp(`^Day\\s*${i + 1}\\s*[:\\-]?\\s*`, 'i'), '').trim();
    const m = cleaned.match(/^([^()]+?)(?:\\s*\\(([^)]+)\\))?$/);
    const title = m ? m[1].trim() : cleaned;
    const items = m && m[2] ? m[2].split(',').map((x) => x.trim()).filter(Boolean) : [];
    return { title, items, customDraft: '', svcPick: '' };
  });
};

const compileSlotsToSummary = (slots: DaySlot[]): string =>
  slots
    .map((s, i) => {
      const t = s.title.trim();
      const list = s.items.length ? ` (${s.items.join(', ')})` : '';
      if (!t && !list) return `Day ${i + 1}`;
      return `Day ${i + 1}: ${t || 'Event'}${list}`;
    })
    .join(' · ');

interface SecurityLog {
  id: number;
  action: string;
  detail: string;
  ip: string;
  created_at: string;
}


function slotToMin(hhmm?: string | null): number | null {
  const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const mn = Number(m[2]);
  if (h < 0 || h > 23 || mn < 0 || mn > 59) return null;
  return h * 60 + mn;
}

function fmtMin12(min: number): string {
  const h24 = Math.floor(min / 60) % 24;
  const m = min % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function fmtHHMM12(hhmm?: string | null): string {
  const m = slotToMin(hhmm);
  return m === null ? '' : fmtMin12(m);
}

function minToHHMM(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function computeDayWindows(dayBookings: BookingRecord[], openHHMM = '11:00', closeHHMM = '19:30') {
  const openMin = slotToMin(openHHMM) ?? 660;
  const closeMin = slotToMin(closeHHMM) ?? 1170;
  const raw: [number, number][] = [];
  for (const b of dayBookings) {
    if (['cancelled', 'expired', 'no_show'].includes(b.status)) continue;
    const s = slotToMin(b.assigned_window_start);
    const e = slotToMin(b.assigned_window_end);
    if (s !== null && e !== null && e > s) {
      const cs = Math.max(openMin, s);
      const ce = Math.min(closeMin, e);
      if (ce > cs) raw.push([cs, ce]);
    }
  }
  raw.sort((a, b) => a[0] - b[0]);
  const booked: [number, number][] = [];
  for (const iv of raw) {
    if (!booked.length || iv[0] > booked[booked.length - 1][1]) booked.push([iv[0], iv[1]]);
    else booked[booked.length - 1][1] = Math.max(booked[booked.length - 1][1], iv[1]);
  }
  const free: [number, number][] = [];
  let cursor = openMin;
  for (const [bs, be] of booked) {
    if (bs > cursor) free.push([cursor, bs]);
    cursor = Math.max(cursor, be);
  }
  if (cursor < closeMin) free.push([cursor, closeMin]);
  return {
    booked: booked.map(([s, e]) => ({ start: minToHHMM(s), end: minToHHMM(e), label: `${fmtMin12(s)} – ${fmtMin12(e)}` })),
    free: free.map(([s, e]) => ({ start: minToHHMM(s), end: minToHHMM(e), label: `${fmtMin12(s)} – ${fmtMin12(e)}` })),
  };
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
  const [packages, setPackages] = useState<BridalPackage[]>([]);
  const [gallery, setGallery] = useState<{ id: number; title: string; tag: string; image_url: string }[]>([]);

  // Package create/edit state
  const [editPkgId, setEditPkgId] = useState<number | null>(null);
  const [pkgName, setPkgName] = useState('');
  const [pkgDays, setPkgDays] = useState('3');
  const [pkgLead, setPkgLead] = useState('7');
  const [pkgPrice, setPkgPrice] = useState('25000');
  const [pkgSummary, setPkgSummary] = useState('');
  const [daySlots, setDaySlots] = useState<DaySlot[]>(() => makeDaySlots(3));

  // Gallery upload state
  const [galTitle, setGalTitle] = useState('');
  const [galTag, setGalTag] = useState('Bridal');
  const [galImg, setGalImg] = useState('');

  // Google Maps & Reviews settings
  const [gMapsUrl, setGMapsUrl] = useState('https://www.google.com/maps/search/?api=1&query=Moksha+by+Adeela+River+Garden+Gujrat');
  const [gReviewUrl, setGReviewUrl] = useState('https://www.google.com/maps/search/?api=1&query=Moksha+by+Adeela+River+Garden+Gujrat');
  const [gRating, setGRating] = useState('4.9');
  const [gCount, setGCount] = useState('94');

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
    const [qRes, oRes, cRes, catRes, lRes, stRes, pkRes, glRes] = await Promise.all([
      fetch('/api/control/queue'),
      fetch('/api/control/orders'),
      fetch('/api/control/catalog'),
      fetch('/api/control/categories'),
      fetch('/api/control/security'),
      fetch('/api/control/settings'),
      fetch('/api/control/packages'),
      fetch('/api/control/gallery'),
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
      if (st.google_maps_url) setGMapsUrl(st.google_maps_url);
      if (st.google_review_url) setGReviewUrl(st.google_review_url);
      if (st.google_rating) setGRating(st.google_rating);
      if (st.google_review_count) setGCount(st.google_review_count);
    }
    if (pkRes?.ok) setPackages((await pkRes.json()).packages || []);
    if (glRes?.ok) setGallery((await glRes.json()).gallery || []);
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

  const [slotDrafts, setSlotDrafts] = useState<Record<number, { start: string; end: string }>>({});

  async function updateBookingStatus(id: number, status: BookingStatus) {
    await fetch('/api/control/queue', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    loadAll();
  }

  async function allotBookingSlot(b: BookingRecord, start: string, end: string) {
    if (!start || !end || start >= end) {
      flash('Please select a valid start and end time (end must be after start).');
      return;
    }
    const res = await fetch('/api/control/queue', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: b.id,
        status: b.status === 'pending' ? 'confirmed' : b.status,
        assigned_window_start: start,
        assigned_window_end: end,
      }),
    });
    if (res.ok) {
      flash(`Slot ${fmtHHMM12(start)} – ${fmtHHMM12(end)} allotted to ${b.token_code}.`);
      loadAll();
    } else {
      flash('Could not save time slot. Please try again.');
    }
  }

  function buildReceptionistWaUrl(b: BookingRecord) {
    const start = slotDrafts[b.id]?.start ?? b.assigned_window_start ?? '';
    const end = slotDrafts[b.id]?.end ?? b.assigned_window_end ?? '';
    const windowText = start && end ? `${fmtHHMM12(start)} – ${fmtHHMM12(end)}` : 'To be confirmed shortly';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mokshabyaddela.pages.dev';
    const trackUrl = `${origin}/track?token=${encodeURIComponent(b.token_code)}`;
    const statusLabel = b.status === 'pending' && start && end ? 'CONFIRMED' : b.status.replace('_', ' ').toUpperCase();
    const lines = [
      `Assalam o Alaikum ${b.client_name}!`,
      `Your appointment at *Moksha by Adeela* is *${statusLabel}*.`,
      '',
      `*TOKEN: ${b.token_code}*`,
      `Date: ${b.booking_date}`,
      `Time Slot: ${windowText}`,
      b.notes ? `Details: ${b.notes}` : '',
      `Total: ${formatPKR(b.total_pkr)}`,
      '',
      `Track your live token status here:`,
      trackUrl,
      '',
      `Please arrive 10 minutes before your slot. See you soon!`,
    ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''));
    return waLink(lines.join('\n'), b.client_phone);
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

  async function savePackage() {
    if (!pkgName.trim()) return flash('Package name is required.');
    const compiled = compileSlotsToSummary(daySlots);
    const finalSummary = compiled || pkgSummary.trim();
    const method = editPkgId ? 'PATCH' : 'POST';
    const res = await fetch('/api/control/packages', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editPkgId,
        name: pkgName.trim(),
        days_count: Math.max(1, Number(pkgDays) || 1),
        min_lead_days: Math.max(0, Number(pkgLead) || 0),
        base_price_pkr: Math.max(0, Number(pkgPrice) || 0),
        summary: finalSummary,
      }),
    });
    if (res.ok) {
      setEditPkgId(null);
      setPkgName('');
      setPkgDays('3');
      setPkgLead('7');
      setPkgPrice('25000');
      setPkgSummary('');
      setDaySlots(makeDaySlots(3));
      flash(editPkgId ? 'Package updated!' : 'Package created!');
      loadAll();
    }
  }

  async function deletePackage(id: number) {
    await fetch(`/api/control/packages?id=${id}`, { method: 'DELETE' });
    flash('Package removed.');
    loadAll();
  }

  async function addGalleryItem() {
    if (!galImg.trim()) return flash('Upload or paste an image URL first.');
    const res = await fetch('/api/control/gallery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: galTitle || 'Moksha Look', tag: galTag, image_url: galImg }),
    });
    if (res.ok) {
      setGalTitle(''); setGalImg('');
      flash('Gallery photo added!');
      loadAll();
    }
  }

  async function deleteGalleryItem(id: number) {
    await fetch(`/api/control/gallery?id=${id}`, { method: 'DELETE' });
    loadAll();
  }

  async function saveGoogleSettings() {
    const res = await fetch('/api/control/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        google_maps_url: gMapsUrl,
        google_review_url: gReviewUrl,
        google_rating: gRating,
        google_review_count: gCount,
      }),
    });
    if (res.ok) flash('Google Maps & Reviews links saved!');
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
            ['packages', `Packages (${packages.length})`],
            ['gallery', `Gallery (${gallery.length})`],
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
              <h2 className="mb-1 font-serif text-[1.6rem]">Live Bookings &amp; Queue (Date-Wise)</h2>
              <p className="mb-4 text-[0.82rem] text-slate-600">
                Assign each client an exact time slot from the free windows below, then click <strong>WhatsApp</strong> to send their pre-filled confirmation, highlighted token, and tracking link.
              </p>
              {sortedBookingDates.length ? sortedBookingDates.map((d) => {
                const dayList = bookingsByDate[d];
                const { booked, free } = computeDayWindows(dayList, '11:00', '19:30');
                return (
                  <div key={d} className="mb-6">
                    <div className="mb-2 rounded-xl bg-[#F5E8CE] px-4 py-2.5 text-[#6B4E23]">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.12em]">
                        <span>{d}</span>
                        <span>{dayList.length} Booking{dayList.length > 1 ? 's' : ''} · Hours 11:00 AM – 7:30 PM</span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.74rem]">
                        <span>
                          <strong className="text-[#245931]">Free:</strong>{' '}
                          {free.length ? free.map((s) => s.label).join(' · ') : 'No open window left'}
                        </span>
                        {booked.length > 0 && (
                          <span>
                            <strong className="text-[#8c2d23]">Booked:</strong>{' '}
                            {booked.map((s) => s.label).join(' · ')}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="space-y-2.5">
                      {dayList.map((b) => {
                        const draftStart = slotDrafts[b.id]?.start ?? b.assigned_window_start ?? '';
                        const draftEnd = slotDrafts[b.id]?.end ?? b.assigned_window_end ?? '';
                        const hasAllotted = Boolean(b.assigned_window_start && b.assigned_window_end);
                        const n = b.notes || '';
                        const m = n.match(/^PACKAGES \((\d+)\):/);
                        const hasPkg = Boolean(b.package_id || m || n.startsWith('PACKAGE:'));
                        const hasSvc = n.includes('| SERVICES:');
                        return (
                          <div key={b.id} className="rounded-xl border border-[#e5dccb] bg-[#FFFDF9] p-3.5 shadow-sm">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-[220px] flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="rounded-md bg-[#18120C] px-2 py-0.5 font-mono text-[0.78rem] font-semibold text-[#EBD39A]">
                                    {b.token_code}
                                  </span>
                                  <span className="font-semibold text-[#1c1610]">{b.client_name}</span>
                                  {hasPkg && (
                                    <span className="rounded-full bg-[#18120C] px-2 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-[#EBD39A]">
                                      {m ? `${m[1]} Packages` : 'Package'}
                                    </span>
                                  )}
                                  {hasSvc && (
                                    <span className="rounded-full bg-[#F5E8CE] px-2 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.1em] text-[#7D5B2B]">
                                      + Services
                                    </span>
                                  )}
                                  {hasAllotted ? (
                                    <span className="rounded-full border border-[#a9d0ad] bg-[#eef7ef] px-2.5 py-0.5 text-[0.68rem] font-semibold text-[#245931]">
                                      Slot: {fmtHHMM12(b.assigned_window_start)} – {fmtHHMM12(b.assigned_window_end)}
                                    </span>
                                  ) : (
                                    <span className="rounded-full border border-[#e3c29d] bg-[#fdf4e8] px-2.5 py-0.5 text-[0.68rem] font-semibold text-[#8a5520]">
                                      No Slot Allotted
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                                  <span className="font-medium text-[#7D5B2B]">{b.client_phone}</span>
                                  <span className="font-semibold text-[#1c1610]">{formatPKR(b.total_pkr)}</span>
                                  <span>Artist: {b.preferred_artist || 'Any Senior Artist'}</span>
                                  {b.total_duration_min ? <span>Est. {b.total_duration_min} min</span> : null}
                                </div>
                                {b.notes && (
                                  <div className="mt-1.5 text-[0.76rem] leading-snug text-slate-600">
                                    {b.notes}
                                  </div>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <select
                                  value={b.status}
                                  onChange={(e) => updateBookingStatus(b.id, e.target.value as BookingStatus)}
                                  className="rounded-lg border border-[#C7A15E]/50 bg-[#FFFBF4] px-2.5 py-1.5 text-[0.8rem] font-medium"
                                >
                                  {['pending', 'confirmed', 'waiting', 'in_chair', 'completed', 'late', 'no_show', 'cancelled'].map((st) => (
                                    <option key={st} value={st}>{st}</option>
                                  ))}
                                </select>
                                <a
                                  href={buildReceptionistWaUrl(b)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center rounded-lg bg-[#1E7E43] px-3 py-1.5 text-[0.76rem] font-semibold text-white transition hover:bg-[#176435]"
                                >
                                  WhatsApp
                                </a>
                              </div>
                            </div>

                            <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-[#efe7d8] pt-2.5">
                              <label className="flex flex-col text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-slate-500">
                                Slot Start
                                <input
                                  type="time"
                                  value={draftStart}
                                  onChange={(e) => setSlotDrafts((prev) => ({ ...prev, [b.id]: { start: e.target.value, end: draftEnd } }))}
                                  className="mt-0.5 rounded-lg border border-[#C7A15E]/50 bg-white px-2.5 py-1 text-[0.82rem] text-[#1c1610]"
                                />
                              </label>
                              <label className="flex flex-col text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-slate-500">
                                Slot End
                                <input
                                  type="time"
                                  value={draftEnd}
                                  onChange={(e) => setSlotDrafts((prev) => ({ ...prev, [b.id]: { start: draftStart, end: e.target.value } }))}
                                  className="mt-0.5 rounded-lg border border-[#C7A15E]/50 bg-white px-2.5 py-1 text-[0.82rem] text-[#1c1610]"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => allotBookingSlot(b, draftStart, draftEnd)}
                                className="rounded-lg bg-[#18120C] px-3.5 py-1.5 text-[0.76rem] font-semibold text-[#EBD39A] transition hover:bg-[#2c2116]"
                              >
                                Allot &amp; Confirm
                              </button>
                              {free.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 pl-1">
                                  <span className="text-[0.68rem] uppercase tracking-[0.08em] text-slate-500">Quick Pick:</span>
                                  {free.slice(0, 3).map((fw) => (
                                    <button
                                      key={fw.label}
                                      type="button"
                                      onClick={() => setSlotDrafts((prev) => ({ ...prev, [b.id]: { start: fw.start, end: fw.end } }))}
                                      className="rounded-full border border-[#a9d0ad] bg-[#eef7ef] px-2.5 py-0.5 text-[0.7rem] font-medium text-[#245931] hover:bg-[#dff0e1]"
                                    >
                                      {fw.label}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              }) : (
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

          {tab === 'packages' && (
            <div>
              <h2 className="mb-1 font-serif text-[1.6rem]">Manage Bridal & Event Packages</h2>
              <p className="mb-4 text-xs text-slate-600">
                Har box ka clear label diya gaya hai. Total Days badalne par Day 1, Day 2, Day 3 ke alag schedule cards khud ban jayenge.
              </p>

              <div className="mb-6 space-y-4 rounded-2xl border border-[#e5dccb] bg-[#fcf9f3] p-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">
                      Package Name *
                    </label>
                    <input
                      value={pkgName}
                      onChange={(e) => setPkgName(e.target.value)}
                      placeholder="e.g. Royal Bridal 3-Day"
                      className="w-full rounded-lg border border-[#d9ccb6] bg-white px-3 py-2 text-sm focus:border-[#7D5B2B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">
                      Total Days (1–7)
                    </label>
                    <input
                      value={pkgDays}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPkgDays(val);
                        setDaySlots((prev) => makeDaySlots(Number(val) || 1, prev));
                      }}
                      min={1}
                      max={7}
                      type="number"
                      className="w-full rounded-lg border border-[#d9ccb6] bg-white px-3 py-2 text-sm focus:border-[#7D5B2B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">
                      Book Ahead (Days)
                    </label>
                    <input
                      value={pkgLead}
                      onChange={(e) => setPkgLead(e.target.value)}
                      min={0}
                      type="number"
                      placeholder="e.g. 14"
                      className="w-full rounded-lg border border-[#d9ccb6] bg-white px-3 py-2 text-sm focus:border-[#7D5B2B] focus:outline-none"
                    />
                    <span className="mt-0.5 block text-[0.66rem] text-slate-500">Min notice before Day 1</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">
                      Total Package Price (PKR)
                    </label>
                    <input
                      value={pkgPrice}
                      onChange={(e) => setPkgPrice(e.target.value)}
                      min={0}
                      type="number"
                      placeholder="e.g. 62000"
                      className="w-full rounded-lg border border-[#d9ccb6] bg-white px-3 py-2 text-sm font-semibold focus:border-[#7D5B2B] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">
                      Live Auto-Generated Schedule Summary
                    </label>
                    <div className="rounded-lg border border-dashed border-[#c7a15e]/60 bg-[#fffbf4] px-3 py-2 text-xs leading-relaxed text-[#5C411D]">
                      {compileSlotsToSummary(daySlots)}
                    </div>
                  </div>
                </div>

                {/* Dynamic Day-by-Day Structured Builder */}
                <div className="space-y-3 pt-1">
                  <div className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-[#7D5B2B]">
                    Day-by-Day Schedule Builder ({daySlots.length} {daySlots.length > 1 ? 'Days' : 'Day'})
                  </div>
                  {daySlots.map((slot, idx) => (
                    <div key={idx} className="rounded-xl border border-[#e2d5be] bg-white p-3.5 shadow-sm">
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-slate-600">
                            Day {idx + 1} Event Title
                          </label>
                          <input
                            value={slot.title}
                            onChange={(e) => {
                              const v = e.target.value;
                              setDaySlots((prev) => prev.map((s, i) => (i === idx ? { ...s, title: v } : s)));
                            }}
                            placeholder={idx === 0 ? 'e.g. Mehendi & Glow' : idx === 1 ? 'e.g. Barat Bridal' : 'e.g. Walima Soft Glam'}
                            className="w-full rounded-lg border border-[#d9ccb6] px-2.5 py-1.5 text-sm"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-slate-600">
                            Pick Existing Service
                          </label>
                          <div className="flex gap-1.5">
                            <select
                              value={slot.svcPick}
                              onChange={(e) => {
                                const v = e.target.value;
                                setDaySlots((prev) => prev.map((s, i) => (i === idx ? { ...s, svcPick: v } : s)));
                              }}
                              className="min-w-0 flex-1 rounded-lg border border-[#d9ccb6] bg-white px-2 py-1.5 text-xs"
                            >
                              <option value="">Select service…</option>
                              {services.map((sv) => (
                                <option key={sv.id} value={sv.name}>
                                  {sv.category} — {sv.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                if (!slot.svcPick) return;
                                setDaySlots((prev) =>
                                  prev.map((s, i) =>
                                    i === idx && !s.items.includes(s.svcPick)
                                      ? { ...s, items: [...s.items, s.svcPick], svcPick: '' }
                                      : s
                                  )
                                );
                              }}
                              className="shrink-0 rounded-lg border border-[#C7A15E] bg-[#F5E8CE] px-2.5 py-1.5 text-xs font-semibold text-[#5C411D] hover:bg-[#EBD39A]"
                            >
                              + Add
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-slate-600">
                            Add Custom Item / Note
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              value={slot.customDraft}
                              onChange={(e) => {
                                const v = e.target.value;
                                setDaySlots((prev) => prev.map((s, i) => (i === idx ? { ...s, customDraft: v } : s)));
                              }}
                              placeholder="e.g. Dupatta Draping"
                              className="min-w-0 flex-1 rounded-lg border border-[#d9ccb6] px-2.5 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const clean = slot.customDraft.trim();
                                if (!clean) return;
                                setDaySlots((prev) =>
                                  prev.map((s, i) =>
                                    i === idx ? { ...s, items: [...s.items, clean], customDraft: '' } : s
                                  )
                                );
                              }}
                              className="shrink-0 rounded-lg border border-[#18120C]/20 bg-white px-2.5 py-1.5 text-xs font-semibold hover:bg-[#efe3cc]"
                            >
                              + Add
                            </button>
                          </div>
                        </div>
                      </div>

                      {slot.items.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {slot.items.map((it, j) => (
                            <span
                              key={j}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#CFA660]/40 bg-[#FAF5EB] px-2.5 py-1 text-xs text-[#5C411D]"
                            >
                              {it}
                              <button
                                type="button"
                                onClick={() =>
                                  setDaySlots((prev) =>
                                    prev.map((s, i) => (i === idx ? { ...s, items: s.items.filter((_, k) => k !== j) } : s))
                                  )
                                }
                                className="font-bold text-red-500 hover:text-red-700"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  {editPkgId && (
                    <button
                      onClick={() => {
                        setEditPkgId(null);
                        setPkgName('');
                        setPkgDays('3');
                        setPkgLead('7');
                        setPkgPrice('25000');
                        setPkgSummary('');
                        setDaySlots(makeDaySlots(3));
                      }}
                      className="rounded-lg border border-[#d9ccb6] bg-white px-4 py-1.5 text-xs font-medium hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    onClick={savePackage}
                    className="rounded-lg border border-[#C7A15E] bg-[#EBD39A] px-5 py-2 text-sm font-semibold text-[#18120C] hover:bg-[#DEC07D]"
                  >
                    {editPkgId ? 'Update Package' : '+ Save Package'}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {packages.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5dccb] bg-[#FFFBF4] p-4 text-sm">
                    <div>
                      <strong>{p.name}</strong>{' '}
                      <span className="ml-1 rounded-full bg-[#F5E8CE] px-2 py-0.5 text-[0.7rem] font-semibold text-[#7D5B2B]">
                        {p.days_count} {p.days_count > 1 ? 'Days' : 'Day'} · Book {p.min_lead_days}d ahead
                      </span>
                      <div className="mt-1 text-xs leading-relaxed text-slate-600">{p.summary}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <strong className="text-[0.95rem]">{formatPKR(p.base_price_pkr)}</strong>
                      <button
                        onClick={() => {
                          setEditPkgId(p.id);
                          setPkgName(p.name);
                          setPkgDays(String(p.days_count));
                          setPkgLead(String(p.min_lead_days));
                          setPkgPrice(String(p.base_price_pkr));
                          setPkgSummary(p.summary);
                          setDaySlots(parseSummaryToSlots(p.summary, p.days_count));
                        }}
                        className="text-xs font-semibold text-[#7D5B2B] hover:underline"
                      >
                        Edit
                      </button>
                      <button onClick={() => deletePackage(p.id)} className="text-xs text-red-600 hover:underline">
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'gallery' && (
            <div>
              <h2 className="mb-4 font-serif text-[1.6rem]">Brides & Studio Gallery</h2>
              <div className="mb-5 space-y-2.5 rounded-xl border border-[#e5dccb] bg-[#fcf9f3] p-4">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input value={galTitle} onChange={(e) => setGalTitle(e.target.value)} placeholder="Title (e.g. Royal Barat Bride)" className="rounded border px-3 py-1.5 text-sm" />
                  <input value={galTag} onChange={(e) => setGalTag(e.target.value)} placeholder="Tag (Bridal / Hair / Nails)" className="rounded border px-3 py-1.5 text-sm" />
                  <label className="flex cursor-pointer items-center justify-center rounded border border-[#C7A15E] bg-white px-3 py-1.5 text-xs font-medium text-[#7D5B2B] hover:bg-[#F5E8CE]">
                    {uploading ? 'Uploading…' : 'Upload Photo (Cloudinary)'}
                    <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const u = await uploadToCloudinary(f); if (u) setGalImg(u); } }} />
                  </label>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <input value={galImg} onChange={(e) => setGalImg(e.target.value)} placeholder="Or paste image URL" className="flex-1 rounded border px-3 py-1.5 text-sm" />
                  <button onClick={addGalleryItem} className="rounded bg-[#EBD39A] border border-[#C7A15E] px-4 py-1.5 text-sm font-semibold text-[#18120C]">+ Add to Gallery</button>
                </div>
                {galImg && <img src={galImg} alt="Preview" className="h-20 w-20 rounded-lg border object-cover" />}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {gallery.map((g) => (
                  <div key={g.id} className="overflow-hidden rounded-xl border border-[#e5dccb] bg-white">
                    <img src={g.image_url} alt={g.title} className="h-28 w-full object-cover" />
                    <div className="flex items-center justify-between p-2 text-xs">
                      <span className="truncate font-medium">{g.title}</span>
                      <button onClick={() => deleteGalleryItem(g.id)} className="text-red-600">×</button>
                    </div>
                  </div>
                ))}
              </div>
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
              <h2 className="mb-1 font-serif text-[1.6rem]">Manage Services</h2>
              <p className="mb-4 text-xs text-slate-600">Har service ka name, category, price, duration aur photo clearly add karein.</p>
              <div className="mb-5 space-y-3 rounded-2xl border border-[#e5dccb] bg-[#fcf9f3] p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">Service Name *</label>
                    <input value={newSvcName} onChange={(e) => setNewSvcName(e.target.value)} placeholder="e.g. Signature Bridal Makeup" className="w-full rounded-lg border border-[#d9ccb6] bg-white px-3 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">Category</label>
                    <select value={newSvcCat} onChange={(e) => setNewSvcCat(e.target.value)} className="w-full rounded-lg border border-[#d9ccb6] bg-white px-2.5 py-1.5 text-sm">
                      {svcCats.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">Price (PKR)</label>
                    <input value={newSvcPrice} onChange={(e) => setNewSvcPrice(e.target.value)} placeholder="e.g. 5000" type="number" className="w-full rounded-lg border border-[#d9ccb6] bg-white px-3 py-1.5 text-sm" />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">Duration (Minutes)</label>
                    <input value={newSvcDur} onChange={(e) => setNewSvcDur(e.target.value)} placeholder="e.g. 60" type="number" className="w-full rounded-lg border border-[#d9ccb6] bg-white px-3 py-1.5 text-sm" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">Image URL (Optional)</label>
                    <input value={newSvcImg} onChange={(e) => setNewSvcImg(e.target.value)} placeholder="Paste photo link or upload" className="w-full rounded-lg border border-[#d9ccb6] bg-white px-3 py-1.5 text-sm" />
                  </div>
                  <div className="flex flex-col justify-end">
                    <label className="flex cursor-pointer items-center justify-center rounded-lg border border-[#120D09] bg-white px-3 py-1.5 text-xs font-medium hover:bg-[#EFE3CC]">
                      {uploading ? 'Uploading…' : 'Upload Photo'}
                      <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const u = await uploadToCloudinary(f); if (u) setNewSvcImg(u); } }} />
                    </label>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  {newSvcImg ? <img src={newSvcImg} alt="Preview" className="h-12 w-16 rounded object-cover" /> : <span className="text-xs text-slate-500">Nayi categories "Categories" tab se add kar sakte hain.</span>}
                  <button onClick={addService} className="rounded-lg border border-[#C7A15E] bg-[#EBD39A] px-4 py-1.5 text-sm font-semibold text-[#18120C] hover:bg-[#DEC07D]">+ Add Service</button>
                </div>
              </div>
              <div className="space-y-2">
                {services.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5dccb] px-3 py-2 text-[0.86rem]">
                    <div className="flex items-center gap-3">
                      <img src={s.image_url || '/assets/salon_interior.jpg'} alt={s.name} className="h-11 w-14 rounded object-cover" />
                      <div><strong>{s.name}</strong><div className="text-xs text-slate-500">{s.category} · {s.duration_min} mins</div></div>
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
              <div className="mb-5 space-y-3 rounded-2xl border border-[#e5dccb] bg-[#fcf9f3] p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">Product Name *</label>
                    <input value={newProdName} onChange={(e) => setNewProdName(e.target.value)} placeholder="e.g. Argan Elixir" className="w-full rounded-lg border border-[#d9ccb6] bg-white px-3 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">Category</label>
                    <select value={newProdCat} onChange={(e) => setNewProdCat(e.target.value)} className="w-full rounded-lg border border-[#d9ccb6] bg-white px-2.5 py-1.5 text-sm">
                      {prodCats.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">Size / Volume</label>
                    <input value={newProdSize} onChange={(e) => setNewProdSize(e.target.value)} placeholder="e.g. 50 ml" className="w-full rounded-lg border border-[#d9ccb6] bg-white px-3 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">Price (PKR)</label>
                    <input value={newProdPrice} onChange={(e) => setNewProdPrice(e.target.value)} placeholder="e.g. 2500" type="number" className="w-full rounded-lg border border-[#d9ccb6] bg-white px-3 py-1.5 text-sm" />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">Image URL (Optional)</label>
                    <input value={newProdImg} onChange={(e) => setNewProdImg(e.target.value)} placeholder="Paste image link or upload" className="w-full rounded-lg border border-[#d9ccb6] bg-white px-3 py-1.5 text-sm" />
                  </div>
                  <div className="flex flex-col justify-end">
                    <label className="flex cursor-pointer items-center justify-center rounded-lg border border-[#120D09] bg-white px-3 py-1.5 text-xs font-medium hover:bg-[#EFE3CC]">
                      {uploading ? 'Uploading…' : 'Upload Photo'}
                      <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const u = await uploadToCloudinary(f); if (u) setNewProdImg(u); } }} />
                    </label>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  {newProdImg ? <img src={newProdImg} alt="Preview" className="h-12 w-16 rounded object-cover" /> : <span className="text-xs text-slate-500">Manage product categories from Categories tab.</span>}
                  <button onClick={addProduct} className="rounded-lg border border-[#C7A15E] bg-[#EBD39A] px-4 py-1.5 text-sm font-semibold text-[#18120C] hover:bg-[#DEC07D]">+ Add Product</button>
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
                <h2 className="mb-2 font-serif text-[1.5rem]">Google Maps & Reviews Links</h2>
                <div className="grid max-w-[620px] grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input value={gMapsUrl} onChange={(e) => setGMapsUrl(e.target.value)} placeholder="Google Maps Location URL" className="rounded border px-3 py-2 text-sm sm:col-span-2" />
                  <input value={gReviewUrl} onChange={(e) => setGReviewUrl(e.target.value)} placeholder="Google Direct Review URL" className="rounded border px-3 py-2 text-sm sm:col-span-2" />
                  <input value={gRating} onChange={(e) => setGRating(e.target.value)} placeholder="Rating (e.g. 4.9)" className="rounded border px-3 py-2 text-sm" />
                  <input value={gCount} onChange={(e) => setGCount(e.target.value)} placeholder="Review Count (e.g. 94)" className="rounded border px-3 py-2 text-sm" />
                </div>
                <button onClick={saveGoogleSettings} className="mt-2.5 rounded bg-[#EBD39A] border border-[#C7A15E] px-5 py-1.5 text-sm font-semibold text-[#18120C]">Save Google Links</button>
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
