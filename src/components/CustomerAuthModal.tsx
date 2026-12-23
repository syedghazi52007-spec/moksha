'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (opts: { client_id: string; ux_mode?: string; auto_select?: boolean; callback: (resp: { credential?: string }) => void }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export interface CustomerProfile {
  id: number;
  email: string;
  name: string;
  phone?: string;
  email_verified?: number;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onAuthed: (customer: CustomerProfile) => void;
}

export default function CustomerAuthModal({ open, onClose, onAuthed }: Props) {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset' | 'complete_phone'>('login');
  const [pendingCustomer, setPendingCustomer] = useState<CustomerProfile | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

  useEffect(() => {
    if (!open || !googleClientId) return;
    const renderBtn = () => {
      const target = document.getElementById('moksha-google-btn');
      if (!target || !window.google?.accounts?.id) return;
      target.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        ux_mode: 'popup',
        auto_select: false,
        callback: async (resp) => {
          if (!resp?.credential) return;
          setLoading(true);
          setErr('');
          try {
            const r = await fetch('/api/auth/google', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ credential: resp.credential }),
            });
            const d = await r.json().catch(() => ({}));
            if (!r.ok || !d?.customer) {
              setErr(d?.error || 'Google sign-in failed.');
              return;
            }
            if (d.needs_phone || !String(d.customer.phone || '').trim()) {
              setPendingCustomer(d.customer);
              setName(d.customer.name || '');
              setPhone('');
              setMsg('Signed in with Google! Please add your WhatsApp number once for fast future bookings.');
              setMode('complete_phone');
              return;
            }
            onAuthed(d.customer);
            onClose();
          } catch {
            setErr('Network error during Google sign-in.');
          } finally {
            setLoading(false);
          }
        },
      });
      window.google.accounts.id.renderButton(target, {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: 'continue_with',
      });
    };

    if (window.google?.accounts?.id) {
      renderBtn();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = renderBtn;
    document.head.appendChild(script);
  }, [open, googleClientId, onAuthed, onClose]);

  if (!open) return null;

  const switchMode = (next: 'login' | 'signup' | 'reset' | 'complete_phone') => {
    setMode(next);
    setErr('');
    setMsg('');
    setOtpSent(false);
    setOtp('');
  };

  async function sendOtp(purpose: 'verify_signup' | 'reset_password') {
    setErr('');
    setMsg('');
    if (!email.includes('@')) {
      setErr('Please enter a valid email address first.');
      return;
    }
    setLoading(true);
    try {
      const r = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, purpose }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(d?.error || 'Could not send OTP.');
        return;
      }
      setOtpSent(true);
      setMsg(d?.message || '6-digit verification code sent to your email.');
    } catch {
      setErr('Network error while sending OTP.');
    } finally {
      setLoading(false);
    }
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setMsg('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const r = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d?.customer) {
          setErr(d?.error || 'Invalid email or password.');
          return;
        }
        onAuthed(d.customer);
        onClose();
      } else if (mode === 'signup') {
        const r = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, phone, email, password, otp }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d?.customer) {
          setErr(d?.error || 'Registration failed.');
          return;
        }
        onAuthed(d.customer);
        onClose();
      } else if (mode === 'complete_phone') {
        const r = await fetch('/api/auth/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, phone }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d?.customer) {
          setErr(d?.error || 'Could not save your WhatsApp number.');
          return;
        }
        setPendingCustomer(null);
        onAuthed(d.customer);
        onClose();
      } else {
        const r = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, otp, new_password: password }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) {
          setErr(d?.error || 'Password reset failed.');
          return;
        }
        setMsg('Password updated! You can now sign in.');
        setMode('login');
        setOtp('');
        setOtpSent(false);
      }
    } catch {
      setErr('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[150] flex items-center justify-center bg-black/75 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[420px] rounded-2xl border border-[#C7A15E]/40 bg-[#FFFBF4] p-6 text-[#18120C] shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#7D5B2B] hover:bg-[#EFE4CE]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-[#7D5B2B]">
          Client Portal
        </div>
        <h3 className="mt-1 font-serif text-[1.75rem]">
          {mode === 'login' ? 'Sign In' : mode === 'signup' ? 'Create Account' : mode === 'complete_phone' ? 'Complete Your Profile' : 'Reset Password'}
        </h3>
        <p className="mt-0.5 text-[0.8rem] text-[#665441]">
          Keep all your bookings, tokens &amp; visit history in one place.
        </p>

        {mode !== 'complete_phone' && (
        <div className="mt-4 flex gap-2 rounded-full bg-[#EFE6D4] p-1 text-[0.74rem] font-medium">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`flex-1 rounded-full py-1.5 transition ${mode === 'login' ? 'bg-[#18120C] text-[#EBD39A]' : 'text-[#52402F]'}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode('signup')}
            className={`flex-1 rounded-full py-1.5 transition ${mode === 'signup' ? 'bg-[#18120C] text-[#EBD39A]' : 'text-[#52402F]'}`}
          >
            Create Account
          </button>
        </div>

        )}

        {googleClientId && mode !== 'reset' && mode !== 'complete_phone' && (
          <div className="mt-4 flex flex-col items-center">
            <div id="moksha-google-btn" />
            <div className="mt-3 text-[0.7rem] uppercase tracking-[0.16em] text-[#8C7559]">or use email</div>
          </div>
        )}

        <form onSubmit={submitForm} className="mt-4 space-y-3">
          {mode === 'complete_phone' && (
            <>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Full Name"
                className="w-full rounded-xl border border-[#CFA660]/40 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7D5B2B]"
              />
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                placeholder="WhatsApp / Phone Number (e.g. 0300-1234567)"
                className="w-full rounded-xl border border-[#CFA660]/40 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7D5B2B]"
              />
            </>
          )}
          {mode === 'signup' && (
            <>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Full Name"
                className="w-full rounded-xl border border-[#CFA660]/40 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7D5B2B]"
              />
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="WhatsApp / Phone Number"
                className="w-full rounded-xl border border-[#CFA660]/40 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7D5B2B]"
              />
            </>
          )}

          {mode !== 'complete_phone' && (
          <div className="flex gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="Email Address"
              className="flex-1 rounded-xl border border-[#CFA660]/40 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7D5B2B]"
            />
            )}

          {mode !== 'login' && mode !== 'complete_phone' && (
              <button
                type="button"
                disabled={loading}
                onClick={() => sendOtp(mode === 'signup' ? 'verify_signup' : 'reset_password')}
                className="whitespace-nowrap rounded-xl border border-[#18120C] bg-[#18120C] px-3 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.06em] text-[#EBD39A] disabled:opacity-50"
              >
                {otpSent ? 'Resend' : 'Send OTP'}
              </button>
            )}
          </div>

          {mode !== 'login' && (
            <input
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              required
              placeholder="6-Digit Email OTP Code"
              className="w-full rounded-xl border border-[#CFA660]/40 bg-white px-3.5 py-2.5 text-center font-mono text-base tracking-[0.3em] outline-none focus:border-[#7D5B2B]"
            />
          )}

          {mode !== 'complete_phone' && (
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            placeholder={mode === 'reset' ? 'New Password (min 6 chars)' : 'Password'}
            className="w-full rounded-xl border border-[#CFA660]/40 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7D5B2B]"
          />
          )}

          {err && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[0.78rem] text-red-700">{err}</p>}
          {msg && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[0.78rem] text-emerald-700">{msg}</p>}

          <button
            type="submit"
            disabled={loading}
            className="btn-gold w-full justify-center py-2.5 text-[0.76rem] font-bold disabled:opacity-50"
          >
            {loading ? 'Please wait…' : mode === 'login' ? 'Sign In' : mode === 'signup' ? 'Verify & Create Account' : mode === 'complete_phone' ? 'Save & Continue' : 'Update Password'}
          </button>
        </form>

        <div className="mt-3 text-center text-[0.76rem] text-[#665441]">
          {mode === 'complete_phone' ? (
            <button
              type="button"
              onClick={() => {
                if (pendingCustomer) onAuthed(pendingCustomer);
                setPendingCustomer(null);
                onClose();
              }}
              className="text-[#7D5B2B] hover:underline"
            >
              Skip for now
            </button>
          ) : mode === 'login' ? (
            <button type="button" onClick={() => switchMode('reset')} className="text-[#7D5B2B] hover:underline">
              Forgot password? Reset with Email OTP
            </button>
          ) : (
            <button type="button" onClick={() => switchMode('login')} className="text-[#7D5B2B] hover:underline">
              Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
