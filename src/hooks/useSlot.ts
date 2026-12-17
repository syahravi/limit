import { useCallback, useEffect, useReducer, useRef } from "react";
import { bacaKodeDariHash, bacaKodeDariMasukan, buatKode } from "../lib/slot";
import {
  ambilSlot,
  daftarSlot,
  hapusSlot,
  simpanSlot,
  type GalatSlotApi,
  type HasilSlotApi,
} from "../lib/slotApi";
import { muatKode, simpanKode } from "../lib/storage";
import type {
  NomorSlot,
  Penyimpanan,
  RingkasanSlot,
  SlotLengkap,
} from "../lib/types";

export type StatusSlot = "diam" | "memuat" | "siap" | "galat";
export type PetaRingkasan = Record<NomorSlot, RingkasanSlot | null>;
type PetaDasar = Record<NomorSlot, number | null>;

const RINGKASAN_KOSONG = (): PetaRingkasan => ({ 1: null, 2: null, 3: null });
const DASAR_KOSONG = (): PetaDasar => ({ 1: null, 2: null, 3: null });

interface StateSlot {
  kode: string | null;
  status: StatusSlot;
  ringkasan: PetaRingkasan;
  galat: GalatSlotApi | null;
  sibuk: boolean;
  dibukaDariTautan: boolean;
}

const STATE_AWAL_SLOT: StateSlot = {
  kode: null,
  status: "diam",
  ringkasan: { 1: null, 2: null, 3: null },
  galat: null,
  sibuk: false,
  dibukaDariTautan: false,
};

type AksiSlot =
  | { tipe: "pasang-awal"; kode: string | null; dariTautan: boolean }
  | { tipe: "pakai-kode"; kode: string }
  | { tipe: "mulai-daftar" }
  | { tipe: "selesai-daftar"; kode: string; hasil: HasilSlotApi<RingkasanSlot[]> }
  | { tipe: "mulai-aksi" }
  | {
      tipe: "selesai-simpan";
      kode: string;
      nomor: NomorSlot;
      hasil: HasilSlotApi<RingkasanSlot>;
    }
  | {
      tipe: "selesai-muat";
      kode: string;
      nomor: NomorSlot;
      hasil: HasilSlotApi<SlotLengkap>;
    }
  | {
      tipe: "selesai-hapus";
      kode: string;
      nomor: NomorSlot;
      hasil: HasilSlotApi<null>;
    };

function reduksiSlot(s: StateSlot, aksi: AksiSlot): StateSlot {
  switch (aksi.tipe) {
    case "pasang-awal":
      return {
        ...STATE_AWAL_SLOT,
        kode: aksi.kode,
        dibukaDariTautan: aksi.dariTautan,
      };
    case "pakai-kode":
      return {
        ...STATE_AWAL_SLOT,
        kode: aksi.kode,
      };
    case "mulai-daftar":
      return { ...s, sibuk: true, status: "memuat", galat: null };
    case "selesai-daftar": {
      if (s.kode !== aksi.kode) return s;
      if (!aksi.hasil.ok) {
        return { ...s, sibuk: false, status: "galat", galat: aksi.hasil.galat };
      }
      const ringkasan = RINGKASAN_KOSONG();
      for (const item of aksi.hasil.data) {
        ringkasan[item.nomor] = item;
      }
      return { ...s, sibuk: false, status: "siap", ringkasan, galat: null };
    }
    case "mulai-aksi":
      return { ...s, sibuk: true, galat: null };
    case "selesai-simpan": {
      if (s.kode !== aksi.kode) return s;
      if (!aksi.hasil.ok) {
        return {
          ...s,
          sibuk: false,
          galat: aksi.hasil.galat === "basi" ? null : aksi.hasil.galat,
        };
      }
      return {
        ...s,
        sibuk: false,
        status: "siap",
        galat: null,
        ringkasan: { ...s.ringkasan, [aksi.nomor]: aksi.hasil.data },
      };
    }
    case "selesai-muat": {
      if (s.kode !== aksi.kode) return s;
      if (!aksi.hasil.ok) {
        const ringkasan =
          aksi.hasil.galat === "tidak-ada"
            ? { ...s.ringkasan, [aksi.nomor]: null }
            : s.ringkasan;
        return { ...s, sibuk: false, ringkasan, galat: aksi.hasil.galat };
      }
      const { data: _d, ...info } = aksi.hasil.data;
      void _d;
      return {
        ...s,
        sibuk: false,
        status: "siap",
        galat: null,
        ringkasan: { ...s.ringkasan, [aksi.nomor]: info },
      };
    }
    case "selesai-hapus": {
      if (s.kode !== aksi.kode) return s;
      if (!aksi.hasil.ok) {
        return { ...s, sibuk: false, galat: aksi.hasil.galat };
      }
      return {
        ...s,
        sibuk: false,
        status: "siap",
        galat: null,
        ringkasan: { ...s.ringkasan, [aksi.nomor]: null },
      };
    }
  }
}

