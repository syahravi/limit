import { describe, expect, it } from "vitest";
import {
  MS_JAM,
  TOLERANSI_POIN,
  buatJadwal,
  hitung,
  mulaiPeriodeBaru,
  type Perhitungan,
} from "../calc";
import type { Limit } from "../types";

const TOL = 0.01;
const J = (jam: number) => jam * MS_JAM;

/** Waktu sekarang = 0; reset = R jam dari sekarang. */
function ok(pct: number | null, T: number, R: number | null): Perhitungan {
  const h = hitung({ pct, jam: T, resetAt: R === null ? null : J(R) }, 0);
  if (h.tipe !== "ok") throw new Error(`bukan ok: ${JSON.stringify(h)}`);
  return h;
}

function dekat(nilai: number, harapan: number) {
  expect(Math.abs(nilai - harapan)).toBeLessThanOrEqual(TOL);
}

// PRD bagian 9. Kolom: pct, T, R, target/hari, target/jam, sisa ideal, delta, status.
const VEKTOR = [
  [1, 80, 168, 96, 20, 0.83, 57.14, 22.86, "belakang"],
  [2, 90, 168, 120, 18, 0.75, 71.43, 18.57, "belakang"],
  [3, 50, 168, 84, 14.29, 0.6, 50, 0, "sesuai"],
  [4, 20, 168, 120, 4, 0.17, 71.43, -51.43, "depan"],
  [5, 0, 168, 84, 0, 0, 50, -50, "habis"],
  [6, 60, 5, 2, 60, 30, 40, 20, "belakang"],
  [7, 30, 168, 10, 30, 3, 5.95, 24.05, "belakang"],
  [8, 100, 24, 48, 50, 2.08, 100, 0, "sesuai"],
  [9, 100, 168, 167.5, 14.33, 0.6, 99.7, 0.3, "sesuai"],
  [10, 57.2, 168, 96, 14.3, 0.6, 57.14, 0.06, "sesuai"],
] as const;

describe("vektor uji PRD bagian 9", () => {
  it.each(VEKTOR)(
    "#%i pct=%f T=%f R=%f",
    (_no, pct, T, R, perHari, perJam, ideal, delta, status) => {
      const h = ok(pct, T, R);
      dekat(h.targetPerHari, perHari);
      dekat(h.targetPerJam, perJam);
      dekat(h.sisaIdeal, ideal);
      dekat(h.delta, delta);
      expect(h.status).toBe(status);
    },
  );

  it("#1 proyeksi: sisa 53,33 saat reset, laju 6,67/hari", () => {
    const p = ok(80, 168, 96).proyeksi;
    expect(p?.jenis).toBe("sisa");
    if (p?.jenis !== "sisa") return;
    dekat(p.sisaPct, 53.33);
    dekat(p.lajuPerHari, 6.67);
  });

  it("#2 proyeksi: sisa 65 saat reset, laju 5/hari", () => {
    const p = ok(90, 168, 120).proyeksi;
    if (p?.jenis !== "sisa") throw new Error("harus sisa");
    dekat(p.sisaPct, 65);
    dekat(p.lajuPerHari, 5);
  });

  it("#3 proyeksi: habis tepat saat reset (bukan '0 menit sebelum reset')", () => {
    expect(ok(50, 168, 84).proyeksi?.jenis).toBe("tepat");
  });

  it("#4 proyeksi: habis dalam 12 jam, 108 jam sebelum reset, laju 40/hari", () => {
    const p = ok(20, 168, 120).proyeksi;
    if (p?.jenis !== "habis-lebih-awal") throw new Error("harus habis-lebih-awal");
    dekat(p.habisDalamJam, 12);
    dekat(p.sebelumResetJam, 108);
    dekat(p.lajuPerHari, 40);
  });

  it("#5 pct = 0: proyeksi dan jadwal disembunyikan", () => {
    const h = ok(0, 168, 84);
    expect(h.proyeksi).toBeNull();
    expect(buatJadwal({ pct: 0, jam: 168, resetAt: J(84) }, 0)).toBeNull();
  });

  it("#6 proyeksi: sisa 33,33 saat reset; mode per jam", () => {
    const h = ok(60, 5, 2);
    expect(h.mode).toBe("per-jam");
    if (h.proyeksi?.jenis !== "sisa") throw new Error("harus sisa");
    dekat(h.proyeksi.sisaPct, 33.33);
  });

  it("#7 R < 24: jatah penuh; proyeksi sisa 25,57", () => {
    const h = ok(30, 168, 10);
    expect(h.mode).toBe("jatah");
    if (h.proyeksi?.jenis !== "sisa") throw new Error("harus sisa");
    dekat(h.proyeksi.sisaPct, 25.57);
  });

  it("#8 R > T: peringatan, proyeksi disembunyikan, E = 0", () => {
    const h = ok(100, 24, 48);
    expect(h.resetMelebihiPeriode).toBe(true);
    expect(h.proyeksi).toBeNull();
    expect(h.berlaluJam).toBe(0);
    expect(h.waktuBerlalu).toBe(0);
  });

  it("#9 E < 2% T: proyeksi belum tersedia (bukan angka)", () => {
    const h = ok(100, 168, 167.5);
    expect(h.proyeksi).toEqual({ jenis: "belum-tersedia" });
    expect(h.lajuPerJam).toBeNull();
  });

  it("contoh brief: sisa 80%, reset 4 hari lagi → 20% per hari, belakang", () => {
    const h = ok(80, 168, 96);
    dekat(h.targetPerHari, 20);
    expect(h.status).toBe("belakang");
  });
});

