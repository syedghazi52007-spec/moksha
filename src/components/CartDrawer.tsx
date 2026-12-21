'use client';

import { useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { formatPKR } from '@/lib/format';
import type { CartItem } from '@/lib/types';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onQtyChange: (productId: number, delta: number) => void;
  onRemove: (productId: number) => void;
  onClear: () => void;
}

export default function CartDrawer({
  open,
  items,
  onClose,
  onQtyChange,
  onRemove,
  onClear,
}: CartDrawerProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [order, setOrder] = useState<{ code: string; waUrl: string } | null>(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);

  if (!open) return null;

  const subtotal = items.reduce((s, i) => s + i.product.price_pkr * i.qty, 0);

  async function checkout() {
    setErr('');
    if (!name.trim() || !phone.trim()) {
      setErr('Enter your name and WhatsApp number to place the order.');
      return;
    }
    if (!consentAccepted) {
      setErr('Please accept the Privacy Policy & Terms before placing your order.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          address,
          items: items.map((i) => ({
            id: i.product.id,
            name: i.product.name,
            qty: i.qty,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) setErr(data.error || 'Checkout failed.');
      else {
        setOrder({ code: data.order_code, waUrl: data.whatsapp_url });
        onClear();
      }
    } catch {
      setErr('Network error.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex justify-end bg-black/65 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-[420px] flex-col bg-ivory text-ink shadow-2xl">
        <div className="flex items-center justify-between bg-obsidian px-5 py-4 text-white">
          <h3 className="font-serif text-[1.45rem]">Beauty Bag</h3>
          <button onClick={onClose} className="rounded-full p-1 text-white/80 hover:text-gold">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {order ? (
            <div className="rounded-2xl bg-obsidian p-5 text-white">
              <div className="text-[0.7rem] uppercase tracking-[0.18em] text-gold">Order Ready</div>
              <div className="mt-1 font-serif text-[1.8rem]">{order.code}</div>
              <p className="mt-2 text-[0.84rem] text-white/80">
                Click below to confirm delivery or studio pickup on WhatsApp.
              </p>
              <a
                href={order.waUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-gold mt-4 w-full"
              >
                Confirm Order on WhatsApp
              </a>
            </div>
          ) : items.length === 0 ? (
            <p className="py-12 text-center text-[0.9rem] text-muted">
              Your bag is empty. Add luxury hair, skin, or nail products from the Beauty Products shelf.
            </p>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <div key={item.product.id} className="flex gap-3 rounded-xl border border-ink/10 bg-white p-3">
                  <img
                    src={item.product.image_url}
                    alt={item.product.name}
                    className="h-16 w-16 rounded-lg object-cover"
                  />
                  <div className="flex flex-1 flex-col">
                    <strong className="font-serif text-[1.1rem] leading-tight">{item.product.name}</strong>
                    <span className="text-[0.75rem] text-muted">
                      {item.product.size_label} · {formatPKR(item.product.price_pkr)}
                    </span>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2 rounded-full border border-ink/15 px-2 py-0.5">
                        <button onClick={() => onQtyChange(item.product.id, -1)}>
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="text-[0.8rem] font-semibold">{item.qty}</span>
                        <button onClick={() => onQtyChange(item.product.id, 1)}>
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <button onClick={() => onRemove(item.product.id)} className="text-muted hover:text-[#8c2d23]">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {!order && items.length > 0 && (
          <div className="border-t border-ink/10 bg-white p-5">
            <div className="mb-3 space-y-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Name"
                className="w-full rounded-xl border border-ink/15 px-3 py-2 text-[0.86rem]"
              />
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="WhatsApp Phone (03XX-XXXXXXX)"
                className="w-full rounded-xl border border-ink/15 px-3 py-2 text-[0.86rem]"
              />
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Gujrat delivery address or 'Studio Pickup'"
                className="w-full rounded-xl border border-ink/15 px-3 py-2 text-[0.86rem]"
              />
            </div>
            <label className="mb-2.5 flex cursor-pointer items-start gap-2 text-[0.74rem] leading-snug text-ink/75">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#120D09]"
              />
              <span>
                I agree to the{' '}
                <a href="/about#privacy" target="_blank" rel="noreferrer" className="font-semibold underline">
                  Privacy Policy
                </a>{' '}
                and{' '}
                <a href="/about#terms" target="_blank" rel="noreferrer" className="font-semibold underline">
                  Terms
                </a>{' '}
                for WhatsApp order confirmation.
              </span>
            </label>
            {err && <p className="mb-2 text-[0.78rem] text-[#8c2d23]">{err}</p>}
            <div className="mb-3 flex items-center justify-between text-[0.95rem]">
              <span className="text-muted">Total</span>
              <strong>{formatPKR(subtotal)}</strong>
            </div>
            <button onClick={checkout} disabled={loading} className="btn-dark w-full">
              {loading ? 'Processing…' : 'Place Order via WhatsApp'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
