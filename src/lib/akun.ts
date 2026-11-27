import { mulaiPeriodeBaru } from "./calc";
import {
  BATAS_AKUN,
  BATAS_LIMIT,
  BATAS_NAMA,
  BATAS_PENYEDIA,
  JAM_KUSTOM_AWAL,
  JAM_PRESET,
  type Akun,
  type JenisLimit,
  type Limit,
  type Penyimpanan,
} from "./types";

export function limitKosong(jenis: JenisLimit = "mingguan", jam?: number): Limit {
  return {
    jenis,
    jam: jenis === "kustom" ? (jam ?? JAM_KUSTOM_AWAL) : JAM_PRESET[jenis],
    pct: null,
    resetAt: null,
  };
}

export function akunKosong(id: string, nama: string): Akun {
  return { id, nama, limit: [limitKosong()] };
}

/**
 * Keadaan awal render pertama (build dan klien identik). Id tetap supaya tidak ada
 * nilai acak saat render; setelah data dibaca, id diganti dari penyimpanan.
 */
export const STATE_AWAL: Penyimpanan = {
  versi: 2,
  aktif: "awal",
  akun: [akunKosong("awal", "Akun 1")],
};

/** Id akun baru; hanya dipanggil dari event handler, tidak pernah saat render. */
export function buatId(): string {
  return `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function potongNama(s: string): string {
  return s.trim().slice(0, BATAS_NAMA).trim();
}

/** Label penyedia: dipotong 20 karakter, kosong → undefined (tag disembunyikan). */
export function bersihkanPenyedia(s: string | undefined): string | undefined {
  const t = (s ?? "").trim().slice(0, BATAS_PENYEDIA).trim();
  return t === "" ? undefined : t;
}

function adaNama(daftar: readonly string[], nama: string): boolean {
  const n = nama.toLowerCase();
  return daftar.some((x) => x.toLowerCase() === n);
}

/** "Akun 1", "Akun 2", …: angka terkecil yang belum dipakai. */
export function namaDefault(dipakai: readonly string[]): string {
  for (let n = 1; ; n++) {
    if (!adaNama(dipakai, `Akun ${n}`)) return `Akun ${n}`;
  }
}

/** Nama kembar diberi akhiran " (2)", " (3)", … tanpa melewati batas panjang. */
export function namaUnik(nama: string, dipakai: readonly string[]): string {
  const dasar = potongNama(nama);
  if (!adaNama(dipakai, dasar)) return dasar;
  for (let n = 2; ; n++) {
    const akhiran = ` (${n})`;
    const kandidat = dasar.slice(0, BATAS_NAMA - akhiran.length).trimEnd() + akhiran;
    if (!adaNama(dipakai, kandidat)) return kandidat;
  }
}

/** Nama dari masukan pengguna: kosong → nama default; kembar → akhiran. */
export function tentukanNama(masukan: string, dipakai: readonly string[]): string {
  const bersih = potongNama(masukan);
  return namaUnik(bersih === "" ? namaDefault(dipakai) : bersih, dipakai);
}

export type PerubahanLimit = Partial<Pick<Limit, "jenis" | "jam" | "pct" | "resetAt">>;

export type Aksi =
  | { tipe: "muat"; data: Penyimpanan }
  | { tipe: "tambah-akun"; id: string }
  | { tipe: "duplikat-akun"; id: string; idBaru: string }
  | { tipe: "hapus-akun"; id: string; idPengganti: string }
  | { tipe: "ganti-nama"; id: string; nama: string; penyedia: string }
  | { tipe: "pilih-akun"; id: string }
  | { tipe: "ubah-limit"; id: string; indeks: number; perubahan: PerubahanLimit }
  | { tipe: "tambah-limit"; id: string }
  | { tipe: "hapus-limit"; id: string; indeks: number }
  | { tipe: "periode-baru"; id: string; indeks: number; sekarang: number }
  | { tipe: "hapus-semua" };

function ubahAkun(state: Penyimpanan, id: string, fn: (a: Akun) => Akun): Penyimpanan {
  const indeks = state.akun.findIndex((a) => a.id === id);
  const lama = state.akun[indeks];
  if (lama === undefined) return state;
  const baru = fn(lama);
  if (baru === lama) return state;
  return { ...state, akun: state.akun.map((a, i) => (i === indeks ? baru : a)) };
}

function ubahLimitDi(a: Akun, indeks: number, fn: (l: Limit) => Limit): Akun {
  if (indeks < 0 || indeks >= a.limit.length) return a;
  return { ...a, limit: a.limit.map((l, i) => (i === indeks ? fn(l) : l)) };
}

function terapkanPerubahan(l: Limit, p: PerubahanLimit): Limit {
  const gabung = { ...l, ...p };
  // Jam hanya bebas untuk jenis kustom; preset selalu mengikuti jenisnya.
  return gabung.jenis === "kustom"
    ? gabung
    : { ...gabung, jam: JAM_PRESET[gabung.jenis] };
}

export function reduksi(state: Penyimpanan, aksi: Aksi): Penyimpanan {
  switch (aksi.tipe) {
    case "muat":
      return aksi.data;

    case "tambah-akun": {
      if (state.akun.length >= BATAS_AKUN) return state;
      const nama = namaDefault(state.akun.map((a) => a.nama));
      return {
        ...state,
        aktif: aksi.id,
        akun: [...state.akun, akunKosong(aksi.id, nama)],
      };
    }

    case "duplikat-akun": {
      if (state.akun.length >= BATAS_AKUN) return state;
      const indeks = state.akun.findIndex((a) => a.id === aksi.id);
      if (indeks < 0) return state;
      const sumber = state.akun[indeks] as Akun;
      const salinan: Akun = {
        id: aksi.idBaru,
        nama: namaUnik(
          sumber.nama,
          state.akun.map((a) => a.nama),
        ),
        limit: sumber.limit.map((l) => limitKosong(l.jenis, l.jam)),
        ...(sumber.penyedia ? { penyedia: sumber.penyedia } : {}),
      };
      const akun = [...state.akun];
      akun.splice(indeks + 1, 0, salinan);
      return { ...state, aktif: salinan.id, akun };
    }

    case "hapus-akun": {
      if (!state.akun.some((a) => a.id === aksi.id)) return state;
      const sisa = state.akun.filter((a) => a.id !== aksi.id);
      const pertama = sisa[0];
      if (!pertama) {
        return {
          versi: 2,
          aktif: aksi.idPengganti,
          akun: [akunKosong(aksi.idPengganti, "Akun 1")],
        };
      }
      return {
        ...state,
        aktif: state.aktif === aksi.id ? pertama.id : state.aktif,
        akun: sisa,
      };
    }

    case "ganti-nama": {
      const lain = state.akun.filter((a) => a.id !== aksi.id).map((a) => a.nama);
      const nama = tentukanNama(aksi.nama, lain);
      const penyedia = bersihkanPenyedia(aksi.penyedia);
      return ubahAkun(state, aksi.id, (a) => {
        const baru: Akun = { ...a, nama };
        if (penyedia) baru.penyedia = penyedia;
        else delete baru.penyedia;
        return baru;
      });
    }

    case "pilih-akun":
      return state.akun.some((a) => a.id === aksi.id) && state.aktif !== aksi.id
        ? { ...state, aktif: aksi.id }
        : state;

    case "ubah-limit":
      return ubahAkun(state, aksi.id, (a) =>
        ubahLimitDi(a, aksi.indeks, (l) => terapkanPerubahan(l, aksi.perubahan)),
      );

    case "tambah-limit":
      return ubahAkun(state, aksi.id, (a) => {
        if (a.limit.length >= BATAS_LIMIT) return a;
        const urutan: JenisLimit[] = ["mingguan", "sesi", "harian"];
        const jenis = urutan.find((j) => !a.limit.some((l) => l.jenis === j)) ?? "kustom";
        return { ...a, limit: [...a.limit, limitKosong(jenis)] };
      });

    case "hapus-limit":
      return ubahAkun(state, aksi.id, (a) =>
        a.limit.length <= 1
          ? a
          : { ...a, limit: a.limit.filter((_, i) => i !== aksi.indeks) },
      );

    case "periode-baru":
      return ubahAkun(state, aksi.id, (a) =>
        ubahLimitDi(a, aksi.indeks, (l) => mulaiPeriodeBaru(l, aksi.sekarang)),
      );

    case "hapus-semua":
      return STATE_AWAL;
  }
}
