import type { Metadata } from "next";
import Link from "next/link";
import { Kerangka } from "../components/Kerangka";

export const metadata: Metadata = {
  title: "Halaman tidak ada — Syahravi",
  description: "Halaman ini tidak ada.",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <Kerangka saat="404">
      <main className="wrap page__main not-found">
        <p className="mono muted">404</p>
        <h1 className="not-found__title">Halaman ini tidak ada.</h1>
        <p className="not-found__body muted">
          Tautannya mungkin salah, atau halamannya sudah pindah.
        </p>
        <Link className="link" href="/">
          &larr; Kembali ke kalkulator
        </Link>
      </main>
    </Kerangka>
  );
}
