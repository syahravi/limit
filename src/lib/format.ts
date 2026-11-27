import {
  MS_JAM,
  type Galat,
  type HasilHitung,
  type Perhitungan,
  type Status,
} from "./calc";
import type { Alasan, Peringkat, Saran } from "./rank";
import type { Akun, JenisLimit, Limit } from "./types";

const angka = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const waktu = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** id-ID, maksimal 1 desimal, koma desimal: 12,5. */
export function formatAngka(n: number): string {
  const s = angka.format(n);
  return s === "-0" ? "0" : s;
}

export function formatPersen(n: number): string {
  return `${formatAngka(n)}%`;
}

/** ≥ 1 hari: dibulatkan ke jam terdekat; < 1 hari: ke menit. */
export function formatDurasi(jam: number): string {
  const menit = Math.round(jam * 60);
  if (menit >= 1440) {
    const totalJam = Math.round(jam);
    const hari = Math.floor(totalJam / 24);
    const sisa = totalJam % 24;
    return sisa === 0 ? `${hari} hari` : `${hari} hari ${sisa} jam`;
  }
  const j = Math.floor(menit / 60);
  const m = menit % 60;
  if (j === 0) return `${m} menit`;
  return m === 0 ? `${j} jam` : `${j} jam ${m} menit`;
}

export function formatWaktu(ms: number): string {
  return waktu.format(ms);
}

const dua = (n: number) => String(n).padStart(2, "0");

