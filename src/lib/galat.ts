// Kirim kesalahan di perangkat pengguna ke server aplikasi ini (/api/galat) supaya terlihat di log server.
// Hanya pesan teknis dan alamat halaman; tanpa data pribadi. Dibatasi beberapa laporan per kunjungan.
const MAKS_LAPORAN = 5;
const sudah = new Set<string>();

export function kirimGalat(error: unknown) {
  if (process.env.NODE_ENV !== "production") return;
  const pesan = (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, 300);
  if (sudah.size >= MAKS_LAPORAN || sudah.has(pesan)) return;
  sudah.add(pesan);
  const jejak = error instanceof Error ? error.stack?.slice(0, 2000) : undefined;
  navigator.sendBeacon?.("/api/galat", JSON.stringify({ pesan, jejak, halaman: window.location.pathname }));
}
