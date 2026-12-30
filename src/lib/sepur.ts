import { skalaZoom } from "./gerbong";
import { mpp } from "./peta/konstanta";

export type KodeGedung =
  "YK" | "LPN" | "MGW" | "BBN" | "SWT" | "KT" | "CE" | "DL" | "GW" | "PWS" | "SLO" | "SK" | "PL" | "WT" | "WJ" | "JN" | "KTA" | "KWN" | "KM";
export type StasiunJawa = { kode: KodeGedung | "YIA"; sepur: 2 | 4; utara: boolean };
const DUA_SEPUR = ["MGW", "BBN", "SWT", "GW", "YIA"];
const GEDUNG_UTARA = ["MGW", "BBN", "SWT", "KT", "CE", "DL", "GW", "KTA", "KM"];
const KODE: StasiunJawa["kode"][] = [
  "YK",
  "LPN",
  "MGW",
  "BBN",
  "SWT",
  "KT",
  "CE",
  "DL",
  "GW",
  "PWS",
  "SLO",
  "SK",
  "PL",
  "YIA",
  "WT",
  "WJ",
  "JN",
  "KTA",
  "KWN",
  "KM",
];
export const STASIUN_JAWA: Record<string, StasiunJawa | undefined> = Object.fromEntries(
  KODE.map((kode): [string, StasiunJawa] => [kode, { kode, sepur: DUA_SEPUR.includes(kode) ? 2 : 4, utara: GEDUNG_UTARA.includes(kode) }]),
);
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
const bentuk = (x: number, muka: number, portal: number, teras: number, ...tiang: [number, number, number][]): Bentuk => ({ x, muka, portal, teras, tiang });
export const BENTUK: Record<KodeGedung, Bentuk> = {
  YK: bentuk(20, -22.5, 5, 2.6),
  LPN: bentuk(26, -17, 3, 3),
  MGW: bentuk(13, -14.5, 2.2, 3, [3, -17.2, 0.14]),
  BBN: bentuk(16, -17.5, 2.2, 3.6, [3, -20.8, 0.14]),
  SWT: bentuk(14, -16, 2, 3),
  KT: bentuk(20, -18, 3.4, 5, [3.85, -21.7, 0.6]),
  CE: bentuk(19, -16.5, 2.6, 4.4, [3.05, -19.6, 0.6]),
  DL: bentuk(24, -17, 2.6, 4.4, [3.05, -20.1, 0.6]),
  GW: bentuk(17, -17, 2, 3),
  PWS: bentuk(34, -18, 4, 7),
  SLO: bentuk(28, -19, 5, 11, [5, -29, 0.55], [5, -22.6, 0.55]),
  SK: bentuk(30, -19, 4.6, 3.4),
  PL: bentuk(22, -19, 4, 5),
  WT: bentuk(22, -19, 5.5, 5, [5.5, -23.8, 0.45], [2, -23.8, 0.35]),
  WJ: bentuk(10.5, -14.5, 1.6, 2),
  JN: bentuk(12, -15, 1.8, 2.4, [3, -17.3, 0.14]),
  KTA: bentuk(26, -18.5, 4, 3.6),
  KWN: bentuk(20, -18, 2, 2.4),
  KM: bentuk(24, -17.5, 3.4, 5, [4.15, -21.9, 0.4]),
};
export const bentukDi = ({ jawa }: { jawa?: StasiunJawa }) => (jawa && jawa.kode !== "YIA" ? BENTUK[jawa.kode] : null);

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
