import { useCallback, useEffect, useReducer } from "react";
import { STATE_AWAL, reduksi, type Aksi } from "../lib/akun";
import { hapusSemuaData, muat, simpan } from "../lib/storage";
import type { Penyimpanan } from "../lib/types";

interface Dalam {
  data: Penyimpanan;
  /** True setelah localStorage dibaca (pasca-mount). Sebelum itu tidak ada yang ditulis. */
  siap: boolean;
}

type AksiHook = Aksi | { tipe: "siap"; data: Penyimpanan | null };

function reduksiHook(s: Dalam, aksi: AksiHook): Dalam {
  if (aksi.tipe === "siap") return { data: aksi.data ?? s.data, siap: true };
  const data = reduksi(s.data, aksi);
  return data === s.data ? s : { ...s, data };
}

/**
 * Keadaan semua akun + persistensi localStorage. Render pertama memakai `STATE_AWAL`
 * (sama di build dan klien); data tersimpan dibaca di efek setelah mount.
 * `STATE_AWAL` tidak pernah ditulis: pengunjung yang belum mengisi apa pun tidak
 * meninggalkan jejak, dan "Hapus semua data" benar-benar membuang kedua kunci.
 */
export function useAkunTersimpan() {
  const [{ data, siap }, dispatch] = useReducer(reduksiHook, {
    data: STATE_AWAL,
    siap: false,
  });

  useEffect(() => {
    dispatch({ tipe: "siap", data: muat() });
  }, []);

  useEffect(() => {
    if (siap && data !== STATE_AWAL) simpan(data);
  }, [data, siap]);

  const hapusSemua = useCallback(() => {
    hapusSemuaData();
    dispatch({ tipe: "hapus-semua" });
  }, []);

  return { data, dispatch: dispatch as (aksi: Aksi) => void, hapusSemua };
}
