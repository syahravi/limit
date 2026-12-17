import { bacaDaftarRingkasan, bacaRingkasan, bacaSlotLengkap } from "./slot";
import type {
  NomorSlot,
  Penyimpanan,
  RingkasanSlot,
  SlotLengkap,
} from "./types";

export type GalatSlotApi =
  | "offline"
  | "kode"
  | "besar"
  | "data"
  | "basi"
  | "tidak-ada"
  | "server";

export type HasilSlotApi<T> =
  | { ok: true; data: T }
  | { ok: false; galat: GalatSlotApi; diubahServer?: number | null };

function klasifikasiStatus(status: number): GalatSlotApi {
  switch (status) {
    case 401:
      return "kode";
    case 413:
      return "besar";
    case 400:
      return "data";
    case 409:
      return "basi";
    case 404:
      return "tidak-ada";
    default:
      return "server";
  }
}

async function bacaJsonAman(res: Response): Promise<unknown> {
  try {
    return (await res.json()) as unknown;
  } catch {
    return undefined;
  }
}

async function kirim(
  url: string,
  kode: string,
  init: RequestInit = {},
): Promise<{ ok: true; res: Response } | { ok: false; galat: "offline" }> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${kode}`);
  try {
    const res = await fetch(url, { ...init, headers });
    return { ok: true, res };
  } catch {
    return { ok: false, galat: "offline" };
  }
}

async function tanganiGalat(res: Response): Promise<HasilSlotApi<never>> {
  const galat = klasifikasiStatus(res.status);
  if (galat === "basi") {
    const body = await bacaJsonAman(res);
    const diubah =
      typeof body === "object" &&
      body !== null &&
      "diubah" in body &&
      typeof (body as { diubah: unknown }).diubah === "number" &&
      Number.isFinite((body as { diubah: number }).diubah)
        ? (body as { diubah: number }).diubah
        : null;
    return { ok: false, galat: "basi", diubahServer: diubah };
  }
  return { ok: false, galat };
}

export async function daftarSlot(kode: string): Promise<HasilSlotApi<RingkasanSlot[]>> {
  const hasil = await kirim("/api/slot", kode, { method: "GET" });
  if (!hasil.ok) return hasil;
  if (!hasil.res.ok) return tanganiGalat(hasil.res);
  const body = await bacaJsonAman(hasil.res);
  const daftar = bacaDaftarRingkasan(body);
  return daftar === null ? { ok: false, galat: "server" } : { ok: true, data: daftar };
}

export async function ambilSlot(
  kode: string,
  nomor: NomorSlot,
): Promise<HasilSlotApi<SlotLengkap>> {
  const hasil = await kirim(`/api/slot/${nomor}`, kode, { method: "GET" });
  if (!hasil.ok) return hasil;
  if (!hasil.res.ok) return tanganiGalat(hasil.res);
  const body = await bacaJsonAman(hasil.res);
  const slot = bacaSlotLengkap(body);
  return slot === null ? { ok: false, galat: "server" } : { ok: true, data: slot };
}

export async function simpanSlot(
  kode: string,
  nomor: NomorSlot,
  isi: {
    nama: string;
    data: Penyimpanan;
    dasar: number | null;
    paksa?: boolean;
  },
): Promise<HasilSlotApi<RingkasanSlot>> {
  const hasil = await kirim(`/api/slot/${nomor}`, kode, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(isi),
  });
  if (!hasil.ok) return hasil;
  if (!hasil.res.ok) return tanganiGalat(hasil.res);
  const body = await bacaJsonAman(hasil.res);
  const ringkasan = bacaRingkasan(body);
  return ringkasan === null ? { ok: false, galat: "server" } : { ok: true, data: ringkasan };
}

export async function hapusSlot(
  kode: string,
  nomor: NomorSlot,
): Promise<HasilSlotApi<null>> {
  const hasil = await kirim(`/api/slot/${nomor}`, kode, { method: "DELETE" });
  if (!hasil.ok) return hasil;
  if (!hasil.res.ok) return tanganiGalat(hasil.res);
  return { ok: true, data: null };
}
