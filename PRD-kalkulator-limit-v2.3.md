# PRD v2.3: Kalkulator Limit Langganan AI

Status: draft v2.3 · 17/12/2026 · Pemilik: Ravi · Pengganti: `PRD-kalkulator-limit-v2.2.md` (v2.2)
Perubahan v2.3 (17/12/2026): **fitur 3 slot simpan cloud (Turso)** via satu Cloudflare Worker `/api/*` di samping static export `out/` (bagian 1, 4, 5, 5.1, 10.2, 11, 11.1, 12). Identitas memakai tautan simpan `#k=<kode>` (22 karakter base64url, tanpa login), opt-in ketat (nol request `/api` saat halaman dibuka tanpa `#k=`), dan deteksi data basi (optimistic concurrency). Rumus (6), vektor uji (9, 9.1), dan token brand (10.1) tidak berubah.
Perubahan v2.2 (27/11/2026): (a) **stack ditetapkan**: Next.js static export + React + TypeScript + Tailwind v4 + Vitest, dipilih agar repo relevan bagi reviewer teknis/perekrut (bagian 11, 11.1, 16); (b) **label `penyedia` per akun** untuk Claude, Antigravity, Codex, dan lainnya (bagian 5, 7, 8, 9.1); (c) alamat `limit-claude.syahravi.id` dari Ravi (bagian 14); (d) kriteria penerimaan 13–18 dan brief agen diperbarui. Rumus (6), vektor uji (9), dan token brand (10.1) tidak berubah.
Perubahan v2.1: **mendukung beberapa akun** (bagian 3, 5, 6.1, 7, 8, 9.1, 10, 12, 14). Selebihnya sama dengan v2.
Lingkup dokumen ini: **PRD saja**. Kode dikerjakan Ravi di AI agent omp. Prototipe v1 (`kalkulator-limit.html`) hanya referensi rumus, bukan basis kode final.
Brand: syahravi.id, tema Hallmark "Manifesto", dari Notion Konteks / Desain / "Brand pribadi" (dicek 27/11/2026; salinan token per 18/10/2026, halaman diubah 24/11/2026).

---

## 1. Inti

Satu halaman statis (hasil build Next.js static export) sebagai side project syahravi.id yang sekaligus menjadi contoh kode. Pengguna mengisi sisa persen limit dan waktu reset; halaman menjawab: **sisa berapa, tinggal berapa lama, sudah di depan atau di belakang laju, dan berapa persen per hari agar limit habis tepat saat reset.** Tanpa login. Data kerja harian tetap di perangkat (`localStorage`), dengan **3 slot simpan snapshot cloud opsional** (Turso) yang diakses lewat tautan simpan acak (`#k=<kode>`).

## 2. Masalah

- Hari ke-2 masih sisa 90%, tidak ada angka pembanding apakah itu wajar.
- Tidak ada target harian, sehingga limit mingguan sering tidak habis dan sisanya terbuang saat reset.

## 3. Pengguna dan cerita pengguna

Pengguna utama: pemakai langganan AI berbatas persen (Claude Code dan sejenisnya), mula-mula Ravi sendiri; sekunder: pengunjung syahravi.id yang menemukan side project ini; tersier: reviewer teknis (mis. perekrut) yang membuka repo dan demo.


| #   | Sebagai                             | Saya ingin                                                                  | Supaya                                                                     |
| --- | ----------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| U1  | pemakai limit mingguan              | memasukkan sisa % dan jam reset                                             | tahu target % per hari                                                     |
| U2  | pemakai                             | melihat saya di depan atau di belakang laju                                 | tahu harus ngebut atau menahan                                             |
| U3  | pemakai                             | melihat proyeksi dengan laju sejauh ini                                     | tahu berapa % bakal terbuang                                               |
| U4  | pemakai                             | memakai periode harian atau sesi pendek                                     | kalkulator sama berguna untuk limit non-mingguan                           |
| U5  | pemakai                             | input tersimpan di perangkat                                                | tidak mengisi ulang tiap buka                                              |
| U6  | pemakai                             | menyalin ringkasan                                                          | menempel ke catatan atau chat                                              |
| U7  | pemakai dengan lebih dari satu akun | menambah, menamai, dan berpindah antar akun                                 | memantau semua akun di satu halaman                                        |
| U8  | pemakai dengan lebih dari satu akun | melihat ringkasan semua akun dan saran akun mana dipakai dulu               | limit tiap akun terpakai penuh, bukan satu akun habis dan lainnya terbuang |
| U9  | pemakai satu akun                   | halaman tetap terasa seperti satu kalkulator sederhana                      | fitur akun tidak mengganggu                                                |
| U10 | pemakai beberapa layanan            | memberi label penyedia (Claude, Antigravity, Codex, lainnya) pada tiap akun | membedakan akun lintas layanan di ringkasan                                |
| U11 | reviewer teknis                     | repo rapi dengan tipe, tes, CI, dan README                                  | menilai kualitas kode dengan cepat                                         |


## 4. Tujuan, non-tujuan, ukuran berhasil


|                   |                                                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------------------------------- |
| Tujuan            | Hasil terbaca dalam < 30 detik sejak halaman dibuka                                                              |
| Tujuan            | Angka benar sesuai rumus dan vektor uji di bagian 9                                                              |
| Tujuan            | Tampil konsisten dengan brand syahravi.id                                                                        |
| Tujuan            | Repo layak dibaca reviewer teknis: TypeScript strict, tes otomatis dari vektor PRD, CI hijau, README dengan demo |
| Bukan tujuan      | Login, sinkron otomatis real-time antar perangkat, analitik                                                      |
| Bukan tujuan      | Membaca usage otomatis dari akun atau API penyedia                                                               |
| Bukan tujuan (v1) | Dark mode (brand belum punya token gelap), jam aktif/hari libur                                                  |
| Bukan tujuan      | Menjumlahkan persen antar akun (persen tiap akun berdiri sendiri, jumlahnya tidak bermakna)                      |
| Bukan tujuan      | Menyimpan email, kata sandi, atau token akun (hanya nama panggilan)                                              |


