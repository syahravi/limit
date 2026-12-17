import { createClient, type Client } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Penyimpanan } from "../../src/lib/types";
import { SKEMA_SLOT } from "../skema";
import { BATAS_BODY_BYTES, tanganiSlot } from "../slot-handler";

const KODE_A = "AbCdEf0123456789-_XyZa";
const KODE_B = "AbCdEf0123456789-_XyZb";

function dataContoh(nama = "Akun 1", pct = 80): Penyimpanan {
  return {
    versi: 2,
    aktif: "a1",
    akun: [
      {
        id: "a1",
        nama,
        penyedia: "Claude",
        limit: [{ jenis: "mingguan", jam: 168, pct, resetAt: 1_700_000_000_000 }],
      },
    ],
  };
}

function req(
  path: string,
  init: {
    method?: string;
    kode?: string | null;
    authHeader?: string | null;
    body?: unknown;
    rawBody?: string;
    headers?: Record<string, string>;
  } = {},
): Request {
  const headers = new Headers(init.headers);
  if (init.authHeader !== undefined) {
    if (init.authHeader !== null) headers.set("Authorization", init.authHeader);
  } else if (init.kode !== null) {
    headers.set("Authorization", `Bearer ${init.kode ?? KODE_A}`);
  }
  let body: string | undefined;
  if (init.rawBody !== undefined) {
    body = init.rawBody;
  } else if (init.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(init.body);
  }
  return new Request(`https://limit.syahravi.id${path}`, {
    method: init.method ?? "GET",
    headers,
    ...(body !== undefined ? { body } : {}),
  });
}

