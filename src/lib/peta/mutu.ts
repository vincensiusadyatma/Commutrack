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

export type Mutu3d = "hemat" | "penuh";
const KUNCI_MUTU = "mutu-3d";
const PIKSEL_HEMAT = 1_100_000;
export const HEMAT_3D = { nilai: false };
export const mutuSaran = (): Mutu3d => (MEMORI_HEMAT ? "hemat" : "penuh");
export const mutuTersimpan = () => {
  const x = ambil(KUNCI_MUTU);
  return x === "hemat" || x === "penuh" ? x : null;
};
export const pilihMutu3d = (m: Mutu3d) => {
  taruh(KUNCI_MUTU, m);
  HEMAT_3D.nilai = m === "hemat";
};
export const rasioHemat = (lebar: number, tinggi: number, rasio: number) =>
  Math.max(0.75, Math.min(rasio, 1.5, Math.sqrt(PIKSEL_HEMAT / Math.max(1, lebar * tinggi))));

const BINGKAI = 60;
const LAMBAT_MS = 21;

const pencatat = (batas: number) => {
  let lalu = 0;
  let n = 0;
  let lambat = 0;
  let total = 0;
  return (t: number, aktif: boolean) => {
    const dt = t - lalu;
    lalu = t;
    if (!aktif || dt > 250) {
      n = lambat = total = 0;
      return 0;
    }
    n++;
    total += dt;
    if (dt > LAMBAT_MS) lambat++;
    if (n < BINGKAI) return 0;
    const rata = lambat > n * batas ? total / n : 0;
    n = lambat = total = 0;
    return rata;
  };
};

export function penjagaMutu(aturRingan: (ringan: boolean) => void) {
  const catat = pencatat(0.5);
  let tingkat = 0;
  let awal = { rata: 0, rasio: 1 };
  return (map: MaplibreMap, t: number, aktif: boolean) => {
    if (tingkat > 2) return;
    const rata = catat(t, aktif);
    if (!rata) return;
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

const RASIO_JALAN = [1, 0.8];
export function penjagaJalan(peta: MaplibreMap, aturRingan: (ringan: boolean) => void) {
  const catat = pencatat(0.2);
  if (GPU_LEMAH && peta.getPixelRatio() > 1) peta.setPixelRatio(1);
  return (map: MaplibreMap, t: number, aktif: boolean) => {
    if (!catat(t, aktif)) return;
    const rasio = RASIO_JALAN.find((x) => x < map.getPixelRatio());
    if (rasio) map.setPixelRatio(rasio);
    else aturRingan(true);
  };
}
