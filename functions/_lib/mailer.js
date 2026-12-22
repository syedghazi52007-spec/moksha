// Dual-Provider Smart Email Failover Engine: Brevo (300/day free) -> Resend (100/day free)
// Combined capacity: ~400 emails/day (~12,000 emails/month) at $0/month.

export async function getMailConfig(env) {
  let db = {};
  if (env?.DB) {
    try {
      const res = await env.DB.prepare(
        "SELECT key, value FROM settings WHERE key IN ('brevo_api_key','resend_api_key','mail_from_email','mail_from_name')"
      ).all();
      for (const r of res?.results || []) db[r.key] = String(r.value || '').trim();
    } catch {}
  }
  return {
    brevoKey: String(env?.BREVO_API_KEY || db.brevo_api_key || '').trim(),
    resendKey: String(env?.RESEND_API_KEY || db.resend_api_key || '').trim(),
    fromEmail: String(env?.MAIL_FROM_EMAIL || db.mail_from_email || 'noreply@mokshabyadeela.com').trim(),
    fromName: String(env?.MAIL_FROM_NAME || db.mail_from_name || 'Moksha by Adeela').trim(),
  };
}

export async function sendEmailSmart(env, { to, subject, html, text }) {
  const cfg = await getMailConfig(env);
  const cleanTo = String(to || '').trim().toLowerCase();
  if (!cleanTo || !cleanTo.includes('@')) {
    return { ok: false, error: 'Invalid recipient email.' };
  }

  // 1) Try Brevo first (300/day free)
  if (cfg.brevoKey) {
    try {
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': cfg.brevoKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: cfg.fromName, email: cfg.fromEmail },
          to: [{ email: cleanTo }],
          subject,
          htmlContent: html,
          textContent: text,
        }),
      });
      if (r.ok) {
        return { ok: true, provider: 'brevo' };
      }
      // If Brevo returns 429/limit/error, fall through cleanly to Resend
    } catch {}
  }

  // 2) Failover to Resend (100/day, 3,000/mo free)
  if (cfg.resendKey) {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `${cfg.fromName} <${cfg.fromEmail}>`,
          to: [cleanTo],
          subject,
          html,
          text,
        }),
      });
      if (r.ok) {
        return { ok: true, provider: 'resend' };
      }
    } catch {}
  }

  // 3) Neither key configured or both failed
  if (!cfg.brevoKey && !cfg.resendKey) {
    return {
      ok: false,
      unconfigured: true,
      error: 'Email provider not configured yet. Add BREVO_API_KEY and/or RESEND_API_KEY in Cloudflare Env Vars or /control.',
    };
  }
  return { ok: false, error: 'Email providers temporarily unavailable or daily quota reached. Please try again later.' };
}

export function buildOtpEmailHtml({ otp, purpose, brandName = 'Moksha by Adeela' }) {
  const isReset = purpose === 'reset_password';
  const heading = isReset ? 'Reset Your Password' : 'Verify Your Email Address';
  const subtitle = isReset
    ? 'Use the 6-digit verification code below to set a new password.'
    : 'Use the 6-digit verification code below to complete your account signup.';
  return `<!doctype html><html><body style="font-family:Arial,sans-serif;background:#FAF5EB;padding:24px;color:#18120C;">
  <div style="max-width:460px;margin:0 auto;background:#FFFFFF;border:1px solid #DFC58F;border-radius:16px;padding:28px;text-align:center;">
    <div style="font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#8D6B33;margin-bottom:8px;">${brandName}</div>
    <h2 style="margin:0 0 10px;font-size:22px;color:#18120C;">${heading}</h2>
    <p style="margin:0 0 22px;font-size:14px;color:#5B4A38;line-height:1.5;">${subtitle}</p>
    <div style="display:inline-block;letter-spacing:8px;font-size:32px;font-weight:bold;background:#18120C;color:#EBD39A;padding:14px 26px;border-radius:12px;">${otp}</div>
    <p style="margin:22px 0 0;font-size:12px;color:#7A6652;">This code expires in <strong>10 minutes</strong>. If you did not request this, you can safely ignore this email.</p>
  </div>
</body></html>`;
}
