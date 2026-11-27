import { describe, expect, it } from "vitest";
import { MS_JAM, hitung, type Perhitungan } from "../calc";
import {
  arahan,
  dariInputLokal,
  formatAngka,
  formatDurasi,
  formatPersen,
  kalimatUtama,
  keInputLokal,
  ringkasanSalin,
  teksProyeksi,
} from "../format";

function ok(pct: number, T: number, R: number): Perhitungan {
  const h = hitung({ pct, jam: T, resetAt: R * MS_JAM }, 0);
  if (h.tipe !== "ok") throw new Error("bukan ok");
  return h;
}

describe("angka dan durasi (id-ID)", () => {
  it("koma desimal, maksimal 1 desimal, tanpa '-0'", () => {
    expect(formatAngka(12.5)).toBe("12,5");
    expect(formatAngka(22.857)).toBe("22,9");
    expect(formatAngka(20)).toBe("20");
    expect(formatAngka(-0.04)).toBe("0");
    expect(formatPersen(12.5)).toBe("12,5%");
  });

  it("≥ 1 hari dibulatkan ke jam; < 1 hari ke menit", () => {
    expect(formatDurasi(96)).toBe("4 hari");
    expect(formatDurasi(84)).toBe("3 hari 12 jam");
    expect(formatDurasi(24.4)).toBe("1 hari");
    expect(formatDurasi(30.6)).toBe("1 hari 7 jam");
    expect(formatDurasi(2)).toBe("2 jam");
    expect(formatDurasi(1.5)).toBe("1 jam 30 menit");
    expect(formatDurasi(0.25)).toBe("15 menit");
  });

  it("pembulatan menit yang mencapai 24 jam menjadi 1 hari, bukan '24 jam'", () => {
    expect(formatDurasi(23.999)).toBe("1 hari");
    expect(formatDurasi(23.99)).toBe("23 jam 59 menit");
  });
});

describe("input datetime-local", () => {
  it("bolak-balik tanpa kehilangan menit, memakai zona perangkat", () => {
    const ms = new Date(2026, 11, 1, 9, 5).getTime();
    expect(keInputLokal(ms)).toBe("2026-12-01T09:05");
    expect(dariInputLokal("2026-12-01T09:05")).toBe(ms);
  });

  it("kosong / tidak valid → null", () => {
    expect(keInputLokal(null)).toBe("");
    expect(dariInputLokal("")).toBeNull();
    expect(dariInputLokal("2026-12-01")).toBeNull();
  });
});

describe("teks antarmuka (PRD 10.3)", () => {
  it("kalimat utama: 80% tersisa, 4 hari lagi → 20% per hari", () => {
    expect(kalimatUtama(ok(80, 168, 96))).toBe(
      "80% tersisa, 4 hari lagi. Estimasi efisien: 20% per hari.",
    );
  });

  it("periode < 48 jam memakai per jam", () => {
    expect(kalimatUtama(ok(60, 5, 2))).toBe(
      "60% tersisa, 2 jam lagi. Estimasi efisien: 30% per jam.",
    );
  });

  it("R < 24 pada periode ≥ 48 jam: jatah penuh", () => {
    expect(kalimatUtama(ok(30, 168, 10))).toBe(
      "Kurang dari 1 hari tersisa: boleh pakai semua (30%) sebelum reset.",
    );
  });

  it("habis: tunggu reset; tanpa arahan dan tanpa proyeksi", () => {
    const h = ok(0, 168, 84);
    expect(kalimatUtama(h)).toBe("Tidak ada sisa. Tunggu reset dalam 3 hari 12 jam.");
    expect(arahan(h)).toBeNull();
    expect(teksProyeksi(h)).toBeNull();
  });

  it("arahan belakang menyebut selisih dan target", () => {
    expect(arahan(ok(80, 168, 96))).toBe(
      "Sisa seharusnya sekitar 57,1%, kamu masih 80% (22,9 poin lebih banyak). Naikkan pemakaian ke 20% per hari agar habis tepat saat reset.",
    );
  });

  it("arahan depan menyebut selisih dan batas", () => {
    expect(arahan(ok(20, 168, 120))).toBe(
      "Sisa seharusnya sekitar 71,4%, kamu tinggal 20% (51,4 poin lebih sedikit). Kurangi ke maksimal 4% per hari supaya cukup sampai reset.",
    );
  });

  it("arahan sesuai", () => {
    expect(arahan(ok(50, 168, 84))).toBe(
      "Sisa seharusnya sekitar 50%. Pertahankan sekitar 14,3% per hari.",
    );
  });

  it("proyeksi: tepat, habis lebih awal, belum tersedia", () => {
    expect(teksProyeksi(ok(50, 168, 84))).toBe(
      "Dengan laju sejauh ini (14,3% per hari), limit habis tepat saat reset.",
    );
    expect(teksProyeksi(ok(20, 168, 120))).toBe(
      "Dengan laju sejauh ini (40% per hari), limit habis dalam 12 jam, 4 hari 12 jam sebelum reset.",
    );
    expect(teksProyeksi(ok(100, 168, 167.5))).toBe(
      "Proyeksi belum tersedia, periode baru mulai.",
    );
    expect(teksProyeksi(ok(100, 24, 48))).toBeNull();
  });

  it("proyeksi periode pendek memakai per jam", () => {
    expect(teksProyeksi(ok(60, 5, 2))).toBe(
      "Dengan laju sejauh ini (13,3% per jam), sisa sekitar 33,3% saat reset.",
    );
  });
});

describe("ringkasan untuk disalin", () => {
  it("memuat nama, penyedia, kalimat utama, status, dan proyeksi", () => {
    const teks = ringkasanSalin({ nama: "Utama", penyedia: "Claude" }, [
      {
        limit: { jenis: "mingguan", jam: 168 },
        hasil: ok(80, 168, 96),
      },
      {
        limit: { jenis: "sesi", jam: 5 },
        hasil: { tipe: "galat", galat: "reset-kosong" },
      },
    ]);
    expect(teks).toContain("Kalkulator Limit: Utama (Claude)");
    expect(teks).toContain("Mingguan (168 jam)");
    expect(teks).toContain("80% tersisa, 4 hari lagi. Estimasi efisien: 20% per hari.");
    expect(teks).toContain("Status: Di belakang laju (kurang terpakai).");
    expect(teks).toContain("sisa sekitar 53,3% saat reset");
    expect(teks).toContain("Sesi (5 jam)\nIsi waktu reset untuk melihat hasil.");
  });

  it("tanpa penyedia: judul tanpa kurung", () => {
    expect(ringkasanSalin({ nama: "Utama" }, [])).toBe("Kalkulator Limit: Utama");
  });
});
