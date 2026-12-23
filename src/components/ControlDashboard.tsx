'use client';

import SubscriptionAdminPanel from './SubscriptionAdminPanel';
import ClientsAdminPanel from './ClientsAdminPanel';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { formatDateDMY, formatDateTimeDMY, formatPKR, getTodayPKT, waLink } from '@/lib/format';
import type { BookingRecord, BookingStatus, BridalPackage, ProductItem, ServiceItem } from '@/lib/types';

type Tab = 'overview' | 'schedule' | 'queue' | 'clients' | 'orders' | 'packages' | 'staff' | 'gallery' | 'categories' | 'services' | 'products' | 'settings';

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


function statusBadgeClass(status: string): string {
  switch (status) {
    case 'confirmed':
      return 'border-[#C7D9CA] bg-[#F2F7F3] text-[#2F5E39]';
    case 'in_chair':
      return 'border-[#D5C39F] bg-[#FAF4E8] text-[#6E5220]';
    case 'waiting':
      return 'border-[#D6D3CB] bg-[#F4F3EF] text-[#4A463E]';
    case 'completed':
      return 'border-[#C9D3DC] bg-[#F1F5F8] text-[#35506A]';
    case 'cancelled':
    case 'no_show':
      return 'border-[#E5CACA] bg-[#FAF2F2] text-[#7D3232]';
    case 'late':
      return 'border-[#E5D2B5] bg-[#FCF5EA] text-[#7B521C]';
    default: // pending
      return 'border-[#E2D8C5] bg-[#FAF7F0] text-[#6B5430]';
  }
}

