import { type Cat, type Cetak, HITAM, KACA, Rakit, type V3 } from "./rakit";
import {
  acakDari,
  alas,
  alasSisi,
  BAJA,
  BAJA_GELAP,
  BAJU,
  BANGKU,
  bangku,
  cermin,
  diDinding,
  isiPeron,
  jadi,
  jendela,
  KACA_BENING,
  KOLOM,
  lampuTaman,
  LOGAM_PUTIH,
  mobil,
  motor,
  type Muka,
  MUKA_PAPAN,
  peronKasar,
  pilih,
  pohonHalaman,
  poligon,
  portal,
  rangkaKlasik,
  rentang,
  semak,
  sinyal,
  tarik,
  type Wilayah,
  X_ATAP,
  X_LED,
  X_UJUNG,
} from "./stasiun";
import {
  bagianBelok,
  BELOK,
  BENTUK,
  type GedungJawa,
  GESER_BANGKU_PULAU,
  kunciTata,
  MULAI_WESEL,
  PAGAR_SEBERANG,
  PANJANG_WESEL,
  PULAU,
  SEPUR,
  type StasiunJawa,
  TATA,
  TENGAH_PULAU,
} from "@/lib/sepur";
import * as THREE from "three";

const NAVY = "#1f3f7a";
const TEMBOK: Cat = ["cat", "#f4f2ec"];
const KOLOM_ABU: Cat = ["cat", "#5f6b76"];
const LIS_ABU: Cat = ["cat", "#7d8791"];
const BATU: Cat = ["cat", "#565b60"];
const GENTENG: Cat = ["cat", "#9a4632"];
const GENTENG_TUA: Cat = ["cat", "#7a3425"];
const GELAP: Cat = ["cat", "#23272c"];
const KAYU: Cat = ["cat", "#6a4630"];
const LANTAI_TERAS: Cat = ["cat", "#cbc5b8"];
const PULAU_DI = [-TENGAH_PULAU, TENGAH_PULAU];
const X_NAMA_PULAU = 75;
type Titik = [number, number];

const rata = (r: Rakit, w: Cat, ...segi: V3[][]) => {
  const pos = segi.flatMap((t) => t.slice(2).flatMap((c, i) => [...t[0], ...t[i + 1], ...c]));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  r.geo(w, g, new THREE.Matrix4());
};

type Atap = { x: number; y0: number; y1: number; z0: number; z1: number };
function limasan(kasar: Rakit, rinci: Rakit, { x, y0, y1, z0, z1 }: Atap) {
  const yc = (y0 + y1) / 2;
  const miring = Math.min(x, (y1 - y0) / 2);
  const p = x - miring;
  rata(
    kasar,
    GENTENG,
    [
      [-x, y0, z0],
      [x, y0, z0],
      [p, yc, z1],
      [-p, yc, z1],
    ],
    [
      [x, y1, z0],
      [-x, y1, z0],
      [-p, yc, z1],
      [p, yc, z1],
    ],
    [
      [-x, y1, z0],
      [-x, y0, z0],
      [-p, yc, z1],
    ],
    [
      [x, y0, z0],
      [x, y1, z0],
      [p, yc, z1],
    ],
  );
  kasar.kotak(["cat", "#dcd6c8"], -x + 0.04, x - 0.04, y0 + 0.04, y1 - 0.04, z0 - 0.12, z0);
  for (const u of rentang(-x + 0.45, x - 0.45, 0.9)) {
    const f = Math.min(1, (x - Math.abs(u)) / miring);
    for (const y of [y0, y1]) rinci.batang(GENTENG_TUA, [u, y, z0 + 0.03], [u, y + (yc - y) * f, z0 + (z1 - z0) * f + 0.03], 0.08);
  }
  if (p > 0.2) rinci.kotak(GENTENG_TUA, -p, p, yc - 0.17, yc + 0.17, z1 - 0.08, z1 + 0.16);
  for (const s of [-1, 1]) for (const y of [y0, y1]) rinci.batang(GENTENG_TUA, [s * x, y, z0 + 0.05], [s * p, yc, z1 + 0.05], 0.22);
}

const keluar =
  (y: number, h: number) =>
  (a: number, b: number): Titik =>
    h > 0 ? [y + a, y + b] : [y - b, y - a];
