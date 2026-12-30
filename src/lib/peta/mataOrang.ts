import type { Map as MaplibreMap } from "maplibre-gl";
import { keDunia, type Pandangan } from "./jalan";
import { KELILING_BUMI, mpp } from "./konstanta";

const LINTANG = -7;
const ZOOM_MAKS = 24;
const PIKSEL_ACUAN = 2560;
const PITCH_LEPAS = 55;
const ZOOM_LEPAS = 16.5;
const DERAJAT = 180 / Math.PI;
const jepit = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export const zoomOrang = (tinggi: number) => {
  const z = Math.min(ZOOM_MAKS, Math.log2((KELILING_BUMI * Math.cos(LINTANG / DERAJAT) * tinggi) / PIKSEL_ACUAN));
  return Math.floor(z) + jepit(z % 1, 0.1, 0.9) * +(z < ZOOM_MAKS);
};
const sudutTegak = (rasio: number) => jepit(2 * DERAJAT * Math.atan(Math.tan(25 / DERAJAT) / rasio), 58, 78);

const PETAK = { sumber: "openmaptiles", dekat: 16.6, jangkau: 170 };

export function mataOrang(map: MaplibreMap) {
  const fovAwal = map.getVerticalFieldOfView();
  const sumber = map.getSource(PETAK.sumber);
  if (sumber)
    sumber.calculateTileZoom = (_zoom, datar) => PETAK.dekat - Math.max(0, Math.log2((datar * KELILING_BUMI * Math.cos(LINTANG / DERAJAT)) / PETAK.jangkau));
  map.setCenterClampedToGround(false);
  const toleh = { arah: 0, tunduk: 0 };
  return {
    lurus() {
      toleh.arah = toleh.tunduk = 0;
    },
    tengok(kanan: number, bawah: number) {
      toleh.arah = jepit(toleh.arah - kanan, -1.3, 1.3);
      toleh.tunduk = jepit(toleh.tunduk + bawah, -0.45, 0.5);
    },
    arahkan(p: Pandangan) {
      const { lng, lat, tinggi } = p;
      const [arah, tunduk] = [p.arah + toleh.arah, p.tunduk + toleh.tunduk];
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
      if (sumber) sumber.calculateTileZoom = undefined;
      map.setCenterClampedToGround(true);
      map.setVerticalFieldOfView(fovAwal);
      map.jumpTo({ elevation: 0, zoom: Math.min(ZOOM_LEPAS, map.getZoom()), pitch: Math.min(PITCH_LEPAS, map.getPitch()) });
    },
  };
}