/** epoch ms → nilai `<input type="datetime-local">` dalam zona waktu perangkat. */
export function keInputLokal(ms: number | null): string {
  if (ms === null) return "";
  const d = new Date(ms);
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}T${dua(d.getHours())}:${dua(d.getMinutes())}`;
}

/** Kebalikan `keInputLokal`; string kosong atau tidak valid → null. */
export function dariInputLokal(s: string): number | null {
  const m = /^(\d{4,})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s);
  if (!m) return null;
  const ms = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
  ).getTime();
  return Number.isNaN(ms) ? null : ms;
}

export const LABEL_STATUS: Record<Status, string> = {
  sesuai: "Sesuai laju",
  belakang: "Di belakang laju (kurang terpakai)",
  depan: "Di depan laju (terlalu cepat)",
  habis: "Limit habis",
};

/** Versi tanpa keterangan dalam kurung, untuk sel tabel yang sempit. */
export const LABEL_STATUS_RINGKAS: Record<Status, string> = {
  sesuai: "Sesuai laju",
  belakang: "Di belakang laju",
  depan: "Di depan laju",
  habis: "Limit habis",
};

export const GLYPH_STATUS: Record<Status, string> = {
  sesuai: "●",
  belakang: "▲",
  depan: "▼",
  habis: "■",
};

export const LABEL_JENIS: Record<JenisLimit, string> = {
  mingguan: "Mingguan",
  harian: "Harian",
  sesi: "Sesi",
  kustom: "Kustom",
};

export function labelLimit(l: Pick<Limit, "jenis" | "jam">): string {
  return `${LABEL_JENIS[l.jenis]} (${formatAngka(l.jam)} jam)`;
}

function targetTeks(h: Perhitungan): { nilai: string; unit: string } {
  return h.mode === "per-jam"
    ? { nilai: formatPersen(h.targetPerJam), unit: "per jam" }
    : { nilai: formatPersen(h.targetPerHari), unit: "per hari" };
}

export function kalimatUtama(h: Perhitungan): string {
  if (h.status === "habis") {
    return `Tidak ada sisa. Tunggu reset dalam ${formatDurasi(h.sisaJam)}.`;
  }
  if (h.mode === "jatah") {
    return `Kurang dari 1 hari tersisa: boleh pakai semua (${formatPersen(h.pct)}) sebelum reset.`;
  }
  const t = targetTeks(h);
  return `${formatPersen(h.pct)} tersisa, ${formatDurasi(h.sisaJam)} lagi. Estimasi efisien: ${t.nilai} ${t.unit}.`;
}

/** Satu kalimat arahan menurut status; null bila limit habis (kalimat utama sudah cukup). */
export function arahan(h: Perhitungan): string | null {
  const ideal = formatPersen(h.sisaIdeal);
  const gap = formatAngka(Math.abs(h.delta));
  const t = targetTeks(h);
  switch (h.status) {
    case "habis":
      return null;
    case "belakang":
      return h.mode === "jatah"
        ? `Sisa seharusnya sekitar ${ideal}, kamu masih ${formatPersen(h.pct)} (${gap} poin lebih banyak). Pakai sebanyak mungkin sebelum reset.`
        : `Sisa seharusnya sekitar ${ideal}, kamu masih ${formatPersen(h.pct)} (${gap} poin lebih banyak). Naikkan pemakaian ke ${t.nilai} ${t.unit} agar habis tepat saat reset.`;
    case "depan":
      return h.mode === "jatah"
        ? `Sisa seharusnya sekitar ${ideal}, kamu tinggal ${formatPersen(h.pct)} (${gap} poin lebih sedikit). Hemat sisanya sampai reset.`
        : `Sisa seharusnya sekitar ${ideal}, kamu tinggal ${formatPersen(h.pct)} (${gap} poin lebih sedikit). Kurangi ke maksimal ${t.nilai} ${t.unit} supaya cukup sampai reset.`;
    case "sesuai":
      return h.mode === "jatah"
        ? `Sisa seharusnya sekitar ${ideal}. Pertahankan laju sekarang.`
        : `Sisa seharusnya sekitar ${ideal}. Pertahankan sekitar ${t.nilai} ${t.unit}.`;
  }
}

/** null = disembunyikan (limit habis, atau reset lebih jauh dari periode). */
export function teksProyeksi(h: Perhitungan): string | null {
  const p = h.proyeksi;
  if (p === null) return null;
  if (p.jenis === "belum-tersedia") {
    return "Proyeksi belum tersedia, periode baru mulai.";
  }
  const laju =
    h.mode === "per-jam"
      ? `${formatPersen(p.lajuPerHari / 24)} per jam`
      : `${formatPersen(p.lajuPerHari)} per hari`;
  const awal = `Dengan laju sejauh ini (${laju})`;
  switch (p.jenis) {
    case "sisa":
      return `${awal}, sisa sekitar ${formatPersen(p.sisaPct)} saat reset.`;
    case "tepat":
      return `${awal}, limit habis tepat saat reset.`;
    case "habis-lebih-awal":
      return `${awal}, limit habis dalam ${formatDurasi(p.habisDalamJam)}, ${formatDurasi(p.sebelumResetJam)} sebelum reset.`;
  }
}

export function teksGalat(g: Galat): string {
  switch (g) {
    case "periode-tidak-valid":
      return "Panjang periode harus lebih dari 0 jam.";
    case "pct-kosong":
      return "Isi sisa persen limit (0–100) untuk melihat hasil.";
    case "pct-di-luar-rentang":
      return "Sisa persen harus antara 0 dan 100.";
    case "reset-kosong":
      return "Isi waktu reset untuk melihat hasil.";
  }
}

export function teksSaran(s: Saran): string {
  return s.jenis === "tertinggal"
    ? `Pakai dulu: ${s.akun.nama}, ${formatAngka(s.gap)} poin di belakang laju.`
    : `Tidak ada akun yang tertinggal. Paling longgar: ${s.akun.nama}.`;
}

/** Kalimat di atas tabel ringkasan: saran, atau penjelasan mengapa tidak ada saran. */
export function teksRingkasanAtas(p: Peringkat, sekarang: number): string {
  if (p.saran) return teksSaran(p.saran);
  if (p.tercepat) {
    const lagi = formatDurasi((p.tercepat.sampai - sekarang) / MS_JAM);
    return `Semua akun tertahan. Paling cepat bisa dipakai lagi: ${p.tercepat.akun.nama}, dalam ${lagi}.`;
  }
  return "Belum ada akun yang bisa disarankan.";
}

export function teksAlasan(a: Alasan, sekarang: number): string {
  switch (a.jenis) {
    case "tertahan":
      return `Limit habis, bisa dipakai lagi dalam ${formatDurasi((a.sampai - sekarang) / MS_JAM)}.`;
    case "belum-lengkap":
      return "Data belum lengkap.";
    case "kedaluwarsa":
      return "Reset sudah lewat.";
  }
}

/** Teks untuk tombol "Salin ringkasan": satu blok per limit akun. */
export function ringkasanSalin(
  akun: Pick<Akun, "nama" | "penyedia">,
  limit: readonly { limit: Pick<Limit, "jenis" | "jam">; hasil: HasilHitung }[],
): string {
  const judul = akun.penyedia
    ? `Kalkulator Limit: ${akun.nama} (${akun.penyedia})`
    : `Kalkulator Limit: ${akun.nama}`;
  const blok = limit.map(({ limit: l, hasil }) => {
    const baris = [labelLimit(l)];
    if (hasil.tipe === "galat") {
      baris.push(teksGalat(hasil.galat));
    } else if (hasil.tipe === "kedaluwarsa") {
      baris.push("Waktu reset sudah lewat. Periode baru sudah mulai.");
    } else {
      baris.push(kalimatUtama(hasil));
      baris.push(`Status: ${LABEL_STATUS[hasil.status]}.`);
      const arah = arahan(hasil);
      if (arah) baris.push(arah);
      const proyeksi = teksProyeksi(hasil);
      if (proyeksi) baris.push(proyeksi);
    }
    return baris.join("\n");
  });
  return [judul, ...blok].join("\n\n");
}