function jendelaKotak(r: Rakit, x: number, y: number, z: number, h: number, l: number, t: number, bingkai: Cat = KOLOM_ABU) {
  const luar = keluar(y, h);
  r.kotak(bingkai, x - l / 2 - 0.1, x + l / 2 + 0.1, ...luar(0, 0.06), z - 0.1, z + t + 0.1);
  r.kotak(KACA, x - l / 2, x + l / 2, ...luar(0.05, 0.08), z, z + t);
  r.kotak(bingkai, x - 0.03, x + 0.03, ...luar(0.07, 0.11), z, z + t);
  r.kotak(bingkai, x - l / 2, x + l / 2, ...luar(0.07, 0.11), z + t * 0.68, z + t * 0.68 + 0.06);
}
function pintuKayu(r: Rakit, x: number, y: number, z: number, h: number, l: number) {
  const luar = keluar(y, h);
  r.kotak(KOLOM_ABU, x - l / 2 - 0.12, x + l / 2 + 0.12, ...luar(0, 0.06), z, z + 2.62);
  r.kotak(KAYU, x - l / 2, x + l / 2, ...luar(0.05, 0.09), z, z + 2.5);
  r.kotak(GELAP, x - 0.02, x + 0.02, ...luar(0.08, 0.1), z, z + 2.5);
}

function halaman(kasar: Rakit, rinci: Rakit, x: number, muka: number, jalanMasuk: number, benih: number) {
  const acak = acakDari(benih);
  const depan = muka - 13;
  kasar.kotak(["cat", "#aeaaa0"], -x - 6, x + 6, depan, muka + 0.5, 0, 0.06);
  for (const u of rentang(-x - 4, x + 4, 4)) rinci.kotak(["cat", "#9b968b"], u - 0.04, u + 0.04, depan, muka, 0.06, 0.07);
  for (const y of rentang(depan + 1.5, muka - 1, 2.5)) rinci.kotak(["cat", "#9b968b"], -x - 6, x + 6, y - 0.04, y + 0.04, 0.06, 0.07);
  for (const s of [-1, 1]) {
    for (let k = 0; jalanMasuk + 2 + k < x + 4; k++) {
      const u = s * (jalanMasuk + 2.5 + k);
      rinci.kotak(["cat", k % 2 ? "#f1f1ee" : "#1c1d1f"], u - 0.5, u + 0.5, muka - 6.9, muka - 6.65, 0.06, 0.28);
    }
    lampuTaman(rinci, s * (jalanMasuk + 3), muka - 6.2);
    lampuTaman(rinci, s * (x + 2), muka - 6.2);
    pohonHalaman(rinci, s * (x + 3.6), muka - 3.5);
    for (let k = 0; k < 4; k++) semak(rinci, s * (jalanMasuk + 5 + k * 2.1), muka - 5.6, 0.06, 1.3);
  }
  const bendera = -jalanMasuk - 4.4;
  rinci.silinder(LOGAM_PUTIH, 0.06, 8, bendera, muka - 7.6, 4, "z", 0.035);
  rinci.kotak(["cat", "#d3202b"], bendera + 0.04, bendera + 1.4, muka - 7.62, muka - 7.58, 7.4, 7.85);
  rinci.kotak(["cat", "#f7f7f5"], bendera + 0.04, bendera + 1.4, muka - 7.62, muka - 7.58, 6.95, 7.4);
  for (let i = 0; i < 10; i++) motor(rinci, jalanMasuk + 4.5 + i * 0.86, muka - 8.4, Math.PI / 2 + (acak() - 0.5) * 0.14, pilih(BAJU, acak));
  ["#e8e8e6", "#7b1f1a", "#2b2f34", "#c9ced3"].forEach((w, i) => mobil(rinci, -x + 1 + i * 5.6, muka - 10.8, acak() < 0.5 ? 0 : Math.PI, w));
}

const sambungan = (r: Rakit, x: number) => r.kotak(["cat", "#c9cbcc"], -x, x, -7.05, -5.25, 0, 0.9);