Ukuran berhasil \[usulan, belum disetujui Ravi\]: sisa limit mingguan Ravi saat reset ≤ 10% selama 2 minggu berturut-turut. Dinilai manual; tidak ada pelacakan.

## 5. Input

Model data: **Akun** (nama panggilan) berisi 1–3 **Limit** dan satu label **penyedia** opsional. Satu akun dengan satu limit = perilaku v2 persis. Batas: maks 10 akun, maks 3 limit per akun (mis. mingguan + sesi 5 jam).


| Input                               | Tingkat | Tipe                | Default               | Validasi                                                                                                                                      |
| ----------------------------------- | ------- | ------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Nama akun                           | akun    | teks                | "Akun 1", "Akun 2", … | 1–30 karakter; kosong → nama default; nama kembar diberi akhiran " (2)". Hint: "Nama panggilan saja, jangan isi email atau kata sandi"        |
| Penyedia                            | akun    | teks dengan saran   | kosong                | 0–20 karakter; saran Claude, Antigravity, Codex; teks bebas boleh. Hanya label, **tidak memengaruhi hitungan atau peringkat**                 |
| Jenis limit                         | limit   | pilihan             | Mingguan (168 jam)    | Harian 24 jam, Sesi 5 jam, Kustom. Preset bukan angka resmi penyedia mana pun; periode Antigravity dan Codex belum diverifikasi, pakai Kustom |
| Panjang periode (hanya Kustom)      | limit   | angka jam           | 168                   | &gt; 0                                                                                                                                        |
| Persen tersisa `pct`                | limit   | angka               | kosong                | 0–100, desimal boleh                                                                                                                          |
| Waktu reset `resetAt`               | limit   | tanggal + jam lokal | kosong                | wajib terisi                                                                                                                                  |
| Pintasan "reset dalam N hari M jam" | limit   | angka               | 0 / 0                 | mengisi `resetAt`, bukan input terpisah                                                                                                       |


Aksi akun: tambah, ganti nama, duplikat (menyalin penyedia dan jenis limit, mengosongkan `pct` dan `resetAt`), hapus (dengan konfirmasi satu langkah), pilih akun aktif.

Persistensi: localStorage kunci `kalkulator-limit-v2` berisi `{ versi: 2, aktif: idAkun, akun: [{ id, nama, penyedia?, limit: [{ jenis, jam, pct, resetAt }] }] }`; `penyedia` opsional, data v2.1 tanpa field ini valid dan dibaca sebagai kosong (`versi` tetap 2). Migrasi: jika `kalkulator-limit-v1` ada dan v2 belum, bungkus isinya jadi satu akun "Akun 1", lalu biarkan kunci v1 apa adanya. Kunci `kalkulator-limit-kode` menyimpan kode tautan simpan (22 karakter base64url) bila pengguna memakai slot cloud. Tombol "Hapus semua data" menghapus ketiga kunci lokal (`v1`, `v2`, dan `kode`); isi slot di server tetap ada dan masih dapat dibuka melalui tautan simpan. Zona waktu mengikuti perangkat. Entri akun yang rusak dibuang sendiri tanpa menggagalkan akun lain.

### 5.1 Slot simpan cloud (3 slot manual)

- **State vs snapshot**: State kerja harian tetap di `localStorage` (autosave). Turso hanya menyimpan 3 slot snapshot manual (nomor `1`–`3`); tiap slot berisi satu objek `Penyimpanan` utuh (seluruh akun) dan nama slot opsional (maks `BATAS_NAMA` = 30 karakter, kosong → `Slot n`).
- **Tautan simpan**: Tanpa login. Identitas berupa tautan `https://limit.syahravi.id/#k=<kode>`, dengan `<kode>` = 16 byte acak (`crypto.getRandomValues`) base64url tanpa padding = 22 karakter `[A-Za-z0-9_-]`. Kode dibuat klien saat Simpan pertama, disimpan apa adanya di kolom `kode` server (tanpa hash), dan dikirim ke `/api/*` via header `Authorization: Bearer <kode>`. Memakai fragment `#` agar tidak terkirim ke server, `Referer`, atau log.
- **Opt-in ketat**: Halaman tidak mengirim request ke `/api` saat dibuka, kecuali URL membawa `#k=` valid (tindakan eksplisit pengguna) atau pengguna membuka panel "Slot simpan" dan kode lokal sudah ada. Jika kode ditemukan di `#k=` setelah mount, kode disimpan ke `kalkulator-limit-kode`, lalu hash dibersihkan dengan `history.replaceState` (mempertahankan `pathname + search`).
- **Optimistic concurrency (peringatan data basi)**: Server mengisi `diubah` (`Date.now()`). `PUT /api/slot/:n` mengirim `dasar` (`diubah` terakhir yang diketahui klien, atau `null` bila dianggap kosong) dan `paksa?: boolean`. Pembaruan atomik memakai satu query `INSERT ... ON CONFLICT(kode,nomor) DO UPDATE ... WHERE ?paksa = 1 OR slot.diubah = ?dasar`; jika `rowsAffected === 0`, server menjawab `409 { galat: "basi", diubah }` dan UI meminta konfirmasi `"Slot ini diubah di perangkat lain. Timpa tetap?"` sebelum mengulang dengan `paksa: true`.
- **Konfirmasi dan batas**: Menimpa slot terisi, memuat slot (memakai aksi reducer `muat`), dan menghapus slot di server wajib memakai konfirmasi inline. Batas payload `PUT` = 64 KB (`413` bila lebih besar). Endpoint JSON bertajuk `Cache-Control: no-store`, tanpa CORS: `GET /api/slot`, `GET /api/slot/:n`, `PUT /api/slot/:n`, `DELETE /api/slot/:n`.

## 6. Rumus

Notasi: `T` panjang periode (jam), `R` = jam dari sekarang sampai `resetAt`, `E = max(0, T − R)`.


