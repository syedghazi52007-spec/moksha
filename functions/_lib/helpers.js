export const SESSION_COOKIE = 'moksha_control_session';
export const WHATSAPP = '923046996103';

export const SEED_SERVICES = [
  { id: 1, category: 'Hair', name: 'Signature Blowdry & Styling', description: 'Volume blowout or soft waves tailored to face framing.', price_pkr: 2800, duration_min: 50, image_url: '/assets/hair_styling.jpg', active: 1, sort_order: 1 },
  { id: 2, category: 'Hair', name: 'Keratin Smoothing Treatment', description: 'Frizz-control gloss therapy with heat-seal finish.', price_pkr: 18500, duration_min: 150, image_url: '/assets/hair_styling.jpg', active: 1, sort_order: 2 },
  { id: 3, category: 'Hair', name: 'Precision Haircut & Layers', description: 'Custom cut with scalp cleanse and finish.', price_pkr: 3200, duration_min: 60, image_url: '/assets/hair_styling.jpg', active: 1, sort_order: 3 },
  { id: 4, category: 'Makeup', name: 'Signature Bridal Makeup', description: 'Full HD luminous bridal glam, lashes, and dupatta drape.', price_pkr: 38000, duration_min: 150, image_url: '/assets/bridal_makeup.jpg', active: 1, sort_order: 1 },
  { id: 5, category: 'Makeup', name: 'Soft Party Glam', description: 'Skin-focused evening look with neutral or bronze eyes.', price_pkr: 7500, duration_min: 75, image_url: '/assets/bridal_makeup.jpg', active: 1, sort_order: 2 },
  { id: 6, category: 'Makeup', name: 'Nikkah / Engagement Look', description: 'Dewy soft-focus artistry with subtle pearl accents.', price_pkr: 18000, duration_min: 110, image_url: '/assets/bridal_makeup.jpg', active: 1, sort_order: 3 },
  { id: 7, category: 'Aesthetics', name: 'Hydra Glow Facial', description: 'Deep cleanse, enzymatic polish, and cooling serum mask.', price_pkr: 6500, duration_min: 60, image_url: '/assets/aesthetics_room.jpg', active: 1, sort_order: 1 },
  { id: 8, category: 'Aesthetics', name: 'Gold Radiance Therapy', description: 'Brightening infusion for pre-event luminous skin.', price_pkr: 8500, duration_min: 75, image_url: '/assets/aesthetics_room.jpg', active: 1, sort_order: 2 },
  { id: 9, category: 'Nails', name: 'Luxury Spa Manicure & Pedicure', description: 'Exfoliation, hydration massage, and neutral polish.', price_pkr: 4200, duration_min: 75, image_url: '/assets/nails_spa.jpg', active: 1, sort_order: 1 },
  { id: 10, category: 'Nails', name: 'Minimalist Gel Nail Art', description: 'Long-wear gel finish with subtle champagne detailing.', price_pkr: 3800, duration_min: 60, image_url: '/assets/nails_spa.jpg', active: 1, sort_order: 2 },
  { id: 11, category: 'Mehendi', name: 'Bridal Mehendi Art', description: 'Fine-line intricate organic henna for hands and arms.', price_pkr: 12000, duration_min: 120, image_url: '/assets/mehendi_art.jpg', active: 1, sort_order: 1 },
  { id: 12, category: 'Mehendi', name: 'Party Minimalist Henna', description: 'Modern delicate wrist and finger motifs.', price_pkr: 2500, duration_min: 35, image_url: '/assets/mehendi_art.jpg', active: 1, sort_order: 2 },
];

export const SEED_PRODUCTS = [
  { id: 1, category: 'Hair', name: 'Silk Repair Argan Elixir', size_label: '50 ml', price_pkr: 3400, in_stock: 1, image_url: '/assets/beauty_products.jpg', active: 1, sort_order: 1 },
  { id: 2, category: 'Skin', name: 'Champagne Glow Serum', size_label: '30 ml', price_pkr: 4200, in_stock: 1, image_url: '/assets/aesthetics_room.jpg', active: 1, sort_order: 2 },
  { id: 3, category: 'Hair', name: 'Keratin Gloss Hair Mask', size_label: '200 ml', price_pkr: 3900, in_stock: 1, image_url: '/assets/hair_styling.jpg', active: 1, sort_order: 3 },
  { id: 4, category: 'Makeup', name: 'Velvet Dew Setting Mist', size_label: '100 ml', price_pkr: 2600, in_stock: 1, image_url: '/assets/bridal_makeup.jpg', active: 1, sort_order: 4 },
  { id: 5, category: 'Nails', name: 'Botanical Cuticle Oil', size_label: '15 ml', price_pkr: 1450, in_stock: 1, image_url: '/assets/nails_spa.jpg', active: 1, sort_order: 5 },
];

export const SEED_PACKAGES = [
  { id: 1, name: 'Royal Bridal 3-Day', days_count: 3, min_lead_days: 14, base_price_pkr: 62000, summary: 'Day 1 Mehendi & Glow · Day 2 Nikkah/Barat Bridal · Day 3 Walima Soft Glam', image_url: '/assets/bridal_makeup.jpg', active: 1, included_service_ids: [11, 7, 4, 6] },
  { id: 2, name: 'Nikkah & Glow Duo', days_count: 2, min_lead_days: 7, base_price_pkr: 29500, summary: 'Day 1 Hydra Facial & Nails · Day 2 Nikkah Soft-Focus Makeup & Hair', image_url: '/assets/aesthetics_room.jpg', active: 1, included_service_ids: [7, 9, 6, 1] },
  { id: 3, name: 'Party Luxe Edit', days_count: 1, min_lead_days: 1, base_price_pkr: 11500, summary: 'Soft Party Glam + Signature Blowdry + Express Nail Polish', image_url: '/assets/hair_styling.jpg', active: 1, included_service_ids: [5, 1, 10] },
];

