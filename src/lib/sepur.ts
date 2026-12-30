import { skalaZoom } from "./gerbong";
import { mpp } from "./peta/konstanta";

export type GedungJawa = "tugu" | "kolonial" | "limasan" | "kampung" | "bandara";
export type StasiunJawa = { sepur: 2 | 4; gedung: GedungJawa; utara: boolean };
const stasiun = (sepur: 2 | 4, gedung: GedungJawa, utara = false): StasiunJawa => ({ sepur, gedung, utara });
export const STASIUN_JAWA: Record<string, StasiunJawa> = {
  YK: stasiun(4, "tugu"),
  LPN: stasiun(4, "kolonial"),
  MGW: stasiun(2, "kampung", true),
  BBN: stasiun(2, "kampung", true),
  SWT: stasiun(2, "kampung", true),
  KT: stasiun(4, "limasan", true),
  CE: stasiun(4, "limasan", true),
  DL: stasiun(4, "limasan", true),
  GW: stasiun(2, "kampung", true),
  PWS: stasiun(4, "limasan"),
  SLO: stasiun(4, "limasan"),
  SK: stasiun(4, "kolonial"),
  PL: stasiun(4, "limasan"),
  YIA: stasiun(2, "bandara"),
  WT: stasiun(4, "limasan"),
  WJ: stasiun(4, "kampung"),
  JN: stasiun(4, "kampung"),
  KTA: stasiun(4, "limasan", true),
  KWN: stasiun(4, "limasan"),
  KM: stasiun(4, "limasan", true),
};
export const BELOK_DI: Record<string, string[]> = { yia: ["YK"], kutoarjo: ["YK", "WT"], kebumen: ["YK", "WT"] };

export const SEPUR = 2.2;
export const BELOK = 7;
export const MULAI_WESEL = 88;
export const PANJANG_WESEL = 100;
export const bagianBelok = (jauh: number) => {
  const t = Math.min(1, Math.max(0, (Math.abs(jauh) - MULAI_WESEL) / PANJANG_WESEL));
  return 1 - t * t * (3 - 2 * t);
};

export type Sisi = readonly [arah: 1 | -1, geser: number];
type Rentang = readonly [number, number];
export type Tata = { sisi: readonly Sisi[]; pulau: boolean; geser: number; peron: readonly Rentang[]; celah: readonly Rentang[] };
export const PULAU: Rentang = [3.95, 7.45];
export const TENGAH_PULAU = 5.7;
export const GESER_BANGKU_PULAU = 1.015;
export const PAGAR_SEBERANG = 11.6;
export const TATA = {
  satu: {
    sisi: [
      [1, 0],
      [-1, 0],
    ],
    pulau: false,
    geser: 0,
    peron: [
      [-5.25, -1.75],
      [1.75, 5.25],
    ],
    celah: [[-1.95, 1.95]],
  },
  dua: {
    sisi: [
      [1, SEPUR],
      [-1, SEPUR],
    ],
    pulau: false,
    geser: SEPUR,
    peron: [
      [-7.45, -3.95],
      [3.95, 7.45],
    ],
    celah: [[-4.15, 4.15]],
  },
  empat: {
    sisi: [[-1, SEPUR + BELOK]],
    pulau: true,
    geser: SEPUR + BELOK,
    peron: [
      [-14.45, -10.95],
      [-7.45, -3.95],
      [3.95, 7.45],
    ],
    celah: [
      [-11.15, -7.25],
      [-4.15, 4.15],
      [7.25, PAGAR_SEBERANG],
    ],
  },
} satisfies Record<string, Tata>;
export type KunciTata = keyof typeof TATA;
export const KUNCI_TATA = Object.keys(TATA) as KunciTata[];
export const kunciTata = (j?: StasiunJawa): KunciTata => (j ? (j.sepur === 4 ? "empat" : "dua") : "satu");
export const tataDi = (p: { jawa?: StasiunJawa }): Tata => TATA[kunciTata(p.jawa)];

type Bentuk = { x: number; muka: number; portal: number; teras: number; tiang: [number, number, number][] };
export const BENTUK: Record<Exclude<GedungJawa, "bandara">, Bentuk> = {
  tugu: { x: 20, muka: -22.5, portal: 5, teras: 2.6, tiang: [] },
  kolonial: { x: 24, muka: -18, portal: 4.4, teras: 3.2, tiang: [[4.6, -20.9, 0.14]] },
  limasan: { x: 26, muka: -17, portal: 3.2, teras: 4.4, tiang: [[3.55, -20.1, 0.45]] },
  kampung: { x: 17, muka: -13.5, portal: 2.4, teras: 5.6, tiang: [[3.5, -18.7, 0.14]] },
};
export const bentukDi = (p: { jawa?: StasiunJawa }) => (p.jawa && p.jawa.gedung !== "bandara" ? BENTUK[p.jawa.gedung] : null);

export const antara = (z: number, t: [number, number][]) => {
  const i = Math.max(
    1,
    t.findIndex(([a]) => a >= z),
  );
  const [[a, x], [b, y]] = z >= t[t.length - 1][0] ? [t[t.length - 2], t[t.length - 1]] : [t[i - 1], t[i]];
  return x + (y - x) * Math.min(1, Math.max(0, (z - a) / (b - a)));
};

export const LINTANG = -7.7;
const ZOOM_NYATA = 15;
const perMeter = (zoom: number) => skalaZoom(zoom).lebar / mpp(zoom, LINTANG);
const PX_DATAR: [number, number][] = [
  [11, 0],
  [12.5, 5],
  [14, 8],
  [16, 9],
  [18, 10],
];
const PX_MIRING: [number, number][] = [
  [11, 0],
  [12.5, 5],
  [14, 6],
  [ZOOM_NYATA, SEPUR * perMeter(ZOOM_NYATA)],
];
export type GeserSepur = { utama: number; belok: number };
export function pxSepur(zoom: number, tiga: boolean): GeserSepur {
  const [nyata, belok] = [SEPUR * perMeter(zoom), BELOK * perMeter(zoom)];
  if (tiga) return { utama: zoom < ZOOM_NYATA ? antara(zoom, PX_MIRING) : nyata, belok };
  const utama = Math.max(nyata, antara(zoom, PX_DATAR));
  return { utama, belok: Math.max(belok, 2 * utama) };
}
