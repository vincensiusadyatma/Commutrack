import { type Cat, type V3 } from "./rakit";
import type { Petak } from "./lapisan";
import { rentang, semak } from "./stasiun";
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
  samping,
  sisi,
  sisiPeron,
  TERAS,
} from "./kitJawa";
import * as THREE from "three";

const PATRI = ["#3f63b8", "#dfe7ee", "#3f8f5a", "#8a4a30", "#7d93c9", "#c8d3dd"];

export function wates(): Dua {
  const { d, k, r, x, muka, p, teras } = mulaiGedung("WT", { pagar: "putih", pohon: "rindang" });
  const atap = "#80402f";
  k.balok(PUTIH, -x, x, muka + 2, -7, 0, 4.2);
  k.balok(ABU_TUA, -x - 0.05, x + 0.05, muka + 1.95, -6.95, 0.05, 1.1);
  limas(d, atap, { x0: -x - 1.3, x1: x + 1.3, y0: muka + 0.4, y1: -5.95, z0: 4.2, z1: 7.6 }, { tajam: 0.85 });
  limas(d, atap, { x0: p + 1.5, x1: x - 2, y0: muka - 0.6, y1: -7.4, z0: 5, z1: 9 }, { tajam: 0.9 });
  const [y0, z0, l, t] = [muka - teras - 0.4, 4.05, p + 1.6, 6.4];
  k.balok(PUTIH, -l + 1.4, l - 1.4, y0 + 1.7, -9, 4, 5.4);
  pelana(d, ["genteng", atap], { x0: -l, x1: l, y0: y0 + 0.9, y1: -8, z0: z0 + 0.9, z1: z0 + 0.9 + t, sumbu: "y" }, { lis: "#77848f", tebal: 0.3 });
  const segitiga = (b: number, y: number, z: number, h: number): V3[] => [
    [-b, y, z],
    [b, y, z],
    [0, y, z + h],
  ];
  k.bidang(PUTIH, segitiga(l - 0.9, y0 + 1.7, z0 + 1.1, t - 0.5), [0, -1, 0]);
  r.bidang(["polos", "#39424a"], segitiga(3.6, y0 + 1.66, z0 + 2.4, 3.35), [0, -1, 0]);
  for (let j = 0; j < 5; j++) {
    const n = 7 - j;
    const L = (u: number, v: number): V3 => [3.2 * (1 - v) * (2 * u - 1), y0 + 1.62, z0 + 2.56 + 2.85 * v];
    for (let i = 0; i < n; i++) {
      const [ua, ub, va, vb] = [(i + 0.06) / n, (i + 0.94) / n, j / 5 + 0.012, (j + 1) / 5 - 0.012];
      r.bidang(["polos", PATRI[(i * 3 + j * 2) % 6]], [L(ua, va), L(ub, va), L(ub, vb), L(ua, vb)], [0, -1, 0]);
    }
  }
  r.silinder(["cat", "#3f9a5c"], 0.62, 0.05, 0, y0 + 1.58, z0 + 3.5, "y");
  emper(d, atap, [-l - 0.2, l + 0.2], y0 + 1.7, z0 + 1.2, 2.3, 1);
  for (const s of [-1, 1]) {
    const samping: V3[] = [
      [s * (l + 0.2), y0 - 0.6, z0 + 0.2],
      [s * (l + 0.2), muka + 1, z0 + 0.2],
      [s * (l - 1.2), muka + 1, z0 + 1.2],
      [s * (l - 1.2), y0 + 0.8, z0 + 1.2],
    ];
    k.bidang(["genteng", atap], samping);
    for (const y of [y0 + 0.6, y0 + 3.6]) {
      k.balok(["marmer", "#8f979d"], s * p - 0.36, s * p + 0.36, y - 0.36, y + 0.36, 0.05, z0);
      k.balok(BATU_KALI, s * p - 0.42, s * p + 0.42, y - 0.42, y + 0.42, 0.05, 1.1);
    }
    k.balok(["marmer", "#8f979d"], s * 2 - 0.3, s * 2 + 0.3, y0 + 0.3, y0 + 0.9, 0.05, z0);
    lurus(p + 2.4, x - 1.6, 3).forEach((u, i) => {
      bukaan(r, s * u, muka + 2, 1.4, -1, 1.7, 1.5);
      if (i % 2 === 0) return;
      for (let a = 0; a < 3; a++)
        for (let b = 0; b < 4; b++) {
          const ua = s * (u + 1.3) + a * 0.26 - 0.3;
          r.kotak(GELAP, ua, ua + 0.16, muka + 1.96, muka + 2, 1.5 + b * 0.34, 1.68 + b * 0.34);
        }
    });
  }
  k.kotak(["cat", "#e7e4dc"], -l, l, y0 + 0.2, muka + 2, z0 - 0.15, z0);
  k.balok(TERAS, -p - 1, p + 1, muka, muka + 2, 0, 0.3, 3);
  k.balok(PUTIH, -p, p, muka, muka + 2, 0, 4);
  pintuMasuk(d, p - 0.8, muka, 0.3, 3);
  samping(r, x, muka + 2, 1.5, 1.5);
  papanPeron(d);
  sisiPeron(d, x);
  return d;
}

