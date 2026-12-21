# Moksha by Adeela — Full Next.js 14 Production Repo (v7)

Yeh **proper Next.js 14 (App Router) + TypeScript + Tailwind CSS + Cloudflare D1** full e-commerce + booking portal hai — bilkul Shinwari project ki tarah full `src/`, `public/`, `scripts/`, `db/`, `.github/` structure ke sath!

## Kya Kya Include Hai
- **Hero Portal Split Reveal (`HeroPortal.tsx`)**: Full 1920×1080 CAS-sharpened looping video (`public/assets/hero_1080p.mp4`) + center gold-trimmed Silk Ivory doorway opening animation on scroll.
- **Scroll-Driven Horizontal Shelves (`ScrollShelf.tsx`)**: Zero auto-float! **Signature Services** aur **Beauty Products** dono aap ke scroll karne par smoothly glide karte hain (opposite directions) + **Spotlight Hover** blur focus effect.
- **Full E-Commerce Beauty Bag (`CartDrawer.tsx`)**: Products ko bag mein add karein, quantity +/- karein, delivery address dalein aur `POST /api/orders` ke zariye seedha WhatsApp order confirm karein.
- **Smart Booking & Token Queue (`BookingBuilder.tsx` + `TokenTrackerSection.tsx`)**: PKT (`Asia/Karachi`) Tuesday closed check, automatic 10% discount (3+ services), `MK-YYYYMMDD-XXX` token generator, aur 10-second live polling tracker.
- **Dedicated Pages**: `/` (Home), `/track` (Token Tracker), `/mission` (Mission & Vision), `/privacy` (Privacy Policy).
- **Hidden Admin Panel (`/control`)**: Public navbar/footer/sitemap mein koi link nahi (`robots.ts` disallow karta hai). Signed `HttpOnly` cookie auth (`ADMIN_PASSWORD` env secret; local dev PIN: `2026`). Queue status updates, Services & Products CRUD, aur Dev Tickets sab included hain.
- **Local SEO**: `SeoStructuredData.tsx` (`BeautySalon` JSON-LD for Gujrat), `sitemap.ts`, `robots.ts`.

---

## Local Setup (Apne PC par chalane ke liye)
```bash
npm install
npm run dev
```
Browser mein kholein:
- Site: `http://localhost:3000`
- Hidden Admin Panel: `http://localhost:3000/control` (Local PIN: `2026`)

> Note: Agar Cloudflare D1 database abhi bind nahi hai, to site **automatically sample seed data** par chalti hai taake koi error na aaye.

---

## GitHub + Cloudflare Pages + D1 Live Deployment
1. Is folder ko naye GitHub repo par push karein (**`Syedweb-dev/shanwari-website.dev` ko bilkul touch na karein**).
2. Terminal mein D1 database banayein aur schema chalayein:
   ```bash
   npx wrangler login
   bash scripts/seed-d1.sh
   ```
   Jo `database_id` print ho usko `wrangler.toml` mein paste kar dein.
3. **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**:
   - Framework preset: `Next.js`
   - Build command: `npx @cloudflare/next-on-pages`
   - Output directory: `.vercel/output/static`
4. **Settings → Functions → D1 database bindings**:
   - Variable name: `DB`
   - Database: `moksha-db`
5. **Settings → Environment variables**:
   - `ADMIN_PASSWORD` = apna strong password
   - `SESSION_SECRET` = random long secret string
6. Deploy karein — live site, API routes, D1 database, e-commerce bag, aur `/control` CMS sab ready!
