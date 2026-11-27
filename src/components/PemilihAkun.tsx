"use client";
import { BARIS_AKSI, GRID_2_KOLOM, PANEL } from "./tata-letak";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { buatId, type Aksi } from "../lib/akun";
import { BATAS_AKUN, BATAS_NAMA, BATAS_PENYEDIA, type Akun } from "../lib/types";

const SARAN_PENYEDIA = ["Claude", "Antigravity", "Codex"];

interface PemilihProps {
  akun: readonly Akun[];
  aktifId: string;
  dispatch: (aksi: Aksi) => void;
}

/** Deretan tombol akun (bisa digulir). Hanya dirender bila ada ≥ 2 akun. */
export function PemilihAkun({ akun, aktifId, dispatch }: PemilihProps) {
  const aktifRef = useRef<HTMLButtonElement>(null);

  // Akun aktif bisa berada di luar layar pada ponsel: gulir daftar (bukan halaman).
  useEffect(() => {
    aktifRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [aktifId]);

  return (
    <nav className="account-picker" aria-label="Pilih akun">
      <div className="account-picker__list">
        {akun.map((a) => (
          <button
            key={a.id}
            ref={a.id === aktifId ? aktifRef : null}
            type="button"
            className={`cta-outline account-picker__item${a.id === aktifId ? " is-active" : ""}`}
            aria-pressed={a.id === aktifId}
            onClick={() => dispatch({ tipe: "pilih-akun", id: a.id })}
          >
            <span>{a.nama}</span>
            {a.penyedia && <span className="tag mono">{a.penyedia}</span>}
          </button>
        ))}
      </div>
    </nav>
  );
}

interface AksiProps {
  akun: Akun;
  jumlahAkun: number;
  dispatch: (aksi: Aksi) => void;
}

type Mode = "diam" | "ganti-nama" | "hapus";

/**
 * Ganti nama/penyedia, duplikat, hapus (konfirmasi inline) untuk akun aktif, dan tambah akun.
 * Selalu dirender, juga dengan satu akun (saat itu pemilih disembunyikan).
 */
export function AksiAkun({ akun, jumlahAkun, dispatch }: AksiProps) {
  const id = useId();
  const [mode, setMode] = useState<Mode>("diam");
  const [nama, setNama] = useState(akun.nama);
  const [penyedia, setPenyedia] = useState(akun.penyedia ?? "");
  const penuh = jumlahAkun >= BATAS_AKUN;

  const simpanNama = (e: FormEvent) => {
    e.preventDefault();
    dispatch({ tipe: "ganti-nama", id: akun.id, nama, penyedia });
    setMode("diam");
  };

  if (mode === "ganti-nama") {
    return (
      <form className={PANEL} onSubmit={simpanNama}>
        <div className={GRID_2_KOLOM}>
          <div className="field">
            <label className="field__label" htmlFor={`${id}-nama`}>
              Nama akun
            </label>
            <input
              id={`${id}-nama`}
              className="field__input"
              type="text"
              maxLength={BATAS_NAMA}
              value={nama}
              aria-describedby={`${id}-nama-hint`}
              onChange={(e) => setNama(e.target.value)}
              autoFocus
            />
            <span id={`${id}-nama-hint`} className="field__hint">
              Nama panggilan saja, jangan isi email atau kata sandi.
            </span>
          </div>
          <div className="field">
            <label className="field__label" htmlFor={`${id}-penyedia`}>
              Penyedia (opsional)
            </label>
            <input
              id={`${id}-penyedia`}
              className="field__input"
              type="text"
              list={`${id}-saran`}
              maxLength={BATAS_PENYEDIA}
              value={penyedia}
              onChange={(e) => setPenyedia(e.target.value)}
            />
            <datalist id={`${id}-saran`}>
              {SARAN_PENYEDIA.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <span className="field__hint">Hanya label; tidak memengaruhi hitungan.</span>
          </div>
        </div>
        <div className={BARIS_AKSI}>
          <button type="submit" className="cta-outline">
            Simpan
          </button>
          <button type="button" className="link" onClick={() => setMode("diam")}>
            Batal
          </button>
        </div>
      </form>
    );
  }

  if (mode === "hapus") {
    return (
      <div className={BARIS_AKSI} role="group" aria-label="Konfirmasi hapus">
        <span>Hapus {akun.nama}?</span>
        <button
          type="button"
          className="link"
          onClick={() => {
            dispatch({ tipe: "hapus-akun", id: akun.id, idPengganti: buatId() });
            setMode("diam");
          }}
        >
          Ya
        </button>
        <button type="button" className="link" autoFocus onClick={() => setMode("diam")}>
          Batal
        </button>
      </div>
    );
  }

  return (
    <div className={BARIS_AKSI}>
      <button
        type="button"
        className="link"
        onClick={() => {
          setNama(akun.nama);
          setPenyedia(akun.penyedia ?? "");
          setMode("ganti-nama");
        }}
      >
        Ganti nama
      </button>
      <button
        type="button"
        className="link"
        disabled={penuh}
        onClick={() => dispatch({ tipe: "duplikat-akun", id: akun.id, idBaru: buatId() })}
      >
        Duplikat
      </button>
      <button type="button" className="link" onClick={() => setMode("hapus")}>
        Hapus
      </button>
      <button
        type="button"
        className="link"
        disabled={penuh}
        onClick={() => dispatch({ tipe: "tambah-akun", id: buatId() })}
      >
        Tambah akun
      </button>
      {penuh && <span className="live-note">Maksimal {BATAS_AKUN} akun.</span>}
    </div>
  );
}
