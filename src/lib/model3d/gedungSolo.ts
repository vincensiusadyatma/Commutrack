import { type Cat, HITAM, KACA, type V3 } from "./rakit";
import type { Petak } from "./lapisan";
import { acakDari, BAJA, diDinding, jendela, poligon, rentang, tarik } from "./stasiun";
import {
  ABU,
  ABU_MUDA,
  ABU_TUA,
  angin,
  BATU_KALI,
  bukaan,
  COKELAT,
  type Dua,
  emper,
  GELAP,
  type Halaman,
  keluar,
  limas,
  lurus,
  mulaiGedung,
  papanPeron,
  pelana,
  pindah,
  pintu,
  pintuMasuk,
  PUTIH,
  PUTIH_CAT,
  rindang,
  samping,
  sisi,
  sisiPeron,
  TERAS,
  type Titik,
  tua,
} from "./kitJawa";
import * as THREE from "three";

const JINGGA: Cat = ["nyala", "#ffb347"];
const MERAH_KAI: Cat = ["cat", "#c4122f"];
const LIS_KREM: Cat = ["cat", "#cfcabd"];

export function yogyakarta(): Dua {
  const { d, k, r, x, muka, p, teras } = mulaiGedung("YK", { pagar: "emas", pohon: "palem", alas: ["aspal", "#6f7276"] });
  const [sayap, tengah] = [8.6, 7.6];
  const wajah = muka + 0.5;
  k.balok(PUTIH, -x, x, wajah, wajah + 1.6, 0, sayap);
  k.balok(PUTIH, -x + 1.4, x - 1.4, wajah + 1.6, -7, 0, 6.4);
  k.balok(ABU_TUA, -x - 0.06, x + 0.06, wajah - 0.06, wajah + 1.5, 0.05, 0.7);
  const muka2 = poligon([
    [-tengah, 0],
    [tengah, 0],
    [tengah, 11.4],
    [3.2, 12.5],
    [-3.2, 12.5],
    [-tengah, 11.4],
  ]);
  k.tempel(PUTIH, tarik(muka2, 2.1), diDinding(0, muka + 2.1, 0, -1));
  for (const z of [sayap - 1.55, sayap - 0.4]) r.kotak(["cat", "#ddd8cc"], -x - 0.06, x + 0.06, wajah - 0.08, wajah, z, z + 0.1);
  for (const u of rentang(-x + 0.5, x - 0.5, 0.42))
    if (Math.abs(u) > tengah + 1.9) r.kotak(["cat", "#d9d4c7"], u - 0.1, u + 0.1, wajah - 0.05, wajah, sayap - 1.2, sayap - 0.55);
  k.kotak(["cat", "#e9e5dc"], -x - 0.14, x + 0.14, wajah - 0.14, wajah + 1.7, sayap, sayap + 0.26);

  const busur = rentang(0, 18, 1).map((i): Titik => [17.4 * Math.cos((i / 18) * Math.PI), 5.6 * Math.sin((i / 18) * Math.PI)]);
  k.tempel(["seng", "#66766d"], tarik(poligon(busur), 13.6), diDinding(0, -6.9, 6.3, -1));
  k.balok(["seng", "#4d5c54"], -3.6, 3.6, -20.4, -7.2, 11.2, 12.7);
  pelana(d, ["seng", "#5a6a61"], { x0: -4.4, x1: 4.4, y0: -20.9, y1: -6.8, z0: 12.7, z1: 13.9, sumbu: "y" }, { lis: "#46534c", dinding: ["seng", "#4d5c54"] });
  for (const y of [-20.35, -6.85])
    for (let i = 1; i < busur.length; i++) {
      const [[a, za], [b, zb]] = [busur[i - 1], busur[i]];
      r.batang(["cat", "#3f4b45"], [a, y, 6.34 + za], [b, y, 6.34 + zb], 0.24);
    }

  for (let i = 0; i < 6; i++) {
    const u = -3.75 + i * 1.5;
    r.kotak(LIS_KREM, u - 0.54, u + 0.54, muka - 0.06, muka, 4.9, 8.4);
    r.kotak(KACA, u - 0.4, u + 0.4, muka - 0.09, muka - 0.05, 5.05, 8.25);
    for (const z of [5.9, 6.7, 7.5]) r.kotak(["cat", "#4b4438"], u - 0.4, u + 0.4, muka - 0.11, muka - 0.08, z, z + 0.05);
  }
  const neon = (a: V3, b: V3) => r.batang(JINGGA, a, b, 0.06);
  for (const s of [-1, 1]) {
    k.balok(PUTIH, ...sisi(s, tengah, tengah + 1.7), muka - 0.35, wajah + 1.6, 0, 9.9);
    for (let b = 0; b < 9; b++)
      for (const a of [0, 1, 2])
        r.kotak(["cat", "#8b8574"], ...sisi(s, 5.75 + a * 0.36, 5.98 + a * 0.36), muka - 0.05, muka - 0.01, 5 + b * 0.36, 5.24 + b * 0.36);
    for (const n of [0, 1, 2]) {
      const u = s * (11.7 + n * 2.5);
      r.kotak(["cat", "#d3cec1"], u - 0.82, u + 0.82, wajah - 0.06, wajah, 4, 7);
      for (let a = 0; a < 4; a++)
        for (let b = 0; b < 8; b++) {
          const [ua, zb] = [u - 0.66 + a * 0.36, 4.14 + b * 0.35];
          r.kotak(["cat", "#6d675a"], ua, ua + 0.24, wajah - 0.08, wajah - 0.05, zb, zb + 0.24);
        }
      bukaan(r, u, wajah, 1.05, -1, 1.15, 2.3, ["cat", "#4e4636"], 4);
    }
    for (const u of [tengah, tengah + 1.7]) neon([s * u, muka - 0.38, 0.5], [s * u, muka - 0.38, 9.9]);
    neon([s * tengah, muka - 0.38, 9.93], [s * (tengah + 1.7), muka - 0.38, 9.93]);
    neon([s * tengah, muka - 0.04, 9.9], [s * tengah, muka - 0.04, 11.43]);
    neon([s * tengah, muka - 0.04, 11.43], [s * 3.2, muka - 0.04, 12.53]);
    for (const z of [sayap + 0.28, sayap - 1.6]) neon([s * (tengah + 1.7), wajah - 0.16, z], [s * x, wajah - 0.16, z]);
    neon([s * 10.4, wajah - 0.12, 7.35], [s * 18.2, wajah - 0.12, 7.35]);
    for (const u of [10.4, 18.2]) neon([s * u, wajah - 0.12, 0.6], [s * u, wajah - 0.12, 7.35]);
    r.kotak(LIS_KREM, ...sisi(s, p + 0.1, p + 0.9), muka - 0.9, muka, 0.3, 3.9);
  }
  neon([-3.2, muka - 0.04, 12.53], [3.2, muka - 0.04, 12.53]);
  k.kotak(["cat", "#e6e2d8"], -p - 1, p + 1, muka - teras, muka, 3.9, 4.25);
  pintuMasuk(d, p - 0.6, muka, 0.3, 3.5, ["cat", "#d9d5ca"]);
  r.kotak(["nyala", "#d8e04a"], -2.6, 2.6, muka - teras - 0.06, muka - teras, 3.95, 4.2);
  r.kotak(LIS_KREM, -1.15, 1.15, muka - 0.07, muka, 9.72, 11.98);
  r.silinder(["cat", "#4d4a44"], 0.98, 0.1, 0, muka - 0.06, 10.85, "y");
  r.silinder(["nyala", "#cfcbbd"], 0.88, 0.1, 0, muka - 0.09, 10.85, "y");
  for (let i = 0; i < 12; i++) {
    const [u, z] = [Math.sin((i * Math.PI) / 6) * 0.7, 10.85 + Math.cos((i * Math.PI) / 6) * 0.7];
    r.kotak(HITAM, u - 0.04, u + 0.04, muka - 0.17, muka - 0.13, z - 0.04, z + 0.04);
  }
  r.kotak(HITAM, -0.035, 0.035, muka - 0.18, muka - 0.14, 10.85, 11.5);
  r.kotak(HITAM, 0, 0.46, muka - 0.18, muka - 0.14, 10.81, 10.89);

  k.balok(PUTIH, x + 1, x + 21, -13.5, -7, 0, 4.2);
  k.balok(TERAS, x + 0.6, x + 21.4, -18.4, -7, 0, 0.3, 4);
  k.kotak(["cat", "#eceef0"], x + 0.6, x + 21.4, -18.4, -6.6, 4.2, 4.95);
  k.kotak(MERAH_KAI, x + 14, x + 17.4, -13.6, -13.4, 0.3, 4);
  r.kotak(GELAP, x + 3, x + 13.6, -13.56, -13.5, 0.3, 3.6);
  r.kotak(["nyala", "#ffe1bd"], x + 3.4, x + 13.2, -13.6, -13.56, 3.1, 3.4);
  for (const u of rentang(x + 1.4, x + 20.6, 4.8)) k.kotak(["cat", "#23272c"], u - 0.14, u + 0.14, -18, -17.72, 0, 4.2);
  for (const u of rentang(x + 4, x + 13, 1.5)) r.kotak(BAJA, u - 0.12, u + 0.12, -15, -14.2, 0.3, 1.2);
  samping(r, x - 1.4, wajah + 2, 1.6, 2.6, ["cat", "#5a4632"]);
  papanPeron(d, 3.5, 3.2);
  sisiPeron(d, x - 1.6, { kusen: ["cat", "#5a4632"], tiap: 3.4 });
  return d;
}

