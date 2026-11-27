import type { Perhitungan } from "../lib/calc";
import {
  GLYPH_STATUS,
  LABEL_STATUS_RINGKAS,
  formatDurasi,
  formatPersen,
  teksAlasan,
  teksRingkasanAtas,
} from "../lib/format";
import type { Peringkat } from "../lib/rank";
import type { Akun } from "../lib/types";

interface Props {
  peringkat: Peringkat;
  sekarang: number;
  aktifId: string;
  onBuka: (id: string) => void;
}

function targetHarian(h: Perhitungan): string {
  switch (h.mode) {
    case "per-jam":
      return `${formatPersen(h.targetPerJam)} / jam`;
    case "jatah":
      return `${formatPersen(h.pct)} (jatah)`;
    case "per-hari":
      return formatPersen(h.targetPerHari);
  }
}

function NamaAkun({ akun, onBuka }: { akun: Akun; onBuka: (id: string) => void }) {
  return (
    <>
      <button
        type="button"
        className="link summary__name"
        onClick={() => onBuka(akun.id)}
      >
        {akun.nama}
      </button>
      {akun.penyedia && <span className="tag mono">{akun.penyedia}</span>}
    </>
  );
}

/** Ringkasan semua akun menurut peringkat PRD 6.1. Hanya dirender bila ada ≥ 2 akun. */
export function RingkasanAkun({ peringkat, sekarang, aktifId, onBuka }: Props) {
  return (
    <section className="card stack" aria-labelledby="ringkasan-judul">
      <h2 id="ringkasan-judul" className="card__title">
        Ringkasan semua akun
      </h2>
      <p className="summary__advice" aria-live="polite">
        {teksRingkasanAtas(peringkat, sekarang)}
      </p>

      <div className="summary__scroll">
        <table className="data-table summary__table" role="table">
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader" className="mono">
                Akun
              </th>
              <th scope="col" role="columnheader" className="mono">
                Sisa
              </th>
              <th scope="col" role="columnheader" className="mono">
                Reset dalam
              </th>
              <th scope="col" role="columnheader" className="mono">
                Target/hari
              </th>
              <th scope="col" role="columnheader" className="mono">
                Status
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {peringkat.layak.map(({ akun, penentu }) => (
              <tr
                key={akun.id}
                role="row"
                className={`summary__row${akun.id === aktifId ? " is-active" : ""}`}
                onClick={() => onBuka(akun.id)}
              >
                <td role="cell" className="summary__name-cell">
                  <NamaAkun akun={akun} onBuka={onBuka} />
                </td>
                <td role="cell" className="summary__value" data-label="Sisa">
                  {formatPersen(penentu.pct)}
                </td>
                <td role="cell" className="summary__value" data-label="Reset dalam">
                  {formatDurasi(penentu.sisaJam)}
                </td>
                <td role="cell" className="summary__value" data-label="Target/hari">
                  {targetHarian(penentu)}
                </td>
                <td role="cell" className="summary__status">
                  <span aria-hidden="true">{GLYPH_STATUS[penentu.status]}</span>{" "}
                  {LABEL_STATUS_RINGKAS[penentu.status]}
                </td>
              </tr>
            ))}
            {peringkat.tidakLayak.map(({ akun, alasan }) => (
              <tr
                key={akun.id}
                role="row"
                className={`summary__row${akun.id === aktifId ? " is-active" : ""}`}
                onClick={() => onBuka(akun.id)}
              >
                <td role="cell" className="summary__name-cell">
                  <NamaAkun akun={akun} onBuka={onBuka} />
                </td>
                <td role="cell" colSpan={4} className="summary__reason">
                  {teksAlasan(alasan, sekarang)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {peringkat.periodePenentuBerbeda && (
        <p className="live-note">
          Persen tiap akun dihitung terhadap periodenya sendiri, jadi akun dengan periode
          berbeda hanya sebanding secara kasar.
        </p>
      )}
    </section>
  );
}
