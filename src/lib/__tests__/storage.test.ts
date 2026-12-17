import { afterEach, describe, expect, it, vi } from "vitest";
import { STATE_AWAL } from "../akun";
import { hapusSemuaData, muat, muatKode, simpan, simpanKode } from "../storage";
import { KUNCI_KODE, KUNCI_V1, KUNCI_V2, type Penyimpanan } from "../types";

function pasangWindow(localStorage: unknown) {
  vi.stubGlobal("window", {
    get localStorage() {
      if (localStorage instanceof Error) throw localStorage;
      return localStorage;
    },
  });
}

function storageMemori(awal: Record<string, string> = {}) {
  const data = new Map(Object.entries(awal));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("storage: localStorage tidak tersedia atau rusak", () => {
  it("tanpa window (build/server): muat → null, simpan dan hapus tidak melempar", () => {
    expect(muat()).toBeNull();
    expect(() => simpan(STATE_AWAL)).not.toThrow();
    expect(() => hapusSemuaData()).not.toThrow();
  });

  it("akses localStorage melempar (diblokir): semuanya diam-diam", () => {
    pasangWindow(new Error("SecurityError"));
    expect(muat()).toBeNull();
    expect(() => simpan(STATE_AWAL)).not.toThrow();
    expect(() => hapusSemuaData()).not.toThrow();
  });

  it("setItem melempar (kuota penuh): tidak melempar", () => {
    pasangWindow({
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {},
    });
    expect(() => simpan(STATE_AWAL)).not.toThrow();
  });

  it("isi rusak: muat → null, halaman jatuh ke keadaan awal", () => {
    pasangWindow(storageMemori({ [KUNCI_V2]: "{bukan json" }));
    expect(muat()).toBeNull();
  });
});

describe("storage: baca dan tulis", () => {
  it("simpan lalu muat mengembalikan data yang sama", () => {
    const mem = storageMemori();
    pasangWindow(mem);
    const data: Penyimpanan = {
      versi: 2,
      aktif: "a",
      akun: [
        {
          id: "a",
          nama: "Utama",
          penyedia: "Claude",
          limit: [{ jenis: "mingguan", jam: 168, pct: 80, resetAt: 123 }],
        },
      ],
    };
    simpan(data);
    expect(muat()).toEqual(data);
  });

  it("simpanKode lalu muatKode mengembalikan kode yang valid, menolak yang rusak", () => {
    const mem = storageMemori();
    pasangWindow(mem);
    const kode = "AbCdEf0123456789-_XyZw";
    simpanKode(kode);
    expect(muatKode()).toBe(kode);

    mem.data.set(KUNCI_KODE, "tidak-valid");
    expect(muatKode()).toBeNull();
  });

  it("hapusSemuaData membuang kunci v1, v2, dan kode", () => {
    const mem = storageMemori({
      [KUNCI_V1]: "{}",
      [KUNCI_V2]: "{}",
      [KUNCI_KODE]: "AbCdEf0123456789-_XyZw",
    });
    pasangWindow(mem);
    hapusSemuaData();
    expect(mem.data.size).toBe(0);
  });
});
