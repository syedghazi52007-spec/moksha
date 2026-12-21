-- Moksha by Adeela — Cloudflare D1 (SQLite) Production Schema
-- Strictly D1 (SQLite), NOT Supabase DB.
-- Server-side date/time checks MUST use Asia/Karachi (PKT, UTC+5).

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('salon_name', 'Moksha by Adeela'),
  ('tagline', 'Where beauty meets elegance.'),
  ('phone_whatsapp', '923046996103'),
  ('address', 'Main Boulevard, A Block, River Garden, Gujrat'),
  ('instagram', '@mokshabyadeela'),
  ('open_time', '11:00'),
  ('close_time', '19:30'),
  ('closed_weekday', '2'), -- 0=Sun, 1=Mon, 2=Tue (Closed Tuesday)
  ('peak_mode', '0'),
  ('bundle_discount_min_items', '3'),
  ('bundle_discount_pct', '10');

CREATE TABLE IF NOT EXISTS holidays (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT UNIQUE NOT NULL, -- YYYY-MM-DD (PKT)
  reason TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL CHECK (category IN ('Hair','Makeup','Aesthetics','Nails','Mehendi')),
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  price_pkr INTEGER NOT NULL,
  duration_min INTEGER NOT NULL,
  image_url TEXT DEFAULT '',
  active INTEGER DEFAULT 1,
  sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  size_label TEXT DEFAULT '',
  price_pkr INTEGER NOT NULL,
  in_stock INTEGER DEFAULT 1,
  image_url TEXT DEFAULT '',
  active INTEGER DEFAULT 1,
  sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS packages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  days_count INTEGER NOT NULL DEFAULT 1,
  min_lead_days INTEGER NOT NULL DEFAULT 0, -- Owner-configurable advance rule
  base_price_pkr INTEGER NOT NULL,
  summary TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT UNIQUE NOT NULL, -- Normalized Pakistani format e.g. 923XXXXXXXXX
  name TEXT NOT NULL,
  visit_count INTEGER DEFAULT 0,
  no_show_count INTEGER DEFAULT 0,
  flagged INTEGER DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_code TEXT UNIQUE NOT NULL, -- e.g. MK-20261221-004
  client_phone TEXT NOT NULL,
  client_name TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'online' CHECK (source IN ('online','walkin','vip')),
  booking_date TEXT NOT NULL, -- YYYY-MM-DD (PKT)
  group_id TEXT, -- Shared ID for multi-day bridal/event bookings
  day_index INTEGER DEFAULT 1,
  package_id INTEGER REFERENCES packages(id),
  preferred_artist TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','confirmed','in_chair','waiting','completed','late','no_show','cancelled','expired')),
  assigned_window_start TEXT, -- HH:MM (Owner ALWAYS assigns final approx window)
  assigned_window_end TEXT,   -- HH:MM
  total_duration_min INTEGER NOT NULL DEFAULT 60,
  subtotal_pkr INTEGER NOT NULL DEFAULT 0,
  discount_pkr INTEGER NOT NULL DEFAULT 0,
  total_pkr INTEGER NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(booking_date, status);
CREATE INDEX IF NOT EXISTS idx_bookings_phone ON bookings(client_phone);
CREATE INDEX IF NOT EXISTS idx_bookings_token ON bookings(token_code);

CREATE TABLE IF NOT EXISTS booking_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('service','product','addon')),
  ref_id INTEGER,
  name TEXT NOT NULL,
  price_pkr INTEGER NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 0,
  added_on_spot INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS dev_tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'bug' CHECK (category IN ('bug','feature','design','urgent')),
  message TEXT NOT NULL,
  status TEXT DEFAULT 'open' CHECK (status IN ('open','in_progress','done')),
  created_at TEXT DEFAULT (datetime('now'))
);

-- Seed Services (Sample PKR pricing — confirm final rates with Moksha by Adeela)
INSERT INTO services (category, name, description, price_pkr, duration_min, sort_order) VALUES
  ('Hair', 'Signature Blowdry & Styling', 'Volume blowout or soft waves tailored to face framing.', 2800, 50, 1),
  ('Hair', 'Keratin Smoothing Treatment', 'Frizz-control gloss therapy with heat-seal finish.', 18500, 150, 2),
  ('Hair', 'Precision Haircut & Layers', 'Custom cut with scalp cleanse and finish.', 3200, 60, 3),
  ('Makeup', 'Signature Bridal Makeup', 'Full HD luminous bridal glam, lashes, and dupatta drape.', 38000, 150, 1),
  ('Makeup', 'Soft Party Glam', 'Skin-focused evening look with neutral or bronze eyes.', 7500, 75, 2),
  ('Makeup', 'Nikkah / Engagement Look', 'Dewy soft-focus artistry with subtle pearl accents.', 18000, 110, 3),
  ('Aesthetics', 'Hydra Glow Facial', 'Deep cleanse, enzymatic polish, and cooling serum mask.', 6500, 60, 1),
  ('Aesthetics', 'Gold Radiance Therapy', 'Brightening infusion for pre-event luminous skin.', 8500, 75, 2),
  ('Nails', 'Luxury Spa Manicure & Pedicure', 'Exfoliation, hydration massage, and neutral polish.', 4200, 75, 1),
  ('Nails', 'Minimalist Gel Nail Art', 'Long-wear gel finish with subtle champagne detailing.', 3800, 60, 2),
  ('Mehendi', 'Bridal Mehendi Art', 'Fine-line intricate organic henna for hands and arms.', 12000, 120, 1),
  ('Mehendi', 'Party Minimalist Henna', 'Modern delicate wrist and finger motifs.', 2500, 35, 2);

-- Seed Products (Sample PKR pricing)
INSERT INTO products (category, name, size_label, price_pkr, sort_order) VALUES
  ('Hair', 'Silk Repair Argan Elixir', '50 ml', 3400, 1),
  ('Skin', 'Champagne Glow Serum', '30 ml', 4200, 2),
  ('Hair', 'Keratin Gloss Hair Mask', '200 ml', 3900, 3),
  ('Makeup', 'Velvet Dew Setting Mist', '100 ml', 2600, 4),
  ('Nails', 'Botanical Cuticle Oil', '15 ml', 1450, 5);

-- Seed Packages
INSERT INTO packages (name, days_count, min_lead_days, base_price_pkr, summary) VALUES
  ('Royal Bridal 3-Day', 3, 14, 62000, 'Day 1 Mehendi & Glow · Day 2 Nikkah/Barat Bridal · Day 3 Walima Soft Glam'),
  ('Nikkah & Glow Duo', 2, 7, 29500, 'Day 1 Hydra Facial & Nails · Day 2 Nikkah Soft-Focus Makeup & Hair'),
  ('Party Luxe Edit', 1, 1, 11500, 'Soft Party Glam + Signature Blowdry + Express Nail Polish');
