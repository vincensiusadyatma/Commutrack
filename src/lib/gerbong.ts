export type KunciGaya = "krl" | "kfw" | "jr205" | "tm7000" | "cli125" | "prameks" | "yia" | "mrt" | "jbdb" | "lrtj";
// Semua tipe KRL; dipakai juga untuk memilih jalur yang berkawat listrik dan berperlintasan.
export const KRL: KunciGaya[] = ["krl", "kfw", "jr205", "tm7000", "cli125"];
type Kereta3d = { gaya: KunciGaya; pintu: number; laju: number; jejak: [number, number][] };
type Xy = [number, number];
export type Skala = { panjang: number; lebar: number };

export const PANJANG = 20;
const CELAH = 1.2;
export const JARAK_GERBONG = PANJANG + CELAH;
const M_PER_DERAJAT = 111_320;

// KRL asli 8-12 kereta; di peta dibuat 8 supaya muat di peron dan tetap ringan.
const JUMLAH: Record<KunciGaya, number> = { krl: 8, kfw: 8, jr205: 8, tm7000: 8, cli125: 8, prameks: 6, yia: 4, mrt: 6, jbdb: 6, lrtj: 2 };
const berpantograf = (g: KunciGaya, i: number) => (g === "mrt" ? i === 1 || i === 4 : KRL.includes(g) && (i === 1 || i === 5));
const MAKS = Math.max(...Object.values(JUMLAH));

export const skalaZoom = (zoom: number): Skala => ({
  panjang: 2 ** (Math.max(0, 17 - zoom) * 0.3),
  lebar: 2 ** (Math.max(0, 18 - zoom) * 0.6),
});
export const panjangRangkaian = (skalaPanjang: number) => MAKS * JARAK_GERBONG * skalaPanjang;

// Tipe kereta mengikuti foto rutenya, jadi model 3D dan foto di panel selalu kereta yang sama.
const GAYA_FOTO: Record<string, KunciGaya> = {
  KRL: "krl",
  PRAMEKS: "prameks",
  KAYIA: "yia",
  "krl-bogor": "jr205",
  "krl-rangkasbitung": "jr205",
  "krl-tangerang": "tm7000",
  "krl-cikarang": "cli125",
  "krl-tanjungpriok": "kfw",
  mrt: "mrt",
  "lrt-jabodebek": "jbdb",
  "lrt-jakarta": "lrtj",
};
export const gayaDari = (r: { foto: string }): KunciGaya => GAYA_FOTO[r.foto] ?? "krl";

export type JenisGerbong = "depan" | "belakang" | "tengah" | "panto";
export type Pose = {
  gaya: KunciGaya;
  jenis: JenisGerbong;
  lng: number;
  lat: number;
  arah: number;
  pintu: number;
  miring: number;
  laju: number;
  urut: number;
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

// jumlah: banyaknya gerbong per rangkaian bila bukan susunan aslinya
export function gerbong3d(kereta: Kereta3d[], skala: Skala = { panjang: 1, lebar: 1 }, jumlah?: number) {
  const P = PANJANG * skala.panjang;
  const C = CELAH * skala.panjang;
  const pose: Pose[] = [];

  for (const k of kereta) {
    const { p, balik } = keMeter(k.jejak);
    const n = jumlah ?? JUMLAH[k.gaya];
    for (let i = 0; i < n; i++) {
      const F = titikJejak(p, i * (P + C));
      const B = titikJejak(p, i * (P + C) + P);
      const dx = F[0] - B[0];
      const dy = F[1] - B[1];
      const M = titikJejak(p, i * (P + C) + P / 2);
      const [lng, lat] = balik(M);
      let belok = Math.atan2(F[1] - M[1], F[0] - M[0]) - Math.atan2(M[1] - B[1], M[0] - B[0]);
      if (belok > Math.PI) belok -= 2 * Math.PI;
      if (belok < -Math.PI) belok += 2 * Math.PI;
      const miring = Math.max(-0.07, Math.min(0.07, -2.5 * belok));
      const jenis: JenisGerbong = i === 0 ? "depan" : i === n - 1 ? "belakang" : berpantograf(k.gaya, i) ? "panto" : "tengah";
      pose.push({ gaya: k.gaya, jenis, lng, lat, arah: Math.atan2(dy, dx), pintu: k.pintu, miring, laju: k.laju, urut: i });
    }
  }
  return pose;
}