export function lempuyangan(): Dua {
  const { d, k, r, x, muka, p, teras } = mulaiGedung("LPN", { pagar: "emas", pohon: "rindang", alas: ["aspal", "#74777b"] });
  const kusen: Cat = ["cat", "#4d5a52"];
  k.balok(PUTIH, -8, 8, muka, -7, 0, 9.2);
  k.balok(["polos", "#cfd2d4"], -8.06, 8.06, muka - 0.06, -6.95, 0.05, 1);
  k.kotak(["cat", "#e7e4dc"], -8.35, 8.35, muka - 0.35, -6.8, 9.2, 9.5);
  k.kotak(["cat", "#e7e4dc"], -8.2, 8.2, muka - 0.2, -6.9, 8.6, 8.75);
  const busur = (j: number) => new THREE.Shape().absarc(0, 0, j, 0, Math.PI, false);
  r.geo(["cat", "#dcd7cb"], tarik(busur(2.95), 0.1), diDinding(0, muka, 4.7, -1));
  r.geo(KACA, new THREE.ShapeGeometry(busur(2.6), 16), diDinding(0, muka - 0.12, 4.75, -1));
  for (const t of [0.25, 0.5, 0.75])
    r.batang(["cat", "#d8d3c6"], [0, muka - 0.15, 4.75], [2.6 * Math.cos(t * Math.PI), muka - 0.15, 4.75 + 2.6 * Math.sin(t * Math.PI)], 0.09);
  r.kotak(["cat", "#d8d3c6"], -2.9, 2.9, muka - 0.18, muka, 4.6, 4.78);
  k.kotak(["cat", "#eceae4"], -p - 2, p + 2, muka - teras, muka, 3.85, 4.25);
  pintuMasuk(d, p, muka, 0.3, 3.2, ["cat", "#3d4a44"]);
  for (const s of [-1, 1]) {
    r.kotak(["cat", "#dcd7cb"], ...sisi(s, 4.9, 6.7), muka - 0.05, muka, 4.4, 8.3);
    r.kotak(KACA, ...sisi(s, 5.1, 6.5), muka - 0.09, muka - 0.04, 4.6, 8.1);
    for (const z of [5.7, 6.9]) r.kotak(["cat", "#5d584c"], ...sisi(s, 5.1, 6.5), muka - 0.11, muka - 0.08, z, z + 0.06);
    r.kotak(["cat", "#5b6c61"], ...sisi(s, 4.9, 6.7), muka - 0.08, muka, 1.1, 3.3);
    for (let i = 0; i < 9; i++) r.kotak(["cat", "#46554c"], ...sisi(s, 5, 6.6), muka - 0.12, muka - 0.07, 1.2 + i * 0.23, 1.28 + i * 0.23);
    k.balok(PUTIH, ...sisi(s, 8, x), muka + 1.4, -7, 0, 4.1);
    k.balok(["polos", "#8f969c"], ...sisi(s, 8, x + 0.05), muka + 1.35, -6.95, 0.05, 1.1);
    k.kotak(["cat", "#d5d2c9"], ...sisi(s, 8, x + 0.3), muka + 1.1, -6.8, 4.1, 4.35);
    for (const u of lurus(10, x - 1.6, 3)) {
      bukaan(r, s * u, muka + 1.4, 1.5, -1, 1.5, 1.5, kusen, 4);
      for (let b = 0; b < 3; b++)
        for (let a = 0; a < 5; a++)
          r.kotak(["cat", "#7b827f"], s * u - 0.8 + a * 0.34, s * u - 0.56 + a * 0.34, muka + 1.35, muka + 1.39, 3.4 + b * 0.2, 3.52 + b * 0.2);
    }
  }
  samping(r, x, muka + 1.4, 1.5, 1.5, kusen);
  papanPeron(d);
  sisiPeron(d, x, { kusen });
  return d;
}

