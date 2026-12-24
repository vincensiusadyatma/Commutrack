import { GESER, ZOOM_3D, mpp, ZOOM_IKON_HILANG } from "./konstanta";
import type { ExpressionSpecification } from "maplibre-gl";
import type { Data } from "@/lib/data";
import { jejak, type Aktif } from "@/lib/posisi";
import { gerbong3d, letakIkon, panjangRangkaian, potongJejak, skalaZoom } from "@/lib/gerbong";

// Ikon kereta 2D (zoom jauh) dan susunan gerbong untuk model 3D (zoom dekat).
export const ikonWarna = (warna: string) => `kereta-${warna}`;
const LEBAR_IKON = 52;
export function buatIkon(warna: string) {
  const W = 104;
  const H = 28;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.beginPath();
  g.roundRect(0, 0, W, H, 10);
  g.fill();
  const n = 4;
  const pad = 4;
  const celah = 3;
  const w = (W - pad * 2 - celah * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const x = pad + i * (w + celah);
    g.fillStyle = warna;
    g.beginPath();
    g.roundRect(x, pad, w, H - pad * 2, i === n - 1 ? [3, 9, 9, 3] : 3);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.8)";
    g.fillRect(x + 4, H / 2 - 3, w - 8, 6);
  }
  return g.getImageData(0, 0, W, H);
}

const UKURAN_IKON: [number, number][] = [
  [9, 0.8],
  [13, 1.3],
  [ZOOM_3D, panjangRangkaian(skalaZoom(ZOOM_3D).panjang) / mpp(ZOOM_3D, -7.8) / LEBAR_IKON],
];
export const UKURAN_IKON_ZOOM = ["interpolate", ["linear"], ["zoom"], ...UKURAN_IKON.flat()] as ExpressionSpecification;
const ukuranIkon = (zoom: number) => {
  const [a, b] = zoom <= UKURAN_IKON[1][0] ? [UKURAN_IKON[0], UKURAN_IKON[1]] : [UKURAN_IKON[1], UKURAN_IKON[2]];
  const t = Math.min(1, Math.max(0, (zoom - a[0]) / (b[0] - a[0])));
  return a[1] + (b[1] - a[1]) * t;
};

const PANJANG_EKOR = 2.4;
// Tiap setData ikon memicu re-tiling dan penataan ulang label, jadi cukup sesering kereta bergeser ±1 piksel.
export const jedaIkon = (zoom: number, laju: number) => (laju > 1 || zoom >= ZOOM_3D ? 100 : zoom >= 14 ? 200 : zoom >= 12 ? 400 : 1000);
// 3D dari jauh cukup 30×/detik (kereta bergeser < 1 piksel per frame), kecuali kamera sedang menempel di kereta.
export const jedaUpdate = (zoom: number, diikuti: boolean) => (diikuti || zoom >= 16.5 ? 12 : 30);

export const titikKereta = (kereta: Aktif[], zoom: number, d: Data) => {
  const ekor: { type: "Feature"; properties: { geser: number }; geometry: { type: "LineString"; coordinates: [number, number][] } }[] = [];
  const titikFitur = kereta.map((k) => {
    let titik: [number, number] = [k.lng, k.lat];
    let rotasi = 0;
    if (zoom < ZOOM_IKON_HILANG) {
      const m = mpp(zoom, k.lat);
      const s = d.stasiunRute(k.rute);
      const arah = k.tujuan === s[0].nama ? -1 : 1;
      const geser = (GESER[k.rute] ?? 0) * Math.min(1, Math.max(0, (16 - zoom) / 2)) * arah * m;
      const panjang = LEBAR_IKON * ukuranIkon(zoom) * m;
      const j = jejak(k, s, d.relRute(k.rute), panjang * PANJANG_EKOR + 100);
      ({ titik, rotasi } = letakIkon(j, panjang, geser));
      if (!k.berhenti) ekor.push({ type: "Feature", properties: { geser: (GESER[k.rute] ?? 0) * arah }, geometry: { type: "LineString", coordinates: potongJejak(j, panjang * 0.9, panjang * PANJANG_EKOR) } });
    }
    return {
      type: "Feature" as const,
      properties: { no: k.no, label: `→ ${k.tujuan}`, ikon: ikonWarna(d.warnaRute(k.rute)), rotasi },
      geometry: { type: "Point" as const, coordinates: titik },
    };
  });
  return { titik: { type: "FeatureCollection" as const, features: titikFitur }, ekor: { type: "FeatureCollection" as const, features: ekor } };
};

export const badanKereta = (kereta: Aktif[], skala: { panjang: number; lebar: number }, d: Data) => {
  const panjang = panjangRangkaian(skala.panjang) + 300;
  return gerbong3d(
    kereta.map((k) => ({
      no: k.no,
      rute: k.rute,
      tujuan: k.tujuan,
      gaya: d.gayaRute(k.rute),
      pintu: k.pintu,
      gas: k.gas,
      laju: k.kmj,
      jejak: jejak(k, d.stasiunRute(k.rute), d.relRute(k.rute), panjang),
    })),
    (k) => d.warnaRute(k.rute ?? ""),
    skala,
  );
};
