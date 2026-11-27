import type { Limit } from "./types";

/** Toleransi status, dalam poin persen (PRD bagian 6). Satu-satunya tempat mengubahnya. */
export const TOLERANSI_POIN = 3;
/** Proyeksi baru tersedia setelah waktu berlalu ≥ 2% periode. */
const AMBANG_PROYEKSI = 0.02;
/** Sisa proyeksi dalam ±0,05 poin dianggap "habis tepat saat reset". */
const TOLERANSI_PAS = 0.05;
/** Selisih kecil untuk menyerap galat floating point pada batas inklusif. */
const EPS = 1e-9;

export const MS_JAM = 3_600_000;
export const BATAS_BARIS_JADWAL = 60;

export type MasukanLimit = Pick<Limit, "jam" | "pct" | "resetAt">;

export type Galat =
  "periode-tidak-valid" | "pct-kosong" | "pct-di-luar-rentang" | "reset-kosong";

export type Status = "habis" | "belakang" | "depan" | "sesuai";

/** per-hari: normal; per-jam: periode < 48 jam; jatah: sisa < 24 jam pada periode ≥ 48 jam. */
export type ModeTarget = "per-hari" | "per-jam" | "jatah";

export type Proyeksi =
  | { jenis: "belum-tersedia" }
  | { jenis: "sisa"; sisaPct: number; lajuPerHari: number }
  | { jenis: "tepat"; lajuPerHari: number }
  | {
      jenis: "habis-lebih-awal";
      habisDalamJam: number;
      sebelumResetJam: number;
      lajuPerHari: number;
    };

export interface Perhitungan {
  tipe: "ok";
  pct: number;
  /** T: panjang periode (jam). */
  jam: number;
  resetAt: number;
  /** R: jam dari sekarang sampai reset (> 0). */
  sisaJam: number;
  /** E = max(0, T − R). */
  berlaluJam: number;
  terpakai: number;
  waktuBerlalu: number;
  sisaIdeal: number;
  delta: number;
  status: Status;
  mode: ModeTarget;
  targetPerHari: number;
  targetPerJam: number;
  /** Hanya bila T ≥ 24. */
  lajuAwalPerHari: number | null;
  /** Rata-rata %/jam; hanya bila E ≥ 2% T. */
  lajuPerJam: number | null;
  /** null = disembunyikan (pct = 0 atau reset lebih jauh dari periode). */
  proyeksi: Proyeksi | null;
  resetMelebihiPeriode: boolean;
}

export type HasilHitung =
  { tipe: "galat"; galat: Galat } | { tipe: "kedaluwarsa" } | Perhitungan;

export function statusDariDelta(pct: number, delta: number): Status {
  if (pct === 0) return "habis";
  if (delta > TOLERANSI_POIN + EPS) return "belakang";
  if (delta < -TOLERANSI_POIN - EPS) return "depan";
  return "sesuai";
}

export function galatLimit(l: MasukanLimit): Galat | null {
  if (!Number.isFinite(l.jam) || l.jam <= 0) return "periode-tidak-valid";
  if (l.pct === null) return "pct-kosong";
  if (!Number.isFinite(l.pct) || l.pct < 0 || l.pct > 100) {
    return "pct-di-luar-rentang";
  }
  if (l.resetAt === null || !Number.isFinite(l.resetAt)) return "reset-kosong";
  return null;
}

function hitungProyeksi(pct: number, sisaJam: number, lajuPerJam: number): Proyeksi {
  const lajuPerHari = lajuPerJam * 24;
  const sisaPct = pct - lajuPerJam * sisaJam;
  if (Math.abs(sisaPct) <= TOLERANSI_PAS) {
    return { jenis: "tepat", lajuPerHari };
  }
  if (sisaPct > 0) return { jenis: "sisa", sisaPct, lajuPerHari };
  const habisDalamJam = pct / lajuPerJam;
  return {
    jenis: "habis-lebih-awal",
    habisDalamJam,
    sebelumResetJam: sisaJam - habisDalamJam,
    lajuPerHari,
  };
}