export function maguwo(): Dua {
  const { d, k, r, x, muka, p, teras } = mulaiGedung("MGW", { pagar: "besi", pohon: "rindang", bunga: true });
  const kayu: Cat = ["cat", "#7c4030"];
  const kusen: Cat = ["cat", "#4a3a30"];
  k.balok(["polos", "#efe5cc"], -x, x, muka, -7, 0.05, 3.9);
  k.balok(["polos", "#c9b48e"], -x - 0.04, x + 0.04, muka - 0.04, -6.96, 0.05, 0.9);
  limas(d, "#6e4a40", { x0: -x - 1.5, x1: x + 1.5, y0: muka - 1.7, y1: -5.95, z0: 3.9, z1: 7.1 }, { lis: "#5d4036", tajam: 0.75 });
  pelana(d, ["seng", "#c9a27a"], { x0: -x - 1, x1: -3.4, y0: muka - teras - 1.4, y1: muka - 0.6, z0: 3, z1: 3.5, sumbu: "x" }, { lis: "#7c4030" });
  k.kotak(["cat", "#e4c9a4"], -3.2, 3.2, muka - teras - 1, muka, 3.1, 3.36);
  for (const u of [-3, 3]) k.kotak(kayu, u - 0.12, u + 0.12, muka - teras - 0.8, muka - teras - 0.56, 0, 3.1);
  for (const u of lurus(-x, -4, 3)) k.kotak(kayu, u - 0.08, u + 0.08, muka - teras - 0.9, muka - teras - 0.74, 0, 3);
  for (const s of [-1, 1])
    for (const u of lurus(4.4, x - 1.4, 2.6)) {
      bukaan(r, s * u, muka, 1.3, -1, 1.5, 1.6, kusen);
      r.batang(kayu, [s * u, muka, 2.9], [s * u, muka - 1.6, 3.8], 0.1);
    }
  pintuMasuk(d, p - 0.2, muka, 0.3, 2.6, kayu);
  samping(r, x, muka, 1.3, 1.6, kusen);
  papanPeron(d, 2.98);
  sisiPeron(d, x, { kusen, tiap: 3 });
  return d;
}

export function brambanan(): Dua {
  const { d, k, r, x, muka, p, teras } = mulaiGedung("BBN", { pagar: "beton", pohon: "palem", bunga: true, alas: ["aspal", "#7b7d80"], menara: 32 });
  const atap = "#bd6a4e";
  const kusen: Cat = ["cat", "#6f8292"];
  k.balok(["paving", "#a5503f"], -4.2, 4.2, muka - teras - 6.5, muka - teras, 0.05, 0.08, 6);
  k.balok(PUTIH, -x, x, muka, -7, 0.05, 4.1);
  k.balok(BATU_KALI, -x - 0.07, x + 0.07, muka - 0.07, -6.93, 0.05, 1.05);
  limas(d, atap, { x0: -x + 3, x1: x - 3, y0: muka - 1.6, y1: -5.95, z0: 4.1, z1: 8.6 }, { lis: "#6d7a88", tajam: 0.8 });
  for (const s of [-1, 1]) {
    const [a, b] = sisi(s, x - 6, x + 1.5);
    limas(d, atap, { x0: a, x1: b, y0: muka - 1.6, y1: -5.95, z0: 4.05, z1: 6.7 }, { lis: "#6d7a88", tajam: 0.72 });
    for (const [y, h] of [
      [muka, -1],
      [-7, 1],
    ]) {
      const luar = keluar(y, h);
      for (const u of lurus(p + 0.7, x - 0.15, 2.45)) r.kotak(ABU_MUDA, s * u - 0.14, s * u + 0.14, ...luar(0, 0.09), 1.05, 4.1);
      for (const z of [2.95, 3.9]) r.kotak(ABU_MUDA, ...sisi(s, p + 0.6, x), ...luar(0, 0.08), z, z + 0.14);
      for (const u of lurus(p + 1.95, x - 1.4, 2.45)) {
        r.kotak(["cat", "#59656f"], s * u - 0.92, s * u + 0.92, ...luar(0, 0.05), 3.1, 3.88);
        for (let i = 0; i < 4; i++) r.kotak(ABU_MUDA, s * u - 0.88, s * u + 0.88, ...luar(0.03, 0.09), 3.16 + i * 0.19, 3.23 + i * 0.19);
      }
    }
    lurus(p + 1.95, x - 1.4, 2.45).forEach((u, i) => {
      if (i % 3 !== 2) bukaan(r, s * u, muka, 1.35, -1, 1.5, 1.35, kusen, 2);
      if (i % 2) bukaan(r, s * u, -7, 1.55, 1, 1.5, 1.2, kusen, 2);
      else pintu(r, s * u, -7, 0.9, 1, 1.5, 1.55, kusen);
      r.batang(ABU_MUDA, [s * (u + 1.2), muka, 2.9], [s * (u + 1.2), muka - 1.5, 3.95], 0.12);
    });
    r.batang(["cat", "#59626a"], [s * 3, muka - teras + 0.3, 0.3], [s * 3, muka - teras + 0.3, 3.3], 0.2);
    r.batang(["cat", "#59626a"], [s * 3, muka - teras + 0.3, 2.4], [s * 2.2, muka - teras - 0.8, 3.3], 0.13);
  }
  k.balok(["seng", "#b9bec2"], -4.4, 4.4, muka - teras - 1.6, muka - 0.4, 3.3, 3.42, 4);
  k.kotak(["cat", "#7a858f"], -4.45, 4.45, muka - teras - 1.68, muka - teras - 1.56, 3.24, 3.52);
  pintuMasuk(d, p, muka, 0.3, 2.65);
  samping(r, x, muka, 1.4, 1.5, kusen);
  papanPeron(d, 3.08);
  return d;
}

