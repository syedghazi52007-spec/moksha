'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatDateDMY } from '@/lib/format';

interface SubState {
  enabled: boolean;
  status: 'free' | 'active' | 'grace' | 'expired';
  plan_usd: number;
  grace_days: number;
  paid_until: string | null;
  days_left: number | null;
  days_overdue: number;
  grace_days_left: number;
  bookings_allowed: boolean;
  require_login_to_book: boolean;
}

export default function SubscriptionAdminPanel() {
  const [sub, setSub] = useState<SubState | null>(null);
  const [mailStatus, setMailStatus] = useState<{ brevo_configured: boolean; resend_configured: boolean; from_email: string; from_name: string } | null>(null);
  const [stats, setStats] = useState<{ imported_clients: number; registered_customers: number }>({ imported_clients: 0, registered_customers: 0 });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const [brevoKey, setBrevoKey] = useState('');
  const [resendKey, setResendKey] = useState('');
  const [fromEmail, setFromEmail] = useState('');
  const [fromName, setFromName] = useState('Moksha by Adeela');
  const [testEmail, setTestEmail] = useState('');

  const [csvText, setCsvText] = useState('');
  const [csvSource, setCsvSource] = useState('booker');

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/control/subscription', { cache: 'no-store' });
      const d = await r.json();
      if (d?.subscription) setSub(d.subscription);
      if (d?.mail) {
        setMailStatus(d.mail);
        setFromEmail((prev) => prev || d.mail.from_email || '');
        setFromName((prev) => prev || d.mail.from_name || 'Moksha by Adeela');
      }
      if (d?.stats) setStats(d.stats);
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  async function runAction(payload: Record<string, unknown>, okLabel: string) {
    setBusy(true);
    setNotice('');
    try {
      const r = await fetch('/api/control/subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setNotice(`Error: ${d?.error || 'Action failed.'}`);
        return;
      }
      setNotice(okLabel);
      await load();
    } catch {
      setNotice('Network error.');
    } finally {
      setBusy(false);
    }
  }

  async function importCsv() {
    if (!csvText.trim()) {
      setNotice('Please upload or paste a CSV file first.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const r = await fetch('/api/control/import-clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csv: csvText, source: csvSource }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setNotice(`Import error: ${d?.error || 'Failed.'}`);
        return;
      }
      setNotice(`Imported ${d.imported} client(s) successfully (${d.skipped || 0} skipped).`);
      setCsvText('');
      await load();
    } catch {
      setNotice('Network error during CSV import.');
    } finally {
      setBusy(false);
    }
  }

  const badgeClass =
    sub?.status === 'active'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
      : sub?.status === 'grace'
        ? 'bg-amber-100 text-amber-800 border-amber-300'
        : sub?.status === 'expired'
          ? 'bg-red-100 text-red-800 border-red-300'
          : 'bg-slate-100 text-slate-800 border-slate-300';

  return (
    <div className="mb-6 space-y-5">
      {notice && (
        <div className="rounded-xl border border-[#CFA660]/40 bg-[#FFFBF4] px-4 py-2.5 text-sm text-[#18120C]">
          {notice}
        </div>
      )}

      {/* 1. $100/mo Subscription & 5-Day Grace Period Control */}
      <div className="rounded-2xl border border-[#18120C]/12 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl text-[#18120C]">Subscription Engine ($100/mo + 5-Day Grace)</h3>
            <p className="text-xs text-slate-600">
              Test every scenario before connecting Lemon Squeezy / Paddle webhook.
            </p>
          </div>
          {sub && (
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${badgeClass}`}>
              {sub.status === 'free'
                ? 'Free Testing Mode'
                : sub.status === 'active'
                  ? `Active (${sub.days_left}d left)`
                  : sub.status === 'grace'
                    ? `Grace Period (${sub.grace_days_left}d left)`
                    : 'Expired (Bookings Paused)'}
            </span>
          )}
        </div>

        {sub?.status === 'grace' && (
          <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
            Renewal reminder: Subscription is {sub.days_overdue} day(s) past due. Bookings remain active for {sub.grace_days_left} more grace day(s).
          </div>
        )}
        {sub?.paid_until && (
          <p className="mt-2 text-xs text-slate-500">
            Paid Until: <strong>{formatDateDMY(sub.paid_until.slice(0, 10))}</strong> · Registered Customers: <strong>{stats.registered_customers}</strong> · Imported Clients: <strong>{stats.imported_clients}</strong>
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction({ action: 'activate_30d' }, '30-day active subscription started!')}
            className="rounded-lg bg-[#18120C] px-3.5 py-2 text-xs font-semibold text-[#EBD39A] hover:opacity-90 disabled:opacity-50"
          >
            Start 30-Day Subscription
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction({ action: 'test_grace' }, 'Simulated Day-2 of 5-day grace period (bookings still allowed).')}
            className="rounded-lg border border-amber-400 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 disabled:opacity-50"
          >
            Test 5-Day Grace
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction({ action: 'test_expired' }, 'Simulated expired state (>5 days overdue — new online bookings paused).')}
            className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-800 disabled:opacity-50"
          >
            Test Expired Lock
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction({ action: 'free_mode' }, 'Switched back to Free Testing Mode.')}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50"
          >
            Free Testing Mode
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div>
            <div className="text-sm font-semibold text-[#18120C]">Require Customer Login Before Token</div>
            <div className="text-xs text-slate-500">When ON, customers must verify email OTP or Google Sign-In before booking.</div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction({ action: 'toggle_require_login', require_login: !sub?.require_login_to_book }, `Login gate turned ${!sub?.require_login_to_book ? 'ON' : 'OFF'}.`)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              sub?.require_login_to_book ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-800'
            }`}
          >
            {sub?.require_login_to_book ? 'ON (Login Required)' : 'OFF (Guest Allowed)'}
          </button>
        </div>
      </div>

      {/* 2. Dual Email Failover (Brevo -> Resend) */}
      <div className="rounded-2xl border border-[#18120C]/12 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-xl text-[#18120C]">Dual Email OTP Engine (Brevo → Resend)</h3>
            <p className="text-xs text-slate-600">
              Brevo (300/day free) fails over automatically to Resend (100/day, 3,000/mo free) = ~12,000 free emails/mo.
            </p>
          </div>
          <div className="flex gap-2 text-[0.7rem] font-semibold">
            <span className={`rounded-full px-2.5 py-1 ${mailStatus?.brevo_configured ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
              Brevo: {mailStatus?.brevo_configured ? 'Connected' : 'Not Set'}
            </span>
            <span className={`rounded-full px-2.5 py-1 ${mailStatus?.resend_configured ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
              Resend: {mailStatus?.resend_configured ? 'Connected' : 'Not Set'}
            </span>
          </div>
        </div>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <input type="password" value={brevoKey} onChange={(e) => setBrevoKey(e.target.value)} placeholder="Brevo API Key (xkeysib-...)" className="rounded-lg border px-3 py-2 text-xs" />
          <input type="password" value={resendKey} onChange={(e) => setResendKey(e.target.value)} placeholder="Resend API Key (re_...)" className="rounded-lg border px-3 py-2 text-xs" />
          <input value={fromEmail} onChange={(e) => setFromEmail(e.target.value)} placeholder="Sender Email (verified in Brevo/Resend)" className="rounded-lg border px-3 py-2 text-xs" />
          <input value={fromName} onChange={(e) => setFromName(e.target.value)} placeholder="Sender Name" className="rounded-lg border px-3 py-2 text-xs" />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction({ action: 'save_mail_settings', brevo_api_key: brevoKey, resend_api_key: resendKey, mail_from_email: fromEmail, mail_from_name: fromName }, 'Email provider keys saved!')}
            className="rounded-lg bg-[#18120C] px-3.5 py-2 text-xs font-semibold text-[#EBD39A]"
          >
            Save Email Keys
          </button>
          <input value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="Send test email to..." className="flex-1 min-w-[180px] rounded-lg border px-3 py-2 text-xs" />
          <button
            type="button"
            disabled={busy || !testEmail.includes('@')}
            onClick={() => runAction({ action: 'send_test_email', to: testEmail }, `Test email sent to ${testEmail}!`)}
            className="rounded-lg border border-[#18120C]/25 px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
          >
            Send Test Email
          </button>
        </div>
      </div>

      {/* 3. 1-Click CSV Client Importer */}
      <div className="rounded-2xl border border-[#18120C]/12 bg-white p-5 shadow-sm">
        <h3 className="font-serif text-xl text-[#18120C]">1-Click CSV Client Importer (Booker / SimplyBook / Excel)</h3>
        <p className="mt-0.5 text-xs text-slate-600">
          Paste CSV rows or upload a `.csv` file. Verified customers automatically link to their imported history on login.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select value={csvSource} onChange={(e) => setCsvSource(e.target.value)} className="rounded-lg border px-3 py-2 text-xs">
            <option value="booker">Booker / Mindbody CSV</option>
            <option value="simplybook">SimplyBook.me CSV</option>
            <option value="excel">Excel / Generic CSV</option>
          </select>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const reader = new FileReader();
              reader.onload = () => setCsvText(String(reader.result || ''));
              reader.readAsText(f);
            }}
            className="text-xs"
          />
        </div>
        <textarea
          rows={4}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          placeholder="Name,Email,Phone,Visits,Notes&#10;Ayesha Khan,ayesha@example.com,03001234567,5,Bridal client"
          className="mt-2.5 w-full rounded-lg border px-3 py-2 font-mono text-xs"
        />
        <button
          type="button"
          disabled={busy}
          onClick={importCsv}
          className="mt-2.5 rounded-lg bg-[#18120C] px-4 py-2 text-xs font-semibold text-[#EBD39A] disabled:opacity-50"
        >
          Import Clients Now
        </button>
      </div>
    </div>
  );
}
