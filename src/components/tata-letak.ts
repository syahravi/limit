// Kelas utilitas Tailwind untuk tata letak. Jarak selalu lewat token (--space-*);
// warna, font, dan radius hanya di CSS komponen yang membaca token.
export const BARIS_AKSI =
  "flex flex-wrap items-center gap-x-(--space-md) gap-y-(--space-xs)";
export const GRID_2_KOLOM = "grid grid-cols-1 gap-(--space-md) min-[40rem]:grid-cols-2";
export const PANEL = "grid gap-(--space-sm)";
export const BARIS_PINTASAN = "flex flex-wrap items-end gap-(--space-sm)";
export const BARIS_SPASI = "flex justify-between gap-(--space-sm)";
