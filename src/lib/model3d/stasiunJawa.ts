import { type Cat, type Cetak, HITAM, Rakit, type V3 } from "./rakit";
import { Bangun, type Petak } from "./lapisan";
import * as solo from "./gedungSolo";
import * as prameks from "./gedungPrameks";
import { type Dua, pelana, type Titik } from "./kitJawa";
import {
  alas,
  alasSisi,
  BAJA,
  BAJA_GELAP,
  BANGKU,
  bangku,
  cermin,
  isiPeron,
  jadi,
  KACA_BENING,
  KOLOM,
  type Muka,
  MUKA_PAPAN,
  type PapanJawa,
  PENAMPANG,
  portal,
  rentang,
  semak,
  sinyal,
  type Wilayah,
  X_LED,
  X_UJUNG,
} from "./stasiun";
import {
  bagianBelok,
  BELOK,
  BENTUK,
  GESER_BANGKU_PULAU,
  type KodeGedung,
  kunciTata,
  MULAI_WESEL,
  PAGAR_SEBERANG,
  PANJANG_WESEL,
  PULAU,
  SEPUR,
  type Sisi,
  STASIUN_JAWA,
  type StasiunJawa,
  TATA,
  type Tata,
  tataDi,
  TENGAH_PULAU,
} from "@/lib/sepur";

const NAVY = "#1f3f7a";
const PULAU_DI = [-TENGAH_PULAU, TENGAH_PULAU];
const X_NAMA_PULAU = 75;
const SETENGAH_MODUL = 6;
const TERANG = "#c9dadf";

type Kanopi = { tiang: string; seng: string };
type AtapPulau = "pelana" | "kupu" | "balon";
type AtapPeron = Kanopi & { sisi: "lengkung" | "balon" | "los" | "penuh"; pulau?: AtapPulau; busur?: boolean; ventilasi?: boolean; ujung?: string };
const ATAP: Record<KodeGedung, AtapPeron> = {
  YK: { sisi: "balon", pulau: "balon", tiang: "#e3decb", seng: "#8a9498" },
  LPN: { sisi: "los", pulau: "pelana", tiang: "#4c5862", seng: "#5d6870" },
  MGW: { sisi: "lengkung", tiang: "#8a4a35", seng: "#a3aaae" },
  BBN: { sisi: "lengkung", tiang: "#66727f", seng: "#99a2a8" },
  SWT: { sisi: "lengkung", tiang: "#5d6b77", seng: "#969ea4" },
  KT: { sisi: "los", pulau: "pelana", tiang: "#2c463c", seng: "#a3a08f" },
  CE: { sisi: "los", pulau: "pelana", tiang: "#5b6570", seng: "#8e9599" },
  DL: { sisi: "lengkung", pulau: "pelana", tiang: "#59646f", seng: "#8d9599" },
  GW: { sisi: "lengkung", tiang: "#6b7680", seng: "#989fa4" },
  PWS: { sisi: "los", pulau: "pelana", tiang: "#7a4936", seng: "#b3aea4", ventilasi: true },
  SLO: { sisi: "los", pulau: "pelana", tiang: "#3d998f", seng: "#8b9490" },
  SK: { sisi: "los", pulau: "pelana", tiang: "#dfe2e2", seng: "#75503f" },
  PL: { sisi: "lengkung", pulau: "pelana", tiang: "#2b5da8", seng: "#a1a9ae" },
  WT: { sisi: "los", pulau: "kupu", tiang: "#59636d", seng: "#8d959a" },
  WJ: { sisi: "lengkung", pulau: "kupu", tiang: "#6f8597", seng: "#9da5aa" },
  JN: { sisi: "penuh", pulau: "kupu", tiang: "#8e9aa5", seng: "#b4bbbf", ujung: "#c9d0d4" },
  KTA: { sisi: "los", pulau: "kupu", busur: true, tiang: "#3d6a55", seng: "#7e5444", ujung: "#c08a6c" },
  KWN: { sisi: "penuh", pulau: "kupu", tiang: "#56606a", seng: "#6a747b" },
  KM: { sisi: "penuh", pulau: "kupu", tiang: "#a3afb9", seng: "#aab2b6", ventilasi: true, ujung: "#b9c1c6" },
};