export function srowot(): Dua {
  const { d, k, r, x, muka, p } = mulaiGedung("SWT", { pohon: "cemara", alas: ["aspal", "#8b8a86"] });
  const atap = "#80483a";
  const kusen: Cat = ["cat", "#5d6b77"];
  k.balok(TERAS, -x - 1.4, x + 1.4, muka - 2.8, -7, 0, 0.3, 4);
  k.balok(PUTIH, -x, x, muka, -7, 0.3, 4);
  k.balok(["polos", "#77828c"], -x - 0.05, x + 0.05, muka - 0.05, -6.95, 0.3, 1.35);
  const bawah = { x0: -x - 2.2, x1: x + 2.2, y0: muka - 3.2, y1: -5.95 };
  const susut = 3.4;
  const atas = { x0: bawah.x0 + susut, x1: bawah.x1 - susut, y0: bawah.y0 + susut, y1: bawah.y1 - susut };
  const sudut = (b: typeof bawah, z: number): V3[] => [
    [b.x0, b.y0, z],
    [b.x1, b.y0, z],
    [b.x1, b.y1, z],
    [b.x0, b.y1, z],
  ];
  const [q, w] = [sudut(bawah, 3.75), sudut(atas, 5.3)];
  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4;
    k.bidang(["genteng", atap], [q[i], q[n], w[n], w[i]]);
    r.batang(["cat", tua(atap)], q[i], w[i], 0.22);
  }
  k.kotak(["cat", "#d9dcde"], bawah.x0 - 0.05, bawah.x1 + 0.05, bawah.y0 - 0.05, bawah.y1 + 0.05, 3.5, 3.73);
  k.kotak(["cat", "#4b3a34"], atas.x0 + 0.3, atas.x1 - 0.3, atas.y0 + 0.3, atas.y1 - 0.3, 5.1, 5.75);
  limas(d, atap, { x0: atas.x0 - 0.35, x1: atas.x1 + 0.35, y0: atas.y0 - 0.35, y1: atas.y1 + 0.35, z0: 5.75, z1: 8.2 }, { lis: "#5d4a42" });
  for (const u of lurus(-x - 1.2, x + 1.2, 3.8, 2)) k.kotak(ABU, u - 0.18, u + 0.18, muka - 2.7, muka - 2.34, 0.3, 3.5);
  for (const s of [-1, 1]) {
    lurus(p + 2, x - 1.2, 2.9).forEach((u, i) => {
      if (i === 1) pintu(r, s * u, muka, 0.3, -1, 1.4, 2.2, kusen);
      else bukaan(r, s * u, muka, 1.5, -1, 1.6, 1.4, kusen);
    });
    for (const y of [muka + 2.4, muka + 5.4]) r.kotak(GELAP, ...sisi(s, x, x + 0.05), y - 0.5, y + 0.5, 2.6, 3.1);
  }
  pintuMasuk(d, p - 0.2, muka, 0.3, 2.7);
  papanPeron(d, 2.98);
  sisiPeron(d, x, { kusen, tiap: 3 });
  return d;
}

