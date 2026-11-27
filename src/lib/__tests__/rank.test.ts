import { describe, expect, it } from "vitest";
import { MS_JAM } from "../calc";
import { teksAlasan, teksRingkasanAtas, teksSaran } from "../format";
import { rankAccounts } from "../rank";
import type { Akun, Limit } from "../types";

const J = (jam: number) => jam * MS_JAM;

const mingguan = (pct: number | null, R: number | null): Limit => ({
  jenis: "mingguan",
  jam: 168,
  pct,
  resetAt: R === null ? null : J(R),
});
const sesi = (pct: number | null, R: number | null): Limit => ({
  jenis: "sesi",
  jam: 5,
  pct,
  resetAt: R === null ? null : J(R),
});

const akun = (nama: string, limit: Limit[], penyedia?: string): Akun => ({
  id: nama,
  nama,
  limit,
  ...(penyedia ? { penyedia } : {}),
});

// PRD 9.1: semua mingguan T = 168, sekarang = 0.
const A = akun("A", [mingguan(80, 96)]);
const B = akun("B", [mingguan(90, 120)]);
const C = akun("C", [mingguan(20, 120)]);
const D = akun("D", [mingguan(0, 84)]);
const E = akun("E", [mingguan(null, null)]);

const namaLayak = (daftar: Akun[], sekarang = 0) =>
  rankAccounts(daftar, sekarang).layak.map((l) => l.akun.nama);