function lembaran({ k }: Dua, seng: string, x: number, bentuk: Titik[], bawah = "#d9dcdc") {
  for (let i = 1; i < bentuk.length; i++) {
    const [[ya, za], [yb, zb]] = [bentuk[i - 1], bentuk[i]];
    const segi = (x0: number, x1: number, dz: number): V3[] => [
      [x0, ya, za + dz],
      [x1, ya, za + dz],
      [x1, yb, zb + dz],
      [x0, yb, zb + dz],
    ];
    k.bidang(["seng", seng], segi(x - SETENGAH_MODUL, x + 4.7, 0.05));
    k.bidang(["seng", TERANG], segi(x + 4.7, x + SETENGAH_MODUL, 0.05));
    k.bidang(["seng", bawah], segi(x - SETENGAH_MODUL, x + SETENGAH_MODUL, -0.04), [0, 0, -1]);
  }
  for (const [y, z] of [bentuk[0], bentuk[bentuk.length - 1]])
    k.kotak(["cat", "#e9ebeb"], x - SETENGAH_MODUL, x + SETENGAH_MODUL, y - 0.05, y + 0.05, z - 0.16, z + 0.12);
}
const busurAtap = (c: number, l: number, z: number, t: number, n = 8) =>
  Array.from({ length: n + 1 }, (_, i): Titik => [c - l * Math.cos((i / n) * Math.PI), z + t * Math.sin((i / n) * Math.PI)]);
function kakiTiang({ k, r }: Dua, tiang: Cat, x: number, y: number, atas: number, j = 0.13) {
  k.tabung(tiang, j, x, y, 0.9, atas, j * 0.88);
  r.kotak(BAJA_GELAP, x - 0.25, x + 0.25, y - 0.25, y + 0.25, 0.9, 0.95);
  r.tabung(["cat", "#e9b824"], j + 0.012, x, y, 1.81, 1.99);
  r.tabung(HITAM, j + 0.012, x, y, 1.63, 1.81);
}