| Besaran                  | Rumus                                                                                                                               |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Terpakai                 | `100 − pct`                                                                                                                         |
| Waktu berlalu (%)        | `min(100, E / T × 100)`                                                                                                             |
| Sisa ideal (%)           | `min(100, R / T × 100)`                                                                                                             |
| Selisih `delta`          | `pct − sisa ideal` (positif = kurang terpakai)                                                                                      |
| Target per hari          | `pct / (R / 24)`; jika `R < 24`: `pct`                                                                                              |
| Target per jam           | `pct / R`                                                                                                                           |
| Laju awal per hari       | `100 / (T / 24)`, hanya jika `T ≥ 24`                                                                                               |
| Laju rata-rata (%/jam)   | `terpakai / E`, hanya jika `E ≥ 2% × T`                                                                                             |
| Proyeksi sisa saat reset | `pct − laju × R`                                                                                                                    |
| Jadwal                   | tiap 24 jam dari sekarang (tiap 1 jam jika `T < 48`), sisa = `pct × (resetAt − t) / (resetAt − sekarang)`, baris akhir "Reset" = 0% |


Status (toleransi ±3 poin, batas inklusif untuk "sesuai"):


| Kondisi      | Status   | Label                              |
| ------------ | -------- | ---------------------------------- |
| `pct = 0`    | habis    | Limit habis                        |
| `delta > 3`  | belakang | Di belakang laju (kurang terpakai) |
| `delta < −3` | depan    | Di depan laju (terlalu cepat)      |
| selain itu   | sesuai   | Sesuai laju                        |


Contoh brief: sisa 80%, reset 4 hari lagi → 80 / 4 = **20% per hari**.

### 6.1 Rumus antar akun

Semua rumus bagian 6 dihitung **per limit**. Tidak ada penjumlahan persen antar akun.


| Besaran                | Aturan                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Limit penentu akun     | Limit berperiode paling panjang yang terisi lengkap; seri → reset paling dekat. Limit lain (mis. sesi 5 jam) tetap ditampilkan tetapi tidak dipakai untuk peringkat |
| Akun bisa dipakai      | Tidak ada limit terisi dengan `pct = 0`. Jika ada, akun "tertahan" sampai `max(resetAt)` limit yang habis                                                           |
| Akun layak diperingkat | Bisa dipakai, dan limit penentunya valid serta belum kedaluwarsa                                                                                                    |
| Peringkat              | Urut `delta` limit penentu menurun (paling kurang terpakai di atas); seri → `resetAt` terdekat dulu                                                                 |
| Saran                  | Akun peringkat 1. Jika `delta > 3`: "Pakai dulu: {nama}, {gap} poin di belakang laju." Jika tidak: "Tidak ada akun yang tertinggal. Paling longgar: {nama}."        |
| Tidak ada akun layak   | Tidak ada saran; tampilkan alasan per akun                                                                                                                          |


`delta` tiap akun dalam poin persen terhadap periodenya sendiri, jadi akun mingguan dan harian bisa dibandingkan secara kasar saja. Catatan itu ditampilkan di bawah ringkasan jika jenis penentu berbeda antar akun.

## 7. Output (urutan di layar)

Jika ada ≥ 2 akun, dua blok ini tampil paling atas; dengan 1 akun keduanya disembunyikan (U9).

- **Pemilih akun**: deretan tombol bernama akun (satu aktif, tag penyedia `.mono` bila ada) + "Tambah akun".
- **Ringkasan semua akun**: tabel Akun | Sisa | Reset dalam | Target/hari | Status, diurutkan menurut peringkat 6.1; akun tidak layak di bawah dengan alasan ("Limit habis, bisa dipakai lagi {waktu}", "Data belum lengkap", "Reset sudah lewat"). Di atas tabel: kalimat saran. Tag penyedia di bawah nama akun. Penyedia tidak memengaruhi urutan. Klik baris = membuka akun itu.

Detail akun aktif (sama dengan v2):

1. Kalimat utama: "80% tersisa, 4 hari lagi. Estimasi efisien: 20% per hari." (per jam bila `T < 48`; bila `R < 24` dan `T ≥ 48`: "Kurang dari 1 hari tersisa: boleh pakai semua (X%) sebelum reset.")
2. Label status + satu kalimat arahan.
3. Empat angka: sisa sekarang, waktu ke reset, target per 24 jam (atau "jatah sampai reset"), target per jam.
4. Dua bar: waktu berlalu, limit terpakai.
5. Proyeksi laju sejauh ini.
6. Jadwal sisa yang disarankan (dilipat).
7. Tombol "Salin ringkasan".

## 8. Kasus tepi dan persyaratan perbaikan dari v1


| Kasus                                                            | Perilaku wajib                                                                                                                                                                 |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| pct kosong / di luar 0–100 / T ≤ 0 / reset kosong                | Pesan satu kalimat, hasil disembunyikan                                                                                                                                        |
| Reset sudah lewat                                                | Pesan + tombol "Mulai periode baru (100%)": geser `resetAt` kelipatan periode ke depan, `pct = 100`                                                                            |
| Reset lebih jauh dari `T`                                        | Peringatan; `E = 0`; proyeksi disembunyikan                                                                                                                                    |
| `pct = 0`                                                        | Status habis, target 0, tampilkan waktu ke reset. **Proyeksi dan jadwal disembunyikan** (v1 salah menampilkan "habis dalam 0 jam")                                             |
| Proyeksi pas-pas habis (`pct − laju × R` antara −0,05 dan +0,05) | Tulis "habis tepat saat reset". v1 menulis "0 menit sebelum reset"                                                                                                             |
| `E < 2% × T`                                                     | Proyeksi diganti "Proyeksi belum tersedia, periode baru mulai"                                                                                                                 |
| `R < 24` jam                                                     | Jatah = seluruh sisa; tanpa pembagian per hari                                                                                                                                 |
| Durasi > 1 hari                                                  | Dibulatkan ke jam terdekat; < 1 hari ke menit                                                                                                                                  |
| Halaman dibuka lama                                              | Hitung ulang tiap 30 detik dan saat tab kembali aktif                                                                                                                          |
| localStorage tidak tersedia / rusak                              | Abaikan diam-diam, halaman tetap jalan                                                                                                                                         |
| Render pertama saat build/di server                              | Keadaan awal kosong identik dengan klien: tanpa `Date.now()` atau localStorage saat render. Data dibaca setelah mount. Tidak boleh ada peringatan hydration mismatch di konsol |
| Penyedia kosong / > 20 karakter                                  | Kosong: tag disembunyikan. Lebih dari 20: dipotong 20 karakter, tanpa error                                                                                                    |
| Hapus akun terakhir                                              | Diganti satu akun kosong "Akun 1"; tidak pernah ada nol akun                                                                                                                   |
| Hapus akun aktif                                                 | Aktif berpindah ke akun pertama                                                                                                                                                |
| Mencapai 10 akun / 3 limit                                       | Tombol tambah nonaktif + keterangan batas                                                                                                                                      |
| Nama kembar atau kosong                                          | Lihat bagian 5                                                                                                                                                                 |
| Semua akun tertahan (`pct = 0`)                                  | Tidak ada saran; tampilkan akun yang paling cepat bisa dipakai lagi dan kapan                                                                                                  |
| Satu limit akun kedaluwarsa                                      | Hanya limit itu yang menampilkan tombol "Mulai periode baru"; akun lain tidak terpengaruh                                                                                      |
| Dua akun dengan `delta` sama                                     | Tie-break `resetAt` terdekat; jika sama, urutan dibuat                                                                                                                         |
| Data v1 ada saat pertama buka v2                                 | Dimigrasi otomatis jadi "Akun 1" (bagian 5)                                                                                                                                    |
| Jadwal > 60 baris                                                | Dipotong 60 baris dengan catatan "dan seterusnya"                                                                                                                              |