function rumahJawa(jenis: "limasan" | "kampung"): Cetak {
  const besar = jenis === "limasan";
  const { x, muka, portal: p } = BENTUK[jenis];
  const [dinding, tinggi, benih] = besar ? [4.7, 3.7, 4242] : [3.9, 2.7, 777];
  const [kasar, rinci] = [new Rakit(), new Rakit()];
  halaman(kasar, rinci, x, muka, p + 1.5, benih);
  sambungan(kasar, x);
  kasar.kotak(LANTAI_TERAS, -x - 0.4, x + 0.4, muka - 3, -7, 0, 0.3);
  kasar.kotak(TEMBOK, -x, x, muka, -7, 0.3, dinding, 1.2);
  kasar.kotak(BATU, -x - 0.05, x + 0.05, muka - 0.05, -6.95, 0.3, 1.25);
  kasar.kotak(LIS_ABU, -x - 0.07, x + 0.07, muka - 0.07, -6.93, dinding - 0.35, dinding - 0.12);
  limasan(kasar, rinci, { x: x + 1.3, y0: muka - (besar ? 1.5 : 3), y1: -5.95, z0: dinding, z1: dinding + tinggi });

  const tiangTeras = rentang(-x + 0.6, x - 0.6, (2 * x - 1.2) / (besar ? 12 : 8)).filter((u) => Math.abs(u) > p + 0.9);
  if (besar)
    for (const s of [-1, 1]) {
      const [a, b] = s > 0 ? [p + 0.8, x + 0.8] : [-x - 0.8, -p - 0.8];
      kasar.prisma(GENTENG, a, b, [
        [muka - 3.2, 2.95],
        [muka, 3.62],
        [muka, 3.76],
        [muka - 3.2, 3.09],
      ]);
      for (const u of rentang(a + 0.3, b - 0.3, 0.9)) rinci.batang(GENTENG_TUA, [u, muka - 3.2, 3.13], [u, muka, 3.8], 0.08);
      kasar.kotak(LIS_ABU, a, b, muka - 3.26, muka - 3.16, 2.86, 3.12);
    }
  for (const u of tiangTeras) kasar.kotak(KOLOM_ABU, u - 0.17, u + 0.17, muka - 2.85, muka - 2.51, 0.3, besar ? 3 : dinding - 0.1);

  if (besar) {
    for (const s of [-1, 1]) kasar.kotak(KOLOM_ABU, ...((s > 0 ? [p, p + 0.7] : [-p - 0.7, -p]) as Titik), muka - 3.6, muka - 2.6, 0, 4.5);
    kasar.kotak(TEMBOK, -p, p, muka - 3.56, muka - 3.2, 3, 4.5);
    kasar.kotak(LANTAI_TERAS, -p - 1, p + 1, muka - 4.4, muka, 0, 0.3);
    limasan(kasar, rinci, { x: p + 2, y0: muka - 5, y1: muka + 4.2, z0: 4.5, z1: 8.7 });
    rinci.silinder(LIS_ABU, 0.12, 1.3, 0, muka - 0.4, 9.2, "z", 0.02);
  } else {
    kasar.kotak(LIS_ABU, -p - 1.6, p + 1.6, muka - 5.6, muka - 2.6, 3.1, 3.26);
    kasar.kotak(TEMBOK, -2.7, 2.7, muka - 5.66, muka - 5.58, 3.26, 4.22);
    for (const s of [-1, 1]) kasar.silinder(LIS_ABU, 0.1, 3, s * 3.5, muka - 5.2, 1.6, "z");
    kasar.kotak(["cat", "#a5534a"], -p - 1.2, p + 1.2, muka - 5.6, muka, 0, 0.3);
  }
  rinci.kotak(GELAP, -p + 0.3, p - 0.3, muka - 0.1, muka - 0.04, 0.3, 2.9);
  rinci.kotak(["nyala", "#ffe6b8"], -p + 0.6, p - 0.6, muka - 0.14, muka - 0.1, 2.5, 2.75);
  for (const u of [-1.3, 0, 1.3]) rinci.kotak(BAJA, u - 0.05, u + 0.05, muka - 0.5, muka - 0.4, 0.3, 1.35);

  const bukaan = rentang(-x + 2.6, x - 2.6, (2 * x - 5.2) / (besar ? 12 : 8)).filter((u) => Math.abs(u) > p + 1.2);
  bukaan.forEach((u, i) => {
    if (i % 3 === 1) pintuKayu(rinci, u, muka, 0.3, -1, 1.5);
    else jendelaKotak(rinci, u, muka, 1.45, -1, 1.7, 1.35);
    if (i % 3 === 0) pintuKayu(rinci, u, -7, 0.9, 1, 1.5);
    else jendelaKotak(rinci, u, -7, 1.75, 1, 1.7, 1.25);
    if (besar)
      for (const h of [-1, 1])
        for (const dx of [-0.6, 0, 0.6]) rinci.kotak(GELAP, u + dx - 0.22, u + dx + 0.22, ...keluar(h > 0 ? -7 : muka, h)(0, 0.03), 3.95, 4.15);
  });
  rinci.kotak(GELAP, -1.5, 1.5, -7, -6.93, 0.9, 3.1);
  rinci.kotak(TEMBOK, -3, 3, -6.95, -6.86, 3.15, 4.12);
  for (const s of [-1, 1])
    for (const y of [muka + 2.4, muka + 5.2].filter((v) => v < -8)) {
      const [a, b] = s > 0 ? [x, x + 0.08] : [-x - 0.08, -x];
      rinci.kotak(KOLOM_ABU, a, b, y - 0.8, y + 0.8, 1.6, 3.1);
      rinci.kotak(KACA, s > 0 ? a : a - 0.03, s > 0 ? b + 0.03 : b, y - 0.68, y + 0.68, 1.72, 2.98);
    }
  return jadi([kasar, rinci]);
}