/** Semua rumus PRD bagian 6 untuk satu limit. `sekarang` dan `resetAt` dalam epoch ms. */
export function hitung(l: MasukanLimit, sekarang: number): HasilHitung {
  const galat = galatLimit(l);
  if (galat) return { tipe: "galat", galat };
  const pct = l.pct as number;
  const resetAt = l.resetAt as number;
  const T = l.jam;
  const R = (resetAt - sekarang) / MS_JAM;
  if (R <= 0) return { tipe: "kedaluwarsa" };

  const E = Math.max(0, T - R);
  const terpakai = 100 - pct;
  const sisaIdeal = Math.min(100, (R / T) * 100);
  const delta = pct - sisaIdeal;
  const status = statusDariDelta(pct, delta);
  const mode: ModeTarget = T < 48 ? "per-jam" : R < 24 ? "jatah" : "per-hari";
  const lajuPerJam = E >= AMBANG_PROYEKSI * T ? terpakai / E : null;
  const resetMelebihiPeriode = R > T;

  let proyeksi: Proyeksi | null = null;
  if (pct > 0 && !resetMelebihiPeriode) {
    proyeksi =
      lajuPerJam === null
        ? { jenis: "belum-tersedia" }
        : hitungProyeksi(pct, R, lajuPerJam);
  }

  return {
    tipe: "ok",
    pct,
    jam: T,
    resetAt,
    sisaJam: R,
    berlaluJam: E,
    terpakai,
    waktuBerlalu: Math.min(100, (E / T) * 100),
    sisaIdeal,
    delta,
    status,
    mode,
    targetPerHari: R < 24 ? pct : pct / (R / 24),
    targetPerJam: pct / R,
    lajuAwalPerHari: T >= 24 ? 100 / (T / 24) : null,
    lajuPerJam,
    proyeksi,
    resetMelebihiPeriode,
  };
}

export interface BarisJadwal {
  waktu: number;
  sisaPct: number;
  /** Baris penutup "Reset" (0%). */
  reset: boolean;
}

export interface Jadwal {
  baris: BarisJadwal[];
  terpotong: boolean;
}

/**
 * Jadwal sisa yang disarankan: tiap 24 jam dari sekarang (tiap 1 jam bila T < 48),
 * turun linear ke 0 saat reset. Maksimal 60 baris.
 */
export function buatJadwal(
  l: { jam: number; pct: number; resetAt: number },
  sekarang: number,
): Jadwal | null {
  const total = l.resetAt - sekarang;
  if (!(total > 0) || l.pct <= 0) return null;
  const langkah = (l.jam < 48 ? 1 : 24) * MS_JAM;
  const jumlahTitik = Math.ceil(total / langkah);
  const jumlahBaris = jumlahTitik + 1;
  const dipakai = Math.min(jumlahBaris, BATAS_BARIS_JADWAL);
  const baris: BarisJadwal[] = [];
  for (let i = 0; i < dipakai; i++) {
    if (i === jumlahTitik) {
      baris.push({ waktu: l.resetAt, sisaPct: 0, reset: true });
      continue;
    }
    const t = sekarang + i * langkah;
    baris.push({
      waktu: t,
      sisaPct: (l.pct * (l.resetAt - t)) / total,
      reset: false,
    });
  }
  return { baris, terpotong: jumlahBaris > BATAS_BARIS_JADWAL };
}

/**
 * Reset sudah lewat: geser `resetAt` ke depan kelipatan periode (hasilnya pertama
 * kali > sekarang) dan isi ulang `pct` = 100.
 */
export function mulaiPeriodeBaru(l: Limit, sekarang: number): Limit {
  if (l.resetAt === null || !(l.jam > 0) || l.resetAt > sekarang) return l;
  const periode = l.jam * MS_JAM;
  const k = Math.floor((sekarang - l.resetAt) / periode) + 1;
  return { ...l, pct: 100, resetAt: Math.round(l.resetAt + k * periode) };
}
