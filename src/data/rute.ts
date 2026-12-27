export type Rute = {
  id: string;
  dari: string;
  ke: string;
  layanan: string;
  singkat: string; // teks di bulatan ikon
  warna: string;
  foto: string; // kunci di foto.json
  tarif?: string; // hanya bila sumbernya menyebutkan
  harga?: [number, number]; // tarif tetap per naik (termurah, termahal), untuk hitungan perjalanan
  sistem?: string; // krl | mrt | jbdb (LRT Jabodebek) | lrtj (LRT Jakarta); kosong = KRL
};

const HIJAU = "#1f8a4c";
const MERAH = "#d7263d";
// dua lin Prameks berdampingan dengan lin YIA; warnanya dijauhkan dari hijau itu, sungai biru, dan jalan kuning di peta
const COKELAT = "#a0522d";
const MAGENTA = "#c2185b";

export const RUTE: Rute[] = [
  { id: "yia", dari: "Yogyakarta", ke: "Yogyakarta International Airport", layanan: "Commuter Line YIA", singkat: "YIA", warna: HIJAU, foto: "KAYIA", tarif: "Rp20.000 (Xpress Rp40–50 ribu)" },
  // tarif flat Rp8.000: tiptip.id (KRL Jogja–Solo), metrotvnews.com (Prameks Yogyakarta–Kutoarjo)
  // tarif KA bandara YIA: metrotvnews.com (Jun 2026). Tarif Prameks ke Kebumen belum diumumkan.
  { id: "palur", dari: "Yogyakarta", ke: "Palur", layanan: "Commuter Line Yogyakarta", singkat: "KRL", warna: MERAH, foto: "KRL", tarif: "Rp8.000", harga: [8000, 8000] },
  { id: "kutoarjo", dari: "Yogyakarta", ke: "Kutoarjo", layanan: "Commuter Line Prameks", singkat: "PMK", warna: COKELAT, foto: "PRAMEKS", tarif: "Rp8.000", harga: [8000, 8000] },
  { id: "kebumen", dari: "Yogyakarta", ke: "Kebumen", layanan: "Commuter Line Prameks", singkat: "PMK", warna: MAGENTA, foto: "PRAMEKS" },
];
