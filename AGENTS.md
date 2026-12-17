<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Kalkulator Limit

Kalkulator sisa limit langganan AI (Claude, Antigravity, Codex, dll.) untuk beberapa akun, bahasa Indonesia ("aku" → "kamu"): sisa berapa persen, berapa persen per hari agar limit habis tepat saat reset, di depan atau di belakang laju, dan akun mana dipakai dulu. Side project syahravi.id. Domain: limit.syahravi.id (belum di-deploy). Spesifikasi: `PRD-kalkulator-limit-v2.3.md`.

## Development

- Node >=22, npm. Next.js App Router dengan `output: "export"` (hasil di `out/`), React, TypeScript strict, Tailwind v4, Vitest, plus satu Cloudflare Worker di `worker/` yang hanya menangani `/api/*` (`assets.run_worker_first: ["/api/*"]`, aset lain langsung dari `out/`).
- Dev: `rtk npm run dev` untuk UI saja (`next dev` tidak melayani `/api/*`); untuk mengetes UI + Worker `/api/*` secara lokal gunakan `rtk npx wrangler dev` dengan `.dev.vars` lokal (jangan pakai database produksi; `.dev.vars` ada di `.gitignore`).
- Build: `rtk npm run build`. Cek: `rtk npm run typecheck`, `rtk npm run lint`, `rtk npm run test`.
- Deploy: Cloudflare Workers static assets + Worker `/api/*`, `wrangler.jsonc` menunjuk `worker/index.ts` dan `out/`. Secret Turso: `TURSO_URL` dan `TURSO_AUTH_TOKEN` via `wrangler secret put` (jangan tulis nilai ke file/log). Validasi: `rtk npx wrangler deploy --dry-run`; deploy: `rtk npm run deploy` (butuh login). Node >=22.12; kalau npm 11.16+ memblokir install script: `npm approve-scripts workerd esbuild` lalu `npm rebuild workerd esbuild`.
- Rumus ada di fungsi murni `src/lib` (calc, rank, akun, migrate, storage, format, slot) dengan uji di `src/lib/__tests__` dan `worker/__tests__`; ubah rumus = ubah uji dari tabel PRD bagian 9 dan 9.1 dulu.
- Semua perintah shell lewat `rtk`.

## Batas produk

- Tanpa login, Next API route, dan pembacaan usage otomatis. State kerja harian tetap di localStorage (`kalkulator-limit-v2`), dibaca setelah mount agar tidak ada hydration mismatch. Hanya nama panggilan; tanpa email, kata sandi, atau token.
- Cloud opsional: 3 slot snapshot manual per kode acak 22 karakter (`#k=...`, disimpan di `kalkulator-limit-kode`) lewat Worker `/api/*` dan Turso. Opt-in ketat: nol request ke `/api` saat halaman dibuka tanpa tautan `#k=`; request hanya terjadi jika URL membawa `#k=` valid atau pengguna membuka panel "Slot simpan" dengan kode yang sudah ada.
- Tanpa analytics dan tanpa request ke domain lain saat halaman dibuka (font diunduh saat build). Klaim privasi di UI harus tetap benar; cek tab Network sebelum mengubahnya.

## Brand dan UI

- Brand = syahravi.id. `src/styles/tokens.css` disalin apa adanya dari repo syahravi.id; jangan diubah di sini, ubah di sumbernya lalu salin ulang (`cmp` harus identik). `global.css` hanya berbeda di header impor Tailwind.
- Hanya utilitas Tailwind (`tailwindcss/utilities.css`, tanpa theme/preflight bawaan); warna, font, spacing, dan radius lewat token di `kalkulator.css` (BEM). Tanpa nilai warna tertulis. Light-only.
- Teks kecil berwarna aksen pakai `--color-accent-text`. Tombol memakai `.cta-outline`. Tombol min 44px, fokus terlihat, `prefers-reduced-motion` ditangani.
- Identitas situs (domain, judul, tautan profil) di `src/lib/situs.ts`. OG image dirender dari `scripts/og-image.html` (perintah di komentar file).
- Copy Indonesia "aku → kamu", tanpa emoji; angka dan tanggal `id-ID`.

## Konteks lintas proyek

Konvensi lintas proyek Syahravi ada di Notion, halaman "Konteks":
https://app.notion.com/p/syahravi/Konteks-422a8d79be748108a83cd8e4574c05f6
Akses lewat Notion API, token di env `NOTION_API_TOKEN` (cara pakai: Konteks › Meta › "AGENTS.md — Konteks"). Jangan menulis nilai token ke file, log, atau pesan.

- Catatan proyek ini: halaman "Kalkulator Limit" di database Projects (https://app.notion.com/p/syahravi/Kalkulator-Limit-425a8d79be748116a1bdf7d5cdbfa094)
- Wajib dibaca: Bahasa › "Bahasa & tone", Teknis › "Stack default", Teknis › "Konvensi kode", Teknis › "Deploy Cloudflare", Desain › "Brand pribadi", Desain › "Prinsip desain"
- Brand: mengikuti syahravi.id (Desain › "Brand pribadi", "Prinsip desain"); alur tool baru: Meta › "Alur tool baru (vibe coding)". tokens.css disalin dari repo syahravi.id, jangan diubah di sini.
- Kalau aturan Konteks bertentangan dengan repo ini, Konteks yang menang. Fakta proyek (stack, versi, token desain, domain) tetap dari repo; selisihnya dilaporkan. Kalau aturan Konteks dinilai keliru, tetap ikuti, lalu sampaikan kritik membangun dan saran yang didukung riset (sumber ditautkan) ke user.
- Akhir sesi: kalau fakta proyek berubah atau ada temuan selisih, perbarui halaman proyek ini di Notion lewat API (Meta › "Alur proyek", "Penutup sesi"). Aturan lintas proyek tidak diubah langsung; usulan masuk "Keputusan terbuka".
