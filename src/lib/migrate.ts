import {
  bersihkanPenyedia,
  limitKosong,
  namaDefault,
  namaUnik,
  potongNama,
} from "./akun";
import {
  BATAS_AKUN,
  BATAS_LIMIT,
  JAM_KUSTOM_AWAL,
  JAM_PRESET,
  JENIS_LIMIT,
  KUNCI_V1,
  KUNCI_V2,
  type Akun,
  type JenisLimit,
  type Limit,
  type Penyimpanan,
} from "./types";

type Rekam = Record<string, unknown>;

const adalahRekam = (v: unknown): v is Rekam =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function angkaAtauNull(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function parseJson(json: string | null): unknown {
  if (json === null) return undefined;
  try {
    return JSON.parse(json) as unknown;
  } catch {
    return undefined;
  }
}

function bersihkanLimit(v: unknown): Limit | null {
  if (!adalahRekam(v)) return null;
  const jenis = JENIS_LIMIT.find((j) => j === v.jenis);
  if (jenis === undefined) return null;
  const jam =
    jenis === "kustom" ? (angkaAtauNull(v.jam) ?? JAM_KUSTOM_AWAL) : JAM_PRESET[jenis];
  return { jenis, jam, pct: angkaAtauNull(v.pct), resetAt: angkaAtauNull(v.resetAt) };
}

/** Akun rusak (bukan objek, tanpa id, tanpa limit yang bisa dibaca) → null. */
function bersihkanAkun(v: unknown): Akun | null {
  if (!adalahRekam(v)) return null;
  if (typeof v.id !== "string" || v.id === "") return null;
  if (!Array.isArray(v.limit)) return null;
  const limit = (v.limit as unknown[])
    .map(bersihkanLimit)
    .filter((l): l is Limit => l !== null)
    .slice(0, BATAS_LIMIT);
  if (limit.length === 0) return null;
  const penyedia = bersihkanPenyedia(
    typeof v.penyedia === "string" ? v.penyedia : undefined,
  );
  return {
    id: v.id,
    nama: typeof v.nama === "string" ? potongNama(v.nama) : "",
    limit,
    ...(penyedia ? { penyedia } : {}),
  };
}

/** Baca kunci v2. Entri rusak dibuang satu per satu; tanpa akun valid → null. */
export function bacaV2(json: string | null): Penyimpanan | null {
  const data = parseJson(json);
  if (!adalahRekam(data) || data.versi !== 2 || !Array.isArray(data.akun)) {
    return null;
  }
  const akun: Akun[] = [];
  const ids = new Set<string>();
  for (const entri of data.akun as unknown[]) {
    if (akun.length >= BATAS_AKUN) break;
    const a = bersihkanAkun(entri);
    if (a === null || ids.has(a.id)) continue;
    ids.add(a.id);
    const dipakai = akun.map((x) => x.nama);
    akun.push({
      ...a,
      nama: namaUnik(a.nama === "" ? namaDefault(dipakai) : a.nama, dipakai),
    });
  }
  const pertama = akun[0];
  if (!pertama) return null;
  const aktif =
    typeof data.aktif === "string" && ids.has(data.aktif) ? data.aktif : pertama.id;
  return { versi: 2, aktif, akun };
}

function jenisDariJam(jam: number): JenisLimit {
  return JENIS_LIMIT.find((j) => j !== "kustom" && JAM_PRESET[j] === jam) ?? "kustom";
}

/**
 * Data v1 `{ pct, periode (jam), reset }` → satu akun "Akun 1".
 * `reset` boleh epoch ms atau string tanggal. Bentuk v1 diasumsikan dari PRD 9.1
 * karena prototipe v1 tidak ada di repo ini.
 */
export function migrasiV1(json: string | null): Penyimpanan | null {
  const data = parseJson(json);
  if (!adalahRekam(data)) return null;
  const periode = angkaAtauNull(data.periode);
  const jam = periode !== null && periode > 0 ? periode : JAM_PRESET.mingguan;
  const jenis = jenisDariJam(jam);
  let resetAt = angkaAtauNull(data.reset);
  if (resetAt === null && typeof data.reset === "string") {
    const ms = Date.parse(data.reset);
    resetAt = Number.isNaN(ms) ? null : ms;
  }
  return {
    versi: 2,
    aktif: "akun-v1",
    akun: [
      {
        id: "akun-v1",
        nama: "Akun 1",
        limit: [{ ...limitKosong(jenis, jam), pct: angkaAtauNull(data.pct), resetAt }],
      },
    ],
  };
}

/** v2 bila ada; kalau tidak, migrasi v1 (kunci v1 dibiarkan); kalau tidak ada keduanya, null. */
export function muatPenyimpanan(
  baca: (kunci: string) => string | null,
): Penyimpanan | null {
  return bacaV2(baca(KUNCI_V2)) ?? migrasiV1(baca(KUNCI_V1));
}
