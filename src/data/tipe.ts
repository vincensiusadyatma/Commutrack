import type { KunciGaya } from "@/lib/gerbong";

// Keterangan tiap tipe kereta di penampil model. Tahun dan susunan diperiksa 27 Des 2026 di Wikipedia (EA202, seri 205,
// Tokyo Metro 7000, SFC120-V, MRTJ 1000, LRT Jabodebek, LRT Jakarta); yang tidak ditemukan dikosongkan.
// Belum dipastikan ke sumber: pembuat MRT (Nippon Sharyo), Prameks, dan KA Bandara YIA (INKA).
export type Tipe = {
  nama: string;
  asal: string;
  tahun?: string;
  susunan?: string; // jumlah kereta per rangkaian aslinya
  foto: string; // kunci di foto.json
};

export const TIPE: Record<KunciGaya, Tipe> = {
  krl: { nama: "KRL KfW (EA202)", asal: "INKA dan Bombardier", tahun: "2011", susunan: "4 kereta", foto: "KRL" },
  kfw: { nama: "KRL KfW livery oranye", asal: "INKA dan Bombardier", tahun: "2011", susunan: "4 kereta", foto: "krl-tanjungpriok" },
  jr205: { nama: "KRL JR 205", asal: "Jepang, bekas JR East", tahun: "1985–1991", susunan: "8, 10, atau 12 kereta", foto: "krl-rangkasbitung" },
  tm7000: { nama: "KRL Tokyo Metro 7000", asal: "Jepang, bekas Tokyo Metro", tahun: "1974–1989", susunan: "8 kereta", foto: "krl-tangerang" },
  cli125: { nama: "KRL CLI-125 (SFC120-V)", asal: "CRRC Qingdao Sifang, Tiongkok", tahun: "2025", susunan: "12 kereta", foto: "krl-cikarang" },
  prameks: { nama: "KRDI Prameks", asal: "INKA", foto: "PRAMEKS" },
  yia: { nama: "KA Bandara YIA", asal: "INKA", foto: "KAYIA" },
  mrt: { nama: "MRT Jakarta seri 1000", asal: "Nippon Sharyo, Jepang", susunan: "6 kereta", foto: "mrt" },
  jbdb: { nama: "LRT Jabodebek", asal: "INKA", susunan: "6 kereta", foto: "lrt-jabodebek" },
  lrtj: { nama: "LRT Jakarta", asal: "Hyundai Rotem, Korea Selatan", susunan: "2 kereta", foto: "lrt-jakarta" },
};
