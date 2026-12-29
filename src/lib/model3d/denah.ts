import type { JenisGerbong, KunciGaya } from "@/lib/gerbong";
import { type Profil, PROFIL } from "./profil";
import { XE } from "./rakit";

const TEBAL_DINDING = 0.085;
export const ukuranRuang = (p: Profil, kabin: boolean) => ({
  yw: p.lebar / 2 - TEBAL_DINDING,
  zl: p.lantai + 0.015,
  zp: p.puncak - 0.25,
  zc: p.sisiAtas - 0.17,
  xa: -XE + 0.12,
  xb: kabin ? XE - p.kabinSisi : XE - 0.12,
});
export type Ukuran = ReturnType<typeof ukuranRuang>;

type Ruas = [number, number, boolean, boolean];
export function ruasBangku(p: Profil, { xa, xb }: Pick<Ukuran, "xa" | "xb">): Ruas[] {
  const h = p.lebarPintu / 2 + 0.17;
  const batas = [xa + 0.03, ...p.pintu.flatMap((c) => [c - h, c + h]), xb - 0.03];
  return Array.from({ length: batas.length / 2 }, (_, i): Ruas => [batas[2 * i], batas[2 * i + 1], i > 0, 2 * i + 2 < batas.length]).filter(
    ([a, b]) => b - a > 0.42,
  );
}
export const tepiBangku = ([a, b, pintuA, pintuB]: Ruas): [number, number] => [a + (pintuA ? 0.03 : 0), b - (pintuB ? 0.03 : 0)];
export const jumlahDuduk = (a: number, b: number) => Math.max(1, Math.round((b - a) / 0.46));

const JARAK_LINTANG = 0.95;
export const Y_LINTANG = [0.595, 1.07];
export const barisLintang = (a: number, b: number) => {
  const n = Math.floor((b - a + 0.1) / JARAK_LINTANG);
  return Array.from({ length: n }, (_, i) => (a + b - n * JARAK_LINTANG) / 2 + 0.2 + i * JARAK_LINTANG);
};

const JARAK_TIANG = 1.55;
export const letakTiang = ({ xa, xb }: Pick<Ukuran, "xa" | "xb">) => {
  const hasil: number[] = [];
  for (let x = xa + 0.7; x < xb - 0.3; x += JARAK_TIANG) hasil.push(x);
  return hasil;
};
export const letakGantungan = ({ xa, xb }: Pick<Ukuran, "xa" | "xb">) => {
  const hasil: number[] = [];
  for (let x = xa + 0.42; x < xb - 0.3; x += 0.34) if (Math.abs(((x - xa - 0.7) % JARAK_TIANG) - JARAK_TIANG / 2) <= JARAK_TIANG / 2 - 0.06) hasil.push(x);
  return hasil;
};
export const LEBAR_GANTUNGAN = 0.54;

export type Kursi = { x: number; y: number; hadap: number };
type Petak = [number, number, number, number];
export type Denah = {
  hw: number;
  yw: number;
  zl: number;
  xa: number;
  xb: number;
  lorong: number;
  tembus: [boolean, boolean];
  pintu: number[];
  lebarPintu: number;
  kursi: Kursi[];
  tinggiKursi: number;
  lintang: boolean;
  padat: Petak[];
  tiang: [number, number][];
  gantungan: { x: number; y: number }[];
};

const DALAM_BANGKU = 0.52;
const susun = (g: KunciGaya, jenis: JenisGerbong): Denah => {
  const p = PROFIL[g];
  const kabin = jenis === "depan" || jenis === "belakang";
  const u = ukuranRuang(p, kabin);
  const lintang = p.kursi[1];
  const kursi: Kursi[] = [];
  const padat: Petak[] = [];
  const gantungan: Denah["gantungan"] = [];
  for (const ruas of ruasBangku(p, u))
    for (const s of [-1, 1]) {
      const y = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
      if (lintang) {
        for (const x of barisLintang(ruas[0], ruas[1])) {
          for (const k of Y_LINTANG) kursi.push({ x: x + 0.17, y: s * k, hadap: 0 });
          padat.push([x - 0.2, x + 0.42, ...y(0.36, u.yw)]);
        }
        continue;
      }
      const [a, b] = tepiBangku(ruas);
      const n = jumlahDuduk(a, b);
      for (let i = 0; i < n; i++) kursi.push({ x: a + ((i + 0.5) * (b - a)) / n, y: s * (u.yw - 0.27), hadap: (-s * Math.PI) / 2 });
      padat.push([ruas[0] - 0.02, ruas[1] + 0.02, ...y(u.yw - DALAM_BANGKU, u.yw)]);
      gantungan.push(
        ...letakGantungan(u)
          .filter((x, i) => i % 2 === 0 && x > a && x < b)
          .map((x) => ({ x, y: s * (u.yw - LEBAR_GANTUNGAN) })),
      );
    }
  const balik = jenis === "belakang";
  const k = balik ? -1 : 1;
  const putar = ([x0, x1, y0, y1]: Petak): Petak => (balik ? [-x1, -x0, -y1, -y0] : [x0, x1, y0, y1]);
  return {
    hw: p.lebar / 2,
    yw: u.yw,
    zl: u.zl,
    xa: balik ? -u.xb : u.xa,
    xb: balik ? -u.xa : u.xb,
    lorong: p.lorong,
    tembus: [jenis !== "belakang", jenis !== "depan"],
    pintu: p.pintu.map((x) => k * x),
    lebarPintu: p.lebarPintu,
    kursi: kursi.map((s) => ({ x: k * s.x, y: k * s.y, hadap: s.hadap + (balik ? Math.PI : 0) })),
    tinggiKursi: lintang ? 0.465 : 0.43,
    lintang,
    padat: padat.map(putar),
    tiang: p.modern ? p.pintu.map((x): [number, number] => [k * x, 0]) : [],
    gantungan: gantungan.map((s) => ({ x: k * s.x, y: k * s.y })),
  };
};

const cache = new Map<string, Denah>();
export const denahGerbong = (g: KunciGaya, jenis: JenisGerbong) => {
  const kunci = `${g}|${jenis === "panto" ? "tengah" : jenis}`;
  let d = cache.get(kunci);
  if (!d) cache.set(kunci, (d = susun(g, jenis)));
  return d;
};