describe("worker slot-handler dengan SQLite :memory:", () => {
  let db: Client;
  let waktu = 1_700_000_000_000;

  beforeEach(async () => {
    waktu = 1_700_000_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => ++waktu);
    db = createClient({ url: ":memory:" });
    await db.execute(SKEMA_SLOT);
  });

  afterEach(() => {
    db.close();
    vi.restoreAllMocks();
  });

  it("nomor 0 dan 4 mengembalikan 404 nomor", async () => {
    const r0 = await tanganiSlot(req("/api/slot/0"), db);
    expect(r0.status).toBe(404);
    expect(await r0.json()).toEqual({ galat: "nomor" });
    expect(r0.headers.get("Cache-Control")).toBe("no-store");

    const r4 = await tanganiSlot(req("/api/slot/4"), db);
    expect(r4.status).toBe(404);
    expect(await r4.json()).toEqual({ galat: "nomor" });
  });

  it("path tak dikenal dan metode salah mengembalikan 404 dan 405", async () => {
    const rUnknown = await tanganiSlot(req("/api/lain"), db);
    expect(rUnknown.status).toBe(404);
    expect(await rUnknown.json()).toEqual({ galat: "tidak-ada" });

    const rMethodList = await tanganiSlot(req("/api/slot", { method: "POST" }), db);
    expect(rMethodList.status).toBe(405);

    const rMethodItem = await tanganiSlot(req("/api/slot/1", { method: "POST" }), db);
    expect(rMethodItem.status).toBe(405);
  });

  it("tanpa header atau format Authorization salah mengembalikan 401 kode", async () => {
    const rTanpa = await tanganiSlot(req("/api/slot", { kode: null }), db);
    expect(rTanpa.status).toBe(401);
    expect(await rTanpa.json()).toEqual({ galat: "kode" });

    const rPendek = await tanganiSlot(req("/api/slot/1", { kode: "pendek" }), db);
    expect(rPendek.status).toBe(401);
    expect(await rPendek.json()).toEqual({ galat: "kode" });

    const rBukanBearer = await tanganiSlot(
      req("/api/slot", { authHeader: `Basic ${KODE_A}` }),
      db,
    );
    expect(rBukanBearer.status).toBe(401);
  });

  it("body lebih dari 64 KB mengembalikan 413 besar", async () => {
    const besar = JSON.stringify({
      nama: "Besar",
      dasar: null,
      data: dataContoh("A".repeat(30)),
      pad: "x".repeat(BATAS_BODY_BYTES),
    });
    const rTeks = await tanganiSlot(
      req("/api/slot/1", { method: "PUT", rawBody: besar }),
      db,
    );
    expect(rTeks.status).toBe(413);
    expect(await rTeks.json()).toEqual({ galat: "besar" });

    const rHeader = await tanganiSlot(
      req("/api/slot/1", {
        method: "PUT",
        rawBody: "{}",
        headers: { "Content-Length": String(BATAS_BODY_BYTES + 1) },
      }),
      db,
    );
    expect(rHeader.status).toBe(413);
    expect(await rHeader.json()).toEqual({ galat: "besar" });
  });

  it("data rusak mengembalikan 400 data", async () => {
    const rJson = await tanganiSlot(
      req("/api/slot/1", { method: "PUT", rawBody: "{rusak" }),
      db,
    );
    expect(rJson.status).toBe(400);
    expect(await rJson.json()).toEqual({ galat: "data" });

    const rVersi = await tanganiSlot(
      req("/api/slot/1", {
        method: "PUT",
        body: { dasar: null, data: { versi: 1, akun: [] } },
      }),
      db,
    );
    expect(rVersi.status).toBe(400);
    expect(await rVersi.json()).toEqual({ galat: "data" });
  });

  it("PUT baru berhasil, nama kosong jadi Slot n, nama panjang dipotong 30", async () => {
    const r1 = await tanganiSlot(
      req("/api/slot/2", {
        method: "PUT",
        body: { nama: "   ", dasar: null, data: dataContoh("Utama") },
      }),
      db,
    );
    expect(r1.status).toBe(200);
    const j1 = (await r1.json()) as {
      nomor: number;
      nama: string;
      jumlahAkun: number;
      diubah: number;
    };
    expect(j1.nomor).toBe(2);
    expect(j1.nama).toBe("Slot 2");
    expect(j1.jumlahAkun).toBe(1);
    expect(typeof j1.diubah).toBe("number");

    const namaPanjang = "A".repeat(40);
    const r2 = await tanganiSlot(
      req("/api/slot/3", {
        method: "PUT",
        body: { nama: namaPanjang, dasar: null, data: dataContoh("Utama") },
      }),
      db,
    );
    expect(r2.status).toBe(200);
    const j2 = (await r2.json()) as { nama: string };
    expect(j2.nama).toBe("A".repeat(30));
  });

  it("PUT ulang dengan dasar benar menimpa; dasar basi dan dasar null ke slot terisi mengembalikan 409; paksa:true berhasil", async () => {
    const rBuat = await tanganiSlot(
      req("/api/slot/1", {
        method: "PUT",
        body: { nama: "Awal", dasar: null, data: dataContoh("Awal", 90) },
      }),
      db,
    );
    expect(rBuat.status).toBe(200);
    const { diubah: t1 } = (await rBuat.json()) as { diubah: number };

    // Verifikasi: PUT dengan dasar: null ke slot terisi => libsql rowsAffected = 0 => 409
    const rNullKeTerisi = await tanganiSlot(
      req("/api/slot/1", {
        method: "PUT",
        body: { nama: "Baru", dasar: null, data: dataContoh("Baru", 50) },
      }),
      db,
    );
    expect(rNullKeTerisi.status).toBe(409);
    expect(await rNullKeTerisi.json()).toEqual({ galat: "basi", diubah: t1 });

    // PUT dengan dasar benar => 200
    const rTimpaBenar = await tanganiSlot(
      req("/api/slot/1", {
        method: "PUT",
        body: { nama: "Revisi", dasar: t1, data: dataContoh("Revisi", 70) },
      }),
      db,
    );
    expect(rTimpaBenar.status).toBe(200);
    const { diubah: t2 } = (await rTimpaBenar.json()) as { diubah: number };
    expect(t2).toBeGreaterThan(t1);

    // PUT dengan dasar basi (t1) => libsql rowsAffected = 0 => 409 dengan diubah server (t2)
    const rBasi = await tanganiSlot(
      req("/api/slot/1", {
        method: "PUT",
        body: { nama: "Basi", dasar: t1, data: dataContoh("Basi", 60) },
      }),
      db,
    );
    expect(rBasi.status).toBe(409);
    expect(await rBasi.json()).toEqual({ galat: "basi", diubah: t2 });

    // PUT dengan paksa: true => 200 menimpa walau dasar basi
    const rPaksa = await tanganiSlot(
      req("/api/slot/1", {
        method: "PUT",
        body: { nama: "Paksa", dasar: t1, paksa: true, data: dataContoh("Paksa", 40) },
      }),
      db,
    );
    expect(rPaksa.status).toBe(200);
    const ambil = await tanganiSlot(req("/api/slot/1"), db);
    const isi = (await ambil.json()) as { nama: string; data: Penyimpanan };
    expect(isi.nama).toBe("Paksa");
    expect(isi.data.akun[0]?.limit[0]?.pct).toBe(40);
  });

  it("kode A tidak melihat slot kode B, dan daftar hanya mengembalikan ringkasan tanpa data", async () => {
    await tanganiSlot(
      req("/api/slot/1", {
        method: "PUT",
        kode: KODE_A,
        body: { nama: "Milik A", dasar: null, data: dataContoh("A") },
      }),
      db,
    );

    const daftarA = await tanganiSlot(req("/api/slot", { kode: KODE_A }), db);
    expect(daftarA.status).toBe(200);
    const jsonA = (await daftarA.json()) as { slot: Array<Record<string, unknown>> };
    expect(jsonA.slot).toHaveLength(1);
    expect(jsonA.slot[0]?.nama).toBe("Milik A");
    expect(jsonA.slot[0]).not.toHaveProperty("data");

    const daftarB = await tanganiSlot(req("/api/slot", { kode: KODE_B }), db);
    expect(daftarB.status).toBe(200);
    expect(await daftarB.json()).toEqual({ slot: [] });

    const ambilB = await tanganiSlot(req("/api/slot/1", { kode: KODE_B }), db);
    expect(ambilB.status).toBe(404);
  });

  it("GET slot kosong mengembalikan 404, DELETE idempoten mengembalikan 204", async () => {
    const rKosong = await tanganiSlot(req("/api/slot/1"), db);
    expect(rKosong.status).toBe(404);
    expect(await rKosong.json()).toEqual({ galat: "tidak-ada" });

    const rDelKosong = await tanganiSlot(req("/api/slot/1", { method: "DELETE" }), db);
    expect(rDelKosong.status).toBe(204);
    expect(rDelKosong.headers.get("Cache-Control")).toBe("no-store");

    await tanganiSlot(
      req("/api/slot/1", {
        method: "PUT",
        body: { nama: "Ada", dasar: null, data: dataContoh() },
      }),
      db,
    );
    const rDelAda = await tanganiSlot(req("/api/slot/1", { method: "DELETE" }), db);
    expect(rDelAda.status).toBe(204);
    const rDelUlang = await tanganiSlot(req("/api/slot/1", { method: "DELETE" }), db);
    expect(rDelUlang.status).toBe(204);

    const rSetelahDel = await tanganiSlot(req("/api/slot/1"), db);
    expect(rSetelahDel.status).toBe(404);
  });
});
