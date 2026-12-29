import type { ExpressionSpecification } from "maplibre-gl";

export const LEBAR_KORIDOR_KM = 4;
export const ZOOM_LABEL_DETAIL = 12;
export const ZOOM_IKON_STASIUN = 14;
export const ZOOM_CCTV = 14;
export const KOSONG = { type: "FeatureCollection" as const, features: [] };

export const GESER: Record<string, number> = { yia: -3.5, kebumen: 3.5 };
export const GESER_ZOOM: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"], 14, ["get", "geser"], 16, 0];

export const ZOOM_3D = 15;
export const KELILING_BUMI = 40_075_016.686;
export const mpp = (zoom: number, lat: number) => (KELILING_BUMI * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
export const ZOOM_LAPANG = 15.5;
export const LABEL_LAIN = 6;
export const MINI = { w: 168, h: 120 };
export const PALET = {
  terang: {
    labelTeks: "#3c4043",
    labelHalo: "#ffffff",
    stasiunIsi: "#ffffff",
    stasiunGaris: "#3c4043",
    rutePinggir: "#ffffff",
    gedung: ["#f6f1e8", "#e9edf1", "#cfdfee"],
    atap: ["#c97b63", "#bcbab5", "#a9bacd"],
    bayang: "#1c2c4a",
    kerikil: "#cfcac0",
    bantalan: "#8f857a",
    rel: "#5f656c",
    ruteLewat: "#8b9097",
  },
  gelap: {
    labelTeks: "#d5dae1",
    labelHalo: "#1a1e23",
    stasiunIsi: "#1d2127",
    stasiunGaris: "#d5dae1",
    rutePinggir: "#14171b",
    gedung: ["#4a4a4a", "#454b53", "#404d5e"],
    atap: ["#5f4a46", "#4f565f", "#4a596a"],
    bayang: "#05070b",
    kerikil: "#3b3e42",
    bantalan: "#5b5a58",
    rel: "#a3a9b0",
    ruteLewat: "#717780",
  },
} as const;