export default function ControlDashboard() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [lockSeconds, setLockSeconds] = useState(0);
  const [loginLoading, setLoginLoading] = useState(false);
  const [tab, setTab] = useState<Tab>('schedule');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'paid' | 'pending'>('all');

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
      fetch('/api/control/queue', { cache: 'no-store' }),
      fetch('/api/control/orders'),
      fetch('/api/control/catalog'),
      fetch('/api/control/categories'),
      fetch('/api/control/security'),
      fetch('/api/control/settings'),
      fetch('/api/control/packages'),
      fetch('/api/control/gallery'),
    ]);
    if (qRes.ok) {
      const nextBookings: BookingRecord[] = (await qRes.json()).bookings || [];
      if (seenIdsRef.current) {
        const fresh = nextBookings.filter((b) => !seenIdsRef.current!.has(b.id) && b.status === 'pending');
        if (fresh.length > 0) {
          setNewAlert(`${fresh.length} new booking request${fresh.length > 1 ? 's' : ''}: ${fresh.map((f) => f.token_code).join(', ')}`);
        }
      }
      seenIdsRef.current = new Set(nextBookings.map((b) => b.id));
      setBookings(nextBookings);
      setLastSyncedAt(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));
    }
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
      if (st.open_time) setSalonOpenTime(st.open_time);
      if (st.close_time) setSalonCloseTime(st.close_time);
      if (st.closed_weekday !== undefined && st.closed_weekday !== '') setClosedWeekday(String(st.closed_weekday));
      if (st.staff_list) {
        try {
          const parsed = JSON.parse(st.staff_list);
          if (Array.isArray(parsed)) setStaffList(parsed);
        } catch {}
      }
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

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const t = setInterval(() => {
      setLockSeconds((prev) => {
        if (prev <= 1) {
          setLoginErr('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [lockSeconds]);

  async function login() {
    if (lockSeconds > 0 || loginLoading) return;
    setLoginErr('');
    setLoginLoading(true);
    try {
      const res = await fetch('/api/control/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) {
        const retryHdr = Number(res.headers.get('Retry-After') || 0);
        const secs = Math.max(1, Number(data?.retry_after_sec) || retryHdr || 900);
        setLockSeconds(secs);
        setLoginErr(data?.error || 'Too many failed attempts. Please wait before trying again.');
        return;
      }
      if (!res.ok) {
        setLoginErr(data?.error || 'Invalid password / PIN.');
        return;
      }
      setLockSeconds(0);
      setLoginErr('');
      setAuthed(true);
      loadAll();
    } catch {
      setLoginErr('Network error. Please try again.');
    } finally {
      setLoginLoading(false);
    }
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
  const [queueDateMode, setQueueDateMode] = useState<'today' | 'upcoming' | 'past' | 'all' | 'custom'>('today');
  const [queueCustomDate, setQueueCustomDate] = useState(() => getTodayPKT());
  const [queueStatusFilter, setQueueStatusFilter] = useState<string>('all');
  const [scheduleDate, setScheduleDate] = useState(() => getTodayPKT());
  const [activeBookingId, setActiveBookingId] = useState<number | null>(null);
  const [editingDetails, setEditingDetails] = useState(false);
  const [editStatusDraft, setEditStatusDraft] = useState<BookingStatus>('pending');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [slotConflicts, setSlotConflicts] = useState<{ id: number; token_code: string; client_name: string; assigned_window_start: string; assigned_window_end: string }[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [wiSource, setWiSource] = useState<'walkin' | 'vip'>('walkin');
  const [wiName, setWiName] = useState('');
  const [wiPhone, setWiPhone] = useState('');
  const [wiDate, setWiDate] = useState(() => getTodayPKT());
  const [wiArtist, setWiArtist] = useState('Any Senior Artist');
  const [wiStatus, setWiStatus] = useState<'waiting' | 'in_chair' | 'confirmed'>('waiting');
  const [wiStart, setWiStart] = useState('');
  const [wiEnd, setWiEnd] = useState('');
  const [wiPkgIds, setWiPkgIds] = useState<number[]>([]);
  const [wiSvcIds, setWiSvcIds] = useState<number[]>([]);
  const [wiNote, setWiNote] = useState('');
  const [wiSubmitting, setWiSubmitting] = useState(false);
  const [wiError, setWiError] = useState('');
  const [wiConflicts, setWiConflicts] = useState<{ id: number; token_code: string; client_name: string; assigned_window_start: string; assigned_window_end: string }[]>([]);
  const [closures, setClosures] = useState<{ id?: number; date: string; reason: string }[]>([]);
  const [affectedBookings, setAffectedBookings] = useState<(BookingRecord & { is_multi_day_bridal?: boolean })[]>([]);
  const [closeFrom, setCloseFrom] = useState(() => getTodayPKT());
  const [closeTo, setCloseTo] = useState(() => getTodayPKT());
  const [closeReason, setCloseReason] = useState('Urgent studio maintenance & sanitization');
  const [closeBanner, setCloseBanner] = useState('');
  const [sentWaIds, setSentWaIds] = useState<Record<number, boolean>>({});
  const [reschedTargets, setReschedTargets] = useState<Record<number, string>>({});
  const [bumpTemplate, setBumpTemplate] = useState('Due to urgent chair/equipment sanitization, we need to reschedule your time slot slightly to keep our quality & hygiene standards.');
  const [staffList, setStaffList] = useState<{ name: string; role: string; active: boolean }[]>([
    { name: 'Adeela', role: 'Lead Bridal Artist', active: true },
    { name: 'Sana', role: 'Hair & Keratin', active: true },
    { name: 'Hira', role: 'Aesthetics & Nails', active: true },
  ]);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('');
  const [salonOpenTime, setSalonOpenTime] = useState('11:00');
  const [salonCloseTime, setSalonCloseTime] = useState('19:30');
  const [closedWeekday, setClosedWeekday] = useState('2');
  const [newAlert, setNewAlert] = useState<string>('');
  const seenIdsRef = useRef<Set<number> | null>(null);

  async function updateBookingStatus(id: number, status: BookingStatus) {
    const prevBookings = bookings;
    setBookings((curr) => curr.map((b) => (b.id === id ? { ...b, status } : b)));
    try {
      const res = await fetch('/api/control/queue', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) {
        setBookings(prevBookings);
        flash('Could not update status — rolled back.');
      }
    } catch {
      setBookings(prevBookings);
      flash('Offline or network error — status change rolled back.');
    }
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

  function openBookingModal(b: BookingRecord, startEditing = false) {
    setActiveBookingId(b.id);
    setEditingDetails(startEditing);
    setEditStatusDraft(b.status);
    setSlotConflicts([]);
    setSlotDrafts((prev) => ({
      ...prev,
      [b.id]: {
        start: prev[b.id]?.start ?? b.assigned_window_start ?? '',
        end: prev[b.id]?.end ?? b.assigned_window_end ?? '',
      },
    }));
  }

  async function saveBookingDetails(b: BookingRecord, resolveAction?: 'unslot_conflicts' | 'clear_slot') {
    const start = slotDrafts[b.id]?.start ?? b.assigned_window_start ?? '';
    const end = slotDrafts[b.id]?.end ?? b.assigned_window_end ?? '';
    if (resolveAction !== 'clear_slot' && (start || end) && (!start || !end || start >= end)) {
      flash('Please provide both start and end time (end must be after start).');
      return;
    }
    const nextStatus: BookingStatus =
      resolveAction === 'clear_slot'
        ? 'pending'
        : start && end && editStatusDraft === 'pending'
          ? 'confirmed'
          : editStatusDraft;

    const res = await fetch('/api/control/queue', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: b.id,
        status: nextStatus,
        assigned_window_start: resolveAction === 'clear_slot' ? null : (start || null),
        assigned_window_end: resolveAction === 'clear_slot' ? null : (end || null),
        clear_slot: resolveAction === 'clear_slot',
        resolve_action: resolveAction === 'unslot_conflicts' ? 'unslot_conflicts' : undefined,
        bump_reason: resolveAction === 'unslot_conflicts' ? bumpTemplate : undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 409 && data?.code === 'SLOT_CONFLICT') {
      setSlotConflicts(data.conflicts || []);
      flash('Time slot conflict detected — choose which booking to adjust.');
      return;
    }
    if (res.ok) {
      setSlotConflicts([]);
      if (resolveAction === 'clear_slot') {
        setSlotDrafts((prev) => ({ ...prev, [b.id]: { start: '', end: '' } }));
        flash(`Slot cleared for ${b.token_code}. Live availability updated.`);
      } else if (resolveAction === 'unslot_conflicts') {
        flash(`Conflict resolved — conflicting booking moved to unslotted and ${fmtHHMM12(start)} – ${fmtHHMM12(end)} assigned to ${b.token_code}.`);
      } else {
        flash(`Saved ${b.token_code}${start && end ? ` · ${fmtHHMM12(start)} – ${fmtHHMM12(end)}` : ''}.`);
      }
      setEditingDetails(false);
      loadAll();
    } else {
      flash(data?.error || 'Could not save changes. Please try again.');
    }
  }

  const pollQueueOnly = useCallback(async () => {
    try {
      const qRes = await fetch('/api/control/queue', { cache: 'no-store' });
      if (!qRes.ok) return;
      const nextBookings: BookingRecord[] = (await qRes.json()).bookings || [];
      if (seenIdsRef.current) {
        const fresh = nextBookings.filter((b) => !seenIdsRef.current!.has(b.id) && b.status === 'pending');
        if (fresh.length > 0) {
          setNewAlert(`${fresh.length} new booking request${fresh.length > 1 ? 's' : ''}: ${fresh.map((f) => f.token_code).join(', ')}`);
        }
      }
      seenIdsRef.current = new Set(nextBookings.map((b) => b.id));
      setBookings(nextBookings);
      setLastSyncedAt(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));
    } catch {}
  }, []);

  const loadClosures = useCallback(async () => {
    try {
      const res = await fetch('/api/control/closures', { cache: 'no-store' });
      if (!res.ok) return;
      const d = await res.json();
      setClosures(d.closures || []);
      setAffectedBookings(d.affected_bookings || []);
      setCloseBanner(d.banner || '');
    } catch {}
  }, []);

  useEffect(() => {
    if (!authed) return;
    loadClosures();
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        pollQueueOnly();
      }
    }, 10000);
    const onFocus = () => pollQueueOnly();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [authed, pollQueueOnly, loadClosures]);

  async function submitClosure() {
    if (!closeFrom) return;
    const res = await fetch('/api/control/closures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from_date: closeFrom,
        to_date: closeTo || closeFrom,
        reason: closeReason.trim() || 'Emergency studio closure',
        banner_text: closeBanner.trim(),
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      flash(`Studio closed for ${(d.closed_dates || []).length} day(s). Live banner activated.`);
      loadClosures();
      pollQueueOnly();
    } else {
      flash(d?.error || 'Could not save closure.');
    }
  }

  async function reopenDate(date: string) {
    const res = await fetch(`/api/control/closures?date=${encodeURIComponent(date)}`, { method: 'DELETE' });
    if (res.ok) {
      flash(`Re-opened ${formatDateDMY(date)}. Live site updated.`);
      loadClosures();
    }
  }

  async function rescheduleAffectedBooking(b: BookingRecord) {
    const newDate = reschedTargets[b.id];
    if (!newDate) { flash('Pick a target open date first.'); return; }
    const res = await fetch('/api/control/closures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'reschedule_booking',
        id: b.id,
        new_date: newDate,
        reason: closeReason.trim() || 'Studio closure',
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      flash(`${b.token_code} moved to ${formatDateDMY(newDate)} (original token kept).`);
      loadClosures();
      pollQueueOnly();
    } else {
      flash(d?.error || 'Could not reschedule.');
    }
  }

  function buildClosureWaUrl(b: BookingRecord, targetDate?: string) {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mokshabyaddela.pages.dev';
    const trackUrl = `${origin}/track?token=${encodeURIComponent(b.token_code)}`;
    const lines = [
      `Assalam o Alaikum *${b.client_name}*,`,
      '',
      `Important update regarding your *Moksha by Adeela* booking:`,
      `*TOKEN:* ${b.token_code}`,
      `*Original Date:* ${formatDateDMY(b.booking_date)}`,
      targetDate ? `*Proposed New Date:* ${formatDateDMY(targetDate)}` : '',
      '',
      closeReason.trim() || 'Due to an urgent studio closure, we need to reschedule your appointment.',
      '',
      targetDate
        ? 'Please reply YES to confirm this new date or share your preferred date & time.'
        : 'Please reply with your preferred alternate date and our team will reserve a priority slot for you.',
      '',
      `*Track Status:*`,
      trackUrl,
    ].filter((l, i, a) => !(l === '' && a[i - 1] === ''));
    return waLink(lines.join('\n'), b.client_phone);
  }

  function buildBumpApologyWaUrl(c: { token_code: string; client_name: string; assigned_window_start: string; assigned_window_end: string }, bookingDate: string) {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mokshabyaddela.pages.dev';
    const trackUrl = `${origin}/track?token=${encodeURIComponent(c.token_code)}`;
    const lines = [
      `Assalam o Alaikum *${c.client_name}*,`,
      '',
      `We sincerely apologize regarding your *Moksha by Adeela* appointment:`,
      `*TOKEN:* ${c.token_code}`,
      `*Date:* ${formatDateDMY(bookingDate)}`,
      `*Previous Slot:* ${fmtHHMM12(c.assigned_window_start)} – ${fmtHHMM12(c.assigned_window_end)}`,
      '',
      bumpTemplate,
      '',
      'Please reply with a time window that works best for you so we can give you priority seating.',
      '',
      `*Track Status:*`,
      trackUrl,
    ];
    return waLink(lines.join('\n'), '');
  }

  async function saveStaffAndHours(nextStaff = staffList) {
    const res = await fetch('/api/control/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        staff_list: JSON.stringify(nextStaff),
        open_time: salonOpenTime,
        close_time: salonCloseTime,
        closed_weekday: closedWeekday,
      }),
    });
    if (res.ok) {
      flash('Staff & salon hours synced live.');
      loadAll();
    } else {
      flash('Could not save staff & hours.');
    }
  }

  async function deleteBooking(id: number) {
    const res = await fetch(`/api/control/queue?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      setConfirmDeleteId(null);
      setActiveBookingId(null);
      flash('Booking removed.');
      loadAll();
    } else {
      flash('Could not delete booking.');
    }
  }

  function openWalkInModal(defaultDate?: string) {
    setWiSource('walkin');
    setWiName('');
    setWiPhone('');
    setWiDate(defaultDate || getTodayPKT());
    setWiArtist('Any Senior Artist');
    setWiStatus('waiting');
    setWiStart('');
    setWiEnd('');
    setWiPkgIds([]);
    setWiSvcIds([]);
    setWiNote('');
    setWiError('');
    setWiConflicts([]);
    setWalkInOpen(true);
  }

  async function submitWalkIn(resolveAction?: 'unslot_conflicts') {
    setWiError('');
    if (!wiName.trim()) { setWiError('Client name is required.'); return; }
    if (!wiPkgIds.length && !wiSvcIds.length) { setWiError('Select at least 1 package or service.'); return; }
    if ((wiStart || wiEnd) && (!wiStart || !wiEnd || wiStart >= wiEnd)) {
      setWiError('Provide both start and end time (end must be after start).');
      return;
    }
    setWiSubmitting(true);
    try {
      const res = await fetch('/api/control/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: wiName.trim(),
          client_phone: wiPhone.trim(),
          booking_date: wiDate,
          source: wiSource,
          status: wiStatus,
          preferred_artist: wiArtist,
          package_ids: wiPkgIds,
          service_ids: wiSvcIds,
          assigned_window_start: wiStart || null,
          assigned_window_end: wiEnd || null,
          custom_note: wiNote.trim(),
          resolve_action: resolveAction,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data?.code === 'SLOT_CONFLICT') {
        setWiConflicts(data.conflicts || []);
        setWiError('Time slot conflicts with an existing booking. Resolve below or pick a free window.');
        return;
      }
      if (!res.ok) {
        setWiError(data?.error || 'Could not add walk-in booking.');
        return;
      }
      setWalkInOpen(false);
      setWiConflicts([]);
      flash(`Walk-In added: ${data.booking?.token_code || ''} (${wiName.trim()}).`);
      loadAll();
    } catch {
      setWiError('Network error. Please try again.');
    } finally {
      setWiSubmitting(false);
    }
  }

  async function cleanupOldBookings() {
    const res = await fetch('/api/control/queue?cleanup=expired', { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      flash(`Cleanup complete: ${data.deleted || 0} old booking(s) removed.`);
      loadAll();
    } else {
      flash('Cleanup failed.');
    }
  }

  function formatNotesAsBullets(notes?: string): string[] {
    if (!notes) return [];
    const out: string[] = [];
    const parts = notes.split('|').map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      if (part.startsWith('PACKAGE:') || part.startsWith('PACKAGES')) {
        const cleaned = part.replace(/^PACKAGES?\s*(\(\d+\))?:\s*/, '');
        for (const pkg of cleaned.split(';').map((s) => s.trim()).filter(Boolean)) {
          const match = pkg.match(/^(.+?)\s*\((\d+d):\s*(.+)\)$/);
          if (match) {
            out.push(`• *${match[1]}* (${match[2]} Package)`);
            for (const day of match[3].split('·').map((s) => s.trim()).filter(Boolean)) {
              out.push(`  - ${day}`);
            }
          } else {
            out.push(`• *${pkg}*`);
          }
        }
      } else if (part.startsWith('SERVICES:')) {
        const svcs = part.replace(/^SERVICES:\s*/, '').split(',').map((s) => s.trim()).filter(Boolean);
        for (const s of svcs) out.push(`• ${s}`);
      } else if (part.startsWith('PREF SLOT:')) {
        out.push(`• _Client Preference:_ ${part.replace(/^PREF SLOT:\s*/, '')}`);
      } else {
        out.push(`• ${part}`);
      }
    }
    return out;
  }

  function buildReceptionistWaUrl(b: BookingRecord) {
    const start = slotDrafts[b.id]?.start ?? b.assigned_window_start ?? '';
    const end = slotDrafts[b.id]?.end ?? b.assigned_window_end ?? '';
    const windowText = start && end ? `${fmtHHMM12(start)} – ${fmtHHMM12(end)}` : 'To be confirmed shortly';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mokshabyaddela.pages.dev';
    const trackUrl = `${origin}/track?token=${encodeURIComponent(b.token_code)}`;
    const statusLabel = b.status === 'pending' && start && end ? 'CONFIRMED' : b.status.replace('_', ' ').toUpperCase();
    const bullets = formatNotesAsBullets(b.notes);
    const lines = [
      `Assalam o Alaikum *${b.client_name}*!`,
      `Your appointment at *Moksha by Adeela* is *${statusLabel}*.`,
      '',
      `*TOKEN:* ${b.token_code}`,
      `*Date:* ${formatDateDMY(b.booking_date)}`,
      `*Time Slot:* ${windowText}`,
      b.preferred_artist ? `*Artist:* ${b.preferred_artist}` : '',
      '',
      ...(bullets.length ? ['*Booked Items:*', ...bullets, ''] : []),
      `*Total:* ${formatPKR(b.total_pkr)}`,
      '',
      '*Track Live Status:*',
      trackUrl,
      '',
      'Please arrive 10 minutes before your slot. See you soon!',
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
            disabled={lockSeconds > 0 || loginLoading}
            placeholder="Admin Password"
            className="mt-5 w-full rounded-xl border border-[#CFA660]/35 bg-white px-4 py-3 text-center text-[#18120C] outline-none focus:border-[#EBD39A] disabled:opacity-50"
          />
          {lockSeconds > 0 ? (
            <div className="mt-3 rounded-xl border border-red-300 bg-red-50 px-3 py-2.5 text-[0.8rem] font-medium text-red-700">
              Locked due to too many attempts. Try again in{' '}
              <span className="font-mono font-bold">
                {String(Math.floor(lockSeconds / 60)).padStart(2, '0')}:{String(lockSeconds % 60).padStart(2, '0')}
              </span>
            </div>
          ) : loginErr ? (
            <p className="mt-2 text-[0.8rem] text-red-600">{loginErr}</p>
          ) : null}
          <button
            onClick={login}
            disabled={lockSeconds > 0 || loginLoading}
            className="btn-gold mt-4 w-full disabled:cursor-not-allowed disabled:opacity-50"
          >
            {lockSeconds > 0
              ? `Locked (${String(Math.floor(lockSeconds / 60)).padStart(2, '0')}:${String(lockSeconds % 60).padStart(2, '0')})`
              : loginLoading
                ? 'Checking…'
                : 'Unlock Control Panel'}
          </button>
          <Link href="/" className="mt-4 inline-block text-[0.76rem] text-[#7D5B2B] hover:underline">← Back to Site</Link>
        </div>
      </div>
    );
  }

  const todayPKT = getTodayPKT();
  const activeBooking = bookings.find((b) => b.id === activeBookingId) || null;
  const filteredQueueBookings = bookings
    .filter((b) => {
      if (queueDateMode === 'today') return b.booking_date === todayPKT;
      if (queueDateMode === 'upcoming') return b.booking_date > todayPKT;
      if (queueDateMode === 'past') return b.booking_date < todayPKT;
      if (queueDateMode === 'custom') return b.booking_date === queueCustomDate;
      return true;
    })
    .filter((b) => queueStatusFilter === 'all' || b.status === queueStatusFilter)
    .filter((b) => {
      const paid = String((b as unknown as { payment_status?: string }).payment_status || '') === 'paid';
      if (paymentFilter === 'paid') return paid;
      if (paymentFilter === 'pending') return !paid;
      return true;
    })
    .sort((a, b) => {
      const dCmp = a.booking_date.localeCompare(b.booking_date);
      if (dCmp !== 0) return queueDateMode === 'past' ? -dCmp : dCmp;
      return (a.assigned_window_start || '99:99').localeCompare(b.assigned_window_start || '99:99');
    });

  const scheduleBookings = bookings
    .filter((b) => b.booking_date === scheduleDate && !['cancelled', 'expired'].includes(b.status))
    .sort((a, b) => (a.assigned_window_start || '99:99').localeCompare(b.assigned_window_start || '99:99'));
  const scheduleWindows = computeDayWindows(scheduleBookings, salonOpenTime, salonCloseTime);
  const scheduleRevenue = scheduleBookings.reduce((s, b) => s + Number(b.total_pkr || 0), 0);

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#1C1915]">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E5E1D8] bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="flex items-center gap-3">
          <strong className="font-serif text-[1.28rem] tracking-wide text-[#18120C]">Moksha Control</strong>
          <span className="hidden items-center gap-1.5 rounded-full border border-[#C7D9CA] bg-[#F2F7F3] px-2.5 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.1em] text-[#2F5E39] sm:inline-flex">
            <span className="moksha-pulse-soft inline-block h-1.5 w-1.5 rounded-full bg-[#2F5E39]" />
            Live Sync{lastSyncedAt ? ` · ${lastSyncedAt}` : ''}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[0.8rem]">
          <Link href="/" className="font-medium text-[#5A5348] transition hover:text-[#18120C]">View Site</Link>
          <button
            onClick={logout}
            className="rounded-lg border border-[#DDD8CE] bg-white px-3 py-1.5 font-medium text-[#4A443B] transition hover:bg-[#F5F4F0]"
          >
            Logout
          </button>
        </div>
      </header>

      {newAlert && (
        <div className="mx-auto mt-3 max-w-[1360px] px-4 sm:px-6">
          <div className="moksha-pop flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C7A15E] bg-[#18120C] px-4 py-2.5 text-[0.82rem] font-medium text-[#F1DDB0] shadow-md">
            <span className="flex items-center gap-2">
              <span className="moksha-pulse-soft inline-block h-2.5 w-2.5 rounded-full bg-[#EBD39A]" />
              {newAlert}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => { setTab('queue'); setNewAlert(''); }}
                className="rounded-lg bg-[#EBD39A] px-2.5 py-1 text-[0.72rem] font-semibold text-[#18120C]"
              >
                Open Queue
              </button>
              <button
                type="button"
                onClick={() => setNewAlert('')}
                className="rounded-lg border border-[#EBD39A]/40 px-2 py-1 text-[0.72rem] text-[#F1DDB0]"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {msg && (
        <div className="mx-auto mt-3 max-w-[1360px] px-4 sm:px-6">
          <div className="moksha-pop rounded-lg border border-[#D8CEBA] bg-[#FBF9F4] px-4 py-2 text-[0.82rem] font-medium text-[#3F3629]">
            {msg}
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-[1360px] flex-col gap-5 p-4 sm:p-6 md:flex-row">
        <aside className="flex flex-row gap-1 overflow-x-auto rounded-lg bg-[#1D2327] p-2 shadow-sm md:w-[228px] md:shrink-0 md:flex-col md:self-start md:sticky md:top-4 md:p-2.5">
          {([
            ['overview', 'Overview & Logs'],
            ['schedule', 'Daily Schedule'],
            ['queue', `Live Queue (${bookings.length})${bookings.filter((b) => b.status === 'pending').length ? ` · ${bookings.filter((b) => b.status === 'pending').length} new` : ''}`],
            ['clients', 'Clients & Accounts'],
            ['orders', `Product Orders (${orders.length})`],
            ['packages', `Packages (${packages.length})`],
            ['staff', `Staff & Hours (${staffList.length})`],
            ['gallery', `Gallery (${gallery.length})`],
            ['categories', 'Categories'],
            ['services', `Services (${services.length})`],
            ['products', `Products (${products.length})`],
            ['settings', 'Settings & Reset'],
          ] as [Tab, string][]).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`whitespace-nowrap rounded-md px-3 py-2 text-left font-sans text-[0.82rem] transition ${
                tab === k
                  ? 'bg-[#2C3338] font-semibold text-white border-l-4 border-[#C7A15E]'
                  : 'border-l-4 border-transparent text-[#C3C4C7] hover:bg-[#2C3338]/70 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </aside>

        <main className="min-w-0 flex-1 rounded-2xl border border-[#E5E1D8] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6">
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
                        <th className="p-2.5">Date &amp; Time (DD-MM-YYYY)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.length ? logs.map((l) => (
                        <tr key={l.id} className="border-t border-[#efe7d8]">
                          <td className="p-2.5 font-mono font-semibold text-[#7D5B2B]">{l.action}</td>
                          <td className="p-2.5">{l.detail}</td>
                          <td className="p-2.5 font-mono text-slate-500">{l.ip || '—'}</td>
                          <td className="p-2.5 text-slate-500">{formatDateTimeDMY(l.created_at)}</td>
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

          {tab === 'schedule' && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-serif text-[1.55rem] text-[#18120C]">Daily Schedule</h2>
                  <p className="text-[0.8rem] text-[#6B6356]">
                    Check daily appointments, open hours ({fmtHHMM12(salonOpenTime)} – {fmtHHMM12(salonCloseTime)}), and free windows.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openWalkInModal(scheduleDate)}
                    className="rounded-lg bg-[#18120C] px-3.5 py-1.5 text-[0.76rem] font-semibold text-[#F1DDB0] hover:bg-[#2c2116]"
                  >
                    + Add Walk-In
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleDate(todayPKT)}
                    className={`rounded-lg border px-3 py-1.5 text-[0.78rem] font-medium transition ${
                      scheduleDate === todayPKT
                        ? 'border-[#18120C] bg-[#18120C] text-[#F1DDB0]'
                        : 'border-[#DDD8CE] bg-white text-[#4A443B] hover:bg-[#F5F4F0]'
                    }`}
                  >
                    Today
                  </button>
                  <input
                    type="date"
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    className="rounded-lg border border-[#DDD8CE] bg-white px-3 py-1.5 text-[0.82rem] text-[#1C1915]"
                  />
                  <span className="rounded-md border border-[#E5E1D8] bg-[#FAF9F6] px-2.5 py-1.5 font-mono text-[0.76rem] font-semibold text-[#3F3629]">{formatDateDMY(scheduleDate)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-3.5">
                  <div className="text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-[#7A7164]">Appointments</div>
                  <div className="mt-1 font-serif text-[1.6rem] text-[#18120C]">{scheduleBookings.length}</div>
                </div>
                <div className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-3.5">
                  <div className="text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-[#7A7164]">Confirmed</div>
                  <div className="mt-1 font-serif text-[1.6rem] text-[#2F5E39]">
                    {scheduleBookings.filter((b) => b.status === 'confirmed' || b.status === 'in_chair').length}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-3.5">
                  <div className="text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-[#7A7164]">Awaiting Slot</div>
                  <div className="mt-1 font-serif text-[1.6rem] text-[#7B521C]">
                    {scheduleBookings.filter((b) => !b.assigned_window_start || !b.assigned_window_end).length}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-3.5">
                  <div className="text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-[#7A7164]">Est. Revenue</div>
                  <div className="mt-1 font-serif text-[1.35rem] text-[#18120C]">{formatPKR(scheduleRevenue)}</div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-3.5 text-[0.78rem]">
                <div className="flex flex-wrap gap-x-6 gap-y-1.5">
                  <span>
                    <strong className="text-[#2F5E39]">Open Windows:</strong>{' '}
                    {scheduleWindows.free.length ? scheduleWindows.free.map((w) => w.label).join(' · ') : 'Full day booked'}
                  </span>
                  <span>
                    <strong className="text-[#6E5220]">Booked:</strong>{' '}
                    {scheduleWindows.booked.length ? scheduleWindows.booked.map((w) => w.label).join(' · ') : 'None yet'}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-[#EDE9E1] rounded-xl border border-[#E5E1D8] bg-white">
                {Array.from({ length: 9 }, (_, i) => 11 + i).map((hr) => {
                  const slotStart = hr * 60;
                  const slotEnd = (hr + 1) * 60;
                  const matching = scheduleBookings.filter((b) => {
                    const s = slotToMin(b.assigned_window_start);
                    const e = slotToMin(b.assigned_window_end);
                    return s !== null && e !== null && s < slotEnd && e > slotStart;
                  });
                  return (
                    <div key={hr} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                      <div className="w-24 shrink-0 font-mono text-[0.76rem] font-semibold text-[#6B6356]">
                        {fmtMin12(slotStart)}
                      </div>
                      <div className="flex flex-1 flex-wrap gap-2">
                        {matching.length ? (
                          matching.map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => openBookingModal(b)}
                              className="flex items-center gap-2 rounded-lg border border-[#D5C39F] bg-[#FAF6ED] px-3 py-1.5 text-left text-[0.78rem] transition hover:border-[#B59150]"
                            >
                              <span className="font-mono font-semibold text-[#18120C]">{b.token_code}</span>
                              <span className="font-medium text-[#3F3629]">{b.client_name}</span>
                              <span className="text-[0.7rem] text-[#6B6356]">
                                {fmtHHMM12(b.assigned_window_start)} – {fmtHHMM12(b.assigned_window_end)}
                              </span>
                            </button>
                          ))
                        ) : (
                          <span className="text-[0.76rem] text-[#9A9285]">Open</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {scheduleBookings.some((b) => !b.assigned_window_start || !b.assigned_window_end) && (
                <div>
                  <div className="mb-2 text-[0.72rem] font-semibold uppercase tracking-[0.12em] text-[#7A7164]">
                    Pending Time Slot Assignment ({scheduleBookings.filter((b) => !b.assigned_window_start || !b.assigned_window_end).length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {scheduleBookings
                      .filter((b) => !b.assigned_window_start || !b.assigned_window_end)
                      .map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => openBookingModal(b, true)}
                          className="rounded-lg border border-[#E5D2B5] bg-[#FCF7EE] px-3 py-1.5 text-[0.78rem] font-medium text-[#6B4E23] hover:border-[#B59150]"
                        >
                          {b.token_code} · {b.client_name} — Assign Slot
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'queue' && (
            <div className="space-y-4">
              {/* Always-open Pending Requests section at top of Live Queue (ALL dates) */}
              {(() => {
                const pendingAll = bookings
                  .filter((b) => b.status === 'pending')
                  .sort((a, b) => (a.booking_date || '').localeCompare(b.booking_date || ''));
                if (!pendingAll.length) return null;
                return (
                  <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50/75 p-4 shadow-sm">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse" />
                        <h3 className="font-serif text-[1.15rem] font-semibold text-amber-950">
                          Pending Requests ({pendingAll.length}) — Action Needed
                        </h3>
                      </div>
                      <span className="text-[0.72rem] text-amber-800">All dates · Always open on top</span>
                    </div>
                    <div className="space-y-2">
                      {pendingAll.map((pb) => (
                        <div
                          key={`pend-${pb.id}`}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white px-4 py-3"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#18120C]">{pb.token_code}</span>
                              <span className="text-sm font-semibold text-[#18120C]">{pb.client_name}</span>
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[0.65rem] font-semibold text-amber-900">
                                {formatDateDMY(pb.booking_date)}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[0.74rem] text-slate-600">
                              {pb.client_phone || 'No phone'} · <strong>{formatPKR(pb.total_pkr)}</strong>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => updateBookingStatus(pb.id, 'confirmed')}
                              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[0.72rem] font-semibold text-white hover:bg-emerald-800"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => openBookingModal(pb, false)}
                              className="rounded-lg border border-[#18120C]/20 bg-[#FAF5EB] px-3 py-1.5 text-[0.72rem] font-semibold text-[#18120C]"
                            >
                              View / Allot Slot
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="font-serif text-[1.55rem] text-[#18120C]">Live Queue</h2>
                  <p className="text-[0.8rem] text-[#6B6356]">
                    Showing <strong>{filteredQueueBookings.length}</strong> booking{filteredQueueBookings.length === 1 ? '' : 's'} · Auto-refreshes every 30s.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openWalkInModal(queueDateMode === 'custom' ? queueCustomDate : todayPKT)}
                    className="rounded-lg bg-[#18120C] px-3.5 py-1.5 text-[0.74rem] font-semibold text-[#F1DDB0] hover:bg-[#2c2116]"
                  >
                    + Add Walk-In
                  </button>
                  <button
                    type="button"
                    onClick={() => loadAll()}
                    className="rounded-lg border border-[#DDD8CE] bg-white px-3 py-1.5 text-[0.74rem] font-medium text-[#4A443B] hover:bg-[#F5F4F0]"
                  >
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={cleanupOldBookings}
                    className="rounded-lg border border-[#E5CACA] bg-[#FAF2F2] px-3 py-1.5 text-[0.74rem] font-medium text-[#7D3232] hover:bg-[#F5E4E4]"
                  >
                    Cleanup &gt;3d Old
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {([
                    ['today', 'Today'],
                    ['upcoming', 'Upcoming'],
                    ['past', 'Past'],
                    ['all', 'All Dates'],
                  ] as ['today' | 'upcoming' | 'past' | 'all', string][]).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setQueueDateMode(mode)}
                      className={`rounded-lg px-3 py-1.5 text-[0.76rem] font-medium transition ${
                        queueDateMode === mode
                          ? 'bg-[#18120C] text-[#F1DDB0]'
                          : 'border border-[#DDD8CE] bg-white text-[#4A443B] hover:bg-[#F1EFEA]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  <input
                    type="date"
                    value={queueCustomDate}
                    onChange={(e) => {
                      setQueueCustomDate(e.target.value);
                      setQueueDateMode('custom');
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-[0.78rem] ${
                      queueDateMode === 'custom'
                        ? 'border-[#18120C] bg-white font-semibold text-[#18120C]'
                        : 'border-[#DDD8CE] bg-white text-[#5A5348]'
                    }`}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">Status</span>
                  <select
                    value={queueStatusFilter}
                    onChange={(e) => setQueueStatusFilter(e.target.value)}
                    className="rounded-lg border border-[#DDD8CE] bg-white px-3 py-1.5 text-[0.8rem] font-medium text-[#1C1915]"
                  >
                    <option value="all">All Statuses</option>
                    {['pending', 'confirmed', 'waiting', 'in_chair', 'completed', 'late', 'no_show', 'cancelled'].map((st) => (
                      <option key={st} value={st}>{st.replace('_', ' ')}</option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredQueueBookings.length ? (
                <div className="overflow-x-auto rounded-xl border border-[#E5E1D8] bg-white">
                  <table className="w-full min-w-[680px] border-collapse text-left text-[0.82rem]">
                    <thead className="border-b border-[#E5E1D8] bg-[#FAF9F6] text-[0.68rem] uppercase tracking-[0.1em] text-[#7A7164]">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Token</th>
                        <th className="px-4 py-2.5 font-semibold">Client</th>
                        <th className="px-4 py-2.5 font-semibold">Date &amp; Slot</th>
                        <th className="px-4 py-2.5 font-semibold">Total</th>
                        <th className="px-4 py-2.5 font-semibold">Status</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE9E1]">
                      {filteredQueueBookings.map((b) => {
                        const n = b.notes || '';
                        const hasPkg = Boolean(b.package_id || n.startsWith('PACKAGE'));
                        const hasAllotted = Boolean(b.assigned_window_start && b.assigned_window_end);
                        return (
                          <tr key={b.id} className="transition hover:bg-[#FAF9F6]/70">
                            <td className="px-4 py-3 font-mono text-[0.78rem] font-semibold text-[#18120C]">
                              {b.token_code}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium text-[#1C1915]">{b.client_name}</span>
                                {b.source === 'walkin' && (
                                  <span className="rounded border border-[#C9D3DC] bg-[#F1F5F8] px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-[#35506A]">
                                    Walk-In
                                  </span>
                                )}
                                {b.source === 'vip' && (
                                  <span className="rounded border border-[#C7A15E] bg-[#18120C] px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-[#F1DDB0]">
                                    VIP
                                  </span>
                                )}
                                {hasPkg && (
                                  <span className="rounded border border-[#D5C39F] bg-[#FAF4E8] px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-[#6E5220]">
                                    Package
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-[0.78rem] font-medium text-[#3F3629]">{formatDateDMY(b.booking_date)}</div>
                              <div className={`text-[0.72rem] ${hasAllotted ? 'text-[#2F5E39]' : 'text-[#8A6D43]'}`}>
                                {hasAllotted
                                  ? `${fmtHHMM12(b.assigned_window_start)} – ${fmtHHMM12(b.assigned_window_end)}`
                                  : 'Slot pending'}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-semibold text-[#18120C]">
                              {formatPKR(b.total_pkr)}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[0.7rem] font-medium capitalize ${statusBadgeClass(b.status)}`}>
                                {b.status.replace('_', ' ')} · {String((b as unknown as { payment_status?: string }).payment_status || '') === 'paid' ? 'PAID ONLINE' : 'PAYMENT PENDING'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openBookingModal(b, false)}
                                  className="rounded-lg border border-[#DDD8CE] bg-white px-2.5 py-1 text-[0.74rem] font-medium text-[#18120C] transition hover:border-[#B59150] hover:bg-[#FAF6ED]"
                                >
                                  View Details
                                </button>
                                <a
                                  href={buildReceptionistWaUrl(b)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="rounded-lg border border-[#C7D9CA] bg-[#F2F7F3] px-2.5 py-1 text-[0.74rem] font-medium text-[#2F5E39] transition hover:bg-[#E5F0E7]"
                                >
                                  WhatsApp
                                </a>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#DDD8CE] bg-[#FAF9F6] px-4 py-10 text-center">
                  <p className="text-[0.86rem] text-[#6B6356]">
                    No bookings match this filter{queueDateMode === 'today' ? ` for today (${formatDateDMY(todayPKT)})` : ''}.
                  </p>
                  {queueDateMode === 'today' && bookings.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setQueueDateMode('all')}
                      className="mt-2.5 rounded-lg border border-[#DDD8CE] bg-white px-3 py-1.5 text-[0.76rem] font-medium text-[#18120C] hover:bg-[#F1EFEA]"
                    >
                      Show All Dates ({bookings.length})
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {activeBooking && (() => {
            const b = activeBooking;
            const dayAll = bookings.filter((x) => x.booking_date === b.booking_date && x.id !== b.id);
            const { free } = computeDayWindows(dayAll, salonOpenTime, salonCloseTime);
            const draftStart = slotDrafts[b.id]?.start ?? b.assigned_window_start ?? '';
            const draftEnd = slotDrafts[b.id]?.end ?? b.assigned_window_end ?? '';
            return (
              <div
                className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
                onClick={() => setActiveBookingId(null)}
              >
                <div
                  className="moksha-pop max-h-[90vh] w-full max-w-[540px] overflow-y-auto rounded-t-2xl border border-[#E5E1D8] bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-start justify-between gap-3 border-b border-[#EDE9E1] pb-3.5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#18120C] px-2 py-0.5 font-mono text-[0.76rem] font-semibold text-[#F1DDB0]">
                          {b.token_code}
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[0.68rem] font-medium capitalize ${statusBadgeClass(b.status)}`}>
                          {b.status.replace('_', ' ')}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-serif text-[1.45rem] text-[#18120C]">{b.client_name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveBookingId(null)}
                      className="rounded-lg border border-[#E5E1D8] px-2.5 py-1 text-sm text-[#6B6356] hover:bg-[#F5F4F0]"
                    >
                      ×
                    </button>
                  </div>

                  {!editingDetails ? (
                    <div className="mt-4 space-y-3 text-[0.84rem]">
                      <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#EDE9E1] bg-[#FAF9F6] p-3.5">
                        <div>
                          <div className="text-[0.64rem] font-semibold uppercase tracking-[0.1em] text-[#7A7164]">Phone</div>
                          <div className="mt-0.5 font-medium text-[#1C1915]">{b.client_phone}</div>
                        </div>
                        <div>
                          <div className="text-[0.64rem] font-semibold uppercase tracking-[0.1em] text-[#7A7164]">Date</div>
                          <div className="mt-0.5 font-medium text-[#1C1915]">{formatDateDMY(b.booking_date)}</div>
                        </div>
                        <div>
                          <div className="text-[0.64rem] font-semibold uppercase tracking-[0.1em] text-[#7A7164]">Assigned Slot</div>
                          <div className="mt-0.5 font-medium text-[#2F5E39]">
                            {b.assigned_window_start && b.assigned_window_end
                              ? `${fmtHHMM12(b.assigned_window_start)} – ${fmtHHMM12(b.assigned_window_end)}`
                              : 'Not allotted yet'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[0.64rem] font-semibold uppercase tracking-[0.1em] text-[#7A7164]">Total</div>
                          <div className="mt-0.5 font-semibold text-[#18120C]">{formatPKR(b.total_pkr)}</div>
                        </div>
                        <div>
                          <div className="text-[0.64rem] font-semibold uppercase tracking-[0.1em] text-[#7A7164]">Artist</div>
                          <div className="mt-0.5 text-[#3F3629]">{b.preferred_artist || 'Any Senior Artist'}</div>
                        </div>
                        <div>
                          <div className="text-[0.64rem] font-semibold uppercase tracking-[0.1em] text-[#7A7164]">Est. Duration</div>
                          <div className="mt-0.5 text-[#3F3629]">{b.total_duration_min || 60} min</div>
                        </div>
                      </div>

                      {b.notes && (
                        <div className="rounded-xl border border-[#EDE9E1] bg-white p-3.5">
                          <div className="text-[0.64rem] font-semibold uppercase tracking-[0.1em] text-[#7A7164]">Booking Breakdown</div>
                          <p className="mt-1 leading-relaxed text-[#3F3629]">{b.notes}</p>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDE9E1] pt-3.5">
                        {confirmDeleteId === b.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => deleteBooking(b.id)}
                              className="rounded-lg bg-[#8c2d23] px-3 py-1.5 text-[0.74rem] font-semibold text-white"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-[#DDD8CE] px-2.5 py-1.5 text-[0.74rem] text-[#5A5348]"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(b.id)}
                            className="rounded-lg border border-[#E5CACA] bg-[#FAF2F2] px-3 py-1.5 text-[0.74rem] font-medium text-[#7D3232] hover:bg-[#F5E4E4]"
                          >
                            Delete
                          </button>
                        )}
                        <div className="flex items-center gap-2">
                          <a
                            href={buildReceptionistWaUrl(b)}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-[#C7D9CA] bg-[#F2F7F3] px-4 py-2 text-[0.78rem] font-semibold text-[#2F5E39] hover:bg-[#E5F0E7]"
                          >
                            Send WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() => setEditingDetails(true)}
                            className="rounded-lg bg-[#18120C] px-4 py-2 text-[0.78rem] font-semibold text-[#F1DDB0] hover:bg-[#2c2116]"
                          >
                            Edit / Allot Slot
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3.5 text-[0.82rem]">
                      <div>
                        <label className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                          Booking Status
                        </label>
                        <select
                          value={editStatusDraft}
                          onChange={(e) => setEditStatusDraft(e.target.value as BookingStatus)}
                          className="w-full rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.84rem]"
                        >
                          {['pending', 'confirmed', 'waiting', 'in_chair', 'completed', 'late', 'no_show', 'cancelled'].map((st) => (
                            <option key={st} value={st}>{st.replace('_', ' ')}</option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <label className="flex flex-col text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                          Slot Start
                          <input
                            type="time"
                            value={draftStart}
                            onChange={(e) => setSlotDrafts((prev) => ({ ...prev, [b.id]: { start: e.target.value, end: draftEnd } }))}
                            className="mt-1 rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.86rem] text-[#1C1915]"
                          />
                        </label>
                        <label className="flex flex-col text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                          Slot End
                          <input
                            type="time"
                            value={draftEnd}
                            onChange={(e) => setSlotDrafts((prev) => ({ ...prev, [b.id]: { start: draftStart, end: e.target.value } }))}
                            className="mt-1 rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.86rem] text-[#1C1915]"
                          />
                        </label>
                      </div>

                      {(() => {
                        const sMin = slotToMin(draftStart);
                        const eMin = slotToMin(draftEnd);
                        const liveOverlaps =
                          sMin !== null && eMin !== null && eMin > sMin && !['cancelled', 'expired', 'no_show'].includes(editStatusDraft)
                            ? dayAll.filter((other) => {
                                if (['cancelled', 'expired', 'no_show'].includes(other.status)) return false;
                                const os = slotToMin(other.assigned_window_start);
                                const oe = slotToMin(other.assigned_window_end);
                                return os !== null && oe !== null && sMin < oe && eMin > os;
                              })
                            : [];
                        const activeConflicts = slotConflicts.length ? slotConflicts : liveOverlaps;
                        if (!activeConflicts.length) return null;
                        return (
                          <div className="moksha-pop rounded-xl border border-[#E5CACA] bg-[#FAF2F2] p-3 text-[0.76rem] text-[#7D3232]">
                            <div className="font-semibold">
                              Slot conflict detected on {formatDateDMY(b.booking_date)}
                            </div>
                            <ul className="mt-1 space-y-0.5 text-[0.74rem]">
                              {activeConflicts.map((c) => (
                                <li key={c.id}>
                                  • <strong>{c.token_code}</strong> ({c.client_name}) — {fmtHHMM12(c.assigned_window_start)} – {fmtHHMM12(c.assigned_window_end)}
                                </li>
                              ))}
                            </ul>
                            <div className="mt-2.5 space-y-2">
                              <div className="flex flex-wrap gap-1">
                                {[
                                  ['Equipment', 'Due to urgent chair/equipment sanitization, we need to reschedule your time slot slightly to keep our quality & hygiene standards.'],
                                  ['Artist Emergency', 'Due to an unavoidable personal emergency with your assigned artist, we need to adjust your appointment slot.'],
                                  ['Bridal Delay', 'To ensure full quality for an earlier bridal session, our schedule shifted slightly. We apologize for the inconvenience.'],
                                  ['Priority Move', 'We sincerely apologize for the schedule change and are offering you priority booking for your preferred alternate window.'],
                                ].map(([lbl, txt]) => (
                                  <button
                                    key={lbl}
                                    type="button"
                                    onClick={() => setBumpTemplate(txt)}
                                    className={`rounded-full border px-2 py-0.5 text-[0.66rem] font-medium ${bumpTemplate === txt ? 'border-[#7D3232] bg-[#7D3232] text-white' : 'border-[#E5CACA] bg-white text-[#7D3232]'}`}
                                  >
                                    {lbl}
                                  </button>
                                ))}
                              </div>
                              <textarea
                                rows={2}
                                value={bumpTemplate}
                                onChange={(e) => setBumpTemplate(e.target.value)}
                                className="w-full rounded-lg border border-[#E5CACA] bg-white px-2.5 py-1.5 text-[0.72rem] text-[#3F3629]"
                                placeholder="Write custom apology message..."
                              />
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => saveBookingDetails(b, 'unslot_conflicts')}
                                  className="rounded-lg bg-[#7D3232] px-3 py-1.5 text-[0.72rem] font-semibold text-white hover:bg-[#662626]"
                                >
                                  Bump Other &amp; Assign Here
                                </button>
                                <a
                                  href={(() => {
                                    const fullC = bookings.find((x) => x.id === activeConflicts[0].id);
                                    return waLink(
                                      `Assalam o Alaikum *${activeConflicts[0].client_name}*,\n\nRegarding *TOKEN ${activeConflicts[0].token_code}* (${formatDateDMY(b.booking_date)}, ${fmtHHMM12(activeConflicts[0].assigned_window_start)} – ${fmtHHMM12(activeConflicts[0].assigned_window_end)}):\n\n${bumpTemplate}\n\nPlease reply with a new time that suits you best.`,
                                      fullC?.client_phone || ''
                                    );
                                  })()}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="rounded-lg border border-[#C7D9CA] bg-[#F2F7F3] px-3 py-1.5 text-[0.72rem] font-semibold text-[#2F5E39]"
                                >
                                  Send Apology WA
                                </a>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {free.length > 0 && (
                        <div>
                          <div className="mb-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                            Free Windows on {formatDateDMY(b.booking_date)}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {free.map((fw) => (
                              <button
                                key={fw.label}
                                type="button"
                                onClick={() => {
                                  setSlotConflicts([]);
                                  setSlotDrafts((prev) => ({ ...prev, [b.id]: { start: fw.start, end: fw.end } }));
                                }}
                                className="rounded-full border border-[#C7D9CA] bg-[#F2F7F3] px-2.5 py-1 text-[0.72rem] font-medium text-[#2F5E39] hover:bg-[#E5F0E7]"
                              >
                                {fw.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDE9E1] pt-3.5">
                        {b.assigned_window_start && b.assigned_window_end ? (
                          <button
                            type="button"
                            onClick={() => saveBookingDetails(b, 'clear_slot')}
                            className="rounded-lg border border-[#E5CACA] bg-[#FAF2F2] px-3 py-2 text-[0.74rem] font-medium text-[#7D3232] hover:bg-[#F5E4E4]"
                          >
                            Clear Slot
                          </button>
                        ) : <span />}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => { setSlotConflicts([]); setEditingDetails(false); }}
                            className="rounded-lg border border-[#DDD8CE] px-3.5 py-2 text-[0.78rem] font-medium text-[#5A5348] hover:bg-[#F5F4F0]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveBookingDetails(b)}
                            className="rounded-lg bg-[#18120C] px-4 py-2 text-[0.78rem] font-semibold text-[#F1DDB0] hover:bg-[#2c2116]"
                          >
                            Save &amp; Confirm
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {walkInOpen && (() => {
            const wiDayAll = bookings.filter((x) => x.booking_date === wiDate && !['cancelled', 'expired', 'no_show'].includes(x.status));
            const wiFree = computeDayWindows(wiDayAll, salonOpenTime, salonCloseTime).free;
            const wiPkgTotal = packages.filter((p) => wiPkgIds.includes(p.id)).reduce((s, p) => s + Number(p.base_price_pkr || 0), 0);
            const wiSvcTotal = services.filter((s) => wiSvcIds.includes(s.id)).reduce((s, x) => s + Number(x.price_pkr || 0), 0);
            const wiDiscount = wiSvcIds.length >= 3 ? Math.round(wiSvcTotal * 0.1) : 0;
            const wiGrandTotal = wiPkgTotal + wiSvcTotal - wiDiscount;
            const sm = slotToMin(wiStart);
            const em = slotToMin(wiEnd);
            const wiLiveOverlaps = sm !== null && em !== null && em > sm
              ? wiDayAll.filter((other) => {
                  const os = slotToMin(other.assigned_window_start);
                  const oe = slotToMin(other.assigned_window_end);
                  return os !== null && oe !== null && sm < oe && em > os;
                })
              : [];
            const activeWiConflicts = wiConflicts.length ? wiConflicts : wiLiveOverlaps;
            return (
              <div
                className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
                onClick={() => setWalkInOpen(false)}
              >
                <div
                  className="moksha-pop max-h-[92vh] w-full max-w-[600px] overflow-y-auto rounded-t-2xl border border-[#E5E1D8] bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-start justify-between gap-3 border-b border-[#EDE9E1] pb-3">
                    <div>
                      <div className="text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-[#7A7164]">
                        In-Person Queue Entry
                      </div>
                      <h3 className="mt-0.5 font-serif text-[1.45rem] text-[#18120C]">Add Walk-In / VIP Booking</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setWalkInOpen(false)}
                      className="rounded-lg border border-[#E5E1D8] px-2.5 py-1 text-sm text-[#6B6356]"
                    >
                      ×
                    </button>
                  </div>

                  <div className="mt-4 space-y-3.5 text-[0.82rem]">
                    <div className="flex gap-2">
                      {(['walkin', 'vip'] as const).map((srcType) => (
                        <button
                          key={srcType}
                          type="button"
                          onClick={() => setWiSource(srcType)}
                          className={`rounded-lg px-3.5 py-1.5 text-[0.76rem] font-semibold uppercase tracking-[0.08em] ${
                            wiSource === srcType
                              ? 'bg-[#18120C] text-[#F1DDB0]'
                              : 'border border-[#DDD8CE] bg-white text-[#5A5348]'
                          }`}
                        >
                          {srcType === 'walkin' ? 'Walk-In' : 'VIP'}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="flex flex-col text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                        Client Name *
                        <input
                          value={wiName}
                          onChange={(e) => setWiName(e.target.value)}
                          placeholder="e.g. Sana Malik"
                          className="mt-1 rounded-lg border border-[#DDD8CE] px-3 py-2 text-[0.86rem] text-[#1C1915]"
                        />
                      </label>
                      <label className="flex flex-col text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                        WhatsApp Phone (Optional)
                        <input
                          value={wiPhone}
                          onChange={(e) => setWiPhone(e.target.value)}
                          placeholder="03XX-XXXXXXX"
                          className="mt-1 rounded-lg border border-[#DDD8CE] px-3 py-2 text-[0.86rem] text-[#1C1915]"
                        />
                      </label>
                      <label className="flex flex-col text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                        Booking Date ({formatDateDMY(wiDate)})
                        <input
                          type="date"
                          value={wiDate}
                          onChange={(e) => { setWiDate(e.target.value); setWiConflicts([]); }}
                          className="mt-1 rounded-lg border border-[#DDD8CE] px-3 py-2 text-[0.86rem] text-[#1C1915]"
                        />
                      </label>
                      <label className="flex flex-col text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                        Status
                        <select
                          value={wiStatus}
                          onChange={(e) => setWiStatus(e.target.value as 'waiting' | 'in_chair' | 'confirmed')}
                          className="mt-1 rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.86rem] text-[#1C1915]"
                        >
                          <option value="waiting">waiting (in lounge)</option>
                          <option value="in_chair">in chair (started)</option>
                          <option value="confirmed">confirmed (later slot)</option>
                        </select>
                      </label>
                    </div>

                    <label className="flex flex-col text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                      Assigned Artist
                      <select
                        value={wiArtist}
                        onChange={(e) => setWiArtist(e.target.value)}
                        className="mt-1 rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.86rem] text-[#1C1915]"
                      >
                        <option value="Any Senior Artist">Any Senior Artist</option>
                        {staffList.filter((s) => s.active !== false && s.name?.trim()).map((s) => {
                          const label = s.role ? `${s.name} (${s.role})` : s.name;
                          return <option key={label} value={label}>{label}</option>;
                        })}
                      </select>
                    </label>

                    <div className="rounded-xl border border-[#EDE9E1] bg-[#FAF9F6] p-3">
                      <div className="mb-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                        Select Packages (Optional)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {packages.map((p) => {
                          const active = wiPkgIds.includes(p.id);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setWiPkgIds((prev) => active ? prev.filter((x) => x !== p.id) : [...prev, p.id])}
                              className={`rounded-full px-3 py-1 text-[0.72rem] font-medium ${
                                active
                                  ? 'bg-[#18120C] text-[#F1DDB0]'
                                  : 'border border-[#DDD8CE] bg-white text-[#3F3629]'
                              }`}
                            >
                              {p.name} · {formatPKR(p.base_price_pkr)}
                            </button>
                          );
                        })}
                      </div>

                      <div className="mb-1.5 mt-3 text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                        Select Services (Optional)
                      </div>
                      <div className="flex max-h-[140px] flex-wrap gap-1.5 overflow-y-auto">
                        {services.map((s) => {
                          const active = wiSvcIds.includes(s.id);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setWiSvcIds((prev) => active ? prev.filter((x) => x !== s.id) : [...prev, s.id])}
                              className={`rounded-full px-3 py-1 text-[0.72rem] font-medium ${
                                active
                                  ? 'bg-[#18120C] text-[#F1DDB0]'
                                  : 'border border-[#DDD8CE] bg-white text-[#3F3629]'
                              }`}
                            >
                              {s.name} · {formatPKR(s.price_pkr)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex flex-col text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                        Slot Start (Optional)
                        <input
                          type="time"
                          value={wiStart}
                          onChange={(e) => { setWiStart(e.target.value); setWiConflicts([]); }}
                          className="mt-1 rounded-lg border border-[#DDD8CE] px-3 py-2 text-[0.86rem] text-[#1C1915]"
                        />
                      </label>
                      <label className="flex flex-col text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                        Slot End (Optional)
                        <input
                          type="time"
                          value={wiEnd}
                          onChange={(e) => { setWiEnd(e.target.value); setWiConflicts([]); }}
                          className="mt-1 rounded-lg border border-[#DDD8CE] px-3 py-2 text-[0.86rem] text-[#1C1915]"
                        />
                      </label>
                    </div>

                    {wiFree.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[0.68rem] uppercase tracking-[0.08em] text-[#7A7164]">Free:</span>
                        {wiFree.map((fw) => (
                          <button
                            key={fw.label}
                            type="button"
                            onClick={() => { setWiStart(fw.start); setWiEnd(fw.end); setWiConflicts([]); }}
                            className="rounded-full border border-[#C7D9CA] bg-[#F2F7F3] px-2.5 py-0.5 text-[0.7rem] font-medium text-[#2F5E39]"
                          >
                            {fw.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {activeWiConflicts.length > 0 && (
                      <div className="moksha-pop rounded-xl border border-[#E5CACA] bg-[#FAF2F2] p-3 text-[0.76rem] text-[#7D3232]">
                        <div className="font-semibold">Conflict detected on {formatDateDMY(wiDate)}</div>
                        <ul className="mt-1 space-y-0.5 text-[0.73rem]">
                          {activeWiConflicts.map((c) => (
                            <li key={c.id}>
                              • <strong>{c.token_code}</strong> ({c.client_name}) — {fmtHHMM12(c.assigned_window_start)} – {fmtHHMM12(c.assigned_window_end)}
                            </li>
                          ))}
                        </ul>
                        <button
                          type="button"
                          onClick={() => submitWalkIn('unslot_conflicts')}
                          className="mt-2 rounded-lg bg-[#7D3232] px-3 py-1.5 text-[0.72rem] font-semibold text-white"
                        >
                          Move Other to Unslotted &amp; Save Walk-In
                        </button>
                      </div>
                    )}

                    <input
                      value={wiNote}
                      onChange={(e) => setWiNote(e.target.value)}
                      placeholder="Optional note (e.g. came with bride)"
                      className="w-full rounded-lg border border-[#DDD8CE] px-3 py-2 text-[0.82rem]"
                    />

                    {wiError && <p className="text-[0.8rem] font-medium text-[#7D3232]">{wiError}</p>}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDE9E1] pt-3">
                      <div className="text-[0.82rem]">
                        <span className="text-[#7A7164]">Est. Total: </span>
                        <strong className="text-[1rem] text-[#18120C]">{formatPKR(wiGrandTotal)}</strong>
                        {wiDiscount > 0 && <span className="ml-1.5 text-[0.7rem] text-[#2F5E39]">(10% bundle off)</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setWalkInOpen(false)}
                          className="rounded-lg border border-[#DDD8CE] px-3.5 py-2 text-[0.78rem] font-medium text-[#5A5348]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={wiSubmitting}
                          onClick={() => submitWalkIn()}
                          className="rounded-lg bg-[#18120C] px-4 py-2 text-[0.78rem] font-semibold text-[#F1DDB0] disabled:opacity-60"
                        >
                          {wiSubmitting ? 'Saving…' : 'Create Walk-In Token'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {tab === 'staff' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif text-[1.55rem] text-[#18120C]">Staff &amp; Salon Hours</h2>
                <p className="text-[0.8rem] text-[#6B6356]">
                  Changes sync live to the booking form, Daily Schedule, and Live Queue.
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-4">
                <div className="mb-3 text-[0.74rem] font-semibold uppercase tracking-[0.12em] text-[#5A5348]">
                  Salon Hours &amp; Weekly Off
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="flex flex-col text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                    Open Time
                    <input
                      type="time"
                      value={salonOpenTime}
                      onChange={(e) => setSalonOpenTime(e.target.value)}
                      className="mt-1 rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.86rem] text-[#1C1915]"
                    />
                  </label>
                  <label className="flex flex-col text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                    Close Time
                    <input
                      type="time"
                      value={salonCloseTime}
                      onChange={(e) => setSalonCloseTime(e.target.value)}
                      className="mt-1 rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.86rem] text-[#1C1915]"
                    />
                  </label>
                  <label className="flex flex-col text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                    Weekly Off Day
                    <select
                      value={closedWeekday}
                      onChange={(e) => setClosedWeekday(e.target.value)}
                      className="mt-1 rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.86rem] text-[#1C1915]"
                    >
                      <option value="-1">No weekly off</option>
                      <option value="0">Sunday</option>
                      <option value="1">Monday</option>
                      <option value="2">Tuesday</option>
                      <option value="3">Wednesday</option>
                      <option value="4">Thursday</option>
                      <option value="5">Friday</option>
                      <option value="6">Saturday</option>
                    </select>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => saveStaffAndHours(staffList)}
                  className="mt-3 rounded-lg bg-[#18120C] px-4 py-2 text-[0.78rem] font-semibold text-[#F1DDB0] hover:bg-[#2c2116]"
                >
                  Save Hours Live
                </button>
              </div>

              <div className="rounded-xl border border-[#E5E1D8] bg-white p-4">
                <div className="mb-3 text-[0.74rem] font-semibold uppercase tracking-[0.12em] text-[#5A5348]">
                  Preferred Artists / Staff List
                </div>
                <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
                  <input
                    value={newStaffName}
                    onChange={(e) => setNewStaffName(e.target.value)}
                    placeholder="Artist name (e.g. Mehak)"
                    className="rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.84rem]"
                  />
                  <input
                    value={newStaffRole}
                    onChange={(e) => setNewStaffRole(e.target.value)}
                    placeholder="Role / Specialty (e.g. Bridal & Hair)"
                    className="rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.84rem]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newStaffName.trim();
                      if (!clean) return;
                      const updated = [...staffList, { name: clean, role: newStaffRole.trim(), active: true }];
                      setStaffList(updated);
                      setNewStaffName('');
                      setNewStaffRole('');
                      saveStaffAndHours(updated);
                    }}
                    className="rounded-lg bg-[#18120C] px-4 py-2 text-[0.78rem] font-semibold text-[#F1DDB0] hover:bg-[#2c2116]"
                  >
                    + Add Artist
                  </button>
                </div>

                <div className="divide-y divide-[#EDE9E1] rounded-xl border border-[#E5E1D8]">
                  {staffList.map((member, idx) => (
                    <div key={`${member.name}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[0.84rem]">
                      <div>
                        <span className="font-semibold text-[#18120C]">{member.name}</span>
                        {member.role && <span className="ml-2 text-[#6B6356]">— {member.role}</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = staffList.map((m, i) => (i === idx ? { ...m, active: !m.active } : m));
                            setStaffList(updated);
                            saveStaffAndHours(updated);
                          }}
                          className={`rounded-full border px-2.5 py-0.5 text-[0.7rem] font-medium ${
                            member.active !== false
                              ? 'border-[#C7D9CA] bg-[#F2F7F3] text-[#2F5E39]'
                              : 'border-[#DDD8CE] bg-[#F5F4F0] text-[#7A7164]'
                          }`}
                        >
                          {member.active !== false ? 'Active' : 'Hidden'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = staffList.filter((_, i) => i !== idx);
                            setStaffList(updated);
                            saveStaffAndHours(updated);
                          }}
                          className="rounded-lg border border-[#E5CACA] bg-[#FAF2F2] px-2.5 py-0.5 text-[0.72rem] text-[#7D3232]"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  {!staffList.length && (
                    <div className="p-4 text-center text-[0.82rem] text-[#7A7164]">
                      No artists added yet. Customers will see &ldquo;Any Senior Artist&rdquo;.
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[#E5CACA] bg-[#FFFDFB] p-4 space-y-4">
                <div>
                  <div className="text-[0.74rem] font-semibold uppercase tracking-[0.12em] text-[#7D3232]">
                    Emergency Closure &amp; Live Notice Banner
                  </div>
                  <p className="mt-0.5 text-[0.76rem] text-[#6B6356]">
                    Closing dates instantly blocks new online bookings and activates a live marquee headline banner + popup on the customer site.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                    From Date ({formatDateDMY(closeFrom)})
                    <input
                      type="date"
                      min={todayPKT}
                      value={closeFrom}
                      onChange={(e) => { setCloseFrom(e.target.value); if (e.target.value > closeTo) setCloseTo(e.target.value); }}
                      className="mt-1 rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.84rem] text-[#1C1915]"
                    />
                  </label>
                  <label className="flex flex-col text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#7A7164]">
                    To Date ({formatDateDMY(closeTo)})
                    <input
                      type="date"
                      min={closeFrom}
                      value={closeTo}
                      onChange={(e) => setCloseTo(e.target.value)}
                      className="mt-1 rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.84rem] text-[#1C1915]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Urgent studio maintenance & sanitization',
                    'Family emergency — studio temporarily closed',
                    'Power / technical maintenance',
                    'Public holiday / special event closure',
                  ].map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => setCloseReason(tpl)}
                      className={`rounded-full border px-2.5 py-1 text-[0.7rem] font-medium ${closeReason === tpl ? 'border-[#18120C] bg-[#18120C] text-[#F1DDB0]' : 'border-[#DDD8CE] bg-white text-[#4A443B]'}`}
                    >
                      {tpl}
                    </button>
                  ))}
                </div>

                <input
                  value={closeReason}
                  onChange={(e) => setCloseReason(e.target.value)}
                  placeholder="Reason shown in popup & WhatsApp messages..."
                  className="w-full rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.82rem]"
                />
                <input
                  value={closeBanner}
                  onChange={(e) => setCloseBanner(e.target.value)}
                  placeholder="Optional custom top headline banner (auto-generated if blank)"
                  className="w-full rounded-lg border border-[#DDD8CE] bg-white px-3 py-2 text-[0.82rem]"
                />

                <button
                  type="button"
                  onClick={submitClosure}
                  className="rounded-lg bg-[#7D3232] px-4 py-2 text-[0.78rem] font-semibold text-white hover:bg-[#662626]"
                >
                  Close Dates &amp; Publish Live Banner
                </button>

                {closures.length > 0 && (
                  <div className="space-y-2 border-t border-[#EDE9E1] pt-3">
                    <div className="text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-[#7A7164]">
                      Active Closed Dates ({closures.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {closures.map((c) => (
                        <div key={c.date} className="inline-flex items-center gap-2 rounded-lg border border-[#E5CACA] bg-[#FAF2F2] px-3 py-1.5 text-[0.74rem] text-[#7D3232]">
                          <strong>{formatDateDMY(c.date)}</strong>
                          <span className="max-w-[180px] truncate">{c.reason}</span>
                          <button
                            type="button"
                            onClick={() => reopenDate(c.date)}
                            className="rounded bg-white px-2 py-0.5 text-[0.68rem] font-semibold text-[#2F5E39] border border-[#C7D9CA]"
                          >
                            Re-Open
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {affectedBookings.length > 0 && (
                  <div className="space-y-2.5 border-t border-[#EDE9E1] pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-[#7D3232]">
                        Affected Bookings — WhatsApp Send Queue ({affectedBookings.length})
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nums = Array.from(new Set(affectedBookings.map((b) => b.client_phone).filter((p) => p && p !== 'walkin'))).join(', ');
                          navigator.clipboard?.writeText(nums).catch(() => {});
                          flash('Copied all affected phone numbers for WhatsApp Broadcast List.');
                        }}
                        className="rounded-lg border border-[#DDD8CE] bg-white px-3 py-1 text-[0.72rem] font-semibold text-[#18120C]"
                      >
                        Copy All Numbers
                      </button>
                    </div>
                    <div className="space-y-2">
                      {affectedBookings.map((b, i) => (
                        <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#EDE9E1] bg-white p-3 text-[0.78rem]">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-semibold text-[#18120C]">#{i + 1} · {b.token_code}</span>
                              <span className="font-medium">{b.client_name}</span>
                              <span className="text-[#7D3232]">{formatDateDMY(b.booking_date)}</span>
                              {b.is_multi_day_bridal && (
                                <span className="rounded bg-[#18120C] px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase text-[#F1DDB0]">
                                  Bridal / Multi-Day
                                </span>
                              )}
                              {sentWaIds[b.id] && (
                                <span className="rounded-full border border-[#C7D9CA] bg-[#F2F7F3] px-2 py-0.5 text-[0.64rem] font-semibold text-[#2F5E39]">
                                  Sent ✓
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="date"
                              min={todayPKT}
                              value={reschedTargets[b.id] || ''}
                              onChange={(e) => setReschedTargets((prev) => ({ ...prev, [b.id]: e.target.value }))}
                              className="rounded border border-[#DDD8CE] px-2 py-1 text-[0.72rem]"
                            />
                            <button
                              type="button"
                              onClick={() => rescheduleAffectedBooking(b)}
                              className="rounded border border-[#18120C] bg-[#18120C] px-2.5 py-1 text-[0.7rem] font-semibold text-[#F1DDB0]"
                            >
                              Move (Keep Token)
                            </button>
                            <a
                              href={buildClosureWaUrl(b, reschedTargets[b.id])}
                              target="_blank"
                              rel="noreferrer"
                              onClick={() => setSentWaIds((prev) => ({ ...prev, [b.id]: true }))}
                              className="rounded border border-[#C7D9CA] bg-[#F2F7F3] px-2.5 py-1 text-[0.7rem] font-semibold text-[#2F5E39]"
                            >
                              Send WA #{i + 1}
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div>
              <h2 className="mb-4 font-serif text-[1.6rem]">Product Orders (Date-Wise)</h2>
              {sortedOrderDates.length ? sortedOrderDates.map((d) => (
                <div key={d} className="mb-5">
                  <div className="mb-2 flex items-center justify-between rounded-lg bg-[#F5E8CE] px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#6B4E23]">
                    <span>{formatDateDMY(d)}</span>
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

          {tab === 'clients' && <ClientsAdminPanel />}

          {tab === 'settings' && (
            <div className="space-y-6">
              <SubscriptionAdminPanel />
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
