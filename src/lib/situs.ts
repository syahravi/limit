// Identitas situs dalam satu tempat: dipakai metadata, JSON-LD, robots, dan sitemap.
// Domain: keputusan pemilik 2026-11-27 (limit.syahravi.id).
export const SITE_URL = "https://limit.syahravi.id";
export const NAMA_ALAT = "Kalkulator Limit";
export const JUDUL = `${NAMA_ALAT} — Syahravi`;
export const DESKRIPSI =
  "Hitung sisa limit langganan AI per hari, cek di depan atau di belakang laju, dan lihat akun mana yang sebaiknya dipakai dulu. Data tersimpan di perangkatmu, dengan slot simpan cloud opsional.";
export const ALT_OG =
  "Kalkulator Limit. Syahravi. Alat gratis, tanpa login. Hitung sisa limit langganan AI per hari.";

// Warna paper (`oklch(97% 0.010 45)`) dikonversi ke sRGB; dipakai theme-color dan manifest.
export const WARNA_PAPER = "#fbf3f0";

// Entitas Person yang sama dengan JSON-LD syahravi.id, supaya mesin pencari menyatukannya.
export const PERSON_ID = "https://syahravi.id/#person";

export const TAUTAN_PROFIL = [
  { label: "syahravi.id", href: "https://syahravi.id" },
  { label: "GitHub", href: "https://github.com/syahravi" },
  { label: "LinkedIn", href: "https://linkedin.com/in/syahravi" },
  { label: "Email", href: "mailto:halo@syahravi.id" },
] as const;
