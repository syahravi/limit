import { BARIS_SPASI, GRID_2_KOLOM } from "./tata-letak";
import type { Aksi } from "../lib/akun";
import { buatJadwal, type HasilHitung, type Perhitungan } from "../lib/calc";
import {
  GLYPH_STATUS,
  LABEL_STATUS,
  arahan,
  formatAngka,
  formatDurasi,
  formatPersen,
  formatWaktu,
  kalimatUtama,
  teksGalat,
  teksProyeksi,
} from "../lib/format";

interface Props {
  akunId: string;
  indeks: number;
  hasil: HasilHitung;
  sekarang: number;
  dispatch: (aksi: Aksi) => void;
}

function Bar({ label, persen, tick }: { label: string; persen: number; tick?: boolean }) {
  const teks = formatPersen(persen);
  return (
    <div className="bar-block">
      <div className={BARIS_SPASI}>
        <span className="field__label">{label}</span>
        <span className="mono">{teks}</span>
      </div>
      <div className="bar" role="img" aria-label={`${label} ${teks}`}>
        {tick ? (
          <span className="bar__tick" style={{ left: `${persen}%` }} />
        ) : (
          <span className="bar__fill" style={{ width: `${persen}%` }} />
        )}
      </div>
    </div>
  );
}

function Stat({ label, nilai, meta }: { label: string; nilai: string; meta?: string }) {
  return (
    <div className="stat-card">
      <dt className="stat-card__label mono">{label}</dt>
      <dd className="stat-card__value">{nilai}</dd>
      {meta && <dd className="stat-card__meta mono">{meta}</dd>}
    </div>
  );
}

function Jadwal({ h, sekarang }: { h: Perhitungan; sekarang: number }) {
  const jadwal = buatJadwal({ pct: h.pct, jam: h.jam, resetAt: h.resetAt }, sekarang);
  if (!jadwal) return null;
  return (
    <details>
      <summary className="disclosure__summary">Jadwal sisa yang disarankan</summary>
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Waktu</th>
            <th scope="col" className="data-table__num">
              Sisa
            </th>
          </tr>
        </thead>
        <tbody>
          {jadwal.baris.map((b) => (
            <tr key={b.waktu}>
              <td>
                {b.reset ? `Reset · ${formatWaktu(b.waktu)}` : formatWaktu(b.waktu)}
              </td>
              <td className="data-table__num">{formatPersen(b.sisaPct)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {jadwal.terpotong && <p className="live-note">dan seterusnya</p>}
    </details>
  );
}

export function HasilLimit({ akunId, indeks, hasil, sekarang, dispatch }: Props) {
  if (hasil.tipe === "galat") {
    const keras =
      hasil.galat === "pct-di-luar-rentang" || hasil.galat === "periode-tidak-valid";
    return (
      <p
        className={keras ? "notice notice--error" : "notice"}
        role={keras ? "alert" : undefined}
      >
        {teksGalat(hasil.galat)}
      </p>
    );
  }

  if (hasil.tipe === "kedaluwarsa") {
    return (
      <div className="notice notice--warn">
        <p>Waktu reset sudah lewat. Periode baru sudah mulai.</p>
        <button
          type="button"
          className="cta-outline notice__action"
          onClick={() => dispatch({ tipe: "periode-baru", id: akunId, indeks, sekarang })}
        >
          Mulai periode baru (100%)
        </button>
      </div>
    );
  }

  const h = hasil;
  const arah = arahan(h);
  const proyeksi = teksProyeksi(h);
  const jatah = h.mode === "jatah";

  return (
    <div className="reveal stack">
      <div aria-live="polite" className="stack">
        <p className="result__lead">{kalimatUtama(h)}</p>
        <p className={`status status--${h.status}`}>
          <span aria-hidden="true">{GLYPH_STATUS[h.status]}</span>
          <span>{LABEL_STATUS[h.status]}</span>
        </p>
        {arah && <p>{arah}</p>}
      </div>

      {h.resetMelebihiPeriode && (
        <p className="notice notice--warn">
          Waktu reset lebih jauh dari panjang periode ({formatAngka(h.jam)} jam). Periode
          dianggap baru mulai; proyeksi disembunyikan.
        </p>
      )}

      <dl className={`${GRID_2_KOLOM} m-[0]`}>
        <Stat label="Sisa sekarang" nilai={formatPersen(h.pct)} />
        <Stat
          label="Waktu ke reset"
          nilai={formatDurasi(h.sisaJam)}
          meta={formatWaktu(h.resetAt)}
        />
        <Stat
          label={jatah ? "Jatah sampai reset" : "Target per 24 jam"}
          nilai={formatPersen(h.targetPerHari)}
        />
        <Stat label="Target per jam" nilai={formatPersen(h.targetPerJam)} />
      </dl>

      <Bar label="Waktu berlalu" persen={h.waktuBerlalu} tick />
      <Bar label="Limit terpakai" persen={h.terpakai} />

      {proyeksi && <p>{proyeksi}</p>}

      <Jadwal h={h} sekarang={sekarang} />
    </div>
  );
}