function atapSisi(d: Dua, sisi: readonly Sisi[], { tiang, seng }: Kanopi, balon: boolean, modul: number[]) {
  const { r } = d;
  const w: Cat = ["cat", tiang];
  for (const [s, g] of sisi) {
    const Y = (v: number) => s * (v + g);
    const bentuk: Titik[] = balon ? busurAtap(Y(3.6), 2.3, 5.05, 1.35) : PENAMPANG.map(([v, z]): Titik => [Y(v), z]);
    for (const x of modul) {
      lembaran(d, seng, x, bentuk);
      kakiTiang(d, w, x, Y(3.97), 5.3);
      for (const e of [x - SETENGAH_MODUL + 0.1, x])
        for (let i = 1; i < bentuk.length; i++) r.kisi(w, [e, bentuk[i - 1][0], bentuk[i - 1][1] - 0.12], [e, bentuk[i][0], bentuk[i][1] - 0.12], 0.08);
      for (const v of [2.1, 5.4]) r.kisi(w, [x, Y(3.97), 4.35], [x, Y(v), balon ? 5.5 : 5.42], 0.09);
      for (const v of [2.7, 3.97, 4.6]) r.kotak(w, x - SETENGAH_MODUL, x + SETENGAH_MODUL, Y(v) - 0.035, Y(v) + 0.035, 5.24, 5.33);
    }
  }
}
function atapPulau(d: Dua, c: number, { tiang, seng }: Kanopi, jenis: AtapPulau, modul: number[]) {
  const { r } = d;
  const w: Cat = ["cat", tiang];
  const bentuk: Record<AtapPulau, Titik[]> = {
    pelana: [
      [c - 2.1, 5.2],
      [c, 5.85],
      [c + 2.1, 5.2],
    ],
    kupu: [
      [c - 2.1, 5.75],
      [c, 5.3],
      [c + 2.1, 5.75],
    ],
    balon: busurAtap(c, 2.2, 5.05, 1.4),
  };
  const b = bentuk[jenis];
  const zTepi = jenis === "kupu" ? 5.6 : 5.12;
  for (const x of modul) {
    lembaran(d, seng, x, b);
    kakiTiang(d, w, x, c, 5.3);
    for (const e of [x - SETENGAH_MODUL + 0.1, x])
      for (let i = 1; i < b.length; i++) r.kisi(w, [e, b[i - 1][0], b[i - 1][1] - 0.1], [e, b[i][0], b[i][1] - 0.1], 0.08);
    for (const s of [-1, 1]) {
      r.kisi(w, [x, c, 4.3], [x, c + s * 1.85, zTepi], 0.09);
      r.kotak(w, x - SETENGAH_MODUL, x + SETENGAH_MODUL, c + s * 1.4 - 0.03, c + s * 1.4 + 0.03, 5.2, 5.28);
    }
    r.kotak(w, x - SETENGAH_MODUL, x + SETENGAH_MODUL, c - 0.05, c + 0.05, 5.2, 5.32);
  }
}
type Los = { a: number; b: number; z: number; naik: number; kolom: number[]; modul: number[] };
function atapLos(d: Dua, { tiang, seng, busur, ventilasi, ujung }: AtapPeron, { a, b, z, naik, kolom, modul }: Los) {
  const { k, r } = d;
  const w: Cat = ["cat", tiang];
  const c = (a + b) / 2;
  const l = (b - a) / 2 + 0.7;
  const bentuk: Titik[] = busur
    ? busurAtap(c, l, z, naik, 12)
    : [-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((u): Titik => [c + u * l, z + naik * (1 - Math.abs(u))]);
  const tinggi = (y: number) => {
    const u = Math.min(1, Math.abs(y - c) / l);
    return z + naik * (busur ? Math.sqrt(1 - u * u) : 1 - u);
  };
  for (const x of modul) {
    lembaran(d, seng, x, bentuk, "#a9acac");
    for (const y of kolom) {
      kakiTiang(d, w, x, y, z + 0.05, 0.16);
      for (const e of [-1, 1]) r.kisi(w, [x, y, z - 1.3], [x + e * 1.4, y, z - 0.12], 0.09);
      for (const t of [z - 0.62, z - 0.08]) r.kotak(w, x - SETENGAH_MODUL, x + SETENGAH_MODUL, y - 0.05, y + 0.05, t - 0.05, t + 0.05);
      for (let i = 0; i < 8; i++) {
        const u = x - SETENGAH_MODUL + i * 1.5;
        r.kisi(w, [u, y, i % 2 ? z - 0.62 : z - 0.08], [u + 1.5, y, i % 2 ? z - 0.08 : z - 0.62], 0.05);
      }
    }
    r.kotak(w, x - 0.07, x + 0.07, c - l, c + l, z - 0.05, z + 0.08);
    const n = 2 * Math.max(3, Math.round(l / 1.6));
    for (let i = 0; i < n; i++) {
      const [y0, y1] = [c - l + (2 * l * i) / n, c - l + (2 * l * (i + 1)) / n];
      r.kisi(w, [x, y0, tinggi(y0) - 0.14], [x, y1, tinggi(y1) - 0.14], 0.13);
      if (i) r.kisi(w, [x, y0, z], [x, y0, tinggi(y0) - 0.14], 0.06);
      const [p, q] = i < n / 2 ? [y0, y1] : [y1, y0];
      r.kisi(w, [x, p, z], [x, q, tinggi(q) - 0.14], 0.06);
    }
    for (const u of [0.3, 0.62, 0.9])
      for (const s of [-1, 1])
        r.kotak(w, x - SETENGAH_MODUL, x + SETENGAH_MODUL, c + s * u * l - 0.04, c + s * u * l + 0.04, tinggi(c + u * l) - 0.13, tinggi(c + u * l) - 0.03);
    for (const y of [c - l * 0.5, c + l * 0.5]) r.kotak(["nyala", "#f6fbff"], x - 0.5, x + 0.5, y - 0.09, y + 0.09, z - 0.16, z - 0.08);
  }
  const [x0, x1] = [modul[0] - SETENGAH_MODUL, modul[modul.length - 1] + SETENGAH_MODUL];
  for (const y of [a + 0.7, a + 2.55]) {
    r.kotak(w, x0, x1, y - 0.04, y + 0.04, 5.32, 5.42);
    for (const x of modul) r.kisi(w, [x, y, 5.4], [x, y, z], 0.05);
  }
  for (const y of kolom.slice(1)) {
    r.kotak(w, x0, x1, y - 0.05, y + 0.05, 5.24, 5.34);
    for (const x of [-X_LED, X_LED]) r.kotak(w, x - 0.05, x + 0.05, y - 0.8, y + 0.8, 5.34, 5.44);
  }
  if (ventilasi) {
    k.balok(["seng", seng], x0 + 3, x1 - 3, c - 1.1, c + 1.1, z + naik - 0.5, z + naik + 0.55, 12);
    pelana(d, ["seng", seng], { x0: x0 + 2.4, x1: x1 - 2.4, y0: c - 1.7, y1: c + 1.7, z0: z + naik + 0.5, z1: z + naik + 1.15, sumbu: "x" }, { lis: tiang });
  }
  if (!ujung) return;
  for (const [x, h] of [
    [x0 + 0.1, -1],
    [x1 - 0.1, 1],
  ])
    for (let i = 1; i < bentuk.length; i++) {
      const [[ya, za], [yb, zb]] = [bentuk[i - 1], bentuk[i]];
      const dinding: V3[] = [
        [x, ya, z - 0.7],
        [x, yb, z - 0.7],
        [x, yb, zb],
        [x, ya, za],
      ];
      k.bidang(["seng", ujung], dinding, [h, 0, 0]);
      k.bidang(["seng", ujung], dinding, [-h, 0, 0]);
    }
}

const GEDUNG: Record<KodeGedung, () => Dua> = {
  YK: solo.yogyakarta,
  LPN: solo.lempuyangan,
  MGW: solo.maguwo,
  BBN: solo.brambanan,
  SWT: solo.srowot,
  KT: solo.klaten,
  CE: solo.ceper,
  DL: solo.delanggu,
  GW: solo.gawok,
  PWS: solo.purwosari,
  SLO: solo.soloBalapan,
  SK: solo.soloJebres,
  PL: solo.palur,
  WT: prameks.wates,
  WJ: prameks.wojo,
  JN: prameks.jenar,
  KTA: prameks.kutoarjo,
  KWN: prameks.kutowinangun,
  KM: prameks.kebumen,
};
const stasiun = new Map<KodeGedung, Cetak>();
const setengahJadi = new Map<KodeGedung, Dua>();
const rakitGedung = (kode: KodeGedung) => {
  const { geser }: Tata = tataDi({ jawa: STASIUN_JAWA[kode] });
  const d = GEDUNG[kode]();
  for (const x of [d.k, d.r, d.i]) x.geserY(-geser);
  setengahJadi.set(kode, d);
};
export const TAHAP_STASIUN = (kode: KodeGedung) => [() => rakitGedung(kode), () => void STASIUN(kode)];
export const buangStasiun = (kode: KodeGedung) => {
  for (const { geo } of stasiun.get(kode) ?? []) geo.dispose();
  stasiun.delete(kode);
};
export const STASIUN = (kode: KodeGedung) => {
  let c = stasiun.get(kode);
  if (c) return c;
  const jawa = STASIUN_JAWA[kode]!;
  const { sisi }: Tata = tataDi({ jawa });
  const o = ATAP[kode];
  if (!setengahJadi.has(kode)) rakitGedung(kode);
  const d = setengahJadi.get(kode)!;
  setengahJadi.delete(kode);
  const penuh = o.sisi === "penuh";
  const tengah = KOLOM.filter((x) => Math.abs(x) < 48);
  const pinggir = KOLOM.filter((x) => Math.abs(x) > 48);
  if (o.sisi === "los" || penuh)
    atapLos(d, o, {
      a: -14.5,
      b: penuh ? 7.9 : -3.95,
      z: 6.75,
      naik: penuh ? 3.4 : 2.3,
      kolom: penuh ? [-13.17, ...PULAU_DI] : [-13.17, -TENGAH_PULAU],
      modul: penuh ? tengah : KOLOM,
    });
  if (o.sisi !== "los") atapSisi(d, sisi, o, o.sisi === "balon", penuh ? pinggir : KOLOM);
  if (o.pulau) for (const c of o.sisi === "los" ? [TENGAH_PULAU] : PULAU_DI) atapPulau(d, c, o, o.pulau, penuh ? pinggir : KOLOM);
  c = jadi([d.k, d.r, d.i], kunciTata(jawa), 0.28);
  stasiun.set(kode, c);
  return c;
};

const sepurDi = (sepur: 2 | 4) => (sepur === 4 ? [-SEPUR - BELOK, -SEPUR, SEPUR, SEPUR + BELOK] : [-SEPUR, SEPUR]);
function penyeberangan(r: Rakit, sepur: 2 | 4) {
  const batas = sepur === 4 ? [-14.45, PAGAR_SEBERANG] : [-7.45, 7.45];
  const alur = sepurDi(sepur).flatMap((t) => [t - 0.5335, t + 0.5335]);
  const tepi = [batas[0], ...alur.flatMap((a) => [a - 0.08, a + 0.08]), batas[1]];
  for (const e of [-1, 1]) {
    const [a, b] = e > 0 ? [84.7, 87.1] : [-87.1, -84.7];
    for (let i = 0; i < tepi.length; i += 2) {
      r.kotak(["cat", "#8c8375"], a, b, tepi[i], tepi[i + 1], 0.02, 0.055);
      for (const x of [a + 0.06, b - 0.06]) r.kotak(["cat", "#e9b824"], x - 0.06, x + 0.06, tepi[i], tepi[i + 1], 0.055, 0.06);
    }
  }
}

function pulauIsi(r: Rakit) {
  for (const c of PULAU_DI) {
    const s = Math.sign(c);
    for (const x of BANGKU) bangku(r, x, cermin(s, GESER_BANGKU_PULAU), NAVY);
    for (const x of [-21, 27])
      ["#2e8b57", "#e0a526", "#b9382c"].forEach((w, k) => {
        r.silinder(["cat", w], 0.17, 0.62, x + k * 0.42, c, 1.21, "z");
        r.silinder(HITAM, 0.18, 0.05, x + k * 0.42, c, 1.545, "z");
      });
    for (const x of [-41.4, -38.6, 38.6, 41.4, -0.6, 0.6]) r.kotak(BAJA, x - 0.02, x + 0.02, c - 0.015, c + 0.015, 4.7, 5.6);
    for (const x of [-X_LED, X_LED]) {
      r.kotak(HITAM, x - 0.065, x + 0.065, c - 1.1, c + 1.1, 4.1, 4.6);
      for (const v of [-0.7, 0.7]) r.kotak(BAJA, x - 0.02, x + 0.02, c + v - 0.02, c + v + 0.02, 4.6, 5.45);
    }
    for (const x of [-X_NAMA_PULAU, X_NAMA_PULAU]) for (const dx of [-1.5, 1.5]) r.kotak(BAJA, x + dx - 0.06, x + dx + 0.06, c - 0.03, c + 0.03, 0.9, 3.42);
    for (const x of [-68, -62, 62, 68]) {
      r.silinder(["cat", "#ddd7ca"], 0.22, 0.45, x, c, 1.125, "z", 0.3);
      semak(r, x, c, 1.36, 1);
    }
    for (const y of [c - 1.52, c + 1.52]) for (const x of rentang(-78, 78, 6)) r.kotak(["cat", "#686b70"], x - 0.04, x + 0.04, y - 0.02, y + 0.02, 0.3, 0.72);
  }
}

const UJUNG_BANDARA = 72;
function bandaraKasar() {
  const r = new Rakit();
  alas(r, alasSisi(TATA.dua.sisi));
  for (const [s, g] of TATA.dua.sisi) {
    const y = cermin(s, g);
    const penuh = (w: Cat, a: number, b: number, z0: number, z1: number) => r.kotak(w, -UJUNG_BANDARA, UJUNG_BANDARA, ...y(a, b), z0, z1);
    penuh(["cat", "#b9bcbe"], 5.25, 6.3, 0, 0.9);
    penuh(["cat", "#e9ebec"], 6.0, 6.3, 0.9, 1.9);
    penuh(["cat", "#8f959b"], 5.95, 6.35, 4.3, 6.3);
    penuh(["cat", "#d5d9dc"], 1.5, 5.95, 5.48, 5.66);
    penuh(["cat", NAVY], 1.4, 1.5, 5.38, 5.76);
    for (const x of rentang(-UJUNG_BANDARA + 6, UJUNG_BANDARA - 6, 12))
      if (Math.abs(x) <= 54) r.kotak(["cat", "#f3f5f6"], x - 0.15, x + 0.15, ...y(3.82, 4.12), 0.9, 5.48);
  }
  return r;
}
function bandaraRinci() {
  const r = new Rakit();
  for (const [s, g] of TATA.dua.sisi) {
    const y = cermin(s, g);
    r.kotak(KACA_BENING, -UJUNG_BANDARA, UJUNG_BANDARA, ...y(6.12, 6.18), 1.9, 4.3);
    for (const x of rentang(-UJUNG_BANDARA, UJUNG_BANDARA, 3)) r.kotak(["cat", "#f1f3f4"], x - 0.06, x + 0.06, ...y(6.05, 6.25), 1.9, 4.3);
    r.kotak(["cat", "#f1f3f4"], -UJUNG_BANDARA, UJUNG_BANDARA, ...y(6.08, 6.22), 3.4, 3.48);
    for (const x of rentang(-UJUNG_BANDARA + 3, UJUNG_BANDARA - 3, 6)) r.batang(BAJA, [x, s * (1.6 + g), 5.42], [x, s * (5.95 + g), 5.42], 0.09);
  }
  return r;
}

const BELANG: Petak = ["belang", "#ffffff"];
function peronDasar(jenis: "dua" | "empat") {
  const k = new Bangun();
  const r = new Bangun();
  const { sisi, pulau, peron }: Tata = TATA[jenis];
  alas(k, alasSisi(sisi));
  if (pulau)
    alas(
      k,
      [-1, 1].map((s) => {
        const y = cermin(s);
        return { bawah: y(PULAU[0] + 0.23, PULAU[1] - 0.23), atas: y(...PULAU) };
      }),
    );
  for (const [a, b] of peron)
    for (const [y, masuk, bertepi] of [
      [a, 1, jenis === "empat" ? a > -14 : a > 0],
      [b, -1, jenis === "empat" || b < 0],
    ] as const)
      if (bertepi)
        r.balok(BELANG, -X_UJUNG, X_UJUNG, Math.min(y - masuk * 0.012, y + masuk * 0.24), Math.max(y - masuk * 0.012, y + masuk * 0.24), 0.6, 0.914, 40);
  if (pulau) {
    r.balok(["polos", "#c9c4b6"], -84, 84, PAGAR_SEBERANG + 0.06, PAGAR_SEBERANG + 0.18, 0, 1.75, 12);
    for (const x of rentang(-84, 84, 2.4)) r.kotak(["cat", "#a9a497"], x - 0.09, x + 0.09, PAGAR_SEBERANG, PAGAR_SEBERANG + 0.24, 0, 1.95);
  }
  penyeberangan(r, jenis === "empat" ? 4 : 2);
  return { k, r };
}

const peron = new Map<string, Cetak>();
export const PERON_JAWA = (jenis: "dua" | "empat" | "bandara") => {
  let c = peron.get(jenis);
  if (c) return c;
  if (jenis === "bandara") {
    const rinci = bandaraRinci();
    penyeberangan(rinci, 2);
    c = jadi([bandaraKasar(), rinci, isiPeron(11, NAVY, () => 5.48, TATA.dua.sisi)], "dua");
  } else {
    const { k, r } = peronDasar(jenis);
    const isi = isiPeron(jenis === "dua" ? 5 : 7, NAVY, () => 5.36, TATA[jenis].sisi);
    if (jenis === "empat") pulauIsi(isi);
    c = jadi([k, r, isi], jenis);
  }
  peron.set(jenis, c);
  return c;
};

const gantri = new Map<number, Cetak>();
export const GANTRI_JAWA = (sepur: 2 | 4) => {
  let c = gantri.get(sepur);
  if (c) return c;
  const k = new Rakit();
  const r = new Rakit();
  for (const e of [-1, 1]) {
    portal(k, r, e * (X_UJUNG + 9.5), sepur === 4 ? 12.4 : 5.6, sepurDi(sepur));
    sinyal(r, e * (X_UJUNG + 11), -e * TENGAH_PULAU, -e, true);
    if (sepur === 2) continue;
    portal(
      k,
      r,
      e * 138,
      9.6,
      [-1, 1].flatMap((s) => [s * SEPUR, s * (SEPUR + BELOK * bagianBelok(138))]),
    );
    portal(k, r, e * 186, 5.6, [-SEPUR, SEPUR]);
  }
  if (sepur === 4) {
    const titik = [0, ...rentang(MULAI_WESEL, MULAI_WESEL + PANJANG_WESEL, 10)];
    for (const e of [-1, 1])
      for (const s of [-1, 1])
        for (const z of [5.2, 6.2])
          for (let i = 1; i < titik.length; i++) {
            const [a, b] = [titik[i - 1], titik[i]].map((x): V3 => [e * x, s * (SEPUR + BELOK * bagianBelok(x)), z]);
            k.kisi(["cat", "#2f3338"], a, b, 0.03);
          }
  }
  c = jadi([k, r], "satu", 0);
  gantri.set(sepur, c);
  return c;
};

type Papan = PapanJawa & { huruf: [x: number, y: number, z: number, l: number, t: number][]; dalam?: [z: number, l?: number]; lain?: Muka[] };
const depan = (kode: KodeGedung, maju: number) => BENTUK[kode].muka - maju;
const portalNama = (kode: KodeGedung): Muka[] => [[0, BENTUK[kode].muka - BENTUK[kode].teras + 0.79, 3.9, 2.1, 0.4, -1, "utama"]];
const PAPAN: Record<KodeGedung, Papan> = {
  YK: { gaya: "merah", teks: "JOGJAKARTA.", huruf: [[0, depan("YK", 0.12), 9.06, 3.6, 0.62]], dalam: [3.98], mdpl: 113 },
  LPN: { gaya: "merah", huruf: [[0, depan("LPN", 3.06), 4.72, 3.6, 0.52]] },
  MGW: { gaya: "kai", huruf: [[0, depan("MGW", 4.04), 3.86, 2.6, 0.5]], dalam: [3.46], mdpl: 118 },
  BBN: { gaya: "kai", huruf: [[0, depan("BBN", 1.8), 4.95, 4.2, 0.78]], dalam: [3.56] },
  SWT: { gaya: "kai", huruf: [[0, depan("SWT", 3.32), 4.4, 3.8, 0.7]], dalam: [3.46] },
  KT: { gaya: "kai", huruf: [[-11.5, depan("KT", 3.35), 3.6, 3.4, 0.62]], lain: portalNama("KT"), mdpl: 151 },
  CE: { gaya: "kai", huruf: [[-10.5, depan("CE", 3.35), 3.7, 3.4, 0.62]], lain: portalNama("CE") },
  DL: { gaya: "kai", huruf: [[0, depan("DL", 5.2), 5.25, 3.4, 0.62]], lain: portalNama("DL"), mdpl: 133 },
  GW: {
    gaya: "kai",
    huruf: [[0, depan("GW", 2.5), 3.86, 3, 0.56]],
    dalam: [3.53],
    lain: [[-BENTUK.GW.x - 0.42, -12.4, 4.6, 3, 0.56, -1, "utama", true]],
  },
  PWS: { gaya: "kai", huruf: [[0, depan("PWS", 7.65), 4.8, 4.2, 0.78]] },
  SLO: { gaya: "kai", huruf: [[0, depan("SLO", 11.5), 5.05, 4.4, 0.8]] },
  SK: { gaya: "merah", huruf: [[0, depan("SK", 3.5), 4.98, 3.8, 0.52]], dalam: [3.98] },
  PL: {
    gaya: "kai",
    huruf: [
      [-1.5, depan("PL", 0.12), 6.6, 2.8, 0.52],
      [12.5, depan("PL", 5.65), 4.95, 2.6, 0.48],
    ],
    mdpl: 96,
  },
  WT: { gaya: "merah", huruf: [[0, depan("WT", 6.08), 4.72, 4.2, 0.56]], mdpl: 18 },
  WJ: { gaya: "merah", huruf: [[0, depan("WJ", 1.62), 4.62, 2.9, 0.5]], dalam: [3.5, 2.3], mdpl: 14 },
  JN: { gaya: "merah", huruf: [[0, depan("JN", 2.85), 3.68, 2.7, 0.48]], dalam: [3.5] },
  KTA: { gaya: "kai", huruf: [[0, depan("KTA", 0.52), 5.95, 3.7, 0.68]], mdpl: 16 },
  KWN: { gaya: "kai", huruf: [[0, depan("KWN", 1.52), 4.85, 3.6, 0.66]], dalam: [3.53] },
  KM: { gaya: "merah", huruf: [[0, depan("KM", 4.64), 3.55, 3.4, 0.48]], mdpl: 21 },
};
export const papanJawa = (j: StasiunJawa): PapanJawa => (j.kode === "YIA" ? { gaya: "kai" } : PAPAN[j.kode]);
function namaGedung(kode: KodeGedung): Muka[] {
  const { huruf, dalam: [z, l] = [3.63], lain = [] } = PAPAN[kode];
  return [...huruf.map(([x, y, za, la, t]): Muka => [x, y, za, la, t, -1, "gedung"]), [0, -6.84, z, l ?? 2.9, 0.44, 1, "utama"], ...lain];
}
export function mukaJawa(j: StasiunJawa): Muka[] {
  const { sisi, geser }: Tata = TATA[kunciTata(j)];
  const jalur = (n: number) => `jalur${n}` as Wilayah;
  const tepi = sisi.flatMap(([s, g]) =>
    MUKA_PAPAN.map(([x, y, z, l, t, h, w, lintang]): Muka => [s * x, s * (y + g), z, l, t, s * h, w === "jalur1" ? jalur(s < 0 ? 1 : 2) : w, lintang]),
  );
  const pulau = j.sepur === 4 ? PULAU_DI : [];
  const tengah = pulau.flatMap((c) => [
    ...[-1, 1].flatMap((h): Muka[] => [
      ...[-40, 40].map((x): Muka => [x, c + h * 0.03, 4.36, 1.8, 0.34, h, "utama"]),
      [0, c + h * 0.03, 4.44, 0.8, 0.25, h, jalur((c < 0 ? 1 : 3) + +(h > 0))],
      ...[-X_NAMA_PULAU, X_NAMA_PULAU].map((x): Muka => [x, c + h * 0.05, 2.9, 1.7, 0.45, h, "klasik"]),
      ...[-X_LED, X_LED].map((x): Muka => [x + h * 0.07, c, 4.35, 1.05, 0.213, h, "led", true]),
    ]),
  ]);
  const nama = j.kode === "YIA" ? [] : namaGedung(j.kode).map(([x, y, ...sisa]): Muka => [x, y - geser, ...sisa]);
  return [...tepi, ...tengah, ...nama];
}