type RumahJawa = { atap: string; dinding: number; tinggi: number; portalAtap: number; kusen: Cat; halaman: Halaman; tiang?: Petak };
function limasanBerportal(kode: "KT" | "CE" | "DL", o: RumahJawa): Dua {
  const { d, k, r, x, muka, p, teras } = mulaiGedung(kode, o.halaman);
  k.balok(["paving", "#8f7f72"], -x, x, muka - 3, muka, 0, 0.3, 5);
  k.balok(PUTIH, -x, x, muka, -7, 0.05, o.dinding);
  k.balok(ABU_TUA, -x - 0.05, x + 0.05, muka - 0.05, -6.95, 0.05, 1.3);
  k.kotak(ABU_MUDA, -x - 0.08, x + 0.08, muka - 0.08, -6.92, o.dinding - 1.12, o.dinding - 0.98);
  limas(d, o.atap, { x0: -x - 1.4, x1: x + 1.4, y0: muka - 1.6, y1: -5.95, z0: o.dinding, z1: o.dinding + o.tinggi }, { tajam: 0.92 });
  const gapura = muka - teras;
  for (const s of [-1, 1]) {
    emper(d, o.atap, sisi(s, p + 0.9, x + 0.9), muka, o.dinding - 1.1, 3.2, 0.95);
    for (const u of lurus(p + 2.6, x + 0.5, 4.2)) {
      k.kotak(ABU, s * u - 0.2, s * u + 0.2, muka - 3, muka - 2.6, 0.3, o.dinding - 2.1);
      k.kotak(["cat", "#454d56"], s * u - 0.26, s * u + 0.26, muka - 3.06, muka - 2.54, 0.3, 1);
    }
    const [q0, q1] = sisi(s, p, p + 0.85);
    k.balok(o.tiang ?? ["polos", "#66727d"], q0, q1, gapura + 0.8, gapura + 1.8, 0.05, 4.7);
    k.balok(ABU_TUA, q0 - 0.05, q1 + 0.05, gapura + 0.75, gapura + 1.85, 0.05, 1.3);
    k.balok(PUTIH, ...sisi(s, p + 0.05, p + 0.7), gapura + 1.8, muka, 2.9, 4.7);
    lurus(p + 2.4, x - 1.4, 3.1).forEach((u, i) => {
      if (i % 3 === 1) pintu(r, s * u, muka, 0.3, -1, 1.5, 2.25, o.kusen);
      else bukaan(r, s * u, muka, 1.45, -1, 1.7, 1.4, o.kusen);
      for (const [y, h] of [
        [muka, -1],
        [-7, 1],
      ])
        angin(r, s * u, y, o.dinding - 0.72, h);
    });
    for (const y of [muka + 2.3, muka + 5.4]) {
      r.kotak(o.kusen, ...sisi(s, x, x + 0.1), y - 0.95, y + 0.95, 1.4, 3);
      r.kotak(KACA, ...sisi(s, x + 0.08, x + 0.12), y - 0.8, y + 0.8, 1.52, 2.88);
    }
  }
  k.balok(PUTIH, -p, p, gapura + 0.9, gapura + 1.3, 3.05, 4.7);
  r.kotak(["cat", "#2b3036"], -2.2, 2.2, gapura + 0.82, gapura + 0.9, 3.42, 4.38);
  const joglo = { x0: -p - 2.6, x1: p + 2.6, y0: gapura - 0.7, y1: muka + 4.6, z0: 4.75, z1: 4.75 + o.portalAtap };
  limas(d, o.atap, joglo, { puncak: true, lis: "#aeb6bd" });
  pintuMasuk(d, p - 0.4, muka, 0.3, 2.9);
  papanPeron(d);
  sisiPeron(d, x, { kusen: o.kusen });
  return d;
}
export const klaten = () =>
  limasanBerportal("KT", {
    atap: "#8a4236",
    dinding: 4.9,
    tinggi: 3.6,
    portalAtap: 5.4,
    kusen: COKELAT,
    tiang: ["marmer", "#6b4a40"],
    halaman: { pagar: "putih", pohon: "rindang", menara: 38 },
  });
export const ceper = () =>
  limasanBerportal("CE", {
    atap: "#91513f",
    dinding: 5,
    tinggi: 3.9,
    portalAtap: 4.4,
    kusen: ["cat", "#86452b"],
    halaman: { pagar: "hijau", pohon: "rindang", alas: ["aspal", "#8d8a85"] },
  });
export const delanggu = () =>
  limasanBerportal("DL", {
    atap: "#c26240",
    dinding: 5.1,
    tinggi: 4.6,
    portalAtap: 4.2,
    kusen: ["cat", "#74402a"],
    halaman: { pagar: "beton", pohon: "palem", alas: ["aspal", "#7c7e81"] },
  });

export function gawok(): Dua {
  const { d, k, r, x, muka, p } = mulaiGedung("GW", { pagar: "besi", pohon: "palem", bunga: true });
  const dinding: Petak = ["polos", "#e9f1ec"];
  const kusen: Cat = ["cat", "#54616b"];
  const atap = "#8a5546";
  k.balok(dinding, -x, x, muka + 1, -7, 0.05, 4.2);
  k.balok(ABU_TUA, -x - 0.05, x + 0.05, muka + 0.95, -6.95, 0.05, 1.1);
  k.balok(dinding, -x + 1, x - 7, muka + 2.4, -8.4, 4.2, 5.4);
  const atas = { x0: -x + 0.2, x1: x - 6.4, y0: muka + 1.4, y1: -7.4, z0: 5.4, z1: 8, sumbu: "x" } as const;
  pelana(d, ["genteng", "#7d5145"], atas, { lis: "#aab4bb", dinding, masuk: 0.8 });
  for (const s of [-1, 1]) {
    k.balok(dinding, ...sisi(s, x - 0.15, x + 0.25), muka + 0.6, -6.7, 0.05, 5.6);
    for (const y of [muka + 0.8, (muka - 6) / 2, -6.95]) k.kotak(ABU_MUDA, ...sisi(s, x + 0.2, x + 0.4), y - 0.18, y + 0.18, 0.05, 5.7);
    lurus(p + 1.8, x - 1.4, 2.9).forEach((u, i) => {
      if (i % 3 === 0) pintu(r, s * u, muka + 1, 0.3, -1, 1.4, 2.2, kusen);
      else bukaan(r, s * u, muka + 1, 1.45, -1, 1.5, 1.4, kusen);
    });
  }
  for (const u of lurus(-x + 1, x - 7, 2.6)) k.kotak(ABU_MUDA, u - 0.16, u + 0.16, muka + 2.3, muka + 2.45, 4.2, 5.4);
  emper(d, atap, [-x - 0.4, x + 0.4], muka + 1, 4.35, 3.4, 1.15);
  emper(d, atap, [-x - 0.4, x + 0.4], -7, 4.6, 1.15, 0.4, 1);
  for (const u of lurus(-x + 0.4, x - 0.4, 3.9, 2.4)) {
    k.kotak(ABU, u - 0.1, u + 0.1, muka - 2.2, muka - 2, 0.05, 3.2);
    for (const e of [-1, 1]) r.batang(ABU, [u, muka - 2.1, 2.4], [u + e * 0.8, muka - 2.1, 3.15], 0.09);
  }
  k.balok(TERAS, -p, p, muka, muka + 1, 0, 0.3, 3);
  pintuMasuk(d, p - 0.2, muka + 1, 0.3, 2.6);
  papanPeron(d, 3.05);
  sisiPeron(d, x, { kusen, tiap: 3.2 });
  return d;
}