export function wojo(): Dua {
  const { d, k, r, x, muka, p } = mulaiGedung("WJ", { pagar: "besi", pohon: "palem", alas: ["aspal", "#6d6f72"], bunga: true });
  k.balok(PUTIH, -x, x, muka, -7, 0.05, 4);
  k.balok(["polos", "#a9bac8"], -x - 0.05, x + 0.05, muka - 0.05, -6.95, 0.05, 2.9);
  k.kotak(["cat", "#8fa2b1"], -x - 0.09, x + 0.09, muka - 0.09, -6.91, 2.86, 2.98);
  limas(d, "#94523f", { x0: -x - 1.4, x1: x + 1.4, y0: muka - 1.5, y1: -5.95, z0: 4, z1: 8 }, { lis: "#a9bac8", tajam: 0.85 });
  for (const s of [-1, 1])
    lurus(p + 1.5, x - 1.2, 2.5).forEach((u, i) => {
      if (i % 2) pintu(r, s * u, muka, 0.3, -1, 1.4, 2.05);
      else bukaan(r, s * u, muka, 1.35, -1, 1.5, 1.3, ["cat", "#6f8597"]);
      if (i % 2) bukaan(r, s * u, -7, 1.45, 1, 1.4, 1.2);
      else pintu(r, s * u, -7, 0.9, 1, 1.4, 1.5);
      for (const [y, h] of [
        [muka, -1],
        [-7, 1],
      ]) {
        r.silinder(["cat", "#7f756a"], 0.42, 0.1, s * (u + 1.2), y + h * 0.03, 3.46, "y");
        r.silinder(["cat", "#4c4640"], 0.34, 0.1, s * (u + 1.2), y + h * 0.06, 3.46, "y");
      }
    });
  pintuMasuk(d, p, muka, 0.3, 2.4, COKELAT);
  samping(r, x, muka, 1.2, 1.4, ["cat", "#6f8597"]);
  papanPeron(d, 3.02, 2.4);
  return d;
}

export function jenar(): Dua {
  const { d, k, r, x, muka, p, teras } = mulaiGedung("JN", { pagar: "beton", pohon: "palem", bunga: true });
  const atap = "#a8583f";
  const kusen: Cat = ["cat", "#55636e"];
  const kaki: Petak = ["polos", "#7a8791"];
  k.balok(PUTIH, -x, 5, muka, -7, 0.05, 4);
  k.balok(PUTIH, 7, x, muka + 1.5, -7, 0.05, 3.6);
  k.balok(kaki, -x - 0.05, 5.05, muka - 0.05, -6.95, 0.05, 1.2);
  k.balok(kaki, 6.95, x + 0.05, muka + 1.45, -6.95, 0.05, 1.2);
  limas(d, atap, { x0: -x - 1.4, x1: 6.2, y0: muka - 1.6, y1: -5.95, z0: 4, z1: 7.9 }, { tajam: 0.8, lis: "#7a4a38" });
  limas(d, atap, { x0: 6.2, x1: x + 1.2, y0: muka + 0.3, y1: -6.1, z0: 3.6, z1: 6.9 }, { lis: "#7a4a38", puncak: true });
  for (const u of [-x + 2, -x + 4.6, -x + 7.2]) if (u < -p - 1.2) bukaan(r, u, muka, 1.45, -1, 1.6, 1.4, kusen);
  bukaan(r, 9.8, muka + 1.5, 1.4, -1, 1.7, 1.3, kusen);
  k.kotak(ABU_MUDA, -p - 1.5, p + 1.5, muka - teras - 0.4, muka, 3.05, 3.2);
  for (const s of [-1, 1]) k.silinder(ABU, 0.1, 3, s * (p + 1.2), muka - teras + 0.1, 1.55, "z");
  pintuMasuk(d, p, muka, 0.3, 2.5);
  samping(r, x, muka + 1.5, 1.5, 1.3, kusen);
  papanPeron(d, 3.02);
  for (const u of [-x + 2, -x + 5]) bukaan(r, u, -7, 1.7, 1, 1.5, 1.3, kusen);
  pintu(r, 9.8, -7, 0.9, 1, 1.4, 1.9, kusen);
  return d;
}

