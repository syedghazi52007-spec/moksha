export const SALON_WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '923046996103';
export const SALON_NAME = 'Moksha by Adeela';
export const SALON_ADDRESS = 'Main Boulevard, A Block, River Garden, Gujrat';
export const SALON_INSTAGRAM = '@mokshabyadeela';
export const SALON_HOURS = 'Wed – Mon: 11:00 AM – 7:30 PM (Tuesday Closed)';

export function formatPKR(amount: number): string {
  return 'PKR ' + Math.round(amount).toLocaleString('en-PK');
}

export function getTodayPKT(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });
}

export function isTuesdayPKT(dateStr: string): boolean {
  const d = new Date(`${dateStr}T12:00:00+05:00`);
  return d.getDay() === 2;
}

export function normalizePKPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0')) return '92' + digits.slice(1);
  return digits;
}

export function waLink(message: string, phone: string = SALON_WHATSAPP): string {
  return `https://wa.me/${normalizePKPhone(phone) || SALON_WHATSAPP}?text=${encodeURIComponent(message)}`;
}

export function formatDateDMY(dateStr?: string | null): string {
  const s = String(dateStr || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return s;
}

export function formatDateTimeDMY(ts?: string | null): string {
  const s = String(ts || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?/);
  if (m) return m[4] ? `${m[3]}-${m[2]}-${m[1]} ${m[4]}` : `${m[3]}-${m[2]}-${m[1]}`;
  return s;
}
