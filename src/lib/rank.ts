import { hitung, statusDariDelta, type Perhitungan } from "./calc";
import type { Akun, Limit } from "./types";

const EPS = 1e-9;

export type Alasan =
  | { jenis: "tertahan"; sampai: number }
  | { jenis: "belum-lengkap" }
  | { jenis: "kedaluwarsa" };

export interface AkunLayak {
  akun: Akun;
  /** Hasil hitung limit penentu. */
  penentu: Perhitungan;
}

export interface AkunTidakLayak {
  akun: Akun;
  alasan: Alasan;
}

export type Saran =
  { jenis: "tertinggal"; akun: Akun; gap: number } | { jenis: "longgar"; akun: Akun };

export interface Peringkat {
  layak: AkunLayak[];
  tidakLayak: AkunTidakLayak[];
  saran: Saran | null;
  /** Hanya bila semua akun tertahan: yang paling cepat bisa dipakai lagi. */
  tercepat: { akun: Akun; sampai: number } | null;
  /** True bila periode limit penentu berbeda antar akun layak (delta hanya kasar sebanding). */
  periodePenentuBerbeda: boolean;
}

/** Limit habis yang masih berlaku (reset belum lewat). */
function limitMenahan(l: Limit, sekarang: number): boolean {
  return l.pct === 0 && l.resetAt !== null && l.resetAt > sekarang;
}

/** Limit berperiode terpanjang yang terisi lengkap; seri → reset terdekat. */
function pilihPenentu(akun: Akun, sekarang: number): Limit | null {
  let terbaik: Limit | null = null;
  for (const l of akun.limit) {
    if (hitung(l, sekarang).tipe === "galat") continue;
    if (
      terbaik === null ||
      l.jam > terbaik.jam ||
      (l.jam === terbaik.jam && (l.resetAt as number) < (terbaik.resetAt as number))
    ) {
      terbaik = l;
    }
  }
  return terbaik;
}

function klasifikasi(akun: Akun, sekarang: number): AkunLayak | AkunTidakLayak {
  const menahan = akun.limit.filter((l) => limitMenahan(l, sekarang));
  if (menahan.length > 0) {
    const sampai = Math.max(...menahan.map((l) => l.resetAt as number));
    return { akun, alasan: { jenis: "tertahan", sampai } };
  }
  const penentu = pilihPenentu(akun, sekarang);
  if (penentu === null) return { akun, alasan: { jenis: "belum-lengkap" } };
  const hasil = hitung(penentu, sekarang);
  if (hasil.tipe !== "ok") return { akun, alasan: { jenis: "kedaluwarsa" } };
  return { akun, penentu: hasil };
}

/**
 * Peringkat antar akun (PRD 6.1). Penyedia tidak dibaca di sini: tidak memengaruhi urutan.
 * Urut delta menurun; seri → reset terdekat; seri lagi → urutan masukan (sort stabil).
 */
export function rankAccounts(akun: readonly Akun[], sekarang: number): Peringkat {
  const layak: AkunLayak[] = [];
  const tidakLayak: AkunTidakLayak[] = [];
  for (const a of akun) {
    const k = klasifikasi(a, sekarang);
    if ("penentu" in k) layak.push(k);
    else tidakLayak.push(k);
  }

  layak.sort((a, b) => {
    const selisih = b.penentu.delta - a.penentu.delta;
    if (Math.abs(selisih) > EPS) return selisih;
    return a.penentu.resetAt - b.penentu.resetAt;
  });

  let saran: Saran | null = null;
  const pertama = layak[0];
  if (pertama) {
    saran =
      statusDariDelta(pertama.penentu.pct, pertama.penentu.delta) === "belakang"
        ? { jenis: "tertinggal", akun: pertama.akun, gap: pertama.penentu.delta }
        : { jenis: "longgar", akun: pertama.akun };
  }

  let tercepat: Peringkat["tercepat"] = null;
  if (
    layak.length === 0 &&
    tidakLayak.length > 0 &&
    tidakLayak.every((t) => t.alasan.jenis === "tertahan")
  ) {
    for (const t of tidakLayak) {
      if (t.alasan.jenis !== "tertahan") continue;
      if (tercepat === null || t.alasan.sampai < tercepat.sampai) {
        tercepat = { akun: t.akun, sampai: t.alasan.sampai };
      }
    }
  }

  return {
    layak,
    tidakLayak,
    saran,
    tercepat,
    periodePenentuBerbeda: new Set(layak.map((l) => l.penentu.jam)).size > 1,
  };
}
