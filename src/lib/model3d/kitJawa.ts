import { type Cat, KACA, type V3 } from "./rakit";
import { Bangun, type Petak } from "./lapisan";
import { acakDari, BAJA, lampuTaman, LOGAM_PUTIH, mobil, motor, pilih, rentang, semak } from "./stasiun";
import { BENTUK, type KodeGedung } from "@/lib/sepur";
import * as THREE from "three";

export type Titik = [number, number];
export type Dua = { k: Bangun; r: Bangun; i: Bangun };

export const PUTIH: Petak = ["polos", "#f6f4ee"];
export const ABU: Cat = ["cat", "#5f6b76"];
export const ABU_MUDA: Cat = ["cat", "#8d98a3"];
export const ABU_TUA: Petak = ["polos", "#4d5660"];
export const TERAS: Petak = ["marmer", "#d9d4c8"];
export const GELAP: Cat = ["cat", "#1d2126"];
export const COKELAT: Cat = ["cat", "#7a3f24"];
export const PUTIH_CAT: Cat = ["cat", "#f7f5f0"];
export const BATU_KALI: Petak = ["batu", "#ffffff"];
export const pindah = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
export const sisi = (s: number, a: number, b: number): Titik => (s > 0 ? [a, b] : [-b, -a]);
export const keluar =
  (y: number, h: number) =>
  (a: number, b: number): Titik =>
    h > 0 ? [y + a, y + b] : [y - b, y - a];
export const tua = (hex: string, k = 0.72) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
export const lurus = (x0: number, x1: number, tiap: number, sela = 0) =>
  rentang(x0, x1, (x1 - x0) / Math.max(1, Math.round((x1 - x0) / tiap))).filter((u) => Math.abs(u) >= sela);

export type Kotak = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
type OpsiAtap = { lis?: string; tajam?: number; puncak?: boolean };
export function limas(
  { k, r }: Pick<Dua, "k" | "r">,
  warna: string,
  { x0, x1, y0, y1, z0, z1 }: Kotak,
  { lis = "#8d98a3", tajam = 1, puncak = false }: OpsiAtap = {},
) {
  const [xc, yc] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const [l, d] = [(x1 - x0) / 2, (y1 - y0) / 2];
  const melintang = d > l;
  const m = Math.min(l, d) * tajam;
  const [a, b]: V3[] = melintang
    ? [
        [xc, y0 + m, z1],
        [xc, y1 - m, z1],
      ]
    : [
        [x0 + m, yc, z1],
        [x1 - m, yc, z1],
      ];
  const pojok: V3[] = [
    [x0, y0, z0],
    [x1, y0, z0],
    [x1, y1, z0],
    [x0, y1, z0],
  ];
  const sudut = melintang ? [a, a, b, b] : [a, b, b, a];
  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4;
    const segi = [pojok[i], pojok[n], sudut[n], sudut[i]];
    k.bidang(["genteng", warna], sudut[n] === sudut[i] ? segi.slice(0, 3) : segi);
    r.batang(["cat", tua(warna)], pojok[i], sudut[i], 0.24);
  }
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.1) r.batang(["cat", tua(warna)], a, b, 0.3);
  k.kotak(["cat", lis], x0 - 0.04, x1 + 0.04, y0 - 0.04, y1 + 0.04, z0 - 0.22, z0 - 0.02);
  if (!puncak) return;
  r.silinder(["cat", "#8f8a80"], 0.2, 0.5, xc, yc, z1 + 0.2, "z", 0.12);
  r.silinder(["cat", "#8f8a80"], 0.08, 1.1, xc, yc, z1 + 0.95, "z", 0.015);
}