const LENGKUNG_ATAP = 14;
function gedungTugu(): Cetak {
  const { x, muka, portal: p } = BENTUK.tugu;
  const [kasar, rinci] = [new Rakit(), new Rakit()];
  const [sayap, tengah] = [8.4, 7.6];
  const wajah = muka + 0.5;
  halaman(kasar, rinci, x, muka, p + 2, 4242);
  sambungan(kasar, x);
  kasar.kotak(LANTAI_TERAS, -p - 1.6, p + 1.6, muka - 2.6, muka, 0, 0.3);
  kasar.kotak(TEMBOK, -x, x, wajah, wajah + 1.6, 0, sayap, 1.2);
  kasar.kotak(TEMBOK, -x + 1.4, x - 1.4, wajah + 1.6, -7, 0, 6.4, 1.2);
  kasar.geo(
    TEMBOK,
    tarik(
      poligon([
        [-tengah, 0],
        [tengah, 0],
        [tengah, 11.4],
        [3.2, 12.4],
        [-3.2, 12.4],
        [-tengah, 11.4],
      ]),
      2.1,
    ),
    diDinding(0, muka + 2.1, 0, -1),
  );
  for (const s of [-1, 1]) kasar.kotak(TEMBOK, ...((s > 0 ? [tengah, tengah + 1.7] : [-tengah - 1.7, -tengah]) as Titik), muka - 0.35, wajah + 1.6, 0, 9.8);
  kasar.kotak(["cat", "#e6e2d8"], -x - 0.12, x + 0.12, wajah - 0.12, wajah + 1.7, sayap, sayap + 0.24);

  const busur = Array.from({ length: LENGKUNG_ATAP + 1 }, (_, i): Titik => {
    const t = (i / LENGKUNG_ATAP) * Math.PI;
    return [17.6 * Math.cos(t), 5.6 * Math.sin(t)];
  });
  kasar.geo(["cat", "#5d6a63"], tarik(poligon(busur), 13.6), diDinding(0, -6.9, 6.3, -1));
  kasar.kotak(["cat", "#48544e"], -3.4, 3.4, -20.2, -7.2, 11.6, 12.9);
  for (const y of rentang(-20.3, -7.1, 1.65))
    for (let i = 1; i < busur.length; i++) {
      const [[a, za], [b, zb]] = [busur[i - 1], busur[i]];
      rinci.batang(["cat", "#46524c"], [a, y, 6.36 + za], [b, y, 6.36 + zb], 0.14);
    }

  for (let i = 0; i < 6; i++) {
    const u = -3.75 + i * 1.5;
    rinci.kotak(["cat", "#c9c4b6"], u - 0.52, u + 0.52, muka - 0.05, muka, 5.0, 8.3);
    rinci.kotak(KACA, u - 0.4, u + 0.4, muka - 0.08, muka - 0.04, 5.1, 8.2);
  }
  for (const s of [-1, 1]) {
    for (const k of [0, 1, 2]) {
      const u = s * (11.6 + k * 2.5);
      rinci.kotak(["cat", "#cdc8ba"], u - 0.75, u + 0.75, wajah - 0.05, wajah, 4.3, 7.4);
      for (let a = 0; a < 3; a++)
        for (let b = 0; b < 7; b++) rinci.kotak(GELAP, u - 0.55 + a * 0.4, u - 0.25 + a * 0.4, wajah - 0.07, wajah - 0.04, 4.45 + b * 0.42, 4.72 + b * 0.42);
      jendelaKotak(rinci, u, wajah, 1.1, -1, 1.2, 2.2);
    }
    const sudut: V3[] = [
      [s * tengah, muka - 0.38, 0.4],
      [s * tengah, muka - 0.38, 11.4],
      [s * 3.2, muka - 0.02, 12.42],
    ];
    rinci.batang(["nyala", "#ffb347"], sudut[0], [s * tengah, muka - 0.38, 9.8], 0.07);
    rinci.batang(["nyala", "#ffb347"], [s * tengah, muka - 0.02, 11.42], sudut[2], 0.07);
    rinci.kotak(["nyala", "#ffb347"], ...((s > 0 ? [tengah + 1.7, x] : [-x, -tengah - 1.7]) as Titik), wajah - 0.16, wajah - 0.1, sayap + 0.02, sayap + 0.1);
  }
  rinci.kotak(["nyala", "#ffb347"], -3.2, 3.2, muka - 0.06, muka, 12.38, 12.46);
  kasar.kotak(["cat", "#e6e2d8"], -p - 0.8, p + 0.8, muka - 2.6, muka, 3.9, 4.25);
  rinci.kotak(GELAP, -p, p, muka - 0.08, muka - 0.03, 0.3, 3.8);
  rinci.kotak(["nyala", "#d8e04a"], -2.6, 2.6, muka - 2.66, muka - 2.6, 3.95, 4.2);
  for (const u of [-3, -1.5, 1.5, 3]) rinci.kotak(TEMBOK, u - 0.12, u + 0.12, muka - 0.2, muka - 0.03, 0.3, 3.8);
  rinci.silinder(["cat", "#d8d3c6"], 1.02, 0.1, 0, muka - 0.04, 10.95, "y");
  rinci.silinder(["nyala", "#fbf6e2"], 0.86, 0.1, 0, muka - 0.08, 10.95, "y");
  rinci.kotak(HITAM, -0.035, 0.035, muka - 0.17, muka - 0.13, 10.95, 11.62);
  rinci.kotak(HITAM, 0, 0.46, muka - 0.17, muka - 0.13, 10.91, 10.99);

  for (const u of rentang(-15, 15, 3.75)) if (Math.abs(u) > 3) pintuKayu(rinci, u, -7, 0.9, 1, 1.6);
  rinci.kotak(GELAP, -1.8, 1.8, -7, -6.93, 0.9, 3.5);
  rinci.kotak(TEMBOK, -3.2, 3.2, -6.95, -6.86, 3.6, 4.8);
  return jadi([kasar, rinci]);
}

