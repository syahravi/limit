import { muatPenyimpanan } from "./migrate";
import { kodeValid } from "./slot";
import { KUNCI_KODE, KUNCI_V1, KUNCI_V2, type Penyimpanan } from "./types";

/** localStorage bisa tidak ada atau melempar (mode privat, diblokir): selalu null/diam-diam. */
function ambilStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function muat(): Penyimpanan | null {
  const s = ambilStorage();
  if (s === null) return null;
  try {
    return muatPenyimpanan((k) => s.getItem(k));
  } catch {
    return null;
  }
}

export function simpan(data: Penyimpanan): void {
  try {
    ambilStorage()?.setItem(KUNCI_V2, JSON.stringify(data));
  } catch {
    // Kuota penuh atau diblokir: halaman tetap jalan tanpa persistensi.
  }
}

export function muatKode(): string | null {
  const s = ambilStorage();
  if (s === null) return null;
  try {
    const nilai = s.getItem(KUNCI_KODE);
    return kodeValid(nilai) ? nilai : null;
  } catch {
    return null;
  }
}

export function simpanKode(kode: string): void {
  if (!kodeValid(kode)) return;
  try {
    ambilStorage()?.setItem(KUNCI_KODE, kode);
  } catch {
    // Kuota penuh atau diblokir: diam-diam.
  }
}

/** "Hapus semua data": v1, v2, dan kode tautan simpan lokal. */
export function hapusSemuaData(): void {
  try {
    const s = ambilStorage();
    s?.removeItem(KUNCI_V2);
    s?.removeItem(KUNCI_V1);
    s?.removeItem(KUNCI_KODE);
  } catch {
    // diam-diam
  }
}