type Pelana = Kotak & { sumbu: "x" | "y" };
type OpsiPelana = { lis?: string; dinding?: Petak; masuk?: number; tebal?: number };
export function pelana({ k, r }: Pick<Dua, "k" | "r">, bahan: Petak, { x0, x1, y0, y1, z0, z1, sumbu }: Pelana, opsi: OpsiPelana = {}) {
  const { lis = "#8d98a3", dinding, masuk = 0.5, tebal = 0.14 } = opsi;
  const P = (a: number, b: number, z: number): V3 => (sumbu === "x" ? [a, b, z] : [b, a, z]);
  const [a0, a1, b0, b1] = sumbu === "x" ? [x0, x1, y0, y1] : [y0, y1, x0, x1];
  const bc = (b0 + b1) / 2;
  for (const b of [b0, b1]) {
    k.bidang(bahan, [P(a0, b, z0), P(a1, b, z0), P(a1, bc, z1), P(a0, bc, z1)]);
    k.bidang(["polos", lis], [P(a0, b, z0 - tebal), P(a1, b, z0 - tebal), P(a1, bc, z1 - tebal), P(a0, bc, z1 - tebal)], [0, 0, -1]);
    r.batang(["cat", lis], P(a0, b, z0 - tebal / 2), P(a1, b, z0 - tebal / 2), tebal + 0.1);
    for (const a of [a0, a1]) k.batang(["cat", lis], P(a, b, z0 - tebal), P(a, bc, z1 - tebal), 0.26);
  }
  r.batang(["cat", tua(bahan[1])], P(a0, bc, z1 + 0.04), P(a1, bc, z1 + 0.04), 0.26);
  if (!dinding) return;
  const susut = (masuk * (z1 - z0)) / ((b1 - b0) / 2);
  for (const [a, h] of [
    [a0 + masuk, -1],
    [a1 - masuk, 1],
  ])
    k.bidang(
      dinding,
      [P(a, b0 + masuk, z0 + susut * 0.2), P(a, b1 - masuk, z0 + susut * 0.2), P(a, bc, z1 - susut * 0.3)],
      sumbu === "x" ? [h, 0, 0] : [0, h, 0],
    );
}

export function emper(
  { k, r }: Pick<Dua, "k" | "r">,
  warna: string,
  [x0, x1]: Titik,
  y: number,
  z: number,
  dalam: number,
  turun: number,
  h = -1,
  lis = "#8d98a3",
) {
  const luar = y + h * dalam;
  const segi = (dz: number): V3[] => [
    [x0, luar, z - turun - dz],
    [x1, luar, z - turun - dz],
    [x1, y, z - dz],
    [x0, y, z - dz],
  ];
  k.bidang(["genteng", warna], segi(0));
  k.bidang(["polos", "#e8e3d8"], segi(0.1), [0, 0, -1]);
  r.kotak(["cat", lis], x0, x1, luar - 0.05, luar + 0.05, z - turun - 0.2, z - turun + 0.04);
}

const datar = (r: Bangun, w: Cat, x0: number, x1: number, y: number, h: number, z0: number, z1: number) =>
  h > 0 ? r.lembar(w, [x1, y, z0], [x0 - x1, 0, 0], [0, 0, z1 - z0], Infinity) : r.lembar(w, [x0, y, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], Infinity);
