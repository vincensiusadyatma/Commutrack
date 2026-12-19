// pengumuman perubahan jadwal per wilayah; tampil di panel sampai ditutup pengguna (diingat di perangkat)
export type Perubahan = { id: string; wilayah: string; teks: string };

export const PERUBAHAN: Perubahan[] = [
  { id: "jogja-palur-1des2026", wilayah: "jateng", teks: "Jadwal KRL Yogyakarta–Palur diperbarui, berlaku sejak 1 Des 2026." },
];