export function purwosari(): Dua {
  const { d, k, r, x, muka, p, teras } = mulaiGedung("PWS", { pohon: "rindang", alas: ["aspal", "#808285"], bunga: true });
  const [tepi, biru]: Cat[] = [
    ["cat", "#dbe3ea"],
    ["cat", "#4a5a78"],
  ];
  const X = x - 6;
  k.balok(TERAS, -x, x, muka - teras, muka, 0, 0.3, 5);
  k.balok(PUTIH, -X, X, muka, -7, 0, 5.9);
  k.balok(ABU_TUA, -X - 0.05, X + 0.05, muka - 0.05, -6.95, 0.05, 1.1);
  k.kotak(["cat", "#dcd8ce"], -X - 0.3, X + 0.3, muka - 0.3, -6.8, 5.5, 5.9);
  limas(d, "#8a5040", { x0: -X - 1.2, x1: X + 1.2, y0: muka - 0.9, y1: -6.1, z0: 5.95, z1: 9.2 });
  const luar = muka - teras - 0.6;
  k.kotak(["cat", "#e9edf0"], -x - 0.5, x + 0.5, luar, muka - 0.1, 3.35, 3.55);
  k.kotak(tepi, -x - 0.55, x + 0.55, luar - 0.1, luar + 0.1, 3.3, 4.15);
  r.kotak(["cat", "#4f6f98"], -x - 0.57, x + 0.57, luar - 0.12, luar - 0.09, 3.3, 3.45);
  for (const s of [-1, 1]) k.kotak(tepi, ...sisi(s, x + 0.4, x + 0.55), luar - 0.1, muka - 0.1, 3.3, 4.15);
  for (const u of lurus(-x + 0.4, x - 0.4, 4.25, 1.4)) {
    for (const y of [luar + 0.7, muka - 3]) k.kotak(biru, u - 0.2, u + 0.2, y, y + 0.4, 0.05, 3.35);
    r.kotak(["nyala", "#f4f7ff"], u + 1.4, u + 2.8, muka - 4.2, muka - 4, 3.3, 3.35);
  }
  for (const s of [-1, 1])
    lurus(p + 1.4, X - 1.4, 3.2).forEach((u, i) => {
      if (i % 2) pintu(r, s * u, muka, 0.3, -1, 1.6, 2.4);
      else bukaan(r, s * u, muka, 1.2, -1, 1.5, 1.7);
      jendela(r, s * u, muka, 4.3, -1, 1.1, 0.95);
    });
  pintuMasuk(d, p, muka, 0.3, 2.9);
  rindang(r, x - 1.5, muka - teras - 4.2, 2.5, acakDari(88));
  samping(r, X, muka, 1.3, 1.9);
  papanPeron(d);
  sisiPeron(d, X, { tiap: 3.2, tinggi: 1.8 });
  return d;
}

export function soloBalapan(): Dua {
  const { d, k, r, x, muka, p, teras } = mulaiGedung("SLO", { pagar: "putih", pohon: "rindang", alas: ["aspal", "#85868a"], bunga: true });
  const kusen: Cat = ["cat", "#4a3a2e"];
  const kelabu: Cat = ["cat", "#6c757e"];
  k.balok(["paving", "#a5584a"], -p - 1, p + 1, muka - teras, muka - 3.2, 0.06, 0.32, 4);
  k.balok(["marmer", "#b9b0a2"], -x, x, muka, -7, 0, 4);
  k.balok(TERAS, -x, x, muka - 3.4, muka, 0, 0.3, 4);
  k.kotak(["cat", "#dfe2e4"], -x - 0.6, x + 0.6, muka - 4, -6.2, 4, 4.15);
  k.kotak(kelabu, -x - 0.65, x + 0.65, muka - 4.1, muka - 3.9, 3.7, 4.85);
  for (const s of [-1, 1]) k.kotak(kelabu, ...sisi(s, x + 0.5, x + 0.65), muka - 4.1, -6.2, 3.7, 4.85);

  const [hx, hy0, hy1, tingkat] = [14.5, muka - 1.2, -7.2, 4];
  k.balok(["polos", "#d9d6cc"], -hx, hx, hy0, hy1, 4.1, 5.6);
  for (let i = 0; i < tingkat; i++) {
    const m = 0.5 + i * 0.75;
    const z = 5.7 + i * 1.15;
    const belakang = hy1 + m * 0.55;
    k.balok(["seng", "#39424b"], -hx - m, hx + m, hy0 - m, belakang, z, z + 0.62, 6);
    k.kotak(["cat", "#77838d"], -hx - m - 0.08, hx + m + 0.08, hy0 - m - 0.08, belakang + 0.08, z + 0.62, z + 0.72);
    k.kotak(["cat", "#20262c"], -hx - m + 0.6, hx + m - 0.6, hy0 - m + 0.6, belakang - 0.6, z + 0.72, z + 1.15);
    for (const u of rentang(-hx - m + 0.4, hx + m - 0.4, 3.6)) r.batang(["cat", "#8a949d"], [u, hy0 - m + 0.5, z + 0.6], [u, hy0 - m - 0.7, z + 1.2], 0.09);
  }
  const zA = 5.8 + tingkat * 1.15;
  const yc = (hy0 + hy1) / 2;
  const seng: Petak = ["seng", "#c3cfc6"];
  const atapSeng = (l: number, y0: number, y1: number, z0: number, z1: number, m: number) => {
    const petak = (e: number, z: number): V3[] => [
      [-l + e, y0 + e, z],
      [l - e, y0 + e, z],
      [l - e, y1 - e, z],
      [-l + e, y1 - e, z],
    ];
    const [q, w] = [petak(0, z0), petak(m, z1)];
    for (let i = 0; i < 4; i++) {
      const n = (i + 1) % 4;
      k.bidang(seng, [q[i], q[n], w[n], w[i]]);
      r.batang(["cat", "#8f9d94"], q[i], w[i], 0.14);
    }
    k.bidang(seng, w);
  };
  atapSeng(hx + 3.2, hy0 - 3.2, hy1 + 1.8, zA, zA + 1.5, 5.6);
  atapSeng(3.4, yc - 2.4, yc + 2.4, zA + 1.6, zA + 2.6, 2.1);
  r.silinder(["cat", "#aeb6b9"], 0.09, 4.6, 0, yc, zA + 4.8, "z", 0.02);

  const [py0, py1] = [muka - teras + 0.4, muka - 3.2];
  for (const u of [-p, p])
    for (const y of [py0 + 0.6, py1 - 0.4]) {
      k.balok(["marmer", "#aeb3b6"], u - 0.38, u + 0.38, y - 0.38, y + 0.38, 0.05, 3.5);
      k.balok(BATU_KALI, u - 0.5, u + 0.5, y - 0.5, y + 0.5, 0.05, 0.9);
    }
  k.kotak(["cat", "#eceae3"], -p - 1.4, p + 1.4, py0 - 0.7, py1 + 0.6, 3.5, 4.35);
  limas(d, "#8d4b3a", { x0: -p - 1.5, x1: p + 1.5, y0: py0 - 0.8, y1: py1 + 0.7, z0: 4.55, z1: 7.4 }, { lis: "#c9c4b8", puncak: true });
  for (const u of lurus(-x + 0.6, x - 0.6, 4.6, p + 1)) k.kotak(ABU, u - 0.2, u + 0.2, muka - 3.5, muka - 3.1, 0.05, 3.8);
  for (const s of [-1, 1])
    lurus(p + 2, x - 1.6, 3.4).forEach((u, i) => {
      if (i % 2) pintu(r, s * u, muka, 0.3, -1, 1.7, 2.4, kusen);
      else bukaan(r, s * u, muka, 1.2, -1, 2, 1.7, kusen, 2);
    });
  pintuMasuk(d, p - 0.6, muka, 0.3, 3);
  samping(r, x, muka, 1.2, 1.8, kusen);
  papanPeron(d);
  sisiPeron(d, x, { kusen });
  return d;
}

