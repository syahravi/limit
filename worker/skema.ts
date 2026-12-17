export const SKEMA_SLOT = `
CREATE TABLE IF NOT EXISTS slot (
  kode        TEXT    NOT NULL,
  nomor       INTEGER NOT NULL CHECK (nomor BETWEEN 1 AND 3),
  nama        TEXT    NOT NULL,
  jumlah_akun INTEGER NOT NULL,
  data        TEXT    NOT NULL,
  diubah      INTEGER NOT NULL,
  PRIMARY KEY (kode, nomor)
);
`.trim();
