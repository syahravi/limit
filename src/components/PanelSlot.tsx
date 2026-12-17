"use client";
import { BARIS_AKSI, BARIS_PINTASAN, PANEL } from "./tata-letak";

import { useEffect, useId, useState, type FormEvent } from "react";
import { teksGalatSlot, useSlot } from "../hooks/useSlot";
import { salinTeks } from "../lib/clipboard";
import { formatWaktu } from "../lib/format";
import { namaSlotDefault, tautanSimpan } from "../lib/slot";
import { BATAS_NAMA, type NomorSlot, type Penyimpanan } from "../lib/types";

interface Props {
  data: Penyimpanan;
  onMuat: (d: Penyimpanan) => void;
}

const NOMOR_SLOT: readonly NomorSlot[] = [1, 2, 3];

type Konfirmasi =
  | { nomor: NomorSlot; jenis: "timpa" | "basi" | "muat" | "hapus" }
  | null;

type StatusSalin = "diam" | "berhasil" | "gagal";

export function PanelSlot({ data, onMuat }: Props) {
  const id = useId();
  const {
    kode,
    status,
    ringkasan,
    galat,
    sibuk,
    dibukaDariTautan,
    muatDaftar,
    simpanKe,
    muatDari,
    hapus,
    pakaiTautan,
  } = useSlot();

  const [terbukaPilihan, setTerbukaPilihan] = useState<boolean | null>(null);
  const [salin, setSalin] = useState<StatusSalin>("diam");
  const [masukanTautan, setMasukanTautan] = useState("");
  const [galatTautan, setGalatTautan] = useState<string | null>(null);
  const [namaSlot, setNamaSlot] = useState<Partial<Record<NomorSlot, string>>>({});
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi>(null);
  const [infoAksi, setInfoAksi] = useState<string | null>(null);

  const terbuka = terbukaPilihan ?? dibukaDariTautan;

  useEffect(() => {
    if (salin === "diam") return;
    const t = window.setTimeout(() => setSalin("diam"), 2500);
    return () => window.clearTimeout(t);
  }, [salin]);

  const togglePanel = () => {
    const akanBuka = !terbuka;
    setTerbukaPilihan(akanBuka);
    setKonfirmasi(null);
    if (akanBuka && kode && status === "diam" && !sibuk) {
      void muatDaftar();
    }
  };

  const salinTautan = async () => {
    if (!kode) return;
    const tautan = tautanSimpan(window.location.origin, kode);
    setSalin((await salinTeks(tautan)) ? "berhasil" : "gagal");
  };

  const kirimPakaiTautan = async (e: FormEvent) => {
    e.preventDefault();
    setGalatTautan(null);
    setInfoAksi(null);
    setKonfirmasi(null);
    const berhasil = await pakaiTautan(masukanTautan);
    if (!berhasil) {
      setGalatTautan(
        "Tautan atau kode tidak valid. Tempel tautan lengkap atau kode 22 karakter.",
      );
      return;
    }
    setMasukanTautan("");
    setNamaSlot({});
    setInfoAksi("Tautan dipasang.");
  };

  const jalankanSimpan = async (nomor: NomorSlot, paksa = false) => {
    setInfoAksi(null);
    const isiLama = ringkasan[nomor];
    const nama = (namaSlot[nomor] ?? isiLama?.nama ?? "").trim();
    const res = await simpanKe(nomor, nama, data, paksa);
    if (res.ok) {
      setKonfirmasi(null);
      setNamaSlot((prev) => ({ ...prev, [nomor]: res.data.nama }));
      setInfoAksi(`${res.data.nama} tersimpan.`);
    } else if (res.galat === "basi") {
      setKonfirmasi({ nomor, jenis: "basi" });
    } else {
      setKonfirmasi(null);
    }
  };

  const jalankanMuat = async (nomor: NomorSlot) => {
    setInfoAksi(null);
    const res = await muatDari(nomor);
    setKonfirmasi(null);
    if (res.ok) {
      onMuat(res.data);
      setInfoAksi(`${ringkasan[nomor]?.nama ?? namaSlotDefault(nomor)} dimuat.`);
    }
  };

  const jalankanHapus = async (nomor: NomorSlot) => {
    setInfoAksi(null);
    const res = await hapus(nomor);
    setKonfirmasi(null);
    if (res.ok) {
      setNamaSlot((prev) => ({ ...prev, [nomor]: undefined }));
      setInfoAksi(`${namaSlotDefault(nomor)} dihapus.`);
    }
  };

  const panelId = `${id}-panel`;

  return (
    <section className="stack" aria-label="Slot simpan">
      <div className={BARIS_AKSI}>
        <button
          type="button"
          className="cta-outline"
          aria-expanded={terbuka}
          aria-controls={panelId}
          onClick={togglePanel}
        >
          Slot simpan
        </button>
      </div>

      {terbuka && (
        <div id={panelId} className="card stack">
          <div className={PANEL}>
            <h2 className="card__title">Slot simpan (cloud)</h2>
            {kode ? (
              <>
                <p className="slot-panel__warn">
                  Tautan simpan adalah kunci untuk membuka ketiga slotmu. Simpan di tempat
                  aman dan jangan bagikan ke orang lain.
                </p>
                <div className={BARIS_AKSI}>
                  <button type="button" className="cta-outline" onClick={salinTautan}>
                    Salin tautan
                  </button>
                  <button
                    type="button"
                    className="link"
                    disabled={sibuk}
                    onClick={() => void muatDaftar()}
                  >
                    Muat ulang daftar
                  </button>
                  <span className="live-note" aria-live="polite">
                    {salin === "berhasil" && "Tautan tersalin."}
                    {salin === "gagal" && "Gagal menyalin tautan."}
                  </span>
                </div>
                <p className="field__hint">
                  Menghapus semua data di perangkat ini hanya menghapus kunci lokal; isi
                  slot di server tetap ada dan bisa dibuka lagi lewat tautan.
                </p>
              </>
            ) : (
              <p className="field__hint">
                Simpan hingga 3 snapshot seluruh akunmu ke server untuk dibuka di perangkat
                lain. Belum ada tautan; tautan baru akan dibuat otomatis saat kamu
                menyimpan pertama kali.
              </p>
            )}
          </div>

          <form className={PANEL} onSubmit={kirimPakaiTautan}>
            <div className={BARIS_PINTASAN}>
              <div className="field slot-panel__tautan-field">
                <label className="field__label" htmlFor={`${id}-tautan`}>
                  Pakai tautan dari perangkat lain
                </label>
                <input
                  id={`${id}-tautan`}
                  className="field__input"
                  type="text"
                  value={masukanTautan}
                  placeholder="Tempel tautan simpan atau kode 22 karakter"
                  aria-invalid={galatTautan !== null}
                  onChange={(e) => {
                    setMasukanTautan(e.target.value);
                    if (galatTautan) setGalatTautan(null);
                  }}
                />
              </div>
              <button type="submit" className="cta-outline" disabled={sibuk}>
                Buka tautan
              </button>
            </div>
            {galatTautan && (
              <p className="notice notice--error" role="alert">
                {galatTautan}
              </p>
            )}
          </form>

          {status === "memuat" && (
            <p className="live-note" aria-live="polite">
              Memuat daftar slot...
            </p>
          )}
          {galat && (
            <p className="notice notice--error" role="alert">
              {teksGalatSlot(galat)}
            </p>
          )}
          {infoAksi && (
            <p className="live-note" aria-live="polite">
              {infoAksi}
            </p>
          )}

          <div className="stack">
            {NOMOR_SLOT.map((nomor) => {
              const isi = ringkasan[nomor];
              const judul = isi ? isi.nama : namaSlotDefault(nomor);
              const konf = konfirmasi?.nomor === nomor ? konfirmasi : null;
              const nilaiNama = namaSlot[nomor] ?? isi?.nama ?? "";

              return (
                <article key={nomor} className="slot-card">
                  <div className="slot-card__head">
                    <h3 className="card__title">{judul}</h3>
                    <span className="mono muted">
                      {isi
                        ? `${isi.jumlahAkun} akun · ${formatWaktu(isi.diubah)}`
                        : "Kosong"}
                    </span>
                  </div>

                  <div className="field">
                    <label className="field__label" htmlFor={`${id}-nama-${nomor}`}>
                      Nama slot {nomor} (opsional)
                    </label>
                    <input
                      id={`${id}-nama-${nomor}`}
                      className="field__input"
                      type="text"
                      maxLength={BATAS_NAMA}
                      placeholder={namaSlotDefault(nomor)}
                      value={nilaiNama}
                      onChange={(e) =>
                        setNamaSlot((prev) => ({ ...prev, [nomor]: e.target.value }))
                      }
                    />
                  </div>

                  {konf ? (
                    <div
                      className="notice notice--warn"
                      role="group"
                      aria-label={`Konfirmasi ${judul}`}
                    >
                      <p>
                        {konf.jenis === "timpa" &&
                          `Timpa ${judul} dengan data sekarang?`}
                        {konf.jenis === "basi" &&
                          "Slot ini diubah di perangkat lain. Timpa tetap?"}
                        {konf.jenis === "muat" &&
                          `Muat ${judul}? Data di perangkat ini akan diganti.`}
                        {konf.jenis === "hapus" && `Hapus isi ${judul} di server?`}
                      </p>
                      <div className={`${BARIS_AKSI} notice__action`}>
                        <button
                          type="button"
                          className="cta-outline"
                          disabled={sibuk}
                          onClick={() => {
                            if (konf.jenis === "timpa") void jalankanSimpan(nomor, false);
                            else if (konf.jenis === "basi") void jalankanSimpan(nomor, true);
                            else if (konf.jenis === "muat") void jalankanMuat(nomor);
                            else void jalankanHapus(nomor);
                          }}
                        >
                          {konf.jenis === "basi" ? "Timpa tetap" : "Ya"}
                        </button>
                        <button
                          type="button"
                          className="link"
                          disabled={sibuk}
                          onClick={() => setKonfirmasi(null)}
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className={BARIS_AKSI}>
                      <button
                        type="button"
                        className="cta-outline"
                        disabled={sibuk}
                        onClick={() => {
                          if (isi) setKonfirmasi({ nomor, jenis: "timpa" });
                          else void jalankanSimpan(nomor, false);
                        }}
                      >
                        Simpan
                      </button>
                      {isi && (
                        <>
                          <button
                            type="button"
                            className="cta-outline"
                            disabled={sibuk}
                            onClick={() => setKonfirmasi({ nomor, jenis: "muat" })}
                          >
                            Muat
                          </button>
                          <button
                            type="button"
                            className="link"
                            disabled={sibuk}
                            onClick={() => setKonfirmasi({ nomor, jenis: "hapus" })}
                          >
                            Hapus
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
