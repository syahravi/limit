"use client";
import { BARIS_AKSI } from "./tata-letak";

import { useEffect, useState } from "react";
import type { Aksi } from "../lib/akun";
import { hitung, galatLimit } from "../lib/calc";
import { salinTeks } from "../lib/clipboard";
import { labelLimit, ringkasanSalin, teksGalat } from "../lib/format";
import { BATAS_LIMIT, type Akun } from "../lib/types";
import { FormLimit } from "./FormLimit";
import { HasilLimit } from "./HasilLimit";

interface Props {
  akun: Akun;
  /** null sebelum mount: hasil disembunyikan agar render pertama sama di build dan klien. */
  sekarang: number | null;
  /** Tampilkan nama akun sebagai judul (hanya saat ada ≥ 2 akun). */
  tampilkanNama: boolean;
  dispatch: (aksi: Aksi) => void;
}

type StatusSalin = "diam" | "berhasil" | "gagal";

export function DetailAkun({ akun, sekarang, tampilkanNama, dispatch }: Props) {
  const [salin, setSalin] = useState<StatusSalin>("diam");

  useEffect(() => {
    if (salin === "diam") return;
    const t = window.setTimeout(() => setSalin("diam"), 2500);
    return () => window.clearTimeout(t);
  }, [salin]);

  const banyakLimit = akun.limit.length > 1;
  const penuh = akun.limit.length >= BATAS_LIMIT;

  const salinRingkasan = async () => {
    if (sekarang === null) return;
    const teks = ringkasanSalin(
      akun,
      akun.limit.map((l) => ({ limit: l, hasil: hitung(l, sekarang) })),
    );
    setSalin((await salinTeks(teks)) ? "berhasil" : "gagal");
  };

  return (
    <section
      id="detail-akun"
      tabIndex={-1}
      aria-label={tampilkanNama ? `Detail ${akun.nama}` : "Detail"}
      className="stack--lg"
    >
      {tampilkanNama && (
        <h2 className="card__title">
          {akun.nama}
          {akun.penyedia && <span className="tag mono"> · {akun.penyedia}</span>}
        </h2>
      )}

      {akun.limit.map((l, i) => {
        const galat = galatLimit(l);
        return (
          <div key={i} className="card stack--lg">
            {banyakLimit && <h3 className="card__title">{labelLimit(l)}</h3>}
            <FormLimit
              akunId={akun.id}
              indeks={i}
              limit={l}
              galat={
                galat === "periode-tidak-valid"
                  ? "periode"
                  : galat === "pct-di-luar-rentang"
                    ? "pct"
                    : null
              }
              bisaHapus={banyakLimit}
              dispatch={dispatch}
            />
            {sekarang !== null ? (
              <HasilLimit
                akunId={akun.id}
                indeks={i}
                hasil={hitung(l, sekarang)}
                sekarang={sekarang}
                dispatch={dispatch}
              />
            ) : (
              // Sebelum jam terbaca (HTML statis dan render pertama): pesan galat tidak
              // bergantung waktu, jadi tampil sejak cat pertama dan tidak menggeser tata letak.
              galat !== null && <p className="notice">{teksGalat(galat)}</p>
            )}
          </div>
        );
      })}

      <div className={BARIS_AKSI}>
        <button
          type="button"
          className="link"
          disabled={penuh}
          onClick={() => dispatch({ tipe: "tambah-limit", id: akun.id })}
        >
          Tambah limit
        </button>
        {penuh && (
          <span className="live-note">Maksimal {BATAS_LIMIT} limit per akun.</span>
        )}
      </div>

      <div className={BARIS_AKSI}>
        <button
          type="button"
          className="cta-outline"
          disabled={sekarang === null}
          onClick={salinRingkasan}
        >
          Salin ringkasan
        </button>
        <span className="live-note" aria-live="polite">
          {salin === "berhasil" && "Ringkasan tersalin."}
          {salin === "gagal" && "Gagal menyalin. Salin manual dari hasil di atas."}
        </span>
      </div>
    </section>
  );
}
