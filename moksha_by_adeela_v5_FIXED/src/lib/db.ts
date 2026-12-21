import { SEED_BOOKINGS, SEED_PACKAGES, SEED_PRODUCTS, SEED_SERVICES, SEED_TICKETS } from './seed';
import type { BookingRecord, BridalPackage, DevTicket, ProductItem, ServiceItem } from './types';

// Minimal structural type for Cloudflare D1 so TypeScript builds cleanly
// even without ambient worker globals configured in tsconfig.
interface D1PreparedLike {
  bind(...values: unknown[]): D1PreparedLike;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ meta?: { last_row_id?: number } }>;
}

interface D1Like {
  prepare(query: string): D1PreparedLike;
}

// In-memory store fallback when Cloudflare D1 binding (`DB`) is not yet attached.
const memoryStore: {
  services: ServiceItem[];
  products: ProductItem[];
  packages: BridalPackage[];
  bookings: BookingRecord[];
  tickets: DevTicket[];
} = {
  services: [...SEED_SERVICES],
  products: [...SEED_PRODUCTS],
  packages: [...SEED_PACKAGES],
  bookings: [...SEED_BOOKINGS],
  tickets: [...SEED_TICKETS],
};

function getD1(): D1Like | null {
  try {
    const g = globalThis as unknown as { DB?: D1Like; process?: { env?: { DB?: D1Like } } };
    if (g.DB && typeof g.DB.prepare === 'function') return g.DB;
    if (g.process?.env?.DB && typeof g.process.env.DB.prepare === 'function') return g.process.env.DB;
  } catch {
    // Fallback to memory store
  }
  return null;
}

export async function getServices(): Promise<ServiceItem[]> {
  const db = getD1();
  if (db) {
    try {
      const res = await db.prepare('SELECT * FROM services WHERE active = 1 ORDER BY category, sort_order, id').all<ServiceItem>();
      if (res.results?.length) {
        return res.results.map((r) => ({ ...r, image_url: r.image_url || fallbackServiceImg(r.category) }));
      }
    } catch {
      // fall back to seed
    }
  }
  return memoryStore.services.filter((s) => s.active === 1);
}

export async function getProducts(): Promise<ProductItem[]> {
  const db = getD1();
  if (db) {
    try {
      const res = await db.prepare('SELECT * FROM products WHERE active = 1 ORDER BY sort_order, id').all<ProductItem>();
      if (res.results?.length) {
        return res.results.map((r) => ({ ...r, image_url: r.image_url || '/assets/beauty_products.jpg' }));
      }
    } catch {
      // fall back
    }
  }
  return memoryStore.products.filter((p) => p.active === 1);
}

export async function getPackages(): Promise<BridalPackage[]> {
  const db = getD1();
  if (db) {
    try {
      const res = await db.prepare('SELECT * FROM packages WHERE active = 1 ORDER BY id').all<BridalPackage>();
      if (res.results?.length) {
        return res.results.map((r, i) => ({
          ...r,
          image_url: r.image_url || SEED_PACKAGES[i % SEED_PACKAGES.length]?.image_url || '/assets/bridal_makeup.jpg',
          included_service_ids: SEED_PACKAGES[i % SEED_PACKAGES.length]?.included_service_ids || [],
        }));
      }
    } catch {
      // fall back
    }
  }
  return memoryStore.packages.filter((p) => p.active === 1);
}

export async function getBookings(): Promise<BookingRecord[]> {
  const db = getD1();
  if (db) {
    try {
      const res = await db.prepare('SELECT * FROM bookings ORDER BY created_at DESC, id DESC LIMIT 150').all<BookingRecord>();
      if (res.results) return res.results;
    } catch {
      // fall back
    }
  }
  return [...memoryStore.bookings].sort((a, b) => b.id - a.id);
}