export function kutoarjo(): Dua {
  const { d, k, r, x, muka, p } = mulaiGedung("KTA", { pohon: "rindang", alas: ["aspal", "#74767a"], menara: 30 });
  const atap = "#6f5146";
  const kusen: Cat = ["cat", "#4d5a66"];
  const lis = "#5f6b76";
  const B = 11.5;
  k.balok(PUTIH, -x, x, muka + 2, -7, 0, 6.8);
  k.balok(["marmer", "#eceae4"], -x - 0.05, x + 0.05, muka + 1.95, -6.95, 0.05, 1.6);
  limas(d, atap, { x0: -x - 1.3, x1: x + 1.3, y0: muka + 0.6, y1: -6, z0: 6.8, z1: 9.2 }, { lis, tajam: 0.9 });
  k.balok(PUTIH, -B, B, muka, -9, 0, 7.4);
  limas(d, atap, { x0: -B - 1.6, x1: B + 1.6, y0: muka - 1.6, y1: -7, z0: 7.4, z1: 9.9 }, { lis, tajam: 0.6 });
  limas(d, atap, { x0: -4, x1: 4, y0: muka - 1.3, y1: muka + 6, z0: 8.3, z1: 11.1 }, { lis: atap, puncak: true });
  for (const s of [-1, 1]) {
    k.balok(["marmer", "#e2d3b2"], ...sisi(s, p + 0.9, B - 0.9), muka - 0.14, muka, 1.6, 6.9);
    k.balok(["marmer", "#eceae4"], ...sisi(s, p + 0.4, B), muka - 0.1, muka, 0.05, 1.6);
    for (const u of [p + 0.55, B - 0.1]) k.balok(["polos", "#66727d"], ...sisi(s, u - 0.45, u + 0.45), muka - 0.5, muka, 0.05, 7.4);
    for (const u of [p + 2.6, p + 4.6]) semak(r, s * u, muka - 0.7, 0.05, 1.4);
    for (const u of lurus(B + 1.9, x - 1.5, 3.2)) {
      bukaan(r, s * u, muka + 2, 1.9, -1, 2, 1.5, kusen, 2);
      bukaan(r, s * u, muka + 2, 4.7, -1, 2, 1.3, kusen, 2);
    }
    emper(d, atap, sisi(s, B, x + 0.8), muka + 2, 4.3, 1.8, 0.7);
  }
  k.kotak(["cat", "#59636d"], -p, p, muka - 0.04, muka - 0.01, 4.3, 7.2);
  for (const u of rentang(-p + 0.2, p - 0.2, 0.62)) r.kotak(PUTIH_CAT, u - 0.09, u + 0.09, muka - 0.42, muka, 4.3, 7.2);
  const bundar = new THREE.CylinderGeometry(p + 0.5, p + 0.5, 1, 40).rotateX(Math.PI / 2);
  k.geo(PUTIH_CAT, bundar, pindah(0, muka, 3.85).multiply(new THREE.Matrix4().makeScale(1, 0.66, 1)));
  pintuMasuk(d, p - 0.2, muka, 0.3, 2.95, ["cat", "#3c434a"]);
  samping(r, x, muka + 2, 1.9, 1.5, kusen);
  samping(r, x, muka + 2, 4.7, 1.3, kusen);
  papanPeron(d);
  sisiPeron(d, x, { kusen });
  for (const u of lurus(-x + 2, x - 2, 3.6)) angin(r, u, -7, 5.2, 1, 3, 0.7, 0.4);
  return d;
}

