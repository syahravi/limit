/** Catatan di bawah kalkulator: rumus, privasi, dan bahan pembuatnya (server component). */
export function CaraKerja() {
  return (
    <aside className="notes" aria-labelledby="cara-kerja">
      <h2 id="cara-kerja">Cara kerja</h2>
      <ul>
        <li>
          Target per hari = persen sisa ÷ jumlah hari menuju reset. Pakai sebanyak itu per
          hari dan limit habis tepat saat reset.
        </li>
        <li>
          Di depan atau di belakang laju: sisa kamu dibandingkan dengan sisa ideal (waktu
          tersisa ÷ panjang periode × 100). Selisih dalam ±3 poin dianggap sesuai laju.
        </li>
        <li>
          Dengan beberapa akun, peringkat memakai selisih di limit berperiode terpanjang
          yang datanya lengkap. Akun yang paling jauh di belakang laju disarankan dipakai
          dulu. Persen tidak dijumlahkan antar akun.
        </li>
      </ul>

      <h2>Privasi</h2>
      <p>
        Hitungan jalan di browser. Data harian tersimpan di perangkat ini (localStorage):
        nama panggilan, persen, dan waktu reset, tanpa email, kata sandi, atau pelacak.
        Halaman tidak mengirim permintaan ke server saat dibuka. Slot simpan cloud bersifat
        opsional dan hanya dikirim saat kamu membukanya atau memakai tautan simpan.
      </p>

      <h2>Dibuat dengan</h2>
      <p>
        Next.js (static export), React, TypeScript, dan Tailwind v4, dengan Cloudflare
        Worker dan Turso untuk 3 slot simpan opsional. Rumus ada di fungsi murni yang diuji
        dengan Vitest.
      </p>
    </aside>
  );
}
