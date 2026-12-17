"use client";
import { BARIS_AKSI } from "./tata-letak";

import { useMemo, useState } from "react";
import { useAkunTersimpan } from "../hooks/useAkunTersimpan";
import { useSekarang } from "../hooks/useSekarang";
import { rankAccounts } from "../lib/rank";
import { DetailAkun } from "./DetailAkun";
import { PanelSlot } from "./PanelSlot";
import { AksiAkun, PemilihAkun } from "./PemilihAkun";
import { RingkasanAkun } from "./RingkasanAkun";

/**
 * Satu komponen klien utama. Render pertama (build dan hidrasi) = satu akun kosong
 * tanpa hasil; localStorage dan jam dibaca setelah mount.
 */
export function Kalkulator() {
  const { data, dispatch, hapusSemua } = useAkunTersimpan();
  const sekarang = useSekarang();
  const [konfirmasiHapus, setKonfirmasiHapus] = useState(false);
  const [versiReset, setVersiReset] = useState(0);

  const aktif = data.akun.find((a) => a.id === data.aktif) ?? data.akun[0];
  const banyak = data.akun.length >= 2;

  const peringkat = useMemo(
    () => (banyak && sekarang !== null ? rankAccounts(data.akun, sekarang) : null),
    [banyak, data.akun, sekarang],
  );

  if (!aktif) return null;

  const bukaAkun = (id: string) => {
    dispatch({ tipe: "pilih-akun", id });
    // Detail ada di bawah ringkasan: pindahkan fokus dan gulir ke sana.
    const detail = document.getElementById("detail-akun");
    detail?.focus({ preventScroll: true });
    detail?.scrollIntoView({ block: "start" });
  };

  const aksi = (
    <AksiAkun
      key={aktif.id}
      akun={aktif}
      jumlahAkun={data.akun.length}
      dispatch={dispatch}
    />
  );

  return (
    <div className="stack--lg">
      {banyak && (
        <>
          <PemilihAkun akun={data.akun} aktifId={aktif.id} dispatch={dispatch} />
          {aksi}
          {peringkat && sekarang !== null && (
            <RingkasanAkun
              peringkat={peringkat}
              sekarang={sekarang}
              aktifId={aktif.id}
              onBuka={bukaAkun}
            />
          )}
        </>
      )}

      <DetailAkun
        akun={aktif}
        sekarang={sekarang}
        tampilkanNama={banyak}
        dispatch={dispatch}
      />

      {!banyak && aksi}

      <PanelSlot
        key={versiReset}
        data={data}
        onMuat={(d) => dispatch({ tipe: "muat", data: d })}
      />

      <div className={BARIS_AKSI}>
        {konfirmasiHapus ? (
          <div className={BARIS_AKSI} role="group" aria-label="Konfirmasi hapus data">
            <span>Hapus semua data di perangkat ini?</span>
            <button
              type="button"
              className="link"
              onClick={() => {
                hapusSemua();
                setVersiReset((v) => v + 1);
                setKonfirmasiHapus(false);
              }}
            >
              Ya
            </button>
            <button
              type="button"
              className="link"
              onClick={() => setKonfirmasiHapus(false)}
            >
              Batal
            </button>
          </div>
        ) : (
          <button type="button" className="link" onClick={() => setKonfirmasiHapus(true)}>
            Hapus semua data
          </button>
        )}
      </div>
    </div>
  );
}
