"use client";
import { BARIS_PINTASAN, GRID_2_KOLOM } from "./tata-letak";

import { useId, useState } from "react";
import type { Aksi } from "../lib/akun";
import { MS_JAM } from "../lib/calc";
import { LABEL_JENIS, dariInputLokal, keInputLokal } from "../lib/format";
import { JAM_PRESET, JENIS_LIMIT, type JenisLimit, type Limit } from "../lib/types";

interface Props {
  akunId: string;
  indeks: number;
  limit: Limit;
  /** Pesan galat yang menyangkut kolom tertentu (untuk aria-invalid). */
  galat: "periode" | "pct" | null;
  bisaHapus: boolean;
  dispatch: (aksi: Aksi) => void;
}

function labelOpsi(j: JenisLimit): string {
  return j === "kustom" ? "Kustom" : `${LABEL_JENIS[j]} (${JAM_PRESET[j]} jam)`;
}

function angkaAtauNull(teks: string): number | null {
  if (teks === "") return null;
  const n = Number(teks);
  return Number.isNaN(n) ? null : n;
}

export function FormLimit({ akunId, indeks, limit, galat, bisaHapus, dispatch }: Props) {
  const id = useId();
  const [hari, setHari] = useState("0");
  const [jam, setJam] = useState("0");

  const ubah = (perubahan: Partial<Pick<Limit, "jenis" | "jam" | "pct" | "resetAt">>) =>
    dispatch({ tipe: "ubah-limit", id: akunId, indeks, perubahan });

  const totalJam = (Number(hari) || 0) * 24 + (Number(jam) || 0);

  const isiResetDalam = () => {
    // Pembulatan ke menit: datetime-local hanya menyimpan sampai menit.
    const menit = Math.round((Date.now() + totalJam * MS_JAM) / 60_000);
    ubah({ resetAt: menit * 60_000 });
  };

  return (
    <div className="stack">
      <div className={GRID_2_KOLOM}>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-jenis`}>
            Jenis limit
          </label>
          <select
            id={`${id}-jenis`}
            className="field__input"
            value={limit.jenis}
            onChange={(e) => ubah({ jenis: e.target.value as JenisLimit })}
          >
            {JENIS_LIMIT.map((j) => (
              <option key={j} value={j}>
                {labelOpsi(j)}
              </option>
            ))}
          </select>
        </div>

        {limit.jenis === "kustom" && (
          <div className="field">
            <label className="field__label" htmlFor={`${id}-jam`}>
              Panjang periode (jam)
            </label>
            <input
              id={`${id}-jam`}
              className="field__input"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={limit.jam > 0 ? limit.jam : ""}
              aria-invalid={galat === "periode"}
              onChange={(e) => ubah({ jam: angkaAtauNull(e.target.value) ?? 0 })}
            />
          </div>
        )}
      </div>

      <div className={GRID_2_KOLOM}>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-pct`}>
            Persen tersisa
          </label>
          <input
            id={`${id}-pct`}
            className="field__input"
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            max="100"
            placeholder="0–100"
            value={limit.pct ?? ""}
            aria-invalid={galat === "pct"}
            onChange={(e) => ubah({ pct: angkaAtauNull(e.target.value) })}
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor={`${id}-reset`}>
            Waktu reset
          </label>
          <input
            id={`${id}-reset`}
            className="field__input"
            type="datetime-local"
            value={keInputLokal(limit.resetAt)}
            onChange={(e) => ubah({ resetAt: dariInputLokal(e.target.value) })}
          />
        </div>
      </div>

      <fieldset className="field field--bare">
        <legend className="field__label">Atau: reset dalam</legend>
        <div className={BARIS_PINTASAN}>
          <div className="field shortcut__num">
            <label className="field__hint" htmlFor={`${id}-hari`}>
              hari
            </label>
            <input
              id={`${id}-hari`}
              className="field__input"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={hari}
              onChange={(e) => setHari(e.target.value)}
            />
          </div>
          <div className="field shortcut__num">
            <label className="field__hint" htmlFor={`${id}-jam-pintas`}>
              jam
            </label>
            <input
              id={`${id}-jam-pintas`}
              className="field__input"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={jam}
              onChange={(e) => setJam(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="cta-outline"
            disabled={!(totalJam > 0)}
            onClick={isiResetDalam}
          >
            Isi waktu reset
          </button>
        </div>
      </fieldset>

      {bisaHapus && (
        <button
          type="button"
          className="link"
          onClick={() => dispatch({ tipe: "hapus-limit", id: akunId, indeks })}
        >
          Hapus limit ini
        </button>
      )}
    </div>
  );
}