export const tempelan = (r: Bangun, w: Cat, x0: number, x1: number, y: number, z0: number, z1: number) => datar(r, w, x0, x1, y, -1, z0, z1);
export function bukaan(r: Bangun, x: number, y: number, z: number, h: number, l: number, t: number, kusen: Cat = COKELAT, kisi = 3) {
  const luar = keluar(y, h);
  r.kotak(kusen, x - l / 2 - 0.11, x + l / 2 + 0.11, ...luar(0, 0.09), z - 0.11, z + t + 0.11);
  datar(r, KACA, x - l / 2, x + l / 2, y + h * 0.1, h, z, z + t);
  datar(r, kusen, x - 0.05, x + 0.05, y + h * 0.14, h, z, z + t);
  for (let i = 1; i < kisi; i++) datar(r, PUTIH_CAT, x - l / 2, x + l / 2, y + h * 0.12, h, z + (t * i) / kisi - 0.025, z + (t * i) / kisi + 0.025);
  for (const s of [-1, 1]) datar(r, PUTIH_CAT, x + (s * l) / 4 - 0.02, x + (s * l) / 4 + 0.02, y + h * 0.125, h, z, z + t);
  r.kotak(["cat", "#d8d3c8"], x - l / 2 - 0.22, x + l / 2 + 0.22, ...luar(0, 0.2), z - 0.2, z - 0.1);
}
export function pintu(r: Bangun, x: number, y: number, z: number, h: number, l = 1.6, t = 2.5, kusen: Cat = COKELAT) {
  const luar = keluar(y, h);
  r.kotak(kusen, x - l / 2 - 0.13, x + l / 2 + 0.13, ...luar(0, 0.1), z, z + t + 0.5);
  datar(r, KACA, x - l / 2, x + l / 2, y + h * 0.11, h, z + t + 0.06, z + t + 0.38);
  for (const s of [-1, 1]) {
    const c = x + (s * l) / 4;
    r.kotak(["cat", tua(kusen[1], 1.25)], c - l / 4 + 0.02, c + l / 4 - 0.02, ...luar(0.09, 0.13), z, z + t);
    datar(r, KACA, c - l / 4 + 0.12, c + l / 4 - 0.12, y + h * 0.14, h, z + t * 0.48, z + t * 0.92);
    datar(r, kusen, c - l / 4 + 0.12, c + l / 4 - 0.12, y + h * 0.145, h, z + 0.2, z + t * 0.4);
  }
}
export function angin(r: Bangun, x: number, y: number, z: number, h: number, n = 3, l = 0.46, t = 0.2) {
  for (let i = 0; i < n; i++) {
    const c = x + (i - (n - 1) / 2) * (l + 0.16);
    datar(r, GELAP, c - l / 2, c + l / 2, y + h * 0.03, h, z, z + t);
  }
}
export function pintuMasuk({ r }: Dua, l: number, y: number, z: number, t: number, rangka: Cat = ABU) {
  r.kotak(GELAP, -l, l, y - 0.06, y - 0.02, z, z + t);
  r.kotak(["nyala", "#ffe9c4"], -l + 0.25, l - 0.25, y - 0.1, y - 0.06, z + t - 0.34, z + t - 0.2);
  for (const u of rentang(-l, l, l / 2)) r.kotak(rangka, u - 0.07, u + 0.07, y - 0.16, y - 0.02, z, z + t);
  r.kotak(rangka, -l, l, y - 0.16, y - 0.02, z + t - 0.1, z + t + 0.1);
  for (const u of rentang(-l + 0.6, l - 0.6, (2 * l - 1.2) / 3)) {
    r.kotak(BAJA, u - 0.12, u + 0.12, y - 1.1, y - 0.3, z, z + 0.95);
    r.kotak(["nyala", "#62d98f"], u - 0.06, u + 0.06, y - 1.12, y - 1.1, z + 0.7, z + 0.84);
  }
}

