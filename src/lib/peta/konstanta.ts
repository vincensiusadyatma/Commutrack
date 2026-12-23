import type { ExpressionSpecification } from "maplibre-gl";

export const LEBAR_KORIDOR_KM = 4;
export const ZOOM_LABEL_DETAIL = 12;
// ikon kotak stasiun (DOM) baru muncul di zoom ini: di zoom lebih jauh jumlahnya ratusan dan memberatkan geser peta
export const ZOOM_IKON_STASIUN = 13;
export const ZOOM_CCTV = 14;
export const KOSONG = { type: "FeatureCollection" as const, features: [] };

export const GESER: Record<string, number> = { yia: -3.5, kebumen: 3.5 };
export const GESER_ZOOM: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"], 14, ["get", "geser"], 16, 0];

export const ZOOM_3D = 15;
export const mpp = (zoom: number, lat: number) => (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
export const LABEL_LAIN = 6;
export const MINI = { w: 168, h: 120 };
export const ZOOM_IKON_HILANG = ZOOM_3D + 0.5;
export const PALET = {
  terang: { style: "https://tiles.openfreemap.org/styles/bright", labelTeks: "#4b5058", labelHalo: "#fff", stasiunIsi: "#fff", stasiunGaris: "#3f434a", rutePinggir: "#fff", gedung: "#d9d9de", kereta: "#1f2328", keretaHalo: "#fff", kerikil: "#cfcac0", bantalan: "#8f857a", rel: "#5f656c", ruteLewat: "#8b9097", malam: 0.3, ekor: ["rgba(31,35,40,0)", "rgba(31,35,40,0.45)"] },
  gelap: { style: "https://tiles.openfreemap.org/styles/dark", labelTeks: "#d4d4d8", labelHalo: "#18181b", stasiunIsi: "#18181b", stasiunGaris: "#d4d4d8", rutePinggir: "#18181b", gedung: "#3f3f46", kereta: "#fafafa", keretaHalo: "#18181b", kerikil: "#3d3a36", bantalan: "#5c554d", rel: "#a3a9b0", ruteLewat: "#71717a", malam: 0.15, ekor: ["rgba(250,250,250,0)", "rgba(250,250,250,0.45)"] },
} as const;