function gedungKolonial(): Cetak {
  const { x, muka, portal: p } = BENTUK.kolonial;
  const [kasar, rinci] = [new Rakit(), new Rakit()];
  const wajah = muka + 1;
  const badan = p + 2.4;
  halaman(kasar, rinci, x, muka, p + 1.5, 1884);
  sambungan(kasar, x);
  kasar.kotak(LANTAI_TERAS, -badan, badan, muka - 3.2, muka, 0, 0.3);
  kasar.kotak(TEMBOK, -x, x, wajah, -7, 0, 5.6, 1.2);
  kasar.kotak(["cat", "#e3ded2"], -x - 0.25, x + 0.25, wajah - 0.25, -6.85, 5.2, 5.45);
  kasar.kotak(TEMBOK, -badan, badan, muka, -8.5, 0, 7.4, 1.2);
  kasar.kotak(["cat", "#e3ded2"], -badan - 0.3, badan + 0.3, muka - 0.3, -8.4, 7.1, 7.4);
  kasar.geo(
    TEMBOK,
    tarik(
      poligon([
        [-badan - 0.3, 0],
        [badan + 0.3, 0],
        [0, 2.1],
      ]),
      9.8,
    ),
    diDinding(0, muka + 9.5, 7.4, -1),
  );
  limasan(kasar, rinci, { x: x - 0.6, y0: wajah + 0.5, y1: -7.4, z0: 5.55, z1: 7.3 });
  for (const s of [-1, 1]) {
    kasar.kotak(TEMBOK, ...((s > 0 ? [x - 3.4, x + 0.4] : [-x - 0.4, -x + 3.4]) as Titik), wajah - 0.4, -6.95, 0, 6.3, 1.2);
    kasar.kotak(["cat", "#e3ded2"], ...((s > 0 ? [x - 3.6, x + 0.6] : [-x - 0.6, -x + 3.6]) as Titik), wajah - 0.6, -6.85, 6.0, 6.25);
    kasar.silinder(BAJA_GELAP, 0.1, 3.4, s * 4.6, muka - 2.9, 2, "z");
    for (const u of [9, 12, 15, 18]) jendela(rinci, s * u, wajah, 0.6, -1, 1.7, 3.6);
    jendela(rinci, s * (x - 1.5), wajah - 0.4, 0.6, -1, 1.9, 3.8);
    jendela(rinci, s * 5.4, muka, 0.6, -1, 1.5, 3.4);
    for (const u of [5, 9, 13, 17, 21]) {
      if (u % 8 === 5) pintuKayu(rinci, s * u, -7, 0.9, 1, 1.7);
      else jendelaKotak(rinci, s * u, -7, 1.7, 1, 1.8, 2, ["cat", "#d9d4c8"]);
    }
    for (const u of [2.1, 6.3]) rinci.kotak(["cat", "#e9e5db"], s * u - 0.22, s * u + 0.22, muka - 0.12, muka, 0.3, 7.1);
  }
  rinci.kotak(GELAP, -1.8, 1.8, muka - 0.06, muka - 0.02, 0.3, 3.4);
  rinci.geo(KACA, new THREE.CircleGeometry(0.62, 20), diDinding(0, muka - 0.33, 8.2, -1));
  kasar.kotak(LIS_ABU, -p - 0.6, p + 0.6, muka - 3.2, muka, 3.7, 3.84);
  for (const u of [-3.6, 0, 3.6]) rinci.batang(BAJA, [u, muka - 3, 3.84], [u, muka, 5.1], 0.05);
  rinci.kotak(GELAP, -1.6, 1.6, -7, -6.93, 0.9, 3.4);
  rinci.kotak(TEMBOK, -3.2, 3.2, -6.95, -6.86, 3.6, 4.8);
  return jadi([kasar, rinci]);
}