## 9. Vektor uji (waktu sekarang = 0, dihitung dari rumus di atas)

Skrip uji agen wajib memakai tabel ini dengan toleransi 0,01.


| #   | pct  | T (jam) | R (jam) | Target/hari               | Target/jam | Sisa ideal | delta  | Status   | Proyeksi                                                 |
| --- | ---- | ------- | ------- | ------------------------- | ---------- | ---------- | ------ | -------- | -------------------------------------------------------- |
| 1   | 80   | 168     | 96      | 20                        | 0,83       | 57,14      | +22,86 | belakang | sisa 53,33 saat reset (laju 6,67/hari)                   |
| 2   | 90   | 168     | 120     | 18                        | 0,75       | 71,43      | +18,57 | belakang | sisa 65 saat reset (laju 5/hari)                         |
| 3   | 50   | 168     | 84      | 14,29                     | 0,60       | 50         | 0      | sesuai   | habis tepat saat reset                                   |
| 4   | 20   | 168     | 120     | 4                         | 0,17       | 71,43      | −51,43 | depan    | habis dalam 12 jam, 108 jam sebelum reset (laju 40/hari) |
| 5   | 0    | 168     | 84      | 0                         | 0          | 50         | −50    | habis    | disembunyikan                                            |
| 6   | 60   | 5       | 2       | (per jam)                 | 30         | 40         | +20    | belakang | sisa 33,33 saat reset                                    |
| 7   | 30   | 168     | 10      | 30 (jatah penuh, R&lt;24) | 3          | 5,95       | +24,05 | belakang | sisa 25,57 saat reset                                    |
| 8   | 100  | 24      | 48      | 50                        | 2,08       | 100        | 0      | sesuai   | disembunyikan; ada peringatan R > T                      |
| 9   | 100  | 168     | 167,5   | 14,33                     | 0,60       | 99,70      | +0,30  | sesuai   | disembunyikan (E < 2% T)                                 |
| 10  | 57,2 | 168     | 96      | 14,3                      | 0,60       | 57,14      | +0,06  | sesuai   | —                                                        |


### 9.1 Vektor uji beberapa akun

Semua akun satu limit mingguan (T = 168), waktu sekarang = 0.


| Akun | pct    | R (jam) | delta  | Layak                                   |
| ---- | ------ | ------- | ------ | --------------------------------------- |
| A    | 80     | 96      | +22,86 | ya                                      |
| B    | 90     | 120     | +18,57 | ya                                      |
| C    | 20     | 120     | −51,43 | ya                                      |
| D    | 0      | 84      | —      | tidak (tertahan sampai reset di jam 84) |
| E    | kosong | —       | —      | tidak (data belum lengkap)              |



| Uji                                                           | Hasil yang diharapkan                                                                                           |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Peringkat A, B, C, D, E                                       | Urutan A, B, C; D dan E di bawah dengan alasan                                                                  |
| Saran                                                         | "Pakai dulu: A, 22,9 poin di belakang laju."                                                                    |
| Hanya C (depan) dan D                                         | Saran: "Tidak ada akun yang tertinggal. Paling longgar: C."                                                     |
| Hanya D                                                       | Tidak ada saran; "bisa dipakai lagi" pada jam 84                                                                |
| Seri: dua akun delta sama, reset 96 vs 120                    | Yang reset 96 di atas                                                                                           |
| Akun dengan mingguan (pct 80, R 96) + sesi 5 jam (pct 0, R 2) | Akun tertahan sampai jam 2; tidak masuk peringkat sebelum itu; setelah sesi reset, diperingkat memakai mingguan |
| Migrasi v1 `{pct:80, periode:168, reset:96}`                  | Satu akun "Akun 1" dengan angka sama, tanpa ringkasan                                                           |
| Hapus akun terakhir                                           | Satu akun kosong tersisa                                                                                        |
| Dua akun delta sama, penyedia berbeda (mis. Claude vs Codex)  | Urutan sama seperti tanpa penyedia                                                                              |
| Data v2.1 tanpa `penyedia`                                    | Terbaca normal, tag disembunyikan                                                                               |


Jadwal baris 1: `80 / 60 / 40 / 20 / 0`. Baris 2: `90 / 72 / 54 / 36 / 18 / 0`. Baris 6: `60 / 30 / 0`.
Batas toleransi: `delta = 3,00` → sesuai; `delta = 3,01` → belakang.
Pengecekan angka tabel ini saya jalankan terhadap fungsi hitung v1 (27/11/2026); baris 3 dan 5 di v1 menyimpang untuk proyeksi, seperti dicatat di bagian 8.

## 10. Spesifikasi UI dan brand

Sumber kebenaran token: **`syahravi.id/tokens.css`** (diimpor di `src/styles/global.css:1`). Catatan Notion adalah salinan per 18/10/2026; kalau berbeda, file repo yang benar. **Agen wajib mengimpor atau menyalin file `tokens.css`, tidak mengetik ulang nilai.**

