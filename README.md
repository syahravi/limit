# Kalkulator Limit

Kalkulator untuk langganan AI yang membatasi pemakaian dalam persen per periode (Claude, Antigravity, Codex, dan lainnya). Isi sisa persen dan waktu reset; halaman menjawab sisa berapa, tinggal berapa lama, sudah di depan atau di belakang laju, dan berapa persen per hari agar limit habis tepat saat reset. Dengan beberapa akun, halaman memberi saran akun mana yang dipakai dulu.

Side project [syahravi.id](https://syahravi.id). Tanpa login, cookie, atau analitik: state kerja harian tersimpan di `localStorage` perangkat, dengan 3 slot simpan cloud opsional (Turso via Cloudflare Worker `/api/*`, hanya mengirim request saat kamu membuka panel slot atau memakai tautan simpan `#k=...`).

- Alamat rencana: `limit.syahravi.id` (belum di-deploy; hosting dan repo publik masih keputusan terbuka).
- Tangkapan layar: `docs/screenshot.png` (desktop) dan `docs/screenshot-mobile.png` (375px).

## Stack

Next.js App Router dengan `output: 'export'` (hasil build statis di `out/`), React, TypeScript `strict`, Tailwind v4, Vitest, ESLint + Prettier.

- `src/lib/` fungsi murni tanpa React: `calc.ts` (rumus), `rank.ts` (peringkat antar akun), `akun.ts` (reducer akun), `migrate.ts` (baca/validasi data tersimpan, migrasi v1), `format.ts` (angka id-ID, teks), `storage.ts`, `slot.ts` (kode tautan & guard slot), `slotApi.ts` (klien `/api/slot`).
- `src/components/` UI: `Kalkulator` (satu komponen klien utama), `PemilihAkun`, `RingkasanAkun`, `DetailAkun`, `FormLimit`, `HasilLimit`, `PanelSlot`; server component `Kerangka` (header, footer, tahun dihitung) dan `CaraKerja`.
- `src/app/`: `layout.tsx` (metadata, OG, ikon, theme color), `page.tsx` (JSON-LD `WebApplication`), `not-found.tsx` (menjadi `404.html`), `robots.ts`, `sitemap.ts`. Identitas situs di `src/lib/situs.ts`.
- `src/hooks/` `useAkunTersimpan` (useReducer + localStorage), `useSekarang` (jam, tiap 30 detik dan saat tab kembali aktif), dan `useSlot` (state slot cloud opt-in & baca `#k=...` pasca-mount).
- `worker/`: Cloudflare Worker (`index.ts`, `slot-handler.ts`, `skema.ts`) yang hanya dipanggil untuk `/api/*` (`assets.run_worker_first: ["/api/*"]`) dan terhubung ke Turso lewat `@libsql/client/web`.
- `src/styles/tokens.css` salinan apa adanya dari repo syahravi.id; `global.css` salinan dengan jalur impor token disesuaikan dan Tailwind hanya memuat utilitas tata letak. Warna, font, spacing, dan radius selalu dari variabel token.
- Brand: header wordmark mono dan breadcrumb ke syahravi.id, footer satu baris, favicon set + `site.webmanifest` (warna paper, bukan putih), `public/og-image.png` 1200×630 dari `scripts/og-image.html` (render ulang: perintah Edge di komentar file).
- State: `useReducer` + hook; tanpa Redux/Zustand (cukup untuk 10 akun).
- Render pertama (build dan hidrasi) adalah keadaan kosong tanpa `Date.now()` atau `localStorage`; data dibaca setelah mount lewat efek, `useSekarang` memakai `useSyncExternalStore` dengan snapshot server `null`.

## Menjalankan

```bash
npm install
npm run dev          # http://localhost:3000 (UI saja, tanpa /api/*)
npx wrangler dev     # build & jalankan UI + Worker /api/* lokal (pakai .dev.vars uji)
npm test             # Vitest: vektor uji PRD bagian 9, 9.1, slot, dan Worker SQLite
npm run typecheck    # tsc --noEmit
npm run lint         # ESLint
npm run build        # menulis out/ (butuh jaringan untuk mengunduh font Google saat build)
npx serve out        # buka hasil build statis (tanpa /api/*)
npx wrangler deploy --dry-run  # validasi wrangler.jsonc (menjalankan build, tanpa login)
npm run deploy         # wrangler deploy: butuh login Cloudflare & secret TURSO_URL, TURSO_AUTH_TOKEN
```

## Rumus singkat

`T` = panjang periode (jam), `R` = jam sampai reset, `E = max(0, T − R)`.

| Besaran                  | Rumus                                                             |
| ------------------------ | ----------------------------------------------------------------- |
| Sisa ideal               | `min(100, R / T × 100)`                                           |
| Selisih `delta`          | `pct − sisa ideal` (positif = kurang terpakai)                    |
| Target per hari          | `pct / (R / 24)`; jika `R < 24`: `pct` (jatah sampai reset)       |
| Target per jam           | `pct / R`                                                         |
| Laju rata-rata           | `(100 − pct) / E`, hanya jika `E ≥ 2% × T`                        |
| Proyeksi sisa saat reset | `pct − laju × R`                                                  |
| Status                   | `pct = 0` habis; `delta > 3` belakang; `delta < −3` depan; sesuai |

Toleransi ±3 poin ada di satu konstanta (`TOLERANSI_POIN` di `src/lib/calc.ts`).

Antar akun: tiap akun diperingkat dari limit berperiode terpanjang yang terisi lengkap (limit penentu), urut `delta` menurun, seri → reset terdekat. Akun dengan limit `pct = 0` yang belum reset tertahan dan tidak diperingkat. Persen tidak dijumlahkan antar akun. Label penyedia tidak memengaruhi hitungan maupun peringkat.

## Batasan

- Tidak membaca usage otomatis dari akun atau API penyedia; semua angka diisi sendiri.
- Preset periode (harian 24 jam, sesi 5 jam, mingguan 168 jam) bukan angka resmi penyedia mana pun. Periode Antigravity dan Codex belum diverifikasi: pakai "Kustom".
- Pemakaian dianggap merata sepanjang 24 jam dan semua hari.
- Hanya tema terang; zona waktu mengikuti perangkat.
- Slot simpan cloud bersifat manual & opt-in (3 snapshot seluruh akun per tautan `#k=...`), tidak sinkron otomatis terus-menerus. Jangan mengisi email atau kata sandi sebagai nama akun maupun nama slot.
- Bentuk data v1 (`{ pct, periode, reset }`) diasumsikan dari PRD; prototipe v1 tidak ada di repo ini.

## Penyimpanan

`localStorage` kunci `kalkulator-limit-v2`: `{ versi: 2, aktif, akun: [{ id, nama, penyedia?, limit: [{ jenis, jam, pct, resetAt }] }] }`, `resetAt` dalam epoch ms, serta `kalkulator-limit-kode` untuk kode tautan simpan (22 karakter base64url) bila pengguna memakai slot cloud. Kunci `kalkulator-limit-v1` dimigrasi sekali menjadi "Akun 1" dan dibiarkan apa adanya. "Hapus semua data" menghapus ketiga kunci lokal tersebut (snapshot di server tetap ada dan masih dapat dibuka melalui tautannya).