describe("vektor uji PRD 9.1", () => {
  it("peringkat A, B, C; D dan E di bawah dengan alasan", () => {
    // Urutan masukan diacak supaya urutan hasil bukan kebetulan.
    const p = rankAccounts([E, C, D, B, A], 0);
    expect(p.layak.map((l) => l.akun.nama)).toEqual(["A", "B", "C"]);
    expect(p.tidakLayak.map((t) => [t.akun.nama, t.alasan.jenis])).toEqual([
      ["E", "belum-lengkap"],
      ["D", "tertahan"],
    ]);
  });

  it("delta tiap akun sesuai tabel", () => {
    const p = rankAccounts([A, B, C], 0);
    const d = p.layak.map((l) => l.penentu.delta);
    expect(d[0]).toBeCloseTo(22.86, 2);
    expect(d[1]).toBeCloseTo(18.57, 2);
    expect(d[2]).toBeCloseTo(-51.43, 2);
  });

  it("D tertahan sampai reset di jam 84", () => {
    const p = rankAccounts([A, B, C, D, E], 0);
    const d = p.tidakLayak.find((t) => t.akun.nama === "D");
    expect(d?.alasan).toEqual({ jenis: "tertahan", sampai: J(84) });
    expect(teksAlasan(d!.alasan, 0)).toBe(
      "Limit habis, bisa dipakai lagi dalam 3 hari 12 jam.",
    );
  });

  it("saran: 'Pakai dulu: A, 22,9 poin di belakang laju.'", () => {
    const { saran } = rankAccounts([A, B, C, D, E], 0);
    expect(saran && teksSaran(saran)).toBe("Pakai dulu: A, 22,9 poin di belakang laju.");
  });

  it("hanya C (depan) dan D: 'Tidak ada akun yang tertinggal. Paling longgar: C.'", () => {
    const { saran } = rankAccounts([C, D], 0);
    expect(saran && teksSaran(saran)).toBe(
      "Tidak ada akun yang tertinggal. Paling longgar: C.",
    );
  });

  it("hanya D: tanpa saran, 'bisa dipakai lagi' pada jam 84", () => {
    const p = rankAccounts([D], 0);
    expect(p.saran).toBeNull();
    expect(p.layak).toHaveLength(0);
    expect(p.tercepat).toEqual({ akun: D, sampai: J(84) });
    expect(teksRingkasanAtas(p, 0)).toContain("3 hari 12 jam");
  });

  it("tanpa akun layak dan tidak semua tertahan: tanpa saran dan tanpa 'tercepat'", () => {
    const p = rankAccounts([D, E], 0);
    expect(p.saran).toBeNull();
    expect(p.tercepat).toBeNull();
  });

  it("seri: dua akun delta sama, reset 96 vs 120 → yang reset 96 di atas", () => {
    // Delta A = 80 − 96/168·100. Akun X reset 120 dengan pct yang menghasilkan delta sama.
    const pctSama = 80 + ((120 - 96) / 168) * 100;
    const x = akun("X", [mingguan(pctSama, 120)]);
    expect(namaLayak([x, A])).toEqual(["A", "X"]);
    expect(namaLayak([A, x])).toEqual(["A", "X"]);
  });

  it("seri total (delta dan reset sama): urutan masukan dipertahankan", () => {
    const a1 = akun("P", [mingguan(80, 96)]);
    const a2 = akun("Q", [mingguan(80, 96)]);
    expect(namaLayak([a1, a2])).toEqual(["P", "Q"]);
    expect(namaLayak([a2, a1])).toEqual(["Q", "P"]);
  });

  it("mingguan (80, R 96) + sesi 5 jam (pct 0, R 2): tertahan sampai jam 2, lalu diperingkat memakai mingguan", () => {
    const ganda = akun("G", [mingguan(80, 96), sesi(0, 2)]);
    const sebelum = rankAccounts([ganda, B], J(1));
    expect(sebelum.layak.map((l) => l.akun.nama)).toEqual(["B"]);
    expect(sebelum.tidakLayak[0]?.alasan).toEqual({ jenis: "tertahan", sampai: J(2) });

    // Setelah sesi reset (jam 3): limit sesi kedaluwarsa dan tidak lagi menahan.
    const sesudah = rankAccounts([ganda], J(3));
    expect(sesudah.layak).toHaveLength(1);
    expect(sesudah.layak[0]?.penentu.jam).toBe(168);
  });

  it("limit penentu = periode terpanjang; sesi pendek tidak dipakai untuk peringkat", () => {
    // Sesi jauh lebih longgar (delta besar) tetapi mingguan yang menentukan.
    const ganda = akun("G", [sesi(100, 4), mingguan(20, 120)]);
    const p = rankAccounts([ganda], 0);
    expect(p.layak[0]?.penentu.jam).toBe(168);
    expect(p.layak[0]?.penentu.delta).toBeCloseTo(-51.43, 2);
  });

  it("penentu seri periode → reset terdekat", () => {
    const ganda = akun("G", [mingguan(50, 120), mingguan(50, 84)]);
    expect(rankAccounts([ganda], 0).layak[0]?.penentu.resetAt).toBe(J(84));
  });

  it("limit penentu kedaluwarsa → akun tidak layak 'kedaluwarsa'", () => {
    const lewat = akun("L", [mingguan(50, -5)]);
    expect(rankAccounts([lewat], 0).tidakLayak[0]?.alasan.jenis).toBe("kedaluwarsa");
  });

  it("limit dengan pct di luar 0–100 dihitung belum lengkap", () => {
    const rusak = akun("R", [mingguan(150, 96)]);
    expect(rankAccounts([rusak], 0).tidakLayak[0]?.alasan.jenis).toBe("belum-lengkap");
  });

  it("dua akun delta sama, penyedia berbeda: urutan sama seperti tanpa penyedia", () => {
    const tanpa = [akun("P", [mingguan(80, 96)]), akun("Q", [mingguan(60, 96)])];
    const dengan = [
      akun("P", [mingguan(80, 96)], "Codex"),
      akun("Q", [mingguan(60, 96)], "Claude"),
    ];
    expect(namaLayak(dengan)).toEqual(namaLayak(tanpa));
    const sama1 = [
      akun("P", [mingguan(80, 96)], "Codex"),
      akun("Q", [mingguan(80, 96)], "Claude"),
    ];
    const sama2 = [
      akun("P", [mingguan(80, 96)], "Claude"),
      akun("Q", [mingguan(80, 96)]),
    ];
    expect(namaLayak(sama1)).toEqual(["P", "Q"]);
    expect(namaLayak(sama2)).toEqual(["P", "Q"]);
  });

  it("catatan periode penentu berbeda hanya bila periode antar akun layak berbeda", () => {
    const harian = akun("H", [{ jenis: "harian", jam: 24, pct: 50, resetAt: J(12) }]);
    expect(rankAccounts([A, harian], 0).periodePenentuBerbeda).toBe(true);
    expect(rankAccounts([A, B], 0).periodePenentuBerbeda).toBe(false);
  });
});
