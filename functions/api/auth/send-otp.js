import { json } from '../../_lib/helpers.js';
import { checkRateLimit, sanitizeText } from '../../_lib/security.js';
import { ensureCustomerTables, generate6DigitOtp, sha256Hex } from '../../_lib/customerAuth.js';
import { buildOtpEmailHtml, sendEmailSmart } from '../../_lib/mailer.js';

export async function onRequestPost({ request, env }) {
  try {
    const limited = await checkRateLimit(env, request, 'send_otp', 8, 600);
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const email = sanitizeText(body.email, 160).toLowerCase();
    const purpose = body.purpose === 'reset_password' ? 'reset_password' : 'verify_signup';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: 'Please enter a valid email address.' }, 400);
    }

    await ensureCustomerTables(env);
    const existing = await env.DB.prepare('SELECT id FROM customers WHERE LOWER(email) = ? LIMIT 1').bind(email).first();

    if (purpose === 'verify_signup' && existing) {
      return json({ error: 'An account with this email already exists. Please sign in or reset your password.' }, 409);
    }
    if (purpose === 'reset_password' && !existing) {
      // Do not leak account existence harshly — return polite generic response
      return json({ ok: true, message: 'If an account exists for this email, a 6-digit OTP has been sent.' });
    }

    // 60-second resend cooldown per email
    const nowSec = Math.floor(Date.now() / 1000);
    const recent = await env.DB.prepare(
      'SELECT created_at FROM email_otps WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1'
    ).bind(email, purpose).first();
    if (recent && nowSec - Number(recent.created_at) < 60) {
      const waitSec = 60 - (nowSec - Number(recent.created_at));
      return json({ error: `Please wait ${waitSec}s before requesting another OTP.` }, 429);
    }

    const otp = generate6DigitOtp();
    const otpHash = await sha256Hex(`${email}:${purpose}:${otp}`);

    // Invalidate any previous unused OTP for same email & purpose
    await env.DB.prepare('UPDATE email_otps SET used = 1 WHERE email = ? AND purpose = ? AND used = 0')
      .bind(email, purpose).run();

    await env.DB.prepare(
      'INSERT INTO email_otps (email, purpose, otp_hash, expires_at, attempts, used, created_at) VALUES (?, ?, ?, ?, 0, 0, ?)'
    ).bind(email, purpose, otpHash, nowSec + 600, nowSec).run();

    const subject = purpose === 'reset_password'
      ? 'Your Password Reset Code — Moksha by Adeela'
      : 'Your Email Verification Code — Moksha by Adeela';

    const sent = await sendEmailSmart(env, {
      to: email,
      subject,
      html: buildOtpEmailHtml({ otp, purpose }),
      text: `Your 6-digit verification code is: ${otp} (valid for 10 minutes).`,
    });

    if (!sent.ok) {
      return json({ error: sent.error, unconfigured: Boolean(sent.unconfigured) }, sent.unconfigured ? 503 : 502);
    }

    return json({ ok: true, provider: sent.provider, message: '6-digit verification code sent to your email.' });
  } catch {
    return json({ error: 'Could not send OTP right now. Please try again.' }, 500);
  }
}
