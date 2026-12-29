import type { Map as MaplibreMap } from "maplibre-gl";
import { keDunia, type Pandangan } from "./jalan";
import { KELILING_BUMI, mpp } from "./konstanta";

const LINTANG = -7;
const ZOOM_MAKS = 24;
const PIKSEL_ACUAN = 2560;
const PITCH_LEPAS = 75;
const DERAJAT = 180 / Math.PI;
const jepit = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export const zoomOrang = (tinggi: number) => {
  const z = Math.min(ZOOM_MAKS, Math.log2((KELILING_BUMI * Math.cos(LINTANG / DERAJAT) * tinggi) / PIKSEL_ACUAN));
  return Math.floor(z) + jepit(z % 1, 0.1, 0.9) * +(z < ZOOM_MAKS);
};
const sudutTegak = (rasio: number) => jepit(2 * DERAJAT * Math.atan(Math.tan(25 / DERAJAT) / rasio), 58, 78);

const PETAK: [string, number, number][] = [
  ["openmaptiles", 16.6, 170],
  ["rel", 18.3, 110],
];

export function mataOrang(map: MaplibreMap) {
  const fovAwal = map.getVerticalFieldOfView();
  const sumber = PETAK.map(([id, dekat, jangkau]) => {
    const s = map.getSource(id);
    if (s) s.calculateTileZoom = (_zoom, datar) => dekat - Math.max(0, Math.log2((datar * KELILING_BUMI * Math.cos(LINTANG / DERAJAT)) / jangkau));
    return s;
  });
  map.setCenterClampedToGround(false);
  return {
    arahkan({ lng, lat, tinggi, arah, tunduk }: Pandangan) {
      const { clientWidth: l, clientHeight: t } = map.getContainer();
      const fov = sudutTegak(l / t);
      if (Math.abs(fov - map.getVerticalFieldOfView()) > 0.01) map.setVerticalFieldOfView(fov);
      const zoom = zoomOrang(t);
      const jauh = ((0.5 * t) / Math.tan(fov / 2 / DERAJAT)) * mpp(zoom, lat);
      map.jumpTo({
        center: keDunia({ lng, lat, arah }, jauh * Math.cos(tunduk), 0),
        elevation: tinggi - jauh * Math.sin(tunduk),
        zoom,
        bearing: 90 - arah * DERAJAT,
        pitch: 90 - tunduk * DERAJAT,
      });
    },
    lepas() {
      for (const s of sumber) if (s) s.calculateTileZoom = undefined;
      map.setCenterClampedToGround(true);
      map.setVerticalFieldOfView(fovAwal);
      map.jumpTo({ elevation: 0, pitch: Math.min(PITCH_LEPAS, map.getPitch()) });
    },
  };
}