export async function createBooking(input: Omit<BookingRecord, 'id' | 'token_code'>): Promise<BookingRecord> {
  const datePart = input.booking_date.replace(/-/g, '');
  const existing = await getBookings();
  const sameDayCount = existing.filter((b) => b.booking_date === input.booking_date).length;
  const token_code = `MK-${datePart}-${String(sameDayCount + 1).padStart(3, '0')}`;

  const db = getD1();
  if (db) {
    try {
      const res = await db
        .prepare(
          `INSERT INTO bookings (token_code, client_phone, client_name, source, booking_date, preferred_artist, status, total_duration_min, subtotal_pkr, discount_pkr, total_pkr, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          token_code,
          input.client_phone,
          input.client_name,
          input.source,
          input.booking_date,
          input.preferred_artist,
          input.status,
          input.total_duration_min,
          input.subtotal_pkr,
          input.discount_pkr,
          input.total_pkr,
          input.notes || ''
        )
        .run();
      return {
        ...input,
        id: Number(res.meta?.last_row_id || Date.now()),
        token_code,
        created_at: new Date().toISOString(),
      };
    } catch {
      // fall back
    }
  }

  const record: BookingRecord = {
    ...input,
    id: memoryStore.bookings.length ? Math.max(...memoryStore.bookings.map((b) => b.id)) + 1 : 1,
    token_code,
    created_at: new Date().toISOString(),
  };
  memoryStore.bookings.push(record);
  return record;
}

export async function updateBookingStatus(
  id: number,
  status: BookingRecord['status'],
  windowStart?: string,
  windowEnd?: string
): Promise<BookingRecord | null> {
  const db = getD1();
  if (db) {
    try {
      await db
        .prepare(
          `UPDATE bookings SET status = ?, assigned_window_start = COALESCE(?, assigned_window_start), assigned_window_end = COALESCE(?, assigned_window_end), updated_at = datetime('now') WHERE id = ?`
        )
        .bind(status, windowStart ?? null, windowEnd ?? null, id)
        .run();
      const row = await db.prepare('SELECT * FROM bookings WHERE id = ?').bind(id).first<BookingRecord>();
      if (row) return row;
    } catch {
      // fall back
    }
  }
  const idx = memoryStore.bookings.findIndex((b) => b.id === id);
  if (idx === -1) return null;
  memoryStore.bookings[idx] = {
    ...memoryStore.bookings[idx],
    status,
    assigned_window_start: windowStart ?? memoryStore.bookings[idx].assigned_window_start,
    assigned_window_end: windowEnd ?? memoryStore.bookings[idx].assigned_window_end,
  };
  return memoryStore.bookings[idx];
}

export async function upsertService(item: Partial<ServiceItem> & { name: string; category: ServiceItem['category']; price_pkr: number; duration_min: number }): Promise<ServiceItem> {
  const img = item.image_url || fallbackServiceImg(item.category);
  const db = getD1();
  if (db && !item.id) {
    try {
      const res = await db
        .prepare('INSERT INTO services (category, name, description, price_pkr, duration_min, image_url, active) VALUES (?, ?, ?, ?, ?, ?, 1)')
        .bind(item.category, item.name, item.description || '', item.price_pkr, item.duration_min, img)
        .run();
      return { id: Number(res.meta?.last_row_id || Date.now()), category: item.category, name: item.name, description: item.description || '', price_pkr: item.price_pkr, duration_min: item.duration_min, image_url: img, active: 1, sort_order: 99 };
    } catch {
      // fall back
    }
  }
  if (item.id) {
    const idx = memoryStore.services.findIndex((s) => s.id === item.id);
    if (idx !== -1) {
      memoryStore.services[idx] = { ...memoryStore.services[idx], ...item, image_url: img };
      return memoryStore.services[idx];
    }
  }
  const nextId = memoryStore.services.length ? Math.max(...memoryStore.services.map((s) => s.id)) + 1 : 1;
  const created: ServiceItem = { id: nextId, category: item.category, name: item.name, description: item.description || '', price_pkr: item.price_pkr, duration_min: item.duration_min, image_url: img, active: 1, sort_order: nextId };
  memoryStore.services.push(created);
  return created;
}

export async function deleteService(id: number): Promise<void> {
  const db = getD1();
  if (db) {
    try {
      await db.prepare('UPDATE services SET active = 0 WHERE id = ?').bind(id).run();
    } catch {
      // fall back
    }
  }
  memoryStore.services = memoryStore.services.filter((s) => s.id !== id);
}

export async function upsertProduct(item: Partial<ProductItem> & { name: string; category: string; price_pkr: number }): Promise<ProductItem> {
  const img = item.image_url || '/assets/beauty_products.jpg';
  const db = getD1();
  if (db && !item.id) {
    try {
      const res = await db
        .prepare('INSERT INTO products (category, name, size_label, price_pkr, in_stock, image_url, active) VALUES (?, ?, ?, ?, 1, ?, 1)')
        .bind(item.category, item.name, item.size_label || '50 ml', item.price_pkr, img)
        .run();
      return { id: Number(res.meta?.last_row_id || Date.now()), category: item.category, name: item.name, size_label: item.size_label || '50 ml', price_pkr: item.price_pkr, in_stock: 1, image_url: img, active: 1, sort_order: 99 };
    } catch {
      // fall back
    }
  }
  const nextId = memoryStore.products.length ? Math.max(...memoryStore.products.map((p) => p.id)) + 1 : 1;
  const created: ProductItem = { id: nextId, category: item.category, name: item.name, size_label: item.size_label || '50 ml', price_pkr: item.price_pkr, in_stock: 1, image_url: img, active: 1, sort_order: nextId };
  memoryStore.products.push(created);
  return created;
}

export async function deleteProduct(id: number): Promise<void> {
  const db = getD1();
  if (db) {
    try {
      await db.prepare('UPDATE products SET active = 0 WHERE id = ?').bind(id).run();
    } catch {
      // fall back
    }
  }
  memoryStore.products = memoryStore.products.filter((p) => p.id !== id);
}

export async function getTickets(): Promise<DevTicket[]> {
  const db = getD1();
  if (db) {
    try {
      const res = await db.prepare('SELECT * FROM dev_tickets ORDER BY id DESC').all<DevTicket>();
      if (res.results) return res.results;
    } catch {
      // fall back
    }
  }
  return memoryStore.tickets;
}

export async function addTicket(input: { title: string; category: DevTicket['category']; message: string }): Promise<DevTicket> {
  const created: DevTicket = {
    id: memoryStore.tickets.length ? Math.max(...memoryStore.tickets.map((t) => t.id)) + 1 : 1,
    ...input,
    status: 'open',
    created_at: new Date().toISOString(),
  };
  const db = getD1();
  if (db) {
    try {
      const res = await db
        .prepare('INSERT INTO dev_tickets (title, category, message, status) VALUES (?, ?, ?, ?)')
        .bind(input.title, input.category, input.message, 'open')
        .run();
      created.id = Number(res.meta?.last_row_id || created.id);
    } catch {
      // fall back
    }
  }
  memoryStore.tickets.unshift(created);
  return created;
}

function fallbackServiceImg(category: string): string {
  switch (category) {
    case 'Hair':
      return '/assets/hair_styling.jpg';
    case 'Makeup':
      return '/assets/bridal_makeup.jpg';
    case 'Aesthetics':
      return '/assets/aesthetics_room.jpg';
    case 'Nails':
      return '/assets/nails_spa.jpg';
    case 'Mehendi':
      return '/assets/mehendi_art.jpg';
    default:
      return '/assets/salon_interior.jpg';
  }
}