const gedung = new Map<string, Cetak>();
export const GEDUNG_JAWA = (jenis: Exclude<GedungJawa, "bandara">) => {
  let c = gedung.get(jenis);
  if (!c) {
    c = jenis === "tugu" ? gedungTugu() : jenis === "kolonial" ? gedungKolonial() : rumahJawa(jenis);
    gedung.set(jenis, c);
  }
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

function pulauKasar(r: Rakit) {
  alas(
    r,
    [-1, 1].map((s) => {
      const y = cermin(s);
      return { bawah: y(PULAU[0] + 0.23, PULAU[1] - 0.23), atas: y(...PULAU) };
    }),
  );
  for (const c of PULAU_DI) {
    for (const [a, za, b, zb] of [
      [-2, 5.15, 0, 5.67],
      [0, 5.67, 2, 5.15],
    ])
      r.prisma(["cat", "#dfe3e6"], -X_ATAP, X_ATAP, [
        [c + a, za],
        [c + b, zb],
        [c + b, zb + 0.09],
        [c + a, za + 0.09],
      ]);
    for (const s of [-1, 1]) r.kotak(["cat", NAVY], -X_ATAP - 0.06, X_ATAP + 0.06, ...cermin(s)(1.98 + s * c, 2.06 + s * c), 5.06, 5.34);
    for (const x of KOLOM) r.silinder(BAJA, 0.13, 4.7, x, c, 3.25, "z", 0.11);
  }
}

function pulauRinci(r: Rakit) {
  for (const c of PULAU_DI) {
    for (const x of KOLOM) {
      r.kotak(BAJA_GELAP, x - 0.24, x + 0.24, c - 0.24, c + 0.24, 0.9, 0.95);
      r.silinder(["cat", NAVY], 0.148, 0.55, x, c, 1.75, "z");
      for (const s of [-1, 1]) r.batang(BAJA, [x, c, 4.25], [x, c + s * 1.75, 5.14], 0.09);
    }
    for (const x of rentang(-54, 54, 6)) for (const s of [-1, 1]) r.batang(["baja", "#a7adb3"], [x, c, 5.58], [x, c + s * 1.95, 5.07], 0.08);
    for (const v of [-1.9, -0.95, 0.95, 1.9])
      r.kotak(["baja", "#a7adb3"], -X_ATAP + 0.2, X_ATAP - 0.2, c + v - 0.035, c + v + 0.035, 5.6 - 0.26 * Math.abs(v), 5.68 - 0.26 * Math.abs(v));
  }
  r.kotak(["cat", "#bcb7ab"], -84, 84, PAGAR_SEBERANG + 0.06, PAGAR_SEBERANG + 0.18, 0, 1.75);
  for (const x of rentang(-84, 84, 2.4)) r.kotak(["cat", "#9d988c"], x - 0.09, x + 0.09, PAGAR_SEBERANG, PAGAR_SEBERANG + 0.24, 0, 1.95);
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

const peron = new Map<string, Cetak>();
export const PERON_JAWA = (jenis: "dua" | "empat" | "bandara") => {
  let c = peron.get(jenis);
  if (c) return c;
  if (jenis === "bandara") {
    const rinci = bandaraRinci();
    penyeberangan(rinci, 2);
    c = jadi([bandaraKasar(), rinci, isiPeron(11, NAVY, () => 5.48, TATA.dua.sisi)], "dua");
  } else {
    const { sisi } = TATA[jenis];
    const kasar = peronKasar(NAVY, sisi);
    const rinci = rangkaKlasik(NAVY, sisi);
    const isi = isiPeron(jenis === "dua" ? 5 : 7, NAVY, () => 5.42, sisi);
    if (jenis === "empat") {
      pulauKasar(kasar);
      pulauRinci(rinci);
      pulauIsi(isi);
    }
    penyeberangan(rinci, jenis === "empat" ? 4 : 2);
    c = jadi([kasar, rinci, isi], jenis);
  }
  peron.set(jenis, c);
  return c;
};

const gantri = new Map<number, Cetak>();
export const GANTRI_JAWA = (sepur: 2 | 4) => {
  let c = gantri.get(sepur);
  if (c) return c;
  const r = new Rakit();
  for (const e of [-1, 1]) {
    portal(r, e * (X_UJUNG + 9.5), sepur === 4 ? 12.4 : 5.6, sepurDi(sepur));
    sinyal(r, e * (X_UJUNG + 11), -e * TENGAH_PULAU, -e, true);
    if (sepur === 2) continue;
    portal(
      r,
      e * 138,
      9.6,
      [-1, 1].flatMap((s) => [s * SEPUR, s * (SEPUR + BELOK * bagianBelok(138))]),
    );
    portal(r, e * 186, 5.6, [-SEPUR, SEPUR]);
  }
  if (sepur === 4) {
    const titik = [0, ...rentang(MULAI_WESEL, MULAI_WESEL + PANJANG_WESEL, 10)];
    for (const e of [-1, 1])
      for (const s of [-1, 1])
        for (const z of [5.2, 6.2])
          for (let i = 1; i < titik.length; i++) {
            const [a, b] = [titik[i - 1], titik[i]].map((x): V3 => [e * x, s * (SEPUR + BELOK * bagianBelok(x)), z]);
            r.batang(["cat", "#2f3338"], a, b, 0.03);
          }
  }
  c = jadi([r], "satu", false);
  gantri.set(sepur, c);
  return c;
};

const NAMA_GEDUNG: Record<Exclude<GedungJawa, "bandara">, Muka[]> = {
  tugu: [
    [0, BENTUK.tugu.muka - 0.1, 9.3, 4.4, 0.74, -1, "gedung"],
    [0, -6.83, 4.2, 3, 0.54, 1, "gedung"],
  ],
  kolonial: [
    [0, BENTUK.kolonial.muka - 0.1, 6.1, 3.4, 0.6, -1, "gedung"],
    [0, -6.83, 4.2, 3, 0.54, 1, "gedung"],
  ],
  limasan: [
    [0, BENTUK.limasan.muka - 3.6, 3.76, 3, 0.54, -1, "gedung"],
    [0, -6.83, 3.63, 2.8, 0.46, 1, "gedung"],
  ],
  kampung: [
    [0, BENTUK.kampung.muka - 5.7, 3.74, 2.6, 0.46, -1, "gedung"],
    [0, -6.83, 3.63, 2.6, 0.44, 1, "gedung"],
  ],
};
export function mukaJawa(j: StasiunJawa): Muka[] {
  const { sisi, geser } = TATA[kunciTata(j)];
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
  const nama = j.gedung === "bandara" ? [] : NAMA_GEDUNG[j.gedung].map(([x, y, ...sisa]): Muka => [x, y - geser, ...sisa]);
  return [...tepi, ...tengah, ...nama];
}
