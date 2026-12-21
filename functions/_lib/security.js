import { json } from './helpers.js';

let _tablesReady = false;

export function getClientIP(request) {
  return (
    request?.headers?.get('CF-Connecting-IP') ||
    request?.headers?.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown'
  ).slice(0, 64);
}

export function sanitizeText(val, maxLen = 120) {
  return String(val || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function looksLikeSpam(text) {
  const s = String(text || '').toLowerCase();
  return (
    s.includes('http://') ||
    s.includes('https://') ||
    s.includes('www.') ||
    s.includes('<script') ||
    s.includes('javascript:') ||
    /(.)\1{9,}/.test(s)
  );
}

async function ensureRateTable(env) {
  if (!env?.DB || _tablesReady) return;
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS rate_limits (
        k TEXT PRIMARY KEY,
        cnt INTEGER NOT NULL DEFAULT 1,
        win_start INTEGER NOT NULL,
        meta TEXT DEFAULT ''
      )`
    ).run();
    _tablesReady = true;
  } catch {}
}

/**
 * Lightweight D1 sliding-window rate limiter.
 * Returns null if allowed, or a 429 Response if blocked.
 */
export async function checkRateLimit(env, request, bucket, maxHits = 5, windowSec = 600, extraKey = '') {
  if (!env?.DB) return null;
  await ensureRateTable(env);

  const ip = getClientIP(request);
  const key = `rl:${bucket}:${extraKey || ip}`;
  const nowSec = Math.floor(Date.now() / 1000);

  try {
    // Occasional lightweight prune (~5% of requests) so table stays tiny
    if (Math.random() < 0.05) {
      await env.DB.prepare('DELETE FROM rate_limits WHERE win_start < ?').bind(nowSec - 7200).run();
    }

    const row = await env.DB.prepare('SELECT cnt, win_start FROM rate_limits WHERE k = ? LIMIT 1').bind(key).first();
    if (!row || nowSec - Number(row.win_start) >= windowSec) {
      await env.DB.prepare(
        'INSERT INTO rate_limits (k, cnt, win_start) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET cnt = 1, win_start = excluded.win_start'
      ).bind(key, nowSec).run();
      return null;
    }

    const nextCount = Number(row.cnt) + 1;
    if (nextCount > maxHits) {
      const retryAfter = Math.max(1, windowSec - (nowSec - Number(row.win_start)));
      return json(
        {
          error: `Too many requests. Please wait ${Math.ceil(retryAfter / 60)} minute(s) and try again.`,
          code: 'RATE_LIMITED',
          retry_after_sec: retryAfter,
        },
        429,
        { 'Retry-After': String(retryAfter) }
      );
    }

    await env.DB.prepare('UPDATE rate_limits SET cnt = ? WHERE k = ?').bind(nextCount, key).run();
    return null;
  } catch {
    return null; // Fail open cleanly if D1 hiccups
  }
}

export async function getIdempotentResult(env, idempotencyKey) {
  if (!env?.DB || !idempotencyKey) return null;
  await ensureRateTable(env);
  const key = `idem:${String(idempotencyKey).slice(0, 64)}`;
  try {
    const row = await env.DB.prepare('SELECT meta FROM rate_limits WHERE k = ? LIMIT 1').bind(key).first();
    if (row?.meta) return JSON.parse(row.meta);
  } catch {}
  return null;
}

export async function saveIdempotentResult(env, idempotencyKey, payloadObj) {
  if (!env?.DB || !idempotencyKey) return;
  await ensureRateTable(env);
  const key = `idem:${String(idempotencyKey).slice(0, 64)}`;
  const nowSec = Math.floor(Date.now() / 1000);
  try {
    await env.DB.prepare(
      'INSERT INTO rate_limits (k, cnt, win_start, meta) VALUES (?, 1, ?, ?) ON CONFLICT(k) DO UPDATE SET meta = excluded.meta, win_start = excluded.win_start'
    ).bind(key, nowSec, JSON.stringify(payloadObj).slice(0, 3500)).run();
  } catch {}
}

/**
 * Checks honeypot + minimum human form-fill time.
 * Returns null if human, or a 400 Response if flagged as bot/spam.
 */
export function checkSpamShield(body) {
  if (body?.website_url && String(body.website_url).trim().length > 0) {
    return json({ error: 'Submission blocked by spam protection.', code: 'SPAM_HONEYPOT' }, 400);
  }
  const loadedAt = Number(body?.form_loaded_at || 0);
  if (loadedAt > 0) {
    const elapsedMs = Date.now() - loadedAt;
    if (elapsedMs >= 0 && elapsedMs < 1200) {
      return json({ error: 'Please wait a moment and try submitting again.', code: 'SPAM_SPEED' }, 400);
    }
  }
  return null;
}


export async function clearRateLimit(env, request, bucket, extraKey = '') {
  if (!env?.DB) return;
  await ensureRateTable(env);
  const ip = getClientIP(request);
  const key = `rl:${bucket}:${extraKey || ip}`;
  try {
    await env.DB.prepare('DELETE FROM rate_limits WHERE k = ?').bind(key).run();
  } catch {}
}

export async function getRemainingAttempts(env, request, bucket, maxHits = 5, windowSec = 900, extraKey = '') {
  if (!env?.DB) return maxHits;
  await ensureRateTable(env);
  const ip = getClientIP(request);
  const key = `rl:${bucket}:${extraKey || ip}`;
  const nowSec = Math.floor(Date.now() / 1000);
  try {
    const row = await env.DB.prepare('SELECT cnt, win_start FROM rate_limits WHERE k = ? LIMIT 1').bind(key).first();
    if (!row || nowSec - Number(row.win_start) >= windowSec) return maxHits;
    return Math.max(0, maxHits - Number(row.cnt));
  } catch {
    return maxHits;
  }
}