export function kutowinangun(): Dua {
  const { d, k, r, x, muka, p } = mulaiGedung("KWN", { pagar: "putih", pohon: "palem", menara: 34, alas: ["aspal", "#7d7f82"] });
  const kusen: Cat = ["cat", "#4c545b"];
  const terang: Cat = ["cat", "#e9ebec"];
  k.balok(PUTIH, -7.5, 7.5, muka, -7, 0.05, 4.2);
  k.balok(["polos", "#33383d"], -7.55, 7.55, muka - 0.05, -6.95, 0.05, 1.05);
  limas(d, "#56595d", { x0: -8.8, x1: 8.8, y0: muka - 1.4, y1: -5.95, z0: 4.2, z1: 8 }, { lis: "#dfe2e4" });
  const a = 9.5;
  for (const s of [-1, 1]) {
    k.balok(PUTIH, ...sisi(s, a - 2, x), muka + 2.4, -7, 0.05, 4);
    k.balok(["batu", "#8d9196"], ...sisi(s, a - 2, x + 0.05), muka + 2.35, -6.95, 0.05, 1);
    const [x0, x1] = sisi(s, a - 1, x + 1.3);
    pelana(d, ["genteng", "#7e4738"], { x0, x1, y0: muka + 1, y1: -5.95, z0: 3.9, z1: 7.2, sumbu: "x" }, { lis: "#e4e4e0", dinding: PUTIH, masuk: 1 });
    for (const u of rentang(a + 1.2, x - 0.8, 3.2)) bukaan(r, s * u, muka + 2.4, 1.4, -1, 1.5, 1.4, kusen);
    for (const u of rentang(a, x, 3)) r.batang(["cat", "#dfe2e4"], [s * u, -7, 3], [s * u, -6, 3.8], 0.12);
    bukaan(r, s * 5, muka, 1.3, -1, 1.4, 1.7, terang, 4);
  }
  pintuMasuk(d, p, muka, 0.3, 2.7, terang);
  samping(r, x, muka + 2.4, 1.4, 1.4, kusen);
  papanPeron(d, 3.05);
  sisiPeron(d, x, { kusen, tiap: 3.4 });
  return d;
}

export function kebumen(): Dua {
  const { d, k, r, x, muka, p, teras } = mulaiGedung("KM", { pagar: "besi", pohon: "rindang", alas: ["aspal", "#7f8184"] });
  const kusen: Cat = ["cat", "#4d5862"];
  k.balok(PUTIH, -x, x, muka, -7, 0, 4.7);
  k.balok(ABU_TUA, -x - 0.05, x + 0.05, muka - 0.05, -6.95, 0.05, 1.1);
  for (const s of [-1, 1]) {
    const [a, b] = sisi(s, p + 2.4, x + 1);
    pelana(d, ["seng", "#b7bdc0"], { x0: a, x1: b, y0: muka - 0.9, y1: -5.95, z0: 4.7, z1: 6.6, sumbu: "x" }, { lis: "#7f8b95", dinding: PUTIH, masuk: 1 });
    const teduh: V3[] = [
      [a, muka - 3.2, 2.95],
      [b, muka - 3.2, 2.95],
      [b, muka, 3.7],
      [a, muka, 3.7],
    ];
    k.bidang(["seng", "#a9b0b4"], teduh);
    for (const u of lurus(p + 3.4, x + 0.5, 4)) k.kotak(ABU, s * u - 0.12, s * u + 0.12, muka - 3.1, muka - 2.86, 0.05, 2.95);
    lurus(p + 3.2, x - 1.4, 3.1).forEach((u, i) => {
      if (i % 3 === 1) pintu(r, s * u, muka, 0.3, -1, 1.5, 2.2, kusen);
      else bukaan(r, s * u, muka, 1.4, -1, 1.7, 1.5, kusen);
    });
  }
  const gevel = (l: number, y0: number, y1: number, z: number, t: number) => {
    pelana(d, ["genteng", "#8a5243"], { x0: -l, x1: l, y0, y1, z0: z, z1: z + t, sumbu: "y" }, { lis: "#8794a0", tebal: 0.26 });
    const segi: V3[] = [
      [-l + 0.7, y0 + 0.8, z + 0.05],
      [l - 0.7, y0 + 0.8, z + 0.05],
      [0, y0 + 0.8, z + t - 0.42],
    ];
    k.bidang(PUTIH, segi, [0, -1, 0]);
  };
  gevel(p + 3.4, muka - 1.6, -7.2, 5, 3.5);
  const y = muka - teras - 0.4;
  gevel(p + 1.9, y, muka + 2, 3.95, 2.9);
  for (const u of [-0.55, 0.55]) r.kotak(kusen, u - 0.4, u + 0.4, y + 0.74, y + 0.79, 5.05, 5.75);
  k.balok(PUTIH, -p - 1.1, p + 1.1, y + 0.8, y + 1.1, 3.05, 4.05);
  for (const s of [-1, 1]) {
    const c = s * (p + 0.75);
    for (const v of [y + 0.95, muka - 1.8]) k.balok(["polos", "#dfe3e6"], c - 0.32, c + 0.32, v - 0.32, v + 0.32, 0.05, 4);
    k.balok(["polos", "#66727d"], c - 0.38, c + 0.38, y + 0.57, y + 1.33, 0.05, 1.2);
  }
  pintuMasuk(d, p, muka, 0.3, 2.8);
  samping(r, x, muka, 1.4, 1.5, kusen);
  papanPeron(d);
  sisiPeron(d, x, { kusen });
  return d;
}
