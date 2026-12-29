import type { Map as MaplibreMap } from "maplibre-gl";

export const GPU_LEMAH =
  typeof document !== "undefined" &&
  (() => {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const nama = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !nama || /Intel|Mali|Adreno|PowerVR|Apple GPU|SwiftShader|llvmpipe|Basic Render/i.test(nama);
  })();

const BINGKAI = 60;
const LAMBAT_MS = 21;

export function penjagaMutu(aturRingan: (ringan: boolean) => void) {
  let lalu = 0;
  let n = 0;
  let lambat = 0;
  let total = 0;
  let tingkat = 0;
  let awal = { rata: 0, rasio: 1 };
  return (map: MaplibreMap, t: number, aktif: boolean) => {
    const dt = t - lalu;
    lalu = t;
    if (tingkat > 2) return;
    if (!aktif || dt > 250) {
      n = lambat = total = 0;
      return;
    }
    n++;
    total += dt;
    if (dt > LAMBAT_MS) lambat++;
    if (n < BINGKAI) return;
    const rata = total / n;
    const berat = lambat > n / 2;
    n = lambat = total = 0;
    if (!berat) return;
    tingkat++;
    if (tingkat === 1) {
      awal = { rata, rasio: map.getPixelRatio() };
      map.setPixelRatio(awal.rasio > 1 ? 1 : 0.75);
    } else if (tingkat === 2) aturRingan(true);
    else if (rata > awal.rata * 0.9) {
      map.setPixelRatio(awal.rasio);
      aturRingan(false);
    }
  };
}