describe("batas toleransi status", () => {
  // T = 100, R = 50 → sisa ideal 50 persis, sehingga delta = pct − 50 tanpa galat pecahan.
  it("delta = 3,00 → sesuai (inklusif)", () => {
    expect(ok(50 + TOLERANSI_POIN, 100, 50).status).toBe("sesuai");
  });
  it("delta = 3,01 → belakang", () => {
    expect(ok(53.01, 100, 50).status).toBe("belakang");
  });
  it("delta = −3,00 → sesuai; −3,01 → depan", () => {
    expect(ok(47, 100, 50).status).toBe("sesuai");
    expect(ok(46.99, 100, 50).status).toBe("depan");
  });
});

describe("validasi dan kasus tepi (PRD bagian 8)", () => {
  const galat = (l: Parameters<typeof hitung>[0]) => {
    const h = hitung(l, 0);
    return h.tipe === "galat" ? h.galat : h.tipe;
  };

  it("pct kosong, di luar 0–100, T ≤ 0, reset kosong → galat", () => {
    expect(galat({ pct: null, jam: 168, resetAt: J(10) })).toBe("pct-kosong");
    expect(galat({ pct: -1, jam: 168, resetAt: J(10) })).toBe("pct-di-luar-rentang");
    expect(galat({ pct: 100.5, jam: 168, resetAt: J(10) })).toBe("pct-di-luar-rentang");
    expect(galat({ pct: 50, jam: 0, resetAt: J(10) })).toBe("periode-tidak-valid");
    expect(galat({ pct: 50, jam: -5, resetAt: J(10) })).toBe("periode-tidak-valid");
    expect(galat({ pct: 50, jam: 168, resetAt: null })).toBe("reset-kosong");
  });

  it("reset sudah lewat (termasuk tepat sekarang) → kedaluwarsa", () => {
    expect(galat({ pct: 50, jam: 168, resetAt: -1 })).toBe("kedaluwarsa");
    expect(galat({ pct: 50, jam: 168, resetAt: 0 })).toBe("kedaluwarsa");
  });

  it("pct = 0 dan 100 diterima", () => {
    expect(ok(0, 168, 10).status).toBe("habis");
    expect(ok(100, 168, 10).pct).toBe(100);
  });

  it("laju awal per hari hanya bila T ≥ 24", () => {
    dekat(ok(80, 168, 96).lajuAwalPerHari ?? NaN, 14.29);
    expect(ok(60, 5, 2).lajuAwalPerHari).toBeNull();
  });
});

describe("mulaiPeriodeBaru", () => {
  const limit = (resetAt: number): Limit => ({
    jenis: "mingguan",
    jam: 168,
    pct: 10,
    resetAt,
  });

  it("menggeser reset kelipatan periode ke depan dan mengisi 100%", () => {
    const sekarang = J(168 * 2 + 5); // 2 periode + 5 jam setelah reset di 0
    const baru = mulaiPeriodeBaru(limit(0), sekarang);
    expect(baru.pct).toBe(100);
    expect(baru.resetAt).toBe(J(168 * 3));
  });

  it("reset yang baru lewat 1 ms digeser tepat satu periode", () => {
    expect(mulaiPeriodeBaru(limit(0), 1).resetAt).toBe(J(168));
  });

  it("reset yang jatuh tepat sekarang tetap digeser (hasil harus > sekarang)", () => {
    expect(mulaiPeriodeBaru(limit(J(168)), J(168)).resetAt).toBe(J(336));
  });

  it("hasilnya valid: limit tidak lagi kedaluwarsa", () => {
    const baru = mulaiPeriodeBaru(limit(0), J(1000));
    expect(hitung(baru, J(1000)).tipe).toBe("ok");
  });

  it("reset di masa depan tidak diubah", () => {
    const l = limit(J(10));
    expect(mulaiPeriodeBaru(l, 0)).toBe(l);
  });
});

describe("jadwal", () => {
  const sisa = (pct: number, T: number, R: number) => {
    const j = buatJadwal({ pct, jam: T, resetAt: J(R) }, 0);
    if (!j) throw new Error("jadwal null");
    return j;
  };

  it("baris 1: 80 / 60 / 40 / 20 / 0", () => {
    expect(sisa(80, 168, 96).baris.map((b) => b.sisaPct)).toEqual([80, 60, 40, 20, 0]);
  });

  it("baris 2: 90 / 72 / 54 / 36 / 18 / 0", () => {
    const hasil = sisa(90, 168, 120).baris.map((b) => b.sisaPct);
    expect(hasil).toHaveLength(6);
    hasil.forEach((v, i) => dekat(v, [90, 72, 54, 36, 18, 0][i] as number));
  });

  it("baris 6: tiap 1 jam bila T < 48 → 60 / 30 / 0", () => {
    expect(sisa(60, 5, 2).baris.map((b) => b.sisaPct)).toEqual([60, 30, 0]);
  });

  it("baris terakhir bertanda reset; tidak ada duplikat saat R kelipatan langkah", () => {
    const { baris } = sisa(80, 168, 96);
    expect(baris.filter((b) => b.reset)).toHaveLength(1);
    expect(baris.at(-1)).toMatchObject({ reset: true, sisaPct: 0, waktu: J(96) });
  });

  it("R bukan kelipatan 24 jam: baris reset tetap di waktu reset", () => {
    const { baris } = sisa(100, 168, 50);
    expect(baris.map((b) => b.waktu)).toEqual([0, J(24), J(48), J(50)]);
  });

  it("dipotong 60 baris dengan penanda terpotong", () => {
    const panjang = sisa(100, 24, 500);
    expect(panjang.baris).toHaveLength(60);
    expect(panjang.terpotong).toBe(true);
    expect(sisa(100, 24, 58).terpotong).toBe(false);
  });
});
