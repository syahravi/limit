import { describe, expect, it } from "vitest";
import {
  bacaKodeDariHash,
  bacaKodeDariMasukan,
  bacaRingkasan,
  bacaSlotLengkap,
  buatKode,
  kodeValid,
  namaSlotDefault,
  tautanSimpan,
} from "../slot";

const KODE_CONTOH = "AbCdEf0123456789-_XyZw";

describe("buatKode dan kodeValid", () => {
  it("menghasilkan 22 karakter base64url tanpa padding", () => {
    const kode = buatKode();
    expect(kode).toHaveLength(22);
    expect(kode).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(kodeValid(kode)).toBe(true);
  });

  it("dua pemanggilan menghasilkan kode berbeda", () => {
    const a = buatKode();
    const b = buatKode();
    expect(a).not.toBe(b);
  });

  it("mengubah byte + dan / ke karakter base64url - dan _", () => {
    const kode = buatKode((buf) => {
      buf.fill(0xff);
    });
    expect(kode).toBe("_____________________w");
    expect(kodeValid(kode)).toBe(true);
  });

  it("menolak kode yang tidak tepat 22 karakter base64url", () => {
    expect(kodeValid("")).toBe(false);
    expect(kodeValid("pendek")).toBe(false);
    expect(kodeValid(`${KODE_CONTOH}a`)).toBe(false);
    expect(kodeValid(`${KODE_CONTOH.slice(0, 21)}!`)).toBe(false);
    expect(kodeValid(`${KODE_CONTOH.slice(0, 21)}+`)).toBe(false);
    expect(kodeValid(null)).toBe(false);
  });
});

describe("bacaKodeDariHash", () => {
  it("membaca kode valid dari #k=...", () => {
    expect(bacaKodeDariHash(`#k=${KODE_CONTOH}`)).toBe(KODE_CONTOH);
  });

  it("membaca kode valid walau ada parameter lain di hash", () => {
    expect(bacaKodeDariHash(`#foo=1&k=${KODE_CONTOH}`)).toBe(KODE_CONTOH);
  });

  it("mengembalikan null jika terlalu pendek, karakter ilegal, #k= kosong, atau hash lain", () => {
    expect(bacaKodeDariHash(`#k=${KODE_CONTOH.slice(0, 21)}`)).toBeNull();
    expect(bacaKodeDariHash(`#k=${KODE_CONTOH.slice(0, 21)}!`)).toBeNull();
    expect(bacaKodeDariHash("#k=")).toBeNull();
    expect(bacaKodeDariHash("#bagian-lain")).toBeNull();
    expect(bacaKodeDariHash("")).toBeNull();
    expect(bacaKodeDariHash(`k=${KODE_CONTOH}`)).toBeNull();
  });
});

describe("bacaKodeDariMasukan", () => {
  it("membaca kode polos dengan atau tanpa spasi tepi", () => {
    expect(bacaKodeDariMasukan(KODE_CONTOH)).toBe(KODE_CONTOH);
    expect(bacaKodeDariMasukan(`  ${KODE_CONTOH}  `)).toBe(KODE_CONTOH);
  });

  it("membaca kode dari URL penuh", () => {
    expect(bacaKodeDariMasukan(`https://limit.syahravi.id/#k=${KODE_CONTOH}`)).toBe(
      KODE_CONTOH,
    );
    expect(bacaKodeDariMasukan(`limit.syahravi.id/#k=${KODE_CONTOH}`)).toBe(KODE_CONTOH);
    expect(bacaKodeDariMasukan(`#k=${KODE_CONTOH}`)).toBe(KODE_CONTOH);
  });

  it("menolak masukan rusak atau query string tanpa fragment", () => {
    expect(bacaKodeDariMasukan("")).toBeNull();
    expect(bacaKodeDariMasukan(`https://limit.syahravi.id/?k=${KODE_CONTOH}`)).toBeNull();
    expect(bacaKodeDariMasukan("https://limit.syahravi.id/#k=pendek")).toBeNull();
    expect(bacaKodeDariMasukan("bukan-kode")).toBeNull();
  });
});

describe("pembantu slot dan guard respons", () => {
  it("tautanSimpan dan namaSlotDefault", () => {
    expect(tautanSimpan("https://limit.syahravi.id/", KODE_CONTOH)).toBe(
      `https://limit.syahravi.id/#k=${KODE_CONTOH}`,
    );
    expect(namaSlotDefault(2)).toBe("Slot 2");
  });

  it("bacaRingkasan memvalidasi dan membersihkan field", () => {
    expect(
      bacaRingkasan({
        nomor: 1,
        nama: "  Pribadi  ",
        jumlahAkun: 2,
        diubah: 1700000000000,
      }),
    ).toEqual({
      nomor: 1,
      nama: "Pribadi",
      jumlahAkun: 2,
      diubah: 1700000000000,
    });
    expect(
      bacaRingkasan({ nomor: 4, nama: "X", jumlahAkun: 1, diubah: 1 }),
    ).toBeNull();
    expect(
      bacaRingkasan({ nomor: 1, nama: "X", jumlahAkun: 0, diubah: 1 }),
    ).toBeNull();
  });

  it("bacaSlotLengkap memvalidasi data lewat bacaV2", () => {
    const valid = bacaSlotLengkap({
      nomor: 1,
      nama: "Slot 1",
      jumlahAkun: 1,
      diubah: 123,
      data: {
        versi: 2,
        aktif: "a1",
        akun: [
          {
            id: "a1",
            nama: "Akun 1",
            limit: [{ jenis: "mingguan", jam: 168, pct: 80, resetAt: 999 }],
          },
        ],
      },
    });
    expect(valid?.data.akun[0]?.nama).toBe("Akun 1");

    const rusak = bacaSlotLengkap({
      nomor: 1,
      nama: "Slot 1",
      jumlahAkun: 1,
      diubah: 123,
      data: { versi: 99, akun: [] },
    });
    expect(rusak).toBeNull();
  });
});