**Tailwind v4 dan token:** Tailwind hanya untuk tata letak dan utilitas (flex, grid, jarak, responsif). Warna, font, spacing, dan radius selalu merujuk variabel `tokens.css` (mis. `bg-(--color-paper)`); jangan memakai palet bawaan Tailwind dan jangan menimpa token. Komponen dasar brand (`.link`, `.cta-outline`, `.mono`) ditulis sebagai CSS komponen yang membaca token. Sintaks pastinya diperiksa agen di dokumentasi Tailwind v4 \[INFERENCE: tidak saya uji\]. Jika bentrok dengan aturan global brand, laporkan ke Ravi, jangan menimpa token.

### 10.1 Token yang dipakai (disalin dari Notion)


| Token                 | Nilai                          | Dipakai untuk                                   |
| --------------------- | ------------------------------ | ----------------------------------------------- |
| `--color-paper`       | `oklch(97% 0.010 45)`          | Background halaman                              |
| `--color-paper-2`     | `oklch(94.05% 0.01273 48.266)` | Permukaan kartu                                 |
| `--color-paper-3`     | `oklch(91% 0.014 45)`          | Track bar, permukaan tersier                    |
| `--color-rule`        | `oklch(83% 0.013 45)`          | Garis                                           |
| `--color-muted`       | `oklch(43% 0.010 45)`          | Teks sekunder                                   |
| `--color-ink`         | `oklch(19% 0.014 45)`          | Teks utama, border tombol                       |
| `--color-accent`      | `oklch(58% 0.20 38)`           | Aksen ember (isi bar terpakai, status belakang) |
| `--color-accent-2`    | `oklch(52% 0.20 38)`           | Hover/aktif aksen                               |
| `--color-accent-text` | `oklch(46% 0.19 38)`           | Teks kecil berwarna aksen (target 4.5:1)        |
| `--color-accent-ink`  | `oklch(99% 0.006 38)`          | Teks di atas aksen                              |
| `--color-focus`       | `oklch(28% 0.03 45)`           | Focus ring                                      |
| `--color-error`       | `oklch(55% 0.19 25)`           | Error, status depan                             |


Tipografi: Display **Bricolage Grotesque** 600/700/800 (`--font-display`); Body **Hanken Grotesk** 400/500/600 (`--font-body`); Mono **IBM Plex Mono** 400/500 (`--font-mono`) untuk metadata, wordmark, tanggal, tag. Skala `--text-*`: xs 0.64rem, sm 0.8rem, base 1rem, md 1.25rem, lg 1.5625rem, xl 1.9531rem, 2xl 2.4414rem, 3xl 3.0518rem. Display fluid `--text-display: clamp(2.75rem, 5vw + 1rem, 5.25rem)`, `--text-display-s: clamp(2.25rem, 4vw + 1rem, 4rem)`.
Aturan global: h1–h3 `--font-display` weight 800, line-height 1.05, letter-spacing -0.02em (h2 = 3xl, h3 = lg weight 700); body 1rem, line-height 1.6; `.mono` = xs, letter-spacing 0.06em, uppercase.
Spacing `--space-*`: 3xs 0.125rem, 2xs 0.25rem, xs 0.5rem, sm 0.75rem, md 1rem, lg 1.5rem, xl 2.5rem, 2xl 4rem, 3xl 6rem. Radius `--radius-sm` 0.25rem, `--radius-md` 0.5rem. Garis `--rule-hair` 1px, `--rule-thick` 4px. Layout `--content-max` 75rem, `.wrap` `padding-inline: clamp(1rem, 4vw, 3rem)`. Breakpoint `min-width: 40rem` dan `60rem`. Hover hanya di `@media (hover: hover) and (pointer: fine)`.
Motion: `--ease-out cubic-bezier(0.16,1,0.3,1)`; durasi micro 120ms, short 220ms, long 420ms; satu animasi masuk `.reveal` (stagger `--i * 70ms`) dengan fallback `prefers-reduced-motion`.
Komponen dasar yang dipakai ulang: `.link`, `.cta-outline` (tinggi min 44px, border ink, invert saat hover), `.breadcrumbs`. Penamaan class BEM (`stat-card__value`, state `is-active`).

Tidak dipakai: palet Trusted Partner (khusus Selected Work), Source Serif 4, pill 999px (khusus tombol Tally), dark mode. Set `color-scheme: light`.

### 10.2 Penerapan ke halaman


| Elemen                                  | Spesifikasi                                                                                                                                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Header                                  | Wordmark teks "SYAHRAVI" (mono 500, uppercase, tanpa logo SVG karena memang tidak ada) + breadcrumb ke syahravi.id                                                                                           |
| Judul h1                                | "Kalkulator Limit" (display, `--text-display-s`) dengan titik akhir berwarna `--color-accent` (pola headline hero)                                                                                           |
| Latar                                   | `--color-paper`; kartu `--color-paper-2`, border `--rule-hair` `--color-rule`, radius `--radius-md`                                                                                                          |
| Label input                             | Hanken 600, `--text-sm` (bukan `.mono` xs, supaya terbaca); petunjuk `--color-muted`                                                                                                                         |
| Input                                   | Border `--color-rule`, fokus `--color-focus` (outline 2px, offset 2px), tinggi min 44px                                                                                                                      |
| Angka besar (hasil)                     | `--font-display` 800, `--text-xl` sampai `--text-2xl`                                                                                                                                                        |
| Metadata (waktu reset, "dicek", satuan) | `.mono`                                                                                                                                                                                                      |
| Tombol                                  | `.cta-outline`; utama = "Salin ringkasan"                                                                                                                                                                    |
| Bar                                     | Track `--color-paper-3`; waktu berlalu = penanda tick `--color-ink`; terpakai = isi `--color-accent`                                                                                                         |
| Label status                            | Selalu teks + glyph, tidak hanya warna: sesuai = ink (●), belakang = `--color-accent-text` (▲ kurang terpakai), depan = `--color-error` (▼ terlalu cepat), habis = muted (■)                                 |
| Pemilih akun                            | Deretan tombol `.cta-outline` (tinggi min 44px); akun aktif = invert ink/paper (`is-active`), bisa digulir horizontal di ponsel; tombol "Tambah akun" gaya `.link`                                           |
| Ringkasan akun                          | Tabel di kartu `--color-paper-2`; header `.mono`; angka `--font-display`; tanpa warna per akun (token brand terbatas), pembeda = nama + label status teks + glyph; baris saran memakai `--color-accent-text` |
| Aksi akun                               | Ganti nama, duplikat, hapus sebagai `.link` kecil di bawah pemilih; hapus meminta konfirmasi inline ("Hapus {nama}? Ya / Batal"), bukan dialog bawaan                                                        |
| Footer                                  | Satu baris inline (pola Ft2): "© syahravi.id · Privasi opt-in dijelaskan di blok Cara kerja & Privasi"                                                                                                        |
| Animasi                                 | Satu `.reveal` pada blok hasil saat pertama muncul; pembaruan angka tanpa animasi                                                                                                                            |
| Favicon / OG                            | Pakai `favicon.svg` situs; OG image khusus belum perlu (keputusan terbuka)                                                                                                                                   |


