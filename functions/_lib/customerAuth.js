// Customer Accounts, PBKDF2 Password Hashing, 6-Digit OTP, Google OAuth & Legacy Linking
// Auto-creates D1 tables safely with zero manual migrations.

export const USER_SESSION_COOKIE = 'moksha_user_session';
let _authTablesReady = false;

export async function ensureCustomerTables(env) {
  if (!env?.DB || _authTablesReady) return;
  try {
    await env.DB.batch([
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        phone TEXT DEFAULT '',
        password_hash TEXT DEFAULT '',
        google_sub TEXT DEFAULT '',
        email_verified INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        last_login_at TEXT DEFAULT (datetime('now'))
      )`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS email_otps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL,
        purpose TEXT NOT NULL,
        otp_hash TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        attempts INTEGER DEFAULT 0,
        used INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL
      )`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS imported_clients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE,
        name TEXT NOT NULL,
        phone TEXT DEFAULT '',
        source TEXT DEFAULT 'csv',
        past_visits INTEGER DEFAULT 0,
        notes TEXT DEFAULT '',
        linked_customer_id INTEGER,
        created_at TEXT DEFAULT (datetime('now'))
      )`),
    ]);
    // Safe optional column on existing bookings table
    try {
      await env.DB.prepare('ALTER TABLE bookings ADD COLUMN customer_email TEXT DEFAULT ""').run();
    } catch {}
    // Safe free-tier performance indexes (prevent full-table scans on D1)
    const idxStmts = [
      'CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(booking_date)',
      'CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status)',
      'CREATE INDEX IF NOT EXISTS idx_bookings_email ON bookings(customer_email)',
      'CREATE INDEX IF NOT EXISTS idx_bookings_token ON bookings(token_code)',
      'CREATE INDEX IF NOT EXISTS idx_bookings_phone ON bookings(client_phone)',
    ];
    for (const sql of idxStmts) {
      try { await env.DB.prepare(sql).run(); } catch {}
    }
    _authTablesReady = true;
  } catch {}
}

function getSigningSecret(env) {
  return String(env?.SESSION_SECRET || env?.ADMIN_PASSWORD || 'moksha-cust-fallback-2026');
}

function bufToHex(buf) {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) arr[i] = parseInt(hex.substr(i * 2, 2), 16);
  return arr;
}

export function safeEqual(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  return diff === 0;
}

export async function sha256Hex(str) {
  const data = new TextEncoder().encode(str);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return bufToHex(hash);
}

export async function hashPassword(password) {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = bufToHex(saltBytes);
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(String(password)),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    key,
    256
  );
  return `pbkdf2$${saltHex}$${bufToHex(bits)}`;
}

export async function verifyPassword(password, storedHash) {
  if (!storedHash || !String(storedHash).startsWith('pbkdf2$')) return false;
  const parts = String(storedHash).split('$');
  if (parts.length !== 3) return false;
  const [, saltHex, expectedHex] = parts;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(String(password)),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: hexToBytes(saltHex), iterations: 100000, hash: 'SHA-256' },
    key,
    256
  );
  return safeEqual(bufToHex(bits), expectedHex);
}

export function generate6DigitOtp() {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

async function hmacSign(payload, env) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(getSigningSecret(env)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return bufToHex(sig);
}

export async function createCustomerSessionCookie(env, customerId, email) {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30; // 30 days
  const payload = btoa(JSON.stringify({ cid: customerId, email, exp })).replace(/=+$/, '');
  const sig = await hmacSign(payload, env);
  return `${USER_SESSION_COOKIE}=${payload}.${sig}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${60 * 60 * 24 * 30}`;
}

export function clearCustomerSessionCookie() {
  return `${USER_SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`;
}

export async function getAuthedCustomer(request, env) {
  if (!env?.DB) return null;
  await ensureCustomerTables(env);
  const cookieHeader = request.headers.get('Cookie') || '';
  const match = cookieHeader.match(new RegExp(`${USER_SESSION_COOKIE}=([^;]+)`));
  if (!match) return null;
  const raw = match[1];
  const dot = raw.lastIndexOf('.');
  if (dot <= 0) return null;
  const payload = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expected = await hmacSign(payload, env);
  if (!safeEqual(sig, expected)) return null;
  try {
    const padded = payload.replace(/-/g, '+').replace(/_/g, '/');
    const obj = JSON.parse(atob(padded));
    if (!obj?.cid || Number(obj.exp) < Math.floor(Date.now() / 1000)) return null;
    const row = await env.DB.prepare(
      'SELECT id, email, name, phone, email_verified, created_at, last_login_at FROM customers WHERE id = ? LIMIT 1'
    ).bind(Number(obj.cid)).first();
    return row || null;
  } catch {
    return null;
  }
}

export async function verifyOtpRecord(env, email, purpose, otpInput) {
  await ensureCustomerTables(env);
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanOtp = String(otpInput || '').trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    return { ok: false, error: 'Please enter a valid 6-digit OTP code.' };
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    'SELECT * FROM email_otps WHERE email = ? AND purpose = ? AND used = 0 ORDER BY id DESC LIMIT 1'
  ).bind(cleanEmail, purpose).first();

  if (!row) {
    return { ok: false, error: 'No active OTP found. Please request a new code.' };
  }
  if (nowSec > Number(row.expires_at)) {
    await env.DB.prepare('UPDATE email_otps SET used = 1 WHERE id = ?').bind(row.id).run();
    return { ok: false, error: 'OTP has expired. Please request a new code.' };
  }
  if (Number(row.attempts) >= 5) {
    await env.DB.prepare('UPDATE email_otps SET used = 1 WHERE id = ?').bind(row.id).run();
    return { ok: false, error: 'Too many wrong OTP attempts. Please request a new code.' };
  }

  const candidateHash = await sha256Hex(`${cleanEmail}:${purpose}:${cleanOtp}`);
  if (!safeEqual(candidateHash, row.otp_hash)) {
    await env.DB.prepare('UPDATE email_otps SET attempts = attempts + 1 WHERE id = ?').bind(row.id).run();
    return { ok: false, error: 'Incorrect OTP code. Please check your email and try again.' };
  }

  await env.DB.prepare('UPDATE email_otps SET used = 1 WHERE id = ?').bind(row.id).run();
  return { ok: true };
}

export async function linkLegacyRecordsByEmail(env, customerId, email) {
  if (!env?.DB || !customerId || !email) return;
  const cleanEmail = String(email).trim().toLowerCase();
  try {
    await env.DB.prepare(
      'UPDATE imported_clients SET linked_customer_id = ? WHERE LOWER(email) = ? AND (linked_customer_id IS NULL OR linked_customer_id = 0)'
    ).bind(customerId, cleanEmail).run();
  } catch {}
}
