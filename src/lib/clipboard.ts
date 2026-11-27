/** Salin teks ke clipboard. True bila berhasil; tidak pernah melempar. */
export async function salinTeks(teks: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(teks);
    return true;
  } catch {
    // Konteks tidak aman atau izin ditolak: coba cara lama.
  }
  try {
    const area = document.createElement("textarea");
    area.value = teks;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const berhasil = document.execCommand("copy");
    area.remove();
    return berhasil;
  } catch {
    return false;
  }
}