Layout: satu kolom, lebar baca maks sekitar 40rem \[INFERENCE: pilihan saya untuk form; brand hanya menetapkan `--content-max` 75rem\]. Ponsel dulu; dua kolom stat mulai `min-width: 40rem`.

### 10.3 Teks antarmuka (Indonesia, lugas)


| Konteks      | Teks                                                                                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Hasil utama  | "{pct} tersisa, {durasi} lagi. Estimasi efisien: {x} per hari."                                                                               |
| Belakang     | "Sisa seharusnya sekitar {ideal}, kamu masih {pct} ({gap} poin lebih banyak). Naikkan pemakaian ke {x} per hari agar habis tepat saat reset." |
| Depan        | "Sisa seharusnya sekitar {ideal}, kamu tinggal {pct} ({gap} poin lebih sedikit). Kurangi ke maksimal {x} per hari supaya cukup sampai reset." |
| Sesuai       | "Sisa seharusnya sekitar {ideal}. Pertahankan sekitar {x} per hari."                                                                          |
| Habis        | "Tidak ada sisa. Tunggu reset dalam {durasi}."                                                                                                |
| Reset lewat  | "Waktu reset sudah lewat. Periode baru sudah mulai."                                                                                          |
| Format angka | `id-ID`, 1 desimal, koma desimal ("12,5%")                                                                                                    |


## 11. Non-fungsional


| Aspek         | Persyaratan                                                                                                                                                                                                                            |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Teknologi     | Next.js (App Router, `output: 'export'`) + React + TypeScript strict + Tailwind v4 + Vitest + satu Cloudflare Worker (`/api/*` dengan `@libsql/client/web` ke Turso); `tokens.css` + font dari sumber yang sama dengan situs. Rincian di 11.1 |
| Jaringan      | Font diunduh saat build; saat dibuka tanpa `#k=`, nol request ke `/api` maupun domain lain; request `/api` hanya opt-in saat membuka panel slot dengan kode atau membuka tautan `#k=`                                                    |
| Privasi       | Tanpa cookie, analitik, atau pelacak; data harian di `localStorage`; snapshot cloud opsional hanya dikirim saat pengguna menyimpan/membuka slot                                                                                              |
| Aksesibilitas | Kontras teks ≥ 4.5:1 (pakai `--color-accent-text` untuk teks aksen kecil), target sentuh ≥ 44px, `aria-live="polite"` pada hasil, fokus terlihat, bisa dipakai hanya dengan keyboard                                                   |
| Performa      | JS awal ≤ 150 KB gzip \[usulan: React + Next lebih besar dari anggaran 100 KB di v2; ukur dari output `next build`, lalu laporkan\]; hitung ulang tidak terasa                                                                         |
| Peramban      | Chrome, Safari (iOS dan macOS), Firefox versi terkini; `datetime-local` wajib bekerja di ketiganya                                                                                                                                     |


### 11.1 Stack, struktur, dan kualitas kode


| Lapisan   | Pilihan                                                                | Catatan                                                                     |
| --------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Framework | Next.js App Router, `output: 'export'` + Cloudflare Worker (`worker/`) | Keluaran folder `out/` statis tanpa Next API route; hanya `/api/*` memanggil Worker (`assets.run_worker_first`) |
| UI        | React + TypeScript `strict`                                            | Satu komponen klien utama; `calc.ts` murni tanpa import React               |
| Gaya      | Tailwind v4 + `tokens.css`                                             | Aturan di bagian 10                                                         |
| State     | State lokal/`useReducer` + hook `useLocalStorage`; tanpa Redux/Zustand | Cukup untuk 10 akun; library state hanya bila ada alasan, dicatat di README |
| Tes       | Vitest untuk fungsi murni (vektor 9, 9.1, slot) dan handler Worker SQLite `:memory:` | Jalan tanpa browser                                                         |
| Lint      | ESLint + Prettier (bawaan Next)                                        |                                                                             |
| CI        | GitHub Actions: install, lint, typecheck, test, build tiap push dan PR | Usulan automasi; dibuat setelah Ravi setuju (keputusan 12)                  |


Struktur:

```
limit-claude/
  src/app/layout.tsx, page.tsx
  src/components/Kalkulator.tsx, PemilihAkun.tsx, RingkasanAkun.tsx, DetailAkun.tsx, PanelSlot.tsx
  src/hooks/useAkunTersimpan.ts, useSekarang.ts, useSlot.ts
  src/lib/calc.ts, rank.ts, migrate.ts, format.ts, storage.ts, slot.ts, slotApi.ts
  src/lib/__tests__/calc.test.ts, rank.test.ts, migrate.test.ts, slot.test.ts, storage.test.ts
  worker/index.ts, slot-handler.ts, skema.ts
  worker/__tests__/slot-handler.test.ts
  src/styles/tokens.css, global.css
  .github/workflows/ci.yml
  README.md
```

Aturan klien: komponen yang membaca localStorage memakai `"use client"` dan membaca data di efek setelah mount; tampilan awal (build) adalah keadaan kosong yang sama dengan klien. README memuat: tujuan, tangkapan layar, tautan demo, cara menjalankan dan menguji, rumus singkat, batasan (tidak membaca usage otomatis, periode penyedia diisi sendiri). Tanpa rahasia, email, atau data pribadi di repo.

