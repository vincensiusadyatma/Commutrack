export type KunciGaya = "krl" | "prameks" | "yia" | "mrt" | "jbdb" | "lrtj";
type Kereta3d = { no?: string; rute?: string; tujuan: string; gaya: KunciGaya; pintu: number; gas: number; laju: number; jejak: [number, number][] };
type Xy = [number, number];
export type Skala = { panjang: number; lebar: number };

export const PANJANG = 20;
const CELAH = 1.2;
const M_PER_DERAJAT = 111_320;

export const JUMLAH: Record<KunciGaya, number> = { krl: 8, prameks: 6, yia: 4, mrt: 6, jbdb: 6, lrtj: 4 };
const PANTO: Partial<Record<KunciGaya, number[]>> = { krl: [1, 5], mrt: [1, 4] };
const MAKS = Math.max(...Object.values(JUMLAH));

export const skalaZoom = (zoom: number): Skala => ({
  panjang: 2 ** (Math.max(0, 17 - zoom) * 0.3),
  lebar: 2 ** (Math.max(0, 18 - zoom) * 0.6),
});
export const panjangRangkaian = (skalaPanjang: number) => MAKS * (PANJANG + CELAH) * skalaPanjang;

export const gayaDari = (r: { sistem?: string; foto: string }): KunciGaya =>
  r.sistem === "mrt" ? "mrt" : r.sistem === "jbdb" ? "jbdb" : r.sistem === "lrtj" ? "lrtj" : r.foto === "PRAMEKS" ? "prameks" : r.foto === "KAYIA" ? "yia" : "krl";

export type JenisGerbong = "depan" | "belakang" | "tengah" | "panto";
export type Pose = {
  gaya: KunciGaya;
  jenis: JenisGerbong;
  warna: string;
  lng: number;
  lat: number;
  arah: number;
  pintu: number;
  gas: number;
  miring: number;
  laju: number;
};

function titikJejak(p: Xy[], d: number): Xy {
  let sisa = d;
  for (let i = 0; i < p.length - 1; i++) {
    const dx = p[i + 1][0] - p[i][0];
    const dy = p[i + 1][1] - p[i][1];
    const l = Math.hypot(dx, dy);
    if (l === 0) continue;
    if (sisa <= l || i === p.length - 2) return [p[i][0] + (dx / l) * sisa, p[i][1] + (dy / l) * sisa];
    sisa -= l;
  }
  return p[0];
}

function keMeter(jejak: [number, number][]) {
  const [lng0, lat0] = jejak[0];
  const kx = M_PER_DERAJAT * Math.cos((lat0 * Math.PI) / 180);
  const p = jejak.map(([lng, lat]) => [(lng - lng0) * kx, (lat - lat0) * M_PER_DERAJAT] as Xy);
  const balik = ([x, y]: Xy): Xy => [lng0 + x / kx, lat0 + y / M_PER_DERAJAT];
  return { p, balik };
}

export function titikSepanjang(garis: [number, number][], d: number): [number, number] {
  const { p, balik } = keMeter(garis);
  return balik(titikJejak(p, d));
}

export function potongJejak(jejak: [number, number][], dari: number, sampai: number): [number, number][] {
  const { p, balik } = keMeter(jejak);
  const hasil: Xy[] = [titikJejak(p, dari)];
  let c = 0;
  for (let i = 1; i < p.length; i++) {
    c += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (c >= sampai) break;
    if (c > dari) hasil.push(p[i]);
  }
  hasil.push(titikJejak(p, sampai));
  return hasil.map(balik).reverse();
}

export function letakIkon(jejak: [number, number][], panjang: number, geser = 0) {
  const { p, balik } = keMeter(jejak);
  const ekor = titikJejak(p, panjang);
  const tengah = titikJejak(p, panjang / 2);
  const dx = p[0][0] - ekor[0];
  const dy = p[0][1] - ekor[1];
  const l = Math.hypot(dx, dy) || 1;
  return {
    titik: balik([tengah[0] + (dy / l) * geser, tengah[1] - (dx / l) * geser]),
    rotasi: (-Math.atan2(dy, dx) * 180) / Math.PI,
  };
}

// klik = false: lewati poligon area-klik (hanya perlu beberapa kali per detik).
export function gerbong3d(kereta: Kereta3d[], warna: (k: Kereta3d) => string, skala: Skala = { panjang: 1, lebar: 1 }, klik = true) {
  const P = PANJANG * skala.panjang;
  const C = CELAH * skala.panjang;
  const setengah = 1.5 * skala.lebar;
  const pose: Pose[] = [];
  const features: {
    type: "Feature";
    properties: { no?: string; puncak: number };
    geometry: { type: "Polygon"; coordinates: Xy[][] };
  }[] = [];

  for (const k of kereta) {
    const { p, balik } = keMeter(k.jejak);
    const w = warna(k);
    const n = JUMLAH[k.gaya];
    for (let i = 0; i < n; i++) {
      const F = titikJejak(p, i * (P + C));
      const B = titikJejak(p, i * (P + C) + P);
      const dx = F[0] - B[0];
      const dy = F[1] - B[1];
      const l = Math.hypot(dx, dy) || 1;
      const M = titikJejak(p, i * (P + C) + P / 2);
      const [lng, lat] = balik(M);
      let belok = Math.atan2(F[1] - M[1], F[0] - M[0]) - Math.atan2(M[1] - B[1], M[0] - B[0]);
      if (belok > Math.PI) belok -= 2 * Math.PI;
      if (belok < -Math.PI) belok += 2 * Math.PI;
      const miring = Math.max(-0.07, Math.min(0.07, -2.5 * belok));
      const jenis: JenisGerbong = i === 0 ? "depan" : i === n - 1 ? "belakang" : PANTO[k.gaya]?.includes(i) ? "panto" : "tengah";
      pose.push({ gaya: k.gaya, jenis, warna: w, lng, lat, arah: Math.atan2(dy, dx), pintu: k.pintu, gas: k.gas, miring, laju: k.laju });
      if (!klik) continue;
      const nx = (-dy / l) * setengah;
      const ny = (dx / l) * setengah;
      const cincin: Xy[] = [
        [B[0] + nx, B[1] + ny],
        [F[0] + nx, F[1] + ny],
        [F[0] - nx, F[1] - ny],
        [B[0] - nx, B[1] - ny],
      ];
      features.push({
        type: "Feature",
        properties: { no: k.no, puncak: 3.7 * skala.lebar },
        geometry: { type: "Polygon", coordinates: [[...cincin, cincin[0]].map(balik)] },
      });
    }
  }
  return { pose, klik: { type: "FeatureCollection" as const, features } };
}
