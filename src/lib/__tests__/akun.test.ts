import { describe, expect, it } from "vitest";
import {
  STATE_AWAL,
  akunKosong,
  namaUnik,
  reduksi,
  tentukanNama,
  type PerubahanLimit,
} from "../akun";
import { MS_JAM } from "../calc";
import { BATAS_AKUN, BATAS_LIMIT, type Akun, type Penyimpanan } from "../types";

function state(...akun: Akun[]): Penyimpanan {
  return { versi: 2, aktif: akun[0]?.id ?? "", akun };
}

const dua = (): Penyimpanan =>
  state(
    {
      id: "a",
      nama: "Utama",
      penyedia: "Claude",
      limit: [
        { jenis: "mingguan", jam: 168, pct: 80, resetAt: 1000 },
        { jenis: "kustom", jam: 72, pct: 10, resetAt: 2000 },
      ],
    },
    {
      id: "b",
      nama: "Kantor",
      limit: [{ jenis: "harian", jam: 24, pct: 50, resetAt: 3000 }],
    },
  );

describe("hapus akun", () => {
  it("hapus akun terakhir → satu akun kosong 'Akun 1', tidak pernah nol akun", () => {
    const s = reduksi(state(akunKosong("a", "Utama")), {
      tipe: "hapus-akun",
      id: "a",
      idPengganti: "baru",
    });
    expect(s.akun).toHaveLength(1);
    expect(s.akun[0]).toMatchObject({
      id: "baru",
      nama: "Akun 1",
      limit: [{ pct: null, resetAt: null }],
    });
    expect(s.aktif).toBe("baru");
  });

  it("hapus akun aktif → aktif pindah ke akun pertama", () => {
    const hasil = reduksi(
      { ...dua(), aktif: "b" },
      {
        tipe: "hapus-akun",
        id: "b",
        idPengganti: "x",
      },
    );
    expect(hasil.aktif).toBe("a");
  });

  it("hapus akun non-aktif → aktif tetap; akun lain tidak berubah", () => {
    const s = { ...dua(), aktif: "b" };
    const hasil = reduksi(s, { tipe: "hapus-akun", id: "a", idPengganti: "x" });
    expect(hasil.aktif).toBe("b");
    expect(hasil.akun[0]).toBe(s.akun[1]);
  });
});

describe("duplikat akun", () => {
  it("menyalin penyedia dan jenis limit; pct dan resetAt dikosongkan", () => {
    const s = reduksi(dua(), { tipe: "duplikat-akun", id: "a", idBaru: "salinan" });
    expect(s.akun[1]).toMatchObject({
      id: "salinan",
      nama: "Utama (2)",
      penyedia: "Claude",
      limit: [
        { jenis: "mingguan", jam: 168, pct: null, resetAt: null },
        { jenis: "kustom", jam: 72, pct: null, resetAt: null },
      ],
    });
    expect(s.aktif).toBe("salinan");
    expect(s.akun.map((a) => a.id)).toEqual(["a", "salinan", "b"]);
  });

  it("tidak mengubah akun sumber maupun akun lain", () => {
    const awal = dua();
    const s = reduksi(awal, { tipe: "duplikat-akun", id: "a", idBaru: "s" });
    expect(s.akun[0]).toBe(awal.akun[0]);
    expect(s.akun[2]).toBe(awal.akun[1]);
  });

  it("duplikat berulang memberi akhiran naik (2), (3)", () => {
    let s = dua();
    s = reduksi(s, { tipe: "duplikat-akun", id: "a", idBaru: "s1" });
    s = reduksi(s, { tipe: "duplikat-akun", id: "a", idBaru: "s2" });
    expect(s.akun.map((a) => a.nama)).toEqual([
      "Utama",
      "Utama (3)",
      "Utama (2)",
      "Kantor",
    ]);
  });

  it("penyedia kosong tidak membuat field penyedia", () => {
    const s = reduksi(dua(), { tipe: "duplikat-akun", id: "b", idBaru: "s" });
    expect(s.akun[2]).not.toHaveProperty("penyedia");
  });
});

describe("tambah akun dan batas", () => {
  it("nama default angka terkecil yang belum dipakai, dan jadi aktif", () => {
    const s = reduksi(state(akunKosong("a", "Akun 1"), akunKosong("b", "Akun 3")), {
      tipe: "tambah-akun",
      id: "c",
    });
    expect(s.akun[2]?.nama).toBe("Akun 2");
    expect(s.aktif).toBe("c");
  });

  it("tambah dan duplikat ditolak pada 10 akun", () => {
    let s = STATE_AWAL;
    for (let i = 0; i < BATAS_AKUN; i++) {
      s = reduksi(s, { tipe: "tambah-akun", id: `x${i}` });
    }
    expect(s.akun).toHaveLength(BATAS_AKUN);
    expect(reduksi(s, { tipe: "tambah-akun", id: "lagi" })).toBe(s);
    expect(reduksi(s, { tipe: "duplikat-akun", id: "x0", idBaru: "lagi" })).toBe(s);
  });
});

