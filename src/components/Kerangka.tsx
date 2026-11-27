import type { ReactNode } from "react";
import { TAUTAN_PROFIL } from "../lib/situs";

/** Header, isi, dan footer yang sama untuk halaman utama dan 404 (server component). */
export function Kerangka({ saat, children }: { saat: string; children: ReactNode }) {
  const tahun = new Date().getFullYear();
  return (
    <div className="page">
      <header className="site-header">
        <div className="site-header__row wrap">
          <a className="wordmark" href="https://syahravi.id">
            SYAHRAVI
          </a>
          <nav className="breadcrumbs mono" aria-label="Breadcrumb">
            <a className="link" href="https://syahravi.id">
              syahravi.id
            </a>
            <span aria-hidden="true">/</span>
            <span className="breadcrumbs__current" aria-current="page">
              {saat}
            </span>
          </nav>
        </div>
      </header>

      {children}

      <footer className="site-footer">
        <div className="wrap">
          <p className="site-footer__row mono">
            <span>SYAHRAVI &middot; &copy; {tahun} &middot; Bogor, Indonesia</span>
            {TAUTAN_PROFIL.map((tautan) => (
              <a
                key={tautan.label}
                href={tautan.href}
                {...(tautan.href.startsWith("http") && tautan.label !== "syahravi.id"
                  ? { target: "_blank", rel: "noopener" }
                  : {})}
              >
                {tautan.label}
              </a>
            ))}
          </p>
        </div>
      </footer>
    </div>
  );
}
