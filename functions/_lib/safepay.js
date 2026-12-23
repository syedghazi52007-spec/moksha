// Safepay Checkout & HMAC Webhook Helper (Sandbox + Production)
// Zero manual D1 migrations — safely adds optional payment columns & replay table.

let _payReady = false;

export function getSafepayBase(env) {
  const mode = String(env?.SAFEPAY_ENV || 'sandbox').trim().toLowerCase();
  return mode === 'production' || mode === 'live'
    ? 'https://api.getsafepay.com'
    : 'https://sandbox.api.getsafepay.com';
}

export function getSafepayMode(env) {
  const mode = String(env?.SAFEPAY_ENV || 'sandbox').trim().toLowerCase();
  return mode === 'production' || mode === 'live' ? 'production' : 'sandbox';
}

export async function ensurePaymentTables(env) {
  if (!env?.DB || _payReady) return;
  const alters = [
    "ALTER TABLE bookings ADD COLUMN payment_status TEXT DEFAULT 'unpaid'",
    'ALTER TABLE bookings ADD COLUMN paid_amount INTEGER DEFAULT 0',
    "ALTER TABLE bookings ADD COLUMN payment_method TEXT DEFAULT 'counter'",
    "ALTER TABLE bookings ADD COLUMN gateway_txn_id TEXT DEFAULT ''",
    "ALTER TABLE bookings ADD COLUMN safepay_tracker TEXT DEFAULT ''",
    "ALTER TABLE bookings ADD COLUMN paid_at TEXT DEFAULT ''",
  ];
  for (const sql of alters) {
    try { await env.DB.prepare(sql).run(); } catch {}
  }
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS webhook_events (
        event_id TEXT PRIMARY KEY,
        provider TEXT NOT NULL DEFAULT 'safepay',
        created_at TEXT DEFAULT (datetime('now'))
      )`
    ).run();
    await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_bookings_tracker ON bookings(safepay_tracker)').run();
  } catch {}
  _payReady = true;
}

function bufToHex(buf) {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqualStr(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (sa.length !== sb.length) return false;
  let out = 0;
  for (let i = 0; i < sa.length; i++) {
    out |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return out === 0;
}

/**
 * Verifies Safepay HMAC-SHA256 webhook signature over raw body bytes.
 * Supports both "<timestamp>.<rawBody>" (Raast/v1 style) and plain "<rawBody>".
 */
export async function verifySafepaySignature({ rawBody, signatureHeader, timestampHeader, secret }) {
  const sigRaw = String(signatureHeader || '').trim();
  const sec = String(secret || '').trim();
  if (!sigRaw || !sec) return false;

  const providedHex = sigRaw.toLowerCase().startsWith('sha256=')
    ? sigRaw.slice(7).trim().toLowerCase()
    : sigRaw.toLowerCase();

  // Check optional RFC 3339 timestamp freshness (5-minute replay window)
  if (timestampHeader) {
    const tsMs = Date.parse(String(timestampHeader));
    if (!Number.isNaN(tsMs) && Math.abs(Date.now() - tsMs) > 5 * 60 * 1000) {
      return false;
    }
  }

  const encoder = new TextEncoder();
  const keyBytes = encoder.encode(sec);
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const candidates = [];
  if (timestampHeader) {
    candidates.push(`${timestampHeader}.${rawBody}`);
  }
  candidates.push(rawBody);

  for (const payload of candidates) {
    const mac = await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(payload));
    const expectedHex = bufToHex(mac);
    if (timingSafeEqualStr(providedHex, expectedHex)) return true;
  }

  // Also support base64-encoded webhook secret if Safepay returns one
  try {
    const bin = atob(sec);
    const decoded = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) decoded[i] = bin.charCodeAt(i);
    const b64Key = await crypto.subtle.importKey(
      'raw',
      decoded,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    for (const payload of candidates) {
      const mac = await crypto.subtle.sign('HMAC', b64Key, encoder.encode(payload));
      const expectedHex = bufToHex(mac);
      if (timingSafeEqualStr(providedHex, expectedHex)) return true;
    }
  } catch {}

  return false;
}
