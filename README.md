# Moksha by Adeela — Cloudflare Pages Final Setup (Zero Adapter Bugs!)

Yeh project **aapke favorite Cloudflare preset (`Next.js Static HTML Export`)** + **native Cloudflare Pages Functions (`functions/api/*.js`)** par bana hai:
- **Zero** `@cloudflare/next-on-pages` error
- **Zero** `async_hooks` error
- **Zero** `next/font/google` error
- **100% Full Server Security** (`ADMIN_PASSWORD` + signed `HttpOnly` cookie + direct **Cloudflare D1 `env.DB`**)

## Cloudflare Pages Settings (Exact Default Preset!)
- **Framework preset:** `Next.js (Static HTML Export)`
- **Build command:** `npx next build` (ya `npm run build`)
- **Build output directory:** `out`
- **Environment variable:** Sirf `ADMIN_PASSWORD` (apni pasand ka strong password)

Deploy hote hi site aur saare `/api/*` backend Functions **100% live** ho jayenge!
Phir **Settings → Functions → D1 database bindings** mein `DB` = `moksha-db` bind karke retry deployment kar dena.
