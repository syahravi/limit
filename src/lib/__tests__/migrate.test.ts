import { describe, expect, it } from "vitest";
import { bacaV2, migrasiV1, muatPenyimpanan } from "../migrate";
import { KUNCI_V1, KUNCI_V2 } from "../types";

const limit = { jenis: "mingguan", jam: 168, pct: 80, resetAt: 1000 };
const v2 = (akun: unknown[], aktif = "a1") => JSON.stringify({ versi: 2, aktif, akun });

describe("migrasi v1", () => {
  it("{pct:80, periode:168, reset:96} → satu akun 'Akun 1' dengan angka sama", () => {
    const hasil = migrasiV1(JSON.stringify({ pct: 80, periode: 168, reset: 96 }));
    expect(hasil?.akun).toHaveLength(1);
    expect(hasil?.akun[0]).toMatchObject({
      nama: "Akun 1",
      limit: [{ jenis: "mingguan", jam: 168, pct: 80, resetAt: 96 }],
    });
    expect(hasil?.aktif).toBe(hasil?.akun[0]?.id);
    expect(hasil?.akun[0]?.penyedia).toBeUndefined();
  });

  it("periode non-preset menjadi kustom dengan jam yang sama", () => {
    const hasil = migrasiV1(JSON.stringify({ pct: 10, periode: 72, reset: 5 }));
    expect(hasil?.akun[0]?.limit[0]).toMatchObject({ jenis: "kustom", jam: 72 });
  });

  it("reset berupa string tanggal dibaca; yang tidak valid menjadi kosong tanpa melempar", () => {
    const iso = "2026-12-01T10:00:00Z";
    const dari = (reset: string) =>
      migrasiV1(JSON.stringify({ pct: 1, periode: 24, reset }))?.akun[0]?.limit[0]
        ?.resetAt;
    expect(dari(iso)).toBe(Date.parse(iso));
    expect(dari("bukan tanggal")).toBeNull();
  });

  it("bukan JSON / bukan objek → null", () => {
    expect(migrasiV1("{rusak")).toBeNull();
    expect(migrasiV1("42")).toBeNull();
    expect(migrasiV1(null)).toBeNull();
  });
});

describe("muatPenyimpanan", () => {
  const v1 = JSON.stringify({ pct: 80, periode: 168, reset: 96 });

  it("v2 ada → dipakai; v1 diabaikan", () => {
    const simpanan = v2([{ id: "a1", nama: "Utama", limit: [limit] }]);
    const data = muatPenyimpanan((k) => (k === KUNCI_V2 ? simpanan : v1));
    expect(data?.akun[0]?.nama).toBe("Utama");
  });

  it("hanya v1 ada → dimigrasi", () => {
    const data = muatPenyimpanan((k) => (k === KUNCI_V1 ? v1 : null));
    expect(data?.akun[0]).toMatchObject({ nama: "Akun 1" });
  });

  it("v2 ada tetapi tidak berisi akun valid → jatuh ke v1", () => {
    const data = muatPenyimpanan((k) => (k === KUNCI_V2 ? "{rusak" : v1));
    expect(data?.akun[0]?.limit[0]?.pct).toBe(80);
  });

  it("tidak ada keduanya → null", () => {
    expect(muatPenyimpanan(() => null)).toBeNull();
  });
});

describe("bacaV2", () => {
  it("data v2.1 tanpa 'penyedia' terbaca normal; penyedia kosong", () => {
    const data = bacaV2(v2([{ id: "a1", nama: "Utama", limit: [limit] }]));
    expect(data?.akun[0]).toEqual({ id: "a1", nama: "Utama", limit: [limit] });
    expect(data?.akun[0]).not.toHaveProperty("penyedia");
  });

  it("penyedia dibaca; lebih dari 20 karakter dipotong tanpa error; spasi saja = kosong", () => {
    const data = bacaV2(
      v2([
        { id: "a1", nama: "A", penyedia: "Claude", limit: [limit] },
        { id: "a2", nama: "B", penyedia: "x".repeat(30), limit: [limit] },
        { id: "a3", nama: "C", penyedia: "   ", limit: [limit] },
      ]),
    );
    expect(data?.akun[0]?.penyedia).toBe("Claude");
    expect(data?.akun[1]?.penyedia).toBe("x".repeat(20));
    expect(data?.akun[2]).not.toHaveProperty("penyedia");
  });

  it("entri akun rusak dibuang tanpa menggagalkan akun lain", () => {
    const data = bacaV2(
      v2([
        { id: "a1", nama: "Baik", limit: [limit] },
        "bukan objek",
        { nama: "Tanpa id", limit: [limit] },
        { id: "a3", nama: "Tanpa limit", limit: [] },
        { id: "a4", nama: "Limit rusak", limit: [{ jenis: "aneh" }, null] },
        { id: "a5", nama: "Baik 2", limit: [limit] },
      ]),
    );
    expect(data?.akun.map((a) => a.id)).toEqual(["a1", "a5"]);
  });

  it("limit rusak dalam akun dibuang, limit lain tetap; nilai non-angka menjadi kosong", () => {
    const data = bacaV2(
      v2([
        {
          id: "a1",
          nama: "A",
          limit: [{ ...limit, pct: "80", resetAt: null }, { jenis: "x" }, limit],
        },
      ]),
    );
    expect(data?.akun[0]?.limit).toEqual([{ ...limit, pct: null, resetAt: null }, limit]);
  });

  it("jam preset mengikuti jenis; kustom mempertahankan jam", () => {
    const data = bacaV2(
      v2([
        {
          id: "a1",
          nama: "A",
          limit: [
            { jenis: "sesi", jam: 999, pct: 1, resetAt: 1 },
            { jenis: "kustom", jam: 72, pct: 1, resetAt: 1 },
          ],
        },
      ]),
    );
    expect(data?.akun[0]?.limit.map((l) => l.jam)).toEqual([5, 72]);
  });

  it("nama kosong → default; kembar → akhiran; id kembar dibuang", () => {
    const data = bacaV2(
      v2([
        { id: "a1", nama: "", limit: [limit] },
        { id: "a2", nama: "Akun 1", limit: [limit] },
        { id: "a1", nama: "Salinan id", limit: [limit] },
      ]),
    );
    expect(data?.akun.map((a) => a.nama)).toEqual(["Akun 1", "Akun 1 (2)"]);
  });

  it("batas 10 akun dan 3 limit", () => {
    const banyak = Array.from({ length: 12 }, (_, i) => ({
      id: `a${i}`,
      nama: `N${i}`,
      limit: [limit, limit, limit, limit],
    }));
    const data = bacaV2(v2(banyak));
    expect(data?.akun).toHaveLength(10);
    expect(data?.akun[0]?.limit).toHaveLength(3);
  });

  it("aktif yang tidak ada → akun pertama", () => {
    const data = bacaV2(v2([{ id: "a1", nama: "A", limit: [limit] }], "tidak-ada"));
    expect(data?.aktif).toBe("a1");
  });

  it("JSON rusak, versi lain, atau tanpa akun valid → null", () => {
    expect(bacaV2("{")).toBeNull();
    expect(bacaV2(null)).toBeNull();
    expect(bacaV2(JSON.stringify({ versi: 3, akun: [] }))).toBeNull();
    expect(bacaV2(v2([]))).toBeNull();
    expect(bacaV2(v2(["x"]))).toBeNull();
  });
});
