import type { Client } from "@libsql/client/web";
import { potongNama } from "../src/lib/akun";
import { bacaV2 } from "../src/lib/migrate";
import { kodeValid, namaSlotDefault } from "../src/lib/slot";
import type { NomorSlot } from "../src/lib/types";

export type DbClient = Pick<Client, "execute">;

export const BATAS_BODY_BYTES = 64 * 1024;

function json(body: unknown, status: number, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function ekstrakKode(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (!auth) return null;
  const cocok = /^Bearer\s+([^\s]+)$/i.exec(auth.trim());
  const kode = cocok?.[1] ?? "";
  return kodeValid(kode) ? kode : null;
}

export async function tanganiSlot(request: Request, db: DbClient): Promise<Response> {
  const { pathname } = new URL(request.url);
  const method = request.method.toUpperCase();

  if (pathname === "/api/slot") {
    if (method !== "GET") {
      return json({ galat: "metode" }, 405, { Allow: "GET" });
    }
    const kode = ekstrakKode(request);
    if (!kode) return json({ galat: "kode" }, 401);

    const rs = await db.execute({
      sql: "SELECT nomor, nama, jumlah_akun, diubah FROM slot WHERE kode = ? ORDER BY nomor ASC",
      args: [kode],
    });
    const slot = rs.rows.map((r) => ({
      nomor: Number(r.nomor),
      nama: String(r.nama),
      jumlahAkun: Number(r.jumlah_akun),
      diubah: Number(r.diubah),
    }));
    return json({ slot }, 200);
  }

  const cocokSlot = /^\/api\/slot\/([^/]+)$/.exec(pathname);
  if (!cocokSlot) {
    return json({ galat: "tidak-ada" }, 404);
  }

  const segmen = cocokSlot[1] ?? "";
  if (!/^[1-3]$/.test(segmen)) {
    return json({ galat: "nomor" }, 404);
  }
  const nomor = Number(segmen) as NomorSlot;

  if (method !== "GET" && method !== "PUT" && method !== "DELETE") {
    return json({ galat: "metode" }, 405, { Allow: "GET, PUT, DELETE" });
  }

  const kode = ekstrakKode(request);
  if (!kode) return json({ galat: "kode" }, 401);

  if (method === "GET") {
    const rs = await db.execute({
      sql: "SELECT nomor, nama, jumlah_akun, diubah, data FROM slot WHERE kode = ? AND nomor = ?",
      args: [kode, nomor],
    });
    const row = rs.rows[0];
    if (!row) return json({ galat: "tidak-ada" }, 404);
    let data: unknown;
    try {
      data = JSON.parse(String(row.data)) as unknown;
    } catch {
      return json({ galat: "server" }, 500);
    }
    return json(
      {
        nomor: Number(row.nomor),
        nama: String(row.nama),
        jumlahAkun: Number(row.jumlah_akun),
        diubah: Number(row.diubah),
        data,
      },
      200,
    );
  }

  if (method === "DELETE") {
    await db.execute({
      sql: "DELETE FROM slot WHERE kode = ? AND nomor = ?",
      args: [kode, nomor],
    });
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  }

  // PUT /api/slot/:n
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > BATAS_BODY_BYTES) {
      return json({ galat: "besar" }, 413);
    }
  }

  const teks = await request.text();
  if (new TextEncoder().encode(teks).byteLength > BATAS_BODY_BYTES) {
    return json({ galat: "besar" }, 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(teks) as unknown;
  } catch {
    return json({ galat: "data" }, 400);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return json({ galat: "data" }, 400);
  }

  const rek = body as Record<string, unknown>;
  const hasil = rek.data === undefined ? null : bacaV2(JSON.stringify(rek.data));
  if (hasil === null) {
    return json({ galat: "data" }, 400);
  }

  let dasar: number | null = null;
  if (rek.dasar !== undefined && rek.dasar !== null) {
    if (typeof rek.dasar !== "number" || !Number.isFinite(rek.dasar)) {
      return json({ galat: "data" }, 400);
    }
    dasar = rek.dasar;
  }

  const paksa = rek.paksa === true ? 1 : 0;
  const namaBersih = typeof rek.nama === "string" ? potongNama(rek.nama) : "";
  const nama = namaBersih === "" ? namaSlotDefault(nomor) : namaBersih;
  const jumlahAkun = hasil.akun.length;
  const dataJson = JSON.stringify(hasil);
  const sekarang = Date.now();

  const res = await db.execute({
    sql: `INSERT INTO slot (kode, nomor, nama, jumlah_akun, data, diubah)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(kode, nomor) DO UPDATE SET
            nama = excluded.nama,
            jumlah_akun = excluded.jumlah_akun,
            data = excluded.data,
            diubah = excluded.diubah
          WHERE ? = 1 OR slot.diubah = ?`,
    args: [kode, nomor, nama, jumlahAkun, dataJson, sekarang, paksa, dasar],
  });

  if (res.rowsAffected === 0) {
    const ada = await db.execute({
      sql: "SELECT diubah FROM slot WHERE kode = ? AND nomor = ?",
      args: [kode, nomor],
    });
    const row = ada.rows[0];
    return json(
      {
        galat: "basi",
        diubah: row ? Number(row.diubah) : null,
      },
      409,
    );
  }

  return json({ nomor, nama, jumlahAkun, diubah: sekarang }, 200);
}
