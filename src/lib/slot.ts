import { potongNama } from "./akun";
import { bacaV2 } from "./migrate";
import {
  JUMLAH_SLOT,
  type NomorSlot,
  type RingkasanSlot,
  type SlotLengkap,
} from "./types";

const RE_KODE = /^[A-Za-z0-9_-]{22}$/;
const PANJANG_BYTE_KODE = 16;

type Rekam = Record<string, unknown>;

const adalahRekam = (v: unknown): v is Rekam =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function keBase64Url(bytes: Uint8Array): string {
  let biner = "";
  for (const b of bytes) {
    biner += String.fromCharCode(b);
  }
  return btoa(biner).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

/** Buat kode acak 16 byte base64url tanpa padding (22 karakter). */
export function buatKode(acak?: (buf: Uint8Array) => void): string {
  const buf = new Uint8Array(PANJANG_BYTE_KODE);
  if (acak) {
    acak(buf);
  } else {
    globalThis.crypto.getRandomValues(buf);
  }
  return keBase64Url(buf);
}

export function kodeValid(kode: unknown): kode is string {
  return typeof kode === "string" && RE_KODE.test(kode);
}

export function nomorSlotValid(n: unknown): n is NomorSlot {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= JUMLAH_SLOT;
}

/** Baca kode dari fragment `#k=<kode>`. Kembalikan null bila tidak ada atau tidak valid. */
export function bacaKodeDariHash(hash: string): string | null {
  if (!hash.startsWith("#")) return null;
  const params = new URLSearchParams(hash.slice(1));
  const kandidat = params.get("k");
  return kodeValid(kandidat) ? kandidat : null;
}

/** Baca kode dari tautan penuh (`https://.../#k=...`), `#k=...`, atau kode polos. */
export function bacaKodeDariMasukan(teks: string): string | null {
  const bersih = teks.trim();
  if (bersih === "") return null;
  if (RE_KODE.test(bersih)) return bersih;
  if (bersih.startsWith("#")) return bacaKodeDariHash(bersih);
  try {
    const url = new URL(bersih);
    return bacaKodeDariHash(url.hash);
  } catch {
    const indeksHash = bersih.indexOf("#");
    return indeksHash >= 0 ? bacaKodeDariHash(bersih.slice(indeksHash)) : null;
  }
}

export function tautanSimpan(origin: string, kode: string): string {
  return `${origin.replace(/\/+$/, "")}/#k=${kode}`;
}

export function namaSlotDefault(n: number): string {
  return `Slot ${n}`;
}

export function bacaRingkasan(v: unknown): RingkasanSlot | null {
  if (!adalahRekam(v)) return null;
  if (!nomorSlotValid(v.nomor)) return null;
  if (typeof v.nama !== "string") return null;
  if (typeof v.jumlahAkun !== "number" || !Number.isInteger(v.jumlahAkun) || v.jumlahAkun < 1) {
    return null;
  }
  if (typeof v.diubah !== "number" || !Number.isFinite(v.diubah) || v.diubah < 0) {
    return null;
  }
  const nama = potongNama(v.nama);
  return {
    nomor: v.nomor,
    nama: nama === "" ? namaSlotDefault(v.nomor) : nama,
    jumlahAkun: v.jumlahAkun,
    diubah: v.diubah,
  };
}

export function bacaDaftarRingkasan(v: unknown): RingkasanSlot[] | null {
  if (!adalahRekam(v) || !Array.isArray(v.slot)) return null;
  const hasil: RingkasanSlot[] = [];
  for (const item of v.slot as unknown[]) {
    const r = bacaRingkasan(item);
    if (r === null) return null;
    hasil.push(r);
  }
  return hasil;
}

export function bacaSlotLengkap(v: unknown): SlotLengkap | null {
  const ringkasan = bacaRingkasan(v);
  if (ringkasan === null || !adalahRekam(v)) return null;
  if (v.data === undefined) return null;
  const data = bacaV2(JSON.stringify(v.data));
  if (data === null) return null;
  return { ...ringkasan, data };
}