export function teksGalatSlot(g: GalatSlotApi): string {
  switch (g) {
    case "offline":
      return "Tidak bisa terhubung ke server. Periksa koneksi internetmu.";
    case "kode":
      return "Kode tautan tidak valid.";
    case "besar":
      return "Data terlalu besar untuk disimpan (maksimal 64 KB).";
    case "data":
      return "Data tidak valid dan tidak bisa disimpan.";
    case "basi":
      return "Slot ini diubah di perangkat lain.";
    case "tidak-ada":
      return "Slot ini kosong atau sudah dihapus di server.";
    case "server":
      return "Server mengalami gangguan. Coba lagi sebentar.";
  }
}

export function useSlot() {
  const [state, dispatch] = useReducer(reduksiSlot, STATE_AWAL_SLOT);
  const dasarRef = useRef<PetaDasar>(DASAR_KOSONG());
  const kodeRef = useRef<string | null>(null);

  const muatDaftar = useCallback(
    async (kodeTarget?: string): Promise<HasilSlotApi<RingkasanSlot[]>> => {
      const k = kodeTarget ?? kodeRef.current;
      if (!k) return { ok: false, galat: "kode" };
      dispatch({ tipe: "mulai-daftar" });
      const hasil = await daftarSlot(k);
      if (kodeRef.current === k && hasil.ok) {
        const dasarBaru = DASAR_KOSONG();
        for (const item of hasil.data) {
          dasarBaru[item.nomor] = item.diubah;
        }
        dasarRef.current = dasarBaru;
      }
      dispatch({ tipe: "selesai-daftar", kode: k, hasil });
      return hasil;
    },
    [],
  );

  // Baca hash dan localStorage setelah mount agar render awal identik dengan HTML statis.
  useEffect(() => {
    const tanganiHash = () => {
      const dariHash = bacaKodeDariHash(window.location.hash);
      if (!dariHash) return false;
      simpanKode(dariHash);
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
      kodeRef.current = dariHash;
      dasarRef.current = DASAR_KOSONG();
      dispatch({ tipe: "pasang-awal", kode: dariHash, dariTautan: true });
      void muatDaftar(dariHash);
      return true;
    };

    if (!tanganiHash()) {
      const dariLokal = muatKode();
      if (dariLokal) {
        kodeRef.current = dariLokal;
        dispatch({ tipe: "pasang-awal", kode: dariLokal, dariTautan: false });
      }
    }

    const onHashChange = () => {
      tanganiHash();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [muatDaftar]);

  const simpanKe = useCallback(
    async (
      nomor: NomorSlot,
      nama: string,
      data: Penyimpanan,
      paksa = false,
    ): Promise<HasilSlotApi<RingkasanSlot>> => {
      let k = kodeRef.current;
      if (!k) {
        k = buatKode();
        simpanKode(k);
        kodeRef.current = k;
        dasarRef.current = DASAR_KOSONG();
        dispatch({ tipe: "pakai-kode", kode: k });
      }
      const dasar = dasarRef.current[nomor];
      dispatch({ tipe: "mulai-aksi" });
      const hasil = await simpanSlot(k, nomor, { nama, data, dasar, paksa });
      if (kodeRef.current === k && hasil.ok) {
        dasarRef.current = { ...dasarRef.current, [nomor]: hasil.data.diubah };
      }
      dispatch({ tipe: "selesai-simpan", kode: k, nomor, hasil });
      return hasil;
    },
    [],
  );

  const muatDari = useCallback(
    async (nomor: NomorSlot): Promise<HasilSlotApi<Penyimpanan>> => {
      const k = kodeRef.current;
      if (!k) return { ok: false, galat: "kode" };
      dispatch({ tipe: "mulai-aksi" });
      const hasil = await ambilSlot(k, nomor);
      if (kodeRef.current === k) {
        if (hasil.ok) {
          dasarRef.current = { ...dasarRef.current, [nomor]: hasil.data.diubah };
        } else if (hasil.galat === "tidak-ada") {
          dasarRef.current = { ...dasarRef.current, [nomor]: null };
        }
      }
      dispatch({ tipe: "selesai-muat", kode: k, nomor, hasil });
      return hasil.ok ? { ok: true, data: hasil.data.data } : hasil;
    },
    [],
  );

  const hapus = useCallback(async (nomor: NomorSlot): Promise<HasilSlotApi<null>> => {
    const k = kodeRef.current;
    if (!k) return { ok: false, galat: "kode" };
    dispatch({ tipe: "mulai-aksi" });
    const hasil = await hapusSlot(k, nomor);
    if (kodeRef.current === k && hasil.ok) {
      dasarRef.current = { ...dasarRef.current, [nomor]: null };
    }
    dispatch({ tipe: "selesai-hapus", kode: k, nomor, hasil });
    return hasil;
  }, []);

  const pakaiTautan = useCallback(
    async (teks: string): Promise<boolean> => {
      const baru = bacaKodeDariMasukan(teks);
      if (!baru) return false;
      simpanKode(baru);
      kodeRef.current = baru;
      dasarRef.current = DASAR_KOSONG();
      dispatch({ tipe: "pakai-kode", kode: baru });
      await muatDaftar(baru);
      return true;
    },
    [muatDaftar],
  );

  return {
    ...state,
    muatDaftar,
    simpanKe,
    muatDari,
    hapus,
    pakaiTautan,
  };
}