## 12. Kriteria penerimaan

1. Semua baris vektor uji bagian 9 lolos (skrip uji otomatis, toleransi 0,01).
2. Input 80% + reset 4 hari lagi menampilkan "20% per hari" dan status belakang.
3. Kasus tepi bagian 8 tiap baris punya perilaku yang ditentukan; `pct = 0` tidak menampilkan proyeksi.
4. Semua warna, font, spacing, radius berasal dari token `tokens.css`; tidak ada nilai warna hex/oklch tertulis langsung di CSS halaman.
5. Reload mempertahankan input; "Hapus data" mengosongkannya; localStorage dinonaktifkan tidak merusak halaman.
6. Lighthouse Accessibility ≥ 95 dan lolos cek manual keyboard.
7. Dibuka dari server statis tanpa request ke domain lain selain font.
8. Dicek di ponsel nyata (Safari iOS), Chrome, Firefox.
9. Vektor uji 9.1 lolos; peringkat dan saran dihitung dari fungsi murni terpisah dari UI.
10. Dengan 1 akun, tampilan sama dengan v2 (tanpa pemilih/ringkasan); dengan 10 akun halaman tetap terbaca di layar 360px.
11. Menghapus, menduplikat, dan mengganti nama akun tidak mengubah data akun lain; reload mempertahankan semua akun dan akun aktif.
12. Data v1 lama termigrasi tanpa kehilangan angka.
13. `next build` menghasilkan `out/` statis tanpa error dan berjalan di server statis apa pun.
14. `tsc --noEmit` dan ESLint bersih dengan `strict: true`.
15. Vitest memuat semua vektor bagian 9 dan 9.1 dan semuanya lolos.
16. Reload dengan data tersimpan tidak memunculkan peringatan hydration atau error di konsol.
17. Label penyedia tampil di pemilih dan ringkasan, tidak memengaruhi peringkat; data tanpa penyedia tetap terbaca.
18. README memuat butir di 11.1; CI hijau bila keputusan 12 = ya.
19. Halaman yang dibuka tanpa `#k=` tidak mengirim satu pun request ke `/api/*` (walau `kalkulator-limit-kode` sudah ada di `localStorage`).
20. Simpan pertama menghasilkan kode 22 karakter base64url dan tautan `#k=<kode>`; membuka halaman dengan `#k=<kode>` menyimpan kode ke `localStorage`, membersihkan hash dengan `history.replaceState`, dan memuat daftar slot tanpa hydration warning.
21. Menimpa slot terisi, memuat slot, dan menghapus slot meminta konfirmasi inline; konflik data basi (`409 { galat: "basi" }`) menampilkan pesan konfirmasi dan dapat ditimpa dengan `paksa: true`.
22. Tes `worker/__tests__/slot-handler.test.ts` terhadap SQLite `:memory:` nyata (termasuk verifikasi `rowsAffected === 0` saat `WHERE` upsert false) lolos semua bersama `npm run typecheck`, `npm run lint`, `npm run build`, dan `npx wrangler deploy --dry-run`.

## 13. Rencana kerja untuk agen omp

1. Ambil `tokens.css` dan `global.css` dari repo syahravi.id, salin ke `src/styles/`; buat proyek terpisah (tanpa mengubah repo situs).
2. Scaffold Next.js + TypeScript strict + Tailwind v4 + Vitest dengan `output: 'export'`.
3. Tulis fungsi murni di `src/lib` (`calc`, `rankAccounts`, `migrate`, format) dan tes dari bagian 9 dan 9.1 lebih dulu.
4. Bangun UI sesuai 10.2 dan 10.3: satu akun dulu, lalu pemilih, ringkasan, dan label penyedia.
5. Terapkan perbaikan bagian 8 yang berbeda dari v1.
6. Tulis README dan CI (CI hanya bila keputusan 12 = ya).
7. Jalankan kriteria bagian 12; laporkan hasil uji, ukuran JS awal, dan apa yang tidak sempat dicek.

Brief siap tempel untuk agen:

> Bangun "Kalkulator Limit" (beberapa akun, label penyedia Claude/Antigravity/Codex/lainnya) sesuai PRD-kalkulator-limit-v2.2.md. Stack: Next.js App Router dengan `output: 'export'`, React, TypeScript strict, Tailwind v4, Vitest. Tanpa server, API route, atau database; data hanya di localStorage dan dibaca setelah mount (tanpa hydration mismatch). Salin tokens.css dari repo syahravi.id apa adanya; semua warna, font, spacing lewat variabel token. Mulai dari fungsi murni di src/lib dan tes dari tabel bagian 9 dan 9.1, baru UI. Jangan ubah repo syahravi.id. Laporkan hasil uji, ukuran JS awal, dan apa yang belum dicek.

## 14. Keputusan terbuka (butuh Ravi)


