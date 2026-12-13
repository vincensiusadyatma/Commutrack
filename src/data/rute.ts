export type Rute = {
  id: string;
  dari: string;
  ke: string;
  layanan: string;
  singkat: string; // teks di bulatan ikon
  warna: string;
  foto: string; // kunci di foto.json
  tarif?: string; // hanya bila sumbernya menyebutkan
  sistem?: string; // krl | mrt | jbdb (LRT Jabodebek) | lrtj (LRT Jakarta); kosong = KRL
};

const HIJAU = "#1f8a4c";
const MERAH = "#d7263d";
const BIRU = "#1d4e89";
const UNGU = "#7c3aed";

export const RUTE: Rute[] = [
  { id: "yia", dari: "Yogyakarta", ke: "Yogyakarta International Airport", layanan: "Commuter Line YIA", singkat: "YIA", warna: HIJAU, foto: "KAYIA" },
  // tarif flat Rp8.000: tiptip.id (KRL Jogja–Solo), metrotvnews.com (Prameks Yogyakarta–Kutoarjo)
  { id: "palur", dari: "Yogyakarta", ke: "Palur", layanan: "Commuter Line Yogyakarta", singkat: "KRL", warna: MERAH, foto: "KRL", tarif: "Rp8.000" },
  { id: "kutoarjo", dari: "Yogyakarta", ke: "Kutoarjo", layanan: "Commuter Line Prameks", singkat: "PMK", warna: BIRU, foto: "PRAMEKS", tarif: "Rp8.000" },
  { id: "kebumen", dari: "Yogyakarta", ke: "Kebumen", layanan: "Commuter Line Prameks", singkat: "PMK", warna: UNGU, foto: "PRAMEKS" },
];