export function palem(r: Bangun, x: number, y: number, t = 4.6) {
  r.silinder(["cat", "#9b8d78"], 0.19, t, x, y, t / 2, "z", 0.12);
  r.silinder(["cat", "#7fae4c"], 0.13, 0.8, x, y, t + 0.3, "z", 0.08);
  for (let i = 0; i < 11; i++) {
    const dasar = pindah(x, y, t + 0.6).multiply(new THREE.Matrix4().makeRotationZ((i / 11) * 2 * Math.PI + 0.2 * (i % 2)));
    const naik = 0.55 - 0.35 * (i % 2);
    const w: Cat = ["cat", i % 2 ? "#4f8c34" : "#3c7429"];
    const miring = (a: number) => new THREE.Matrix4().makeRotationY(a);
    r.geo(
      w,
      new THREE.BoxGeometry(1.3, 0.42, 0.04),
      dasar
        .clone()
        .multiply(miring(-naik))
        .multiply(pindah(0.65, 0, 0)),
    );
    const ujung = dasar.clone().multiply(pindah(1.25 * Math.cos(naik), 0, 1.25 * Math.sin(naik)));
    r.geo(w, new THREE.BoxGeometry(1.35, 0.34, 0.04), ujung.multiply(miring(0.75)).multiply(pindah(0.6, 0, 0)));
  }
}
const DAUN = ["#4d7f3a", "#5f9447", "#416f31", "#6ba052"];
const CAT_MOTOR = ["#1b1d20", "#1b1d20", "#9c1f1f", "#23406e", "#d9dbdc", "#5a5f64", "#1b1d20", "#b8452a"];
const gumpal = (j: number, a: () => number) => {
  const g = new THREE.IcosahedronGeometry(j, 1);
  const p = g.getAttribute("position");
  const geser = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const kunci = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
    const k = geser.get(kunci) ?? 0.8 + 0.36 * a();
    geser.set(kunci, k);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k * 0.82);
  }
  g.computeVertexNormals();
  return g;
};
export function rindang(r: Bangun, x: number, y: number, besar: number, a: () => number) {
  r.silinder(["cat", "#6b5440"], 0.26 * besar, 3 * besar, x, y, 1.5 * besar, "z", 0.17 * besar);
  for (let i = 0; i < 9; i++) {
    const j = i ? (i < 7 ? 1.5 : 0.7) * besar : 0;
    const bentuk = gumpal((1.05 + 0.4 * a()) * besar, a);
    r.tempel(
      ["rumput", DAUN[i % 4]],
      bentuk,
      pindah(x + Math.cos(i * 2.4) * j, y + Math.sin(i * 2.4) * j, (3.3 + 1.1 * a() + (i < 7 && i ? 0 : 1.25)) * besar),
    );
  }
}
function cemara(r: Bangun, x: number, y: number, t = 5) {
  r.silinder(["cat", "#5a4634"], 0.12, 0.7, x, y, 0.35, "z");
  for (const [z, j, h] of [
    [0.5, 1.15, 0.5],
    [0.36 * t, 0.85, 0.4],
    [0.62 * t, 0.55, 0.38],
  ])
    r.geo(["cat", "#3b7440"], new THREE.ConeGeometry(j, h * t, 9).rotateX(Math.PI / 2), pindah(x, y, z + (h * t) / 2));
}
function bugenvil(r: Bangun, x: number, y: number) {
  r.silinder(["cat", "#8a867c"], 0.4, 0.45, x, y, 0.28, "z", 0.5);
  semak(r, x, y, 0.5, 1.7);
  for (const [dx, dy, dz] of [
    [0.2, -0.25, 1],
    [-0.28, -0.1, 0.9],
    [0, 0.2, 1.15],
  ])
    r.geo(["cat", "#d2568f"], new THREE.IcosahedronGeometry(0.42, 1), pindah(x + dx, y + dy, dz));
}
const KAKI: Titik[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
function menara(r: Bangun, x: number, y: number, t: number) {
  const n = 12;
  const lebar = (i: number) => 1.5 - (1.15 * i) / n;
  for (let i = 0; i < n; i++) {
    const w: Cat = ["cat", i % 2 ? "#eeeeec" : "#c8402f"];
    const [a, b, z0, z1] = [lebar(i), lebar(i + 1), (t * i) / n, (t * (i + 1)) / n];
    KAKI.forEach((p, j) => {
      const q = KAKI[(j + 1) % 4];
      const bawah: V3 = [x + p[0] * a, y + p[1] * a, z0];
      r.kisi(w, bawah, [x + p[0] * b, y + p[1] * b, z1], 0.12);
      r.kisi(w, bawah, [x + q[0] * b, y + q[1] * b, z1], 0.06);
      r.kisi(w, bawah, [x + q[0] * a, y + q[1] * a, z0], 0.06);
    });
  }
  r.silinder(["nyala", "#ff5a4a"], 0.16, 0.3, x, y, t + 0.15, "z");
}

type JenisPagar = "besi" | "hijau" | "beton" | "putih" | "emas";
const WARNA_PAGAR: Record<JenisPagar, Cat> = {
  besi: ["cat", "#3f6fa8"],
  hijau: ["cat", "#2f7d63"],
  beton: ["cat", "#8b98a3"],
  putih: PUTIH_CAT,
  emas: ["cat", "#23262a"],
};
function pagar(r: Bangun, jenis: JenisPagar, x0: number, x1: number, y: number, sela: number) {
  const w = WARNA_PAGAR[jenis];
  for (const [a, b] of [
    [x0, -sela],
    [sela, x1],
  ]) {
    r.kotak(jenis === "putih" ? PUTIH_CAT : ["cat", "#c9c5ba"], a, b, y - 0.14, y + 0.14, 0, 0.42);
    for (const u of lurus(a, b, 4.5)) {
      r.kotak(jenis === "beton" ? ["cat", "#b9bdbf"] : PUTIH_CAT, u - 0.24, u + 0.24, y - 0.24, y + 0.24, 0, 1.75);
      r.silinder(PUTIH_CAT, 0.3, 0.24, u, y, 1.86, "z", 0.06);
    }
    for (const u of lurus(a + 0.4, b - 0.4, jenis === "putih" ? 0.55 : 0.42)) {
      if (jenis === "putih" || jenis === "beton") r.kotak(w, u - 0.11, u + 0.11, y - 0.06, y + 0.06, 0.42, 1.42);
      else r.kisi(w, [u, y, 0.42], [u, y, 1.55], 0.045);
      if (jenis === "emas") r.kisi(["cat", "#d9a520"], [u, y, 1.55], [u, y, 1.74], 0.075);
    }
    if (jenis === "putih") r.kotak(PUTIH_CAT, a, b, y - 0.12, y + 0.12, 1.4, 1.56);
    else for (const z of [0.6, 1.4]) r.kotak(w, a, b, y - 0.03, y + 0.03, z, z + 0.06);
  }
}

export type Halaman = { pagar?: JenisPagar; pohon: "palem" | "rindang" | "cemara"; alas?: Petak; bunga?: boolean; menara?: number };
export function mulaiGedung(kode: KodeGedung, { pagar: jenis, pohon, alas = ["paving", "#a9a49a"], bunga, menara: tinggi }: Halaman) {
  const d: Dua = { k: new Bangun(), r: new Bangun(), i: new Bangun() };
  const { k, r, i } = d;
  const { x, muka, portal, teras } = BENTUK[kode];
  const a = acakDari([...kode].reduce((n, c) => n * 31 + c.charCodeAt(0), 7));
  const L = Math.max(x + 5, 21);
  const taman = muka - teras - 1.4;
  const depan = taman - 11.5;
  const masuk = portal + 1.6;
  k.balok(alas, -L, L, depan, -7, -0.05, 0.05, 8);
  k.balok(["marmer", "#d4d2cc"], -x, x, -7.05, -5.25, 0, 0.9, 4);
  k.balok(TERAS, -portal - 1, portal + 1, muka - teras, muka, 0, 0.3, 3);
  k.balok(["polos", "#b9b4a8"], -portal - 1.35, portal + 1.35, muka - teras - 0.35, muka, 0, 0.15, 4);
  const tanam = (u: number, y: number) => {
    if (pohon === "palem") palem(r, u, y, 4 + a());
    else if (pohon === "cemara") cemara(r, u, y, 4.4 + a());
    else rindang(k, u, y, 0.95 + 0.25 * a(), a);
  };
  for (const s of [-1, 1]) {
    const [t0, t1] = sisi(s, masuk + 0.9, L - 1);
    k.balok(["rumput", "#6f9a4a"], t0, t1, taman - 1.7, taman, 0.05, 0.26, 6);
    for (const y0 of [taman - 1.86, taman]) k.balok(["belang", "#ffffff"], t0, t1, y0, y0 + 0.16, 0.05, 0.34, 9);
    for (const u of rentang(masuk + 2, L - 2, 2.2)) {
      if (bunga && a() < 0.4) bugenvil(i, s * u, taman - 0.85);
      else semak(i, s * u, taman - 0.85, 0.24, 1 + 0.7 * a());
    }
    tanam(s * (masuk + (s < 0 ? 12 : 7)), taman - 0.85);
    tanam(s * (L - 2.6), taman - 0.85);
    rindang(k, s * (L - 1.6), depan + 1.8, 1.15, a);
    lampuTaman(r, s * (masuk + 1.3), taman - 0.85);
  }
  const bendera = -masuk - 4.2;
  r.silinder(LOGAM_PUTIH, 0.06, 8.4, bendera, taman - 0.85, 4.3, "z", 0.035);
  r.kotak(["cat", "#d3202b"], bendera + 0.04, bendera + 1.6, taman - 0.87, taman - 0.83, 7.85, 8.35);
  r.kotak(["cat", "#f7f7f5"], bendera + 0.04, bendera + 1.6, taman - 0.87, taman - 0.83, 7.35, 7.85);
  const parkir = taman - 4.2;
  for (const u of rentang(masuk + 2.4, L - 3, 0.86)) motor(i, u, parkir, Math.PI / 2 + (a() - 0.5) * 0.16, pilih(CAT_MOTOR, a));
  const cat = ["#e8e8e6", "#7b1f1a", "#2b2f34", "#c9ced3", "#1f3f73"];
  for (const u of rentang(-L + 4, -masuk - 2, 5.4)) if (a() < 0.8) mobil(k, u, parkir - 0.4, a() < 0.5 ? 0 : Math.PI, pilih(cat, a));
  for (const u of rentang(-L + 1.3, -masuk - 0.6, 5.4)) i.lembar(PUTIH_CAT, [u - 0.06, parkir - 1.9, 0.06], [0.12, 0, 0], [0, 3, 0], Infinity);
  if (jenis) pagar(r, jenis, -L, L, depan + 0.3, 3.6);
  if (tinggi) menara(r, -L + 2.4, -9.5, tinggi);
  return { ...d, d, x, muka, p: portal, teras };
}

export const papanPeron = ({ r }: Dua, z = 3.15, l = 3) => {
  r.kotak(GELAP, -1.5, 1.5, -7, -6.93, 0.9, 3.05);
  r.kotak(["nyala", "#ffe9c4"], -1.2, 1.2, -6.95, -6.92, 2.75, 2.92);
  r.kotak(PUTIH_CAT, -l, l, -6.95, -6.86, z, z + 0.97);
};
export function samping(r: Bangun, x: number, muka: number, z: number, t = 1.4, kusen: Cat = COKELAT) {
  for (const s of [-1, 1])
    for (const y of rentang(muka + 2, -8.6, 2.9)) {
      r.kotak(kusen, ...sisi(s, x, x + 0.1), y - 0.86, y + 0.86, z - 0.1, z + t + 0.1);
      r.kotak(KACA, ...sisi(s, x + 0.08, x + 0.11), y - 0.75, y + 0.75, z, z + t);
      r.kotak(kusen, ...sisi(s, x + 0.1, x + 0.14), y - 0.05, y + 0.05, z, z + t);
      for (const k of [0.33, 0.67]) r.kotak(PUTIH_CAT, ...sisi(s, x + 0.1, x + 0.13), y - 0.75, y + 0.75, z + t * k - 0.025, z + t * k + 0.025);
    }
}

type Belakang = { tiap?: number; kusen?: Cat; tinggi?: number };
export function sisiPeron({ r }: Dua, x: number, { tiap = 3.6, kusen = COKELAT, tinggi = 1.5 }: Belakang = {}) {
  lurus(-x + 1.8, x - 1.8, tiap, 2.6).forEach((u, i) => (i % 2 ? bukaan(r, u, -7, 1.75, 1, 1.6, tinggi, kusen) : pintu(r, u, -7, 0.9, 1, 1.6, 2.35, kusen)));
}
