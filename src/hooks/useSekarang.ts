import { useSyncExternalStore } from "react";

const INTERVAL_MS = 30_000;

// Satu penghitung waktu bersama untuk semua pemakai hook; berhenti bila tidak ada pelanggan.
let nilai = 0;
let timer: number | undefined;
const pendengar = new Set<() => void>();

function perbarui() {
  nilai = Date.now();
  pendengar.forEach((cb) => cb());
}

function saatTabTampil() {
  if (document.visibilityState === "visible") perbarui();
}

function langganan(cb: () => void) {
  if (pendengar.size === 0) {
    nilai = Date.now();
    timer = window.setInterval(perbarui, INTERVAL_MS);
    document.addEventListener("visibilitychange", saatTabTampil);
  }
  pendengar.add(cb);
  return () => {
    pendengar.delete(cb);
    if (pendengar.size === 0) {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", saatTabTampil);
    }
  };
}

function ambil() {
  if (nilai === 0) nilai = Date.now();
  return nilai;
}

/**
 * Waktu sekarang (epoch ms), diperbarui tiap 30 detik dan saat tab kembali aktif.
 * `null` saat build/hidrasi (snapshot server), sehingga render pertama identik di
 * server dan klien tanpa `Date.now()`.
 */
export function useSekarang(): number | null {
  return useSyncExternalStore(langganan, ambil, () => null);
}
