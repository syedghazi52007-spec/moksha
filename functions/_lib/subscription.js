// Subscription License Engine with 5-Day Grace Period
// Default: sub_enabled = '0' (Free Testing Mode until owner clicks Start Subscription)

export const DEFAULT_GRACE_DAYS = 5;

export async function getSubscriptionState(env) {
  let map = {};
  if (env?.DB) {
    try {
      const res = await env.DB.prepare(
        "SELECT key, value FROM settings WHERE key IN ('sub_enabled','sub_paid_until','sub_plan_usd','sub_grace_days','require_login_to_book')"
      ).all();
      for (const r of res?.results || []) map[r.key] = String(r.value ?? '');
    } catch {}
  }

  const enabled = map.sub_enabled === '1';
  const planUsd = Number(map.sub_plan_usd || 100) || 100;
  const graceDays = Number(map.sub_grace_days || DEFAULT_GRACE_DAYS) || DEFAULT_GRACE_DAYS;
  const paidUntilStr = map.sub_paid_until || '';
  const requireLogin = map.require_login_to_book === '1';

  if (!enabled) {
    return {
      enabled: false,
      status: 'free',
      plan_usd: planUsd,
      grace_days: graceDays,
      paid_until: paidUntilStr || null,
      days_left: null,
      days_overdue: 0,
      grace_days_left: graceDays,
      bookings_allowed: true,
      require_login_to_book: requireLogin,
    };
  }

  const nowMs = Date.now();
  const paidUntilMs = paidUntilStr ? Date.parse(paidUntilStr) : 0;
  if (!paidUntilMs || Number.isNaN(paidUntilMs)) {
    return {
      enabled: true,
      status: 'expired',
      plan_usd: planUsd,
      grace_days: graceDays,
      paid_until: null,
      days_left: 0,
      days_overdue: graceDays + 1,
      grace_days_left: 0,
      bookings_allowed: false,
      require_login_to_book: requireLogin,
    };
  }

  const diffDays = (paidUntilMs - nowMs) / 86400000;
  if (diffDays >= 0) {
    return {
      enabled: true,
      status: 'active',
      plan_usd: planUsd,
      grace_days: graceDays,
      paid_until: paidUntilStr,
      days_left: Math.ceil(diffDays),
      days_overdue: 0,
      grace_days_left: graceDays,
      bookings_allowed: true,
      require_login_to_book: requireLogin,
    };
  }

  const overdueDays = Math.abs(diffDays);
  if (overdueDays <= graceDays) {
    return {
      enabled: true,
      status: 'grace',
      plan_usd: planUsd,
      grace_days: graceDays,
      paid_until: paidUntilStr,
      days_left: 0,
      days_overdue: Math.ceil(overdueDays),
      grace_days_left: Math.max(0, Math.ceil(graceDays - overdueDays)),
      bookings_allowed: true, // Grace period keeps tokens working for 5 extra days!
      require_login_to_book: requireLogin,
    };
  }

  return {
    enabled: true,
    status: 'expired',
    plan_usd: planUsd,
    grace_days: graceDays,
    paid_until: paidUntilStr,
    days_left: 0,
    days_overdue: Math.ceil(overdueDays),
    grace_days_left: 0,
    bookings_allowed: false,
    require_login_to_book: requireLogin,
  };
}

export async function setSettingValue(env, key, value) {
  await env.DB.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).bind(key, String(value)).run();
}
