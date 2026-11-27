import type { CSSProperties } from "react";
import { CaraKerja } from "../components/CaraKerja";
import { Kalkulator } from "../components/Kalkulator";
import { Kerangka } from "../components/Kerangka";
import { DESKRIPSI, NAMA_ALAT, PERSON_ID, SITE_URL } from "../lib/situs";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: NAMA_ALAT,
  description: DESKRIPSI,
  url: `${SITE_URL}/`,
  inLanguage: "id",
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Any",
  isAccessibleForFree: true,
  creator: { "@id": PERSON_ID },
};

export default function Page() {
  return (
    <Kerangka saat={NAMA_ALAT}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <main className="wrap page__main page__main--duo stack--lg">
        <div className="page__intro reveal" style={{ "--i": 0 } as CSSProperties}>
          <h1 className="page__title">
            {NAMA_ALAT}
            <span className="page__title-dot">.</span>
          </h1>
          <p className="page__lead">
            Isi sisa persen dan waktu reset. Kamu langsung tahu sisa berapa, berapa persen
            per hari supaya limit habis tepat saat reset, dan apakah kamu di depan atau di
            belakang laju.
          </p>
        </div>
        <noscript>
          <p className="notes__noscript">
            Kalkulator ini butuh JavaScript untuk menghitung.
          </p>
        </noscript>
        <Kalkulator />
        <CaraKerja />
      </main>
    </Kerangka>
  );
}
