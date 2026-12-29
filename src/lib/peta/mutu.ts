import type { Map as MaplibreMap } from "maplibre-gl";
import { ambil, taruh } from "@/lib/simpan";

const KUNCI_LAMBAT = "gpu-lambat";
const INGAT_MS = 14 * 86_400_000;

export const gpuLemah = (nama: string) => !nama || /Intel(?!.*\bArc\b)|Mali|Adreno[^\d]*[1-6]\d\d\b|PowerVR|SwiftShader|llvmpipe|Basic Render/i.test(nama);

const NAMA_GPU =
  typeof document === "undefined"
    ? ""
    : (() => {
        const gl = document.createElement("canvas").getContext("webgl");
        const info = gl?.getExtension("WEBGL_debug_renderer_info");
        const nama = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
        return nama;
      })();

const pernahLambat = () => {
  const [sampai, nama] = (ambil(KUNCI_LAMBAT) ?? "").split("|");
  return nama === NAMA_GPU && Number(sampai) > Date.now();
};
export const catatLambat = () => taruh(KUNCI_LAMBAT, `${Date.now() + INGAT_MS}|${NAMA_GPU}`);

export const GPU_LEMAH = typeof document !== "undefined" && (gpuLemah(NAMA_GPU) || pernahLambat());
export const MEMORI_HEMAT = GPU_LEMAH || (typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);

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
    } else catatLambat();
  };
}