export function soloJebres(): Dua {
  const { d, k, r, x, muka, p, teras } = mulaiGedung("SK", { pohon: "palem", alas: ["aspal", "#8a8b8c"] });
  const lis: Cat = ["cat", "#b9bec4"];
  const emas: Cat = ["cat", "#c79a4a"];
  const besi: Cat = ["cat", "#7d8fa3"];
  const kaki: Petak = ["polos", "#6d757d"];
  const wajah = muka + 1.4;
  const B = p + 1.9;
  k.balok(PUTIH, -x, x, wajah, -7, 0, 6.2);
  k.balok(kaki, -x - 0.05, x + 0.05, wajah - 0.05, -6.95, 0.05, 1);
  k.kotak(lis, -x - 0.35, x + 0.35, wajah - 0.35, -6.7, 5.9, 6.2);
  k.balok(PUTIH, -x + 0.3, x - 0.3, wajah + 0.2, wajah + 0.6, 6.2, 7.1);
  k.kotak(lis, -x + 0.2, x - 0.2, wajah + 0.1, wajah + 0.7, 7.1, 7.25);
  limas(d, "#8b5546", { x0: -x + 0.8, x1: x - 0.8, y0: wajah + 0.8, y1: -7.2, z0: 6.3, z1: 8.7 });
  for (const s of [-1, 1]) {
    k.balok(PUTIH, ...sisi(s, B, B + 6.2), muka + 0.7, -7, 0, 6.9);
    k.kotak(lis, ...sisi(s, B, B + 6.5), muka + 0.4, -6.7, 6.6, 6.9);
    k.balok(PUTIH, ...sisi(s, B, B + 6), muka + 0.9, muka + 1.3, 6.9, 7.8);
    k.kotak(lis, ...sisi(s, B, B + 6.15), muka + 0.8, muka + 1.4, 7.8, 7.95);
    k.balok(kaki, ...sisi(s, B, B + 6.25), muka + 0.65, -6.95, 0.05, 1.1);
  }
  k.balok(PUTIH, -B, B, muka, -8.4, 0, 9);
  k.balok(kaki, -B - 0.05, B + 0.05, muka - 0.05, -8.4, 0.05, 1.1);
  k.kotak(lis, -B - 0.35, B + 0.35, muka - 0.35, -8.2, 8.7, 9);
  for (const u of rentang(-B, B, 0.55)) r.kotak(emas, u - 0.14, u + 0.14, muka - 0.2, muka, 8.35, 8.68);
  const segitiga = poligon([
    [-B - 0.3, 0],
    [B + 0.3, 0],
    [0, 2.3],
  ]);
  k.tempel(PUTIH, tarik(segitiga, 8), diDinding(0, muka + 7.9, 9, -1));
  for (const s of [-1, 1]) k.batang(lis, [s * (B + 0.5), muka - 0.25, 9.05], [0, muka - 0.25, 11.4], 0.34);
  for (const [u, z] of [
    [-B, 9.5],
    [0, 11.9],
    [B, 9.5],
  ]) {
    r.silinder(emas, 0.24, 0.5, u, muka - 0.1, z, "z", 0.14);
    r.geo(["cat", "#d8ac5a"], new THREE.IcosahedronGeometry(0.26, 1), pindah(u, muka - 0.1, z + 0.4));
  }
  const busur = (j: number) => new THREE.Shape().absarc(0, 0, j, 0, Math.PI, false);
  const gapura = (u: number, y: number, l: number, t: number) => {
    const z = 0.3 + t - l / 2;
    r.geo(lis, tarik(busur(l / 2 + 0.28), 0.12), diDinding(u, y, z, -1));
    jendela(r, u, y - 0.05, 0.3, -1, l, t);
    r.kotak(COKELAT, u - l / 2, u + l / 2, y - 0.2, y - 0.14, z - 0.12, z + 0.02);
    r.kotak(emas, u - 0.2, u + 0.2, y - 0.26, y, t + 0.32, t + 0.8);
  };
  for (const u of [-1.75, 1.75]) {
    r.geo(lis, tarik(busur(1.6), 0.1), diDinding(u, muka, 6.05, -1));
    r.geo(KACA, new THREE.ShapeGeometry(busur(1.3), 14), diDinding(u, muka - 0.14, 6.1, -1));
    for (const t of [0.33, 0.66])
      r.batang(PUTIH_CAT, [u, muka - 0.17, 6.1], [u + 1.3 * Math.cos(t * Math.PI), muka - 0.17, 6.1 + 1.3 * Math.sin(t * Math.PI)], 0.08);
    gapura(u, muka, 2, 4.1);
  }
  for (const u of [-B + 0.35, 0, B - 0.35]) {
    r.kotak(lis, u - 0.32, u + 0.32, muka - 0.14, muka, 1.1, 8.3);
    r.kotak(emas, u - 0.4, u + 0.4, muka - 0.2, muka, 7.9, 8.2);
  }
  r.kotak(lis, -B, B, muka - 0.2, muka, 5.45, 5.65);
  for (const s of [-1, 1]) {
    for (const u of [B + 1.7, B + 4.5]) gapura(s * u, muka + 0.7, 1.9, 4.2);
    for (const u of [B + 0.25, B + 3.1, B + 5.95]) r.kotak(lis, s * u - 0.24, s * u + 0.24, muka + 0.58, muka + 0.7, 1.1, 6.6);
    for (const u of lurus(B + 8, x - 1.6, 3.5)) {
      bukaan(r, s * u, wajah, 1.5, -1, 1.5, 2.7, COKELAT, 5);
      r.kotak(lis, s * u - 1.1, s * u + 1.1, wajah - 0.24, wajah, 4.5, 4.72);
      for (const e of [-1, 1]) {
        r.batang(lis, [s * u - 1.1 * e, wajah - 0.12, 4.75], [s * u, wajah - 0.12, 5.25], 0.16);
        r.kotak(lis, s * u + e * 1.05 - 0.1, s * u + e * 1.05 + 0.1, wajah - 0.1, wajah, 1.2, 4.5);
      }
    }
    r.batang(besi, [s * (p - 0.6), muka - teras, 3.95], [s * (p - 0.6), muka, 5.3], 0.08);
    r.batang(besi, [s * (p - 0.6), muka - teras + 0.4, 4.4], [s * (p - 0.6), muka, 4.4], 0.08);
  }
  const kanopi = (dz: number): V3[] => [
    [-p - 0.8, muka - teras, 4.45 - dz],
    [p + 0.8, muka - teras, 4.45 - dz],
    [p + 0.8, muka, 5.15 - dz],
    [-p - 0.8, muka, 5.15 - dz],
  ];
  k.bidang(["seng", "#9fb2c6"], kanopi(0));
  k.bidang(["polos", "#d5dce3"], kanopi(0.07), [0, 0, -1]);
  r.kotak(besi, -p - 0.85, p + 0.85, muka - teras - 0.06, muka - teras + 0.04, 4.3, 4.56);
  samping(r, x, wajah, 1.5, 2.7);
  papanPeron(d, 3.5, 3.2);
  sisiPeron(d, x, { tiap: 3.6, tinggi: 2 });
  return d;
}

