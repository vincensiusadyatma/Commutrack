import type { ExpressionSpecification } from "maplibre-gl";

export const LEBAR_KORIDOR_KM = 4;
export const ZOOM_LABEL_DETAIL = 12;
// ikon kotak stasiun (DOM) baru muncul di zoom ini: di zoom lebih jauh jumlahnya ratusan dan memberatkan geser peta
export const ZOOM_IKON_STASIUN = 14;
export const ZOOM_CCTV = 14;
export const KOSONG = { type: "FeatureCollection" as const, features: [] };

export const GESER: Record<string, number> = { yia: -3.5, kebumen: 3.5 };
export const GESER_ZOOM: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"], 14, ["get", "geser"], 16, 0];

export const ZOOM_3D = 15;
export const mpp = (zoom: number, lat: number) => (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
export const ZOOM_LAPANG = 15.5; // mulai zoom ini gedung peta dasar di lahan stasiun disembunyikan
export const LABEL_LAIN = 6;
export const MINI = { w: 168, h: 120 };
// Warna lapisan aplikasi di atas gaya peta (gaya.ts). gedung dan atap: [rumah, gedung sedang, gedung tinggi].
export const PALET = {
  terang: { labelTeks: "#54452f", labelHalo: "#fffaf0", stasiunIsi: "#ffffff", stasiunGaris: "#4a3c28", rutePinggir: "#ffffff", gedung: ["#f3e6d0", "#e9dfcf", "#e2dacb"], atap: ["#d08a66", "#cbb9a4", "#cfc6b8"], kerikil: "#d3c8b4", bantalan: "#93846f", rel: "#6a5f50", ruteLewat: "#9b8f7d", malam: 0.3 },
  gelap: { labelTeks: "#e6d8bf", labelHalo: "#1b1610", stasiunIsi: "#1b1610", stasiunGaris: "#e6d8bf", rutePinggir: "#1b1610", gedung: ["#3b3123", "#382f22", "#41362a"], atap: ["#5a3f2a", "#463a2b", "#4a4034"], kerikil: "#3b342a", bantalan: "#5c5344", rel: "#b3a68f", ruteLewat: "#84785f", malam: 0.1 },
} as const;
