import { isAuthed, json, logSecurityEvent } from '../../_lib/helpers.js';
import { getMailConfig, sendEmailSmart } from '../../_lib/mailer.js';
import { getSubscriptionState, setSettingValue } from '../../_lib/subscription.js';

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const subscription = await getSubscriptionState(env);
  const mailCfg = await getMailConfig(env);
  let importedCount = 0;
  let customerCount = 0;
  try {
    const ic = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM imported_clients').first();
    importedCount = Number(ic?.cnt || 0);
  } catch {}
  try {
    const cc = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM customers').first();
    customerCount = Number(cc?.cnt || 0);
  } catch {}
  return json({
    subscription,
    mail: {
      brevo_configured: Boolean(mailCfg.brevoKey),
      resend_configured: Boolean(mailCfg.resendKey),
      from_email: mailCfg.fromEmail,
      from_name: mailCfg.fromName,
    },
    stats: { imported_clients: importedCount, registered_customers: customerCount },
  });
}

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '').trim();
    const now = Date.now();

    if (action === 'free_mode') {
      await setSettingValue(env, 'sub_enabled', '0');
      await logSecurityEvent(env, 'SUB_FREE', 'Subscription switched to Free Testing Mode', request);
    } else if (action === 'activate_30d') {
      const paidUntil = new Date(now + 30 * 86400000).toISOString();
      await setSettingValue(env, 'sub_enabled', '1');
      await setSettingValue(env, 'sub_paid_until', paidUntil);
      await logSecurityEvent(env, 'SUB_ACTIVE', `30-day subscription activated until ${paidUntil}`, request);
    } else if (action === 'test_grace') {
      const overdue = new Date(now - 2 * 86400000).toISOString(); // 2 days past due -> inside 5-day grace!
      await setSettingValue(env, 'sub_enabled', '1');
      await setSettingValue(env, 'sub_paid_until', overdue);
      await logSecurityEvent(env, 'SUB_GRACE', 'Simulated Day-2 of 5-day grace period', request);
    } else if (action === 'test_expired') {
      const expired = new Date(now - 7 * 86400000).toISOString(); // 7 days past due -> past grace -> expired!
      await setSettingValue(env, 'sub_enabled', '1');
      await setSettingValue(env, 'sub_paid_until', expired);
      await logSecurityEvent(env, 'SUB_EXPIRED', 'Simulated expired subscription (>5 days past due)', request);
    } else if (action === 'toggle_require_login') {
      const val = body.require_login ? '1' : '0';
      await setSettingValue(env, 'require_login_to_book', val);
      await logSecurityEvent(env, 'LOGIN_GATE', `require_login_to_book set to ${val}`, request);
    } else if (action === 'save_mail_settings') {
      if (typeof body.brevo_api_key === 'string' && body.brevo_api_key.trim()) {
        await setSettingValue(env, 'brevo_api_key', body.brevo_api_key.trim());
      }
      if (typeof body.resend_api_key === 'string' && body.resend_api_key.trim()) {
        await setSettingValue(env, 'resend_api_key', body.resend_api_key.trim());
      }
      if (typeof body.mail_from_email === 'string' && body.mail_from_email.trim()) {
        await setSettingValue(env, 'mail_from_email', body.mail_from_email.trim());
      }
      if (typeof body.mail_from_name === 'string' && body.mail_from_name.trim()) {
        await setSettingValue(env, 'mail_from_name', body.mail_from_name.trim());
      }
    } else if (action === 'send_test_email') {
      const to = String(body.to || '').trim();
      const res = await sendEmailSmart(env, {
        to,
        subject: 'Moksha Email Failover Test — Working!',
        html: '<p>Your dual-provider email engine (Brevo &rarr; Resend) is working properly!</p>',
        text: 'Your dual-provider email engine (Brevo -> Resend) is working properly!',
      });
      return json(res, res.ok ? 200 : 400);
    } else {
      return json({ error: 'Unknown action.' }, 400);
    }

    const subscription = await getSubscriptionState(env);
    return json({ ok: true, subscription });
  } catch {
    return json({ error: 'Subscription action failed.' }, 500);
  }
}
