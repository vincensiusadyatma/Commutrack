import type { LightSpecification, SkySpecification } from "maplibre-gl";

// Matematika langit dan proyeksi tanpa three.js, supaya peta bisa tampil sebelum model 3D diunduh.
const sudutMatahari = (menit: number) => (Math.PI * (menit / 60 - 6)) / 12;
export const faktorSiang = (menit: number) => Math.min(1, Math.max(0, (Math.sin(sudutMatahari(menit)) + 0.08) / 0.3));
// 0..1, puncak saat matahari baru terbit/terbenam (cahaya keemasan).
export const faktorSenja = (menit: number) => Math.max(0, 1 - Math.abs(Math.sin(sudutMatahari(menit)) - 0.08) / 0.3);
// Awan mendung meredupkan siang, jadi lampu kereta dan peron ikut menyala.
export const redup = (mendung: number) => 1 - 0.45 * mendung;
// Arah datang cahaya utama (x timur, y utara, z atas); malam memakai bulan.
export function arahCahaya(menit: number) {
  const t = sudutMatahari(menit);
  const [x, y, z] = Math.sin(t) > -0.05 ? [Math.cos(t), -0.35, Math.max(0.25, Math.sin(t))] : [0.3, 0.4, 1];
  const n = Math.hypot(x, y, z);
  return { x: x / n, y: y / n, z: z / n };
}
export const mercX = (lng: number) => (180 + lng) / 360;
export const mercY = (lat: number) => (180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) / 360;
export const JANGKAU_POHON = 1000;
export const ZOOM_POHON = 15.5;

const LANGIT: [number, string, string, string][] = [
  [0, "#0b1026", "#1b2347", "#141a33"],
  [5.3, "#0b1026", "#1b2347", "#141a33"],
  [6, "#3d5a99", "#f2a65a", "#e7b48a"],
  [7.5, "#6fa8dc", "#cfe4f5", "#dfe9f2"],
  [12, "#5b9bd5", "#d6e8f7", "#e6eef5"],
  [16.5, "#5b9bd5", "#d6e8f7", "#e6eef5"],
  [17.8, "#4a5b9c", "#f08a5d", "#e0a07e"],
  [18.6, "#0b1026", "#1b2347", "#141a33"],
  [24, "#0b1026", "#1b2347", "#141a33"],
];
export const campur = (a: string, b: string, t: number) => {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  return `#${[16, 8, 0].map((s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t).toString(16).padStart(2, "0")).join("")}`;
};
export const langitPada = (menit: number, gelap: boolean, mendung = 0, tebalKabut = 0): SkySpecification => {
  const h = (menit / 60) % 24;
  const i = LANGIT.findIndex(([j]) => j > h);
  const [j0, ...a] = LANGIT[i - 1];
  const [j1, ...b] = LANGIT[i];
  const abu = campur("#1a2030", "#a9b2bb", faktorSiang(menit));
  const [langit, cakrawala, kabut] = a.map((w, k) => campur(campur(w, b[k], (h - j0) / (j1 - j0)), abu, 0.8 * mendung));
  return {
    "sky-color": langit,
    "horizon-color": cakrawala,
    "fog-color": gelap ? campur(kabut, "#18181b", 0.6) : kabut,
    "sky-horizon-blend": 0.6,
    "horizon-fog-blend": 0.7,
    "fog-ground-blend": 0.65 - 0.45 * tebalKabut,
    "atmosphere-blend": 0,
  };
};

// Cahaya gedung 3D mengikuti matahari/bulan yang sama dengan model kereta.
export function cahayaPada(menit: number, mendung = 0): LightSpecification {
  const a = arahCahaya(menit);
  const f = faktorSiang(menit);
  return {
    anchor: "map",
    position: [1.2, ((Math.atan2(a.x, a.y) * 180) / Math.PI + 360) % 360, (Math.acos(a.z) * 180) / Math.PI],
    color: f < 0.05 ? "#9fb2ff" : campur("#fff6e8", "#ffb26b", faktorSenja(menit)),
    intensity: (0.3 + 0.25 * f) * (1 - 0.4 * mendung),
  };
}
