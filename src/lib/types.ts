export type JenisLimit = "mingguan" | "harian" | "sesi" | "kustom";

/** Satu limit berperiode. `resetAt` = epoch ms; `pct` = persen tersisa. */
export interface Limit {
  jenis: JenisLimit;
  /** Panjang periode (jam). Untuk jenis selain kustom selalu sama dengan preset. */
  jam: number;
  pct: number | null;
  resetAt: number | null;
}

export interface Akun {
  id: string;
  nama: string;
  /** Label saja; tidak memengaruhi hitungan atau peringkat. */
  penyedia?: string;
  limit: Limit[];
}

export interface Penyimpanan {
  versi: 2;
  aktif: string;
  akun: Akun[];
}

export const JAM_PRESET = { mingguan: 168, harian: 24, sesi: 5 } as const;
export const JAM_KUSTOM_AWAL = 168;

export const JENIS_LIMIT: readonly JenisLimit[] = [
  "mingguan",
  "harian",
  "sesi",
  "kustom",
];

export const BATAS_AKUN = 10;
export const BATAS_LIMIT = 3;
export const BATAS_NAMA = 30;
export const BATAS_PENYEDIA = 20;

export const KUNCI_V1 = "kalkulator-limit-v1";
export const KUNCI_V2 = "kalkulator-limit-v2";
export const KUNCI_KODE = "kalkulator-limit-kode";
export const JUMLAH_SLOT = 3;

export type NomorSlot = 1 | 2 | 3;

export interface RingkasanSlot {
  nomor: NomorSlot;
  nama: string;
  jumlahAkun: number;
  diubah: number;
}

export interface SlotLengkap extends RingkasanSlot {
  data: Penyimpanan;
}