export function palur(): Dua {
  const { d, k, r, x, muka, p, teras } = mulaiGedung("PL", { pagar: "besi", pohon: "rindang" });
  const atap = "#4f4541";
  const kusen: Cat = ["cat", "#8a4b2c"];
  k.balok(TERAS, -x, x, muka - teras, muka, 0, 0.3, 4);
  k.balok(PUTIH, -x, x, muka + 1.5, -7, 0, 4.6);
  k.balok(BATU_KALI, -x - 0.06, x + 0.06, muka + 1.44, -6.94, 0.05, 1.3);
  limas(d, atap, { x0: -x - 1.2, x1: x + 1.2, y0: muka + 0.4, y1: -5.95, z0: 4.6, z1: 8.2 }, { lis: "#a5502f", tajam: 0.7 });
  const gevel = (c: number, l: number, y: number, z: number, bahan: Petak) => {
    k.balok(PUTIH, c - l + 0.7, c + l - 0.7, y, -9, 0, z);
    pelana(d, ["genteng", atap], { x0: c - l, x1: c + l, y0: y - 1.1, y1: -8.4, z0: z - 0.5, z1: z + l * 0.98, sumbu: "y" }, { lis: "#b0532e" });
    const segi: V3[] = [
      [c - l + 0.75, y - 0.02, z],
      [c + l - 0.75, y - 0.02, z],
      [c, y - 0.02, z + l * 0.98 - 0.35],
    ];
    k.bidang(bahan, segi, [0, -1, 0]);
  };
  gevel(5.2, 5.2, muka + 1.2, 5.1, PUTIH);
  gevel(-1.5, 6.4, muka, 5.2, ["kayu", "#c06a34"]);
  r.geo(["cat", "#e6b13c"], new THREE.TorusGeometry(0.72, 0.09, 6, 22).rotateX(Math.PI / 2), pindah(-1.5, muka - 0.1, 8.2));
  r.silinder(["cat", "#2a3c6e"], 0.5, 0.08, -1.5, muka - 0.08, 8.2, "y");
  const luar = muka - teras - 0.5;
  k.kotak(["cat", "#f3f4f4"], -x - 0.4, x + 0.4, luar, muka + 1.5, 3.6, 3.85);
  k.kotak(["cat", "#f6f6f5"], -x - 0.45, x + 0.45, luar - 0.1, luar + 0.1, 3.45, 4.7);
  r.kotak(["cat", "#2b5da8"], -x - 0.47, x + 0.47, luar - 0.13, luar - 0.1, 3.45, 3.62);
  for (const u of lurus(-x + 0.5, x - 0.5, 4.3, 2.6)) k.kotak(["cat", "#dfe3e6"], u - 0.16, u + 0.16, luar + 0.6, luar + 0.92, 0, 3.6);
  k.kotak(MERAH_KAI, 9.6, 15.4, muka - 0.6, muka + 1.4, 0.3, 3.5);
  r.kotak(["cat", "#e8506a"], 9.9, 15.1, muka - 0.64, muka - 0.6, 0.6, 3.2);
  for (const u of lurus(-x + 2, -8.6, 3)) bukaan(r, u, muka + 1.5, 1.6, -1, 1.6, 1.5, kusen, 2);
  pintuMasuk(d, p, muka, 0.3, 2.9, kusen);
  samping(r, x, muka + 1.5, 1.7, 1.6, kusen);
  papanPeron(d);
  sisiPeron(d, x, { kusen });
  return d;
}