describe("ganti nama dan penyedia", () => {
  it("nama kosong → default; kembar → akhiran (2); akun lain utuh", () => {
    const awal = dua();
    const kosong = reduksi(awal, {
      tipe: "ganti-nama",
      id: "b",
      nama: "  ",
      penyedia: "",
    });
    expect(kosong.akun[1]?.nama).toBe("Akun 1");
    const kembar = reduksi(awal, {
      tipe: "ganti-nama",
      id: "b",
      nama: "utama",
      penyedia: "",
    });
    expect(kembar.akun[1]?.nama).toBe("utama (2)");
    expect(kembar.akun[0]).toBe(awal.akun[0]);
  });

  it("mengganti ke namanya sendiri tidak diberi akhiran", () => {
    const s = reduksi(dua(), {
      tipe: "ganti-nama",
      id: "a",
      nama: "Utama",
      penyedia: "Claude",
    });
    expect(s.akun[0]?.nama).toBe("Utama");
  });

  it("nama dipotong 30 karakter; penyedia dipotong 20; penyedia kosong dihapus", () => {
    const s = reduksi(dua(), {
      tipe: "ganti-nama",
      id: "a",
      nama: "n".repeat(50),
      penyedia: "p".repeat(40),
    });
    expect(s.akun[0]?.nama).toHaveLength(30);
    expect(s.akun[0]?.penyedia).toBe("p".repeat(20));
    const kosong = reduksi(s, { tipe: "ganti-nama", id: "a", nama: "x", penyedia: " " });
    expect(kosong.akun[0]).not.toHaveProperty("penyedia");
  });

  it("akhiran tidak melewati 30 karakter", () => {
    const panjang = "n".repeat(30);
    const hasil = namaUnik(panjang, [panjang]);
    expect(hasil).toHaveLength(30);
    expect(hasil.endsWith(" (2)")).toBe(true);
    expect(tentukanNama("", ["Akun 1"])).toBe("Akun 2");
  });
});

describe("limit", () => {
  it("ubah limit hanya menyentuh limit itu; akun lain tidak berubah", () => {
    const awal = dua();
    const s = reduksi(awal, {
      tipe: "ubah-limit",
      id: "a",
      indeks: 0,
      perubahan: { pct: 42 },
    });
    expect(s.akun[0]?.limit[0]?.pct).toBe(42);
    expect(s.akun[0]?.limit[1]).toBe(awal.akun[0]?.limit[1]);
    expect(s.akun[1]).toBe(awal.akun[1]);
  });

  it("jenis preset memaksa jam preset; kustom mempertahankan jam", () => {
    const ubah = (s: Penyimpanan, perubahan: PerubahanLimit) =>
      reduksi(s, { tipe: "ubah-limit", id: "a", indeks: 1, perubahan });
    const harian = ubah(dua(), { jenis: "harian" });
    expect(harian.akun[0]?.limit[1]).toMatchObject({ jenis: "harian", jam: 24 });
    const kustom = ubah(harian, { jenis: "kustom", jam: 12 });
    expect(kustom.akun[0]?.limit[1]).toMatchObject({ jenis: "kustom", jam: 12 });
    expect(ubah(harian, { jam: 99 }).akun[0]?.limit[1]?.jam).toBe(24);
  });

  it("maksimal 3 limit; minimal 1", () => {
    const tiga = reduksi(dua(), { tipe: "tambah-limit", id: "a" });
    expect(tiga.akun[0]?.limit).toHaveLength(BATAS_LIMIT);
    expect(reduksi(tiga, { tipe: "tambah-limit", id: "a" })).toBe(tiga);
    const awal = dua();
    expect(reduksi(awal, { tipe: "hapus-limit", id: "b", indeks: 0 })).toBe(awal);
  });

  it("limit baru memakai jenis yang belum ada pada akun", () => {
    const s = reduksi(dua(), { tipe: "tambah-limit", id: "b" });
    expect(s.akun[1]?.limit.map((l) => l.jenis)).toEqual(["harian", "mingguan"]);
  });

  it("periode baru hanya mengubah satu limit", () => {
    const awal = dua();
    const s = reduksi(awal, {
      tipe: "periode-baru",
      id: "a",
      indeks: 0,
      sekarang: 1000 + 5 * MS_JAM,
    });
    expect(s.akun[0]?.limit[0]).toMatchObject({ pct: 100, resetAt: 1000 + 168 * MS_JAM });
    expect(s.akun[0]?.limit[1]).toBe(awal.akun[0]?.limit[1]);
    expect(s.akun[1]).toBe(awal.akun[1]);
  });
});

describe("hapus semua", () => {
  it("kembali ke keadaan awal", () => {
    expect(reduksi(dua(), { tipe: "hapus-semua" })).toBe(STATE_AWAL);
  });
});