export const SEED_BOOKINGS = [
  { id: 1, token_code: 'MK-20261221-001', client_phone: '923001112233', client_name: 'Maha Tariq', source: 'online', booking_date: '2026-12-21', preferred_artist: 'Adeela (Lead)', status: 'in_chair', assigned_window_start: '11:30', assigned_window_end: '13:00', total_duration_min: 75, subtotal_pkr: 7500, discount_pkr: 0, total_pkr: 7500, notes: 'Soft Party Glam' },
  { id: 2, token_code: 'MK-20261221-002', client_phone: '923004445566', client_name: 'Zara Ahmed', source: 'online', booking_date: '2026-12-21', preferred_artist: 'Sana (Hair & Keratin)', status: 'confirmed', assigned_window_start: '14:30', assigned_window_end: '16:00', total_duration_min: 110, subtotal_pkr: 18000, discount_pkr: 0, total_pkr: 18000, notes: 'Nikkah / Engagement Look' },
];

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  });
}

export function formatPKR(n) {
  return 'PKR ' + Math.round(n).toLocaleString('en-PK');
}

export function isTuesdayPKT(dateStr) {
  return new Date(`${dateStr}T12:00:00+05:00`).getDay() === 2;
}

export function getTodayPKT() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });
}

export function normalizePKPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0')) return '92' + digits.slice(1);
  return digits;
}

export function waLink(msg, phone = WHATSAPP) {
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}

function timingSafeEqualStr(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  if (strA.length !== strB.length) return false;
  let diff = 0;
  for (let i = 0; i < strA.length; i++) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

async function hmacSign(payload, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function getAdminSecret(env) {
  return env?.ADMIN_PASSWORD || '2026';
}

export async function createSessionCookie(env) {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7;
  const payload = `admin.${exp}`;
  const sig = await hmacSign(payload, env?.SESSION_SECRET || getAdminSecret(env));
  const token = `${payload}.${sig}`;
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=604800`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`;
}

export async function isAuthed(request, env) {
  const cookieHeader = request.headers.get('Cookie') || '';
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  if (!match) return false;
  const parts = match[1].split('.');
  if (parts.length !== 3 || parts[0] !== 'admin') return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expected = await hmacSign(`${parts[0]}.${parts[1]}`, env?.SESSION_SECRET || getAdminSecret(env));
  return timingSafeEqualStr(parts[2], expected);
}

export function fallbackServiceImg(category) {
  switch (category) {
    case 'Hair': return '/assets/hair_styling.jpg';
    case 'Makeup': return '/assets/bridal_makeup.jpg';
    case 'Aesthetics': return '/assets/aesthetics_room.jpg';
    case 'Nails': return '/assets/nails_spa.jpg';
    case 'Mehendi': return '/assets/mehendi_art.jpg';
    default: return '/assets/salon_interior.jpg';
  }
}

export async function getAdminPasswordFromDB(env) {
  if (env?.DB) {
    try {
      const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'admin_password_override'").first();
      if (row?.value) return String(row.value).trim();
    } catch {}
  }
  return getAdminSecret(env);
}

export async function ensureExtraTables(env) {
  if (!env?.DB) return;
  try {
    await env.DB.batch([
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kind TEXT NOT NULL CHECK (kind IN ('service','product')),
        name TEXT NOT NULL,
        sort_order INTEGER DEFAULT 0,
        UNIQUE(kind, name)
      )`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_code TEXT UNIQUE NOT NULL,
        customer_name TEXT NOT NULL,
        customer_phone TEXT NOT NULL,
        customer_address TEXT DEFAULT '',
        items_json TEXT NOT NULL,
        total_pkr INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT DEFAULT (datetime('now'))
      )`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS gallery (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT DEFAULT 'Moksha Look',
        tag TEXT DEFAULT 'Bridal',
        image_url TEXT NOT NULL,
        sort_order INTEGER DEFAULT 0,
        active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now'))
      )`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS security_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        action TEXT NOT NULL,
        detail TEXT DEFAULT '',
        ip TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now'))
      )`),
    ]);
  } catch {}
}

export async function logSecurityEvent(env, action, detail = '', request = null) {
  if (!env?.DB) return;
  try {
    await ensureExtraTables(env);
    const ip = request ? (request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || '') : '';
    await env.DB.prepare('INSERT INTO security_logs (action, detail, ip) VALUES (?, ?, ?)')
      .bind(String(action), String(detail).slice(0, 300), String(ip).slice(0, 64))
      .run();
  } catch {}
}

export const DEFAULT_SERVICE_CATEGORIES = ['Hair', 'Makeup', 'Aesthetics', 'Nails', 'Mehendi'];
export const DEFAULT_PRODUCT_CATEGORIES = ['Hair', 'Skin', 'Makeup', 'Nails'];

export function formatDateDMY(dateStr) {
  const s = String(dateStr || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return s;
}

export async function bumpDataVersion(env) {
  if (!env?.DB) return;
  try {
    await env.DB.prepare(
      "INSERT INTO settings (key, value, updated_at) VALUES ('data_version', ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')"
    ).bind(String(Date.now())).run();
  } catch {}
}
