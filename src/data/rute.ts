export type Rute = {
  id: string;
  dari: string;
  ke: string;
  layanan: string;
  singkat: string;
  warna: string;
  foto: string;
  tarif?: string;
  harga?: [number, number];
  sistem?: string;
};

const HIJAU = "#1f8a4c";
const MERAH = "#d7263d";
const COKELAT = "#a0522d";
const MAGENTA = "#c2185b";

export const RUTE: Rute[] = [
  {
    id: "yia",
    dari: "Yogyakarta",
    ke: "Yogyakarta International Airport",
    layanan: "Commuter Line YIA",
    singkat: "YIA",
    warna: HIJAU,
    foto: "KAYIA",
    tarif: "Rp20.000 (Xpress Rp40–50 ribu)",
  },
  {
    id: "palur",
    dari: "Yogyakarta",
    ke: "Palur",
    layanan: "Commuter Line Yogyakarta",
    singkat: "KRL",
    warna: MERAH,
    foto: "KRL",
    tarif: "Rp8.000",
    harga: [8000, 8000],
  },
  {
    id: "kutoarjo",
    dari: "Yogyakarta",
    ke: "Kutoarjo",
    layanan: "Commuter Line Prameks",
    singkat: "PMK",
    warna: COKELAT,
    foto: "PRAMEKS",
    tarif: "Rp8.000",
    harga: [8000, 8000],
  },
  { id: "kebumen", dari: "Yogyakarta", ke: "Kebumen", layanan: "Commuter Line Prameks", singkat: "PMK", warna: MAGENTA, foto: "PRAMEKS" },
];