| #   | Pertanyaan                                                | Usulan default                                                                               | Trade-off                                                                                                                                                                                                                                                                                 |
| --- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Alamat                                                    | `limit-claude.syahravi.id` (nama dari Ravi 27/11/2026; "limi-claude" saya baca sebagai typo) | Nama menyempit ke Claude padahal isinya multi-penyedia; alternatif `limit.syahravi.id` \[INFERENCE: mengikuti pola subdomain lain di Notion\]. Butuh DNS/route Cloudflare                                                                                                                 |
| 2   | Tautkan dari syahravi.id (Selected Work / side projects)? | Ya, setelah lolos kriteria 12                                                                | Menambah tampilan, tapi harus dirawat                                                                                                                                                                                                                                                     |
| 3   | Dark mode                                                 | Tidak di v1                                                                                  | Menunggu brand menambah token gelap                                                                                                                                                                                                                                                       |
| 4   | Jam aktif / hari libur (v2)                               | Tunda sampai dipakai 2 minggu                                                                | Target harian lebih realistis tapi input bertambah                                                                                                                                                                                                                                        |
| 5   | Bagikan hasil sebagai gambar OG                           | Tidak                                                                                        | Butuh render; tidak penting untuk fungsi                                                                                                                                                                                                                                                  |
| 6   | Arti "beberapa akun"                                      | Beberapa akun layanan yang sama atau berbeda, tiap akun punya limit sendiri (asumsi saya)    | Kalau maksudnya satu akun dengan banyak jenis limit saja, bagian akun bisa dipangkas                                                                                                                                                                                                      |
| 7   | Cadangan/pindah perangkat                                 | Tidak ada di v1 (data hanya di perangkat)                                                    | Ekspor/impor JSON bisa ditambah, tapi menambah kerja dan risiko salah tempel                                                                                                                                                                                                              |
| 8   | Peringkat memakai limit penentu terpanjang                | Ya                                                                                           | Limit sesi pendek diabaikan untuk saran, kecuali habis                                                                                                                                                                                                                                    |
| 9   | Stack                                                     | Next.js static export + React + TS + Tailwind v4 (bagian 16)                                 | Lebih berat dari kebutuhan; tidak seragam dengan situs Astro lain. Alternatif: Astro + island React + TS + Tailwind v4, seperti Kalkulator Patungan di Notion Projects (dicek 27/11/2026): konsisten dan tetap React, tapi tanpa kata kunci Next.js yang paling sering muncul di lowongan |
| 10  | Hosting                                                   | Cloudflare, mengikuti situs lain \[INFERENCE\]                                               | Kecocokan deploy Next static export di sana belum saya periksa                                                                                                                                                                                                                            |
| 11  | Repo GitHub publik                                        | Ya, tanpa rahasia dan data pribadi                                                           | Kode terlihat semua orang; perlu README rapi                                                                                                                                                                                                                                              |
| 12  | CI GitHub Actions (lint, typecheck, tes, build)           | Ya                                                                                           | Satu file tambahan; menghasilkan badge hijau di README                                                                                                                                                                                                                                    |
| 13  | Preset periode untuk Antigravity dan Codex                | Tidak ada; pakai Kustom                                                                      | Perlu verifikasi per penyedia sebelum preset                                                                                                                                                                                                                                              |
| 14  | Impor tempel JSON dari statusline Claude Code             | Tunda                                                                                        | Menunggu Ravi mengecek apakah ada `rate_limits` dengan persen dan waktu reset; hanya untuk Claude Code (bagian 16.2)                                                                                                                                                                      |


## 15. Asumsi

- Pemakaian dianggap merata sepanjang 24 jam dan semua hari.
- Preset 5 jam hanya contoh periode sesi; angka tiap layanan dicek sendiri lewat "Kustom". Panjang periode resmi layanan tertentu tidak saya verifikasi.
- Toleransi ±3 poin adalah pilihan saya; ubah lewat satu konstanta.
- Periode dan aturan reset Antigravity dan Codex tidak saya verifikasi.
- Data permintaan framework di bagian 16 berasal dari blog vendor/agregator dan cuplikan lowongan, bukan survei pasar.
- Token yang saya salin berasal dari Notion (per 18/10/2026); belum dibandingkan dengan `tokens.css` di repo saat ini.

## 16. Dasar keputusan (dicek 27/11/2026)

### 16.1 Pemilihan stack untuk dilirik rekruter


| Framework       | Sinyal permintaan                                                                                                                                  | Sumber                                                                                                                                                                                          |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React + Next.js | Terbesar: sekitar 85.000 lowongan AS di LinkedIn (Maret 2026); Next.js muncul di lebih banyak lowongan daripada meta-framework React lain digabung | [PkgPulse](https://www.pkgpulse.com/guides/what-happened-javascript-framework-wars-2026), [Rollbar](https://rollbar.com/blog/best-react-frameworks/)                                            |
| Vue             | Sekitar 12.000 lowongan AS; di Indonesia masih banyak (sering dengan Nuxt/Quasar)                                                                  | [PkgPulse](https://www.pkgpulse.com/guides/what-happened-javascript-framework-wars-2026), [Kalibrr](https://kalibrr.id/id-ID/c/pt-babat-alas-solusi/jobs/264373/frontend-engineer-vuejs-nextjs) |
| Svelte          | Sekitar 1.800 lowongan AS (PkgPulse); DEV memberi angka lain yang lebih besar, jadi tidak konsisten                                                | [DEV](https://dev.to/johalputt/comparison-career-paths-for-react-19-vs-svelte-5-developers-in-2026-107h)                                                                                        |
| Astro, Preact   | Tidak ditemukan angka lowongan                                                                                                                     | Pencarian 27/11/2026                                                                                                                                                                            |


Indonesia: cuplikan lowongan paling sering meminta React + Next.js + TypeScript + Tailwind, dengan Redux Toolkit/Zustand dan Vite sebagai pendamping ([Indeed](https://id.indeed.com/q-front-end-developer-lowongan.html), [Kalibrr](https://www.kalibrr.com/id-ID/c/pt-gtech-digital-asia/jobs/271971/front-end-developer-3)). Batas data: angka dari blog vendor/agregator dan tidak konsisten antar sumber; data Indonesia berupa cuplikan tanpa jumlah. Hasil State of JS 2025 yang ditemukan tidak memuat angka per framework ([survei](https://2025.stateofjs.com/en-US/libraries/front-end-frameworks/)). Pakai untuk urutan, bukan angka pasti.

### 16.2 Membaca usage otomatis (di luar lingkup, ringkasan tantangan)

- Tidak ada API resmi untuk persen langganan. Admin Usage/Cost API hanya untuk organisasi dengan Admin key dan memuat biaya API, bukan persen limit langganan ([dok](https://platform.claude.com/en/docs/build-with-claude/usage-cost-api)).
- Statusline Claude Code disebut sumber pihak ketiga memuat persen 5 jam dan 7 hari; hanya terbaca skrip lokal, stabilitas field tidak terkonfirmasi ([DEV](https://dev.to/suruseas/and-in-my-claude-code-status-line-now-watching-the-week-1m1e)).
- Endpoint OAuth tak terdokumentasi butuh token lokal dan bisa rusak sewaktu-waktu; halaman statis tanpa backend tidak cocok memegang token.
- Antigravity dan Codex tidak saya teliti.