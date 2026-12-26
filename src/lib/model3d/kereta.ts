import { type V3, type Cat, XE, keWarna, urut, Rakit, type Cetak, panggangAO, susun, KACA, KACA_KABIN, BINGKAI, KOLONG, RUANG } from "./rakit";
import { type Profil, PROFIL } from "./profil";
import { PINTU } from "./interior";
import { bahanSisi, bahanStiker, type Kuas, RASIO_PITA, uvAtap, uvMuka, uvSisi, UV_LED, UV_LOGO } from "./stiker";
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { JenisGerbong, KunciGaya } from "@/lib/gerbong";

// Geometri satu gerbong dari profilnya (badan, kolong, sambungan, pintu geser, stiker), dalam tiga tingkat rincian:
// badan, lalu roda/atap/sambungan, lalu bagian kecil yang hanya terlihat dari dekat.
type Tempel = { pos: number[]; uv: number[] };

function panelSisi(p: Profil, kabin: boolean): [number, number][] {
  const h = p.lebarPintu / 2;
  const ujung = kabin ? XE - p.kabinSisi : XE - 0.5;
  const batas = [-XE + 0.5, ...p.pintu.flatMap((c) => [c - h - 0.3, c + h + 0.3]), ujung];
  const hasil: [number, number][] = [];
  for (let i = 0; i + 1 < batas.length; i += 2) {
    const a = batas[i];
    const s = Math.min(batas[i + 1], ujung) - a;
    if (s < 0.5) continue;
    const n = Math.ceil(s / p.panel);
    const w = (s - (n - 1) * 0.14) / n;
    for (let k = 0; k < n; k++) hasil.push([a + k * (w + 0.14), a + k * (w + 0.14) + w]);
  }
  return hasil;
}

const bulat = (v: number, maks: number, r: number) => {
  const e = v - (maks - r);
  return e > 0 && r > 0 ? r - Math.sqrt(Math.max(0, r * r - e * e)) : 0;
};

// Letak permukaan hidung kabin di sumbu x.
const hidungX = (p: Profil, y: number, z: number) =>
  Math.max(XE - p.zona + 0.05, XE - p.miring(z) - bulat(Math.abs(y), p.lebar / 2, p.sudut) - bulat(z, p.puncak, p.ujungAtap));

// Lubang pintu masuk sedalam ini ke badan; daun pintu bergeser di belakang dinding seperti aslinya.
const DALAM_PINTU = 0.09;

function badan(r: Rakit, tempel: Tempel, sisi: Tempel, p: Profil, kabin: boolean, panto: boolean, warna: string) {
  const hw = p.lebar / 2;
  const panes = panelSisi(p, kabin);
  const jk = kabin ? p.jendelaKabin : undefined;

  const kelas = (x: number, z: number): Cat => {
    const d = kabin ? XE - x : Infinity;
    if (z > p.sisiAtas) return p.sisi(x, z, d, warna);
    if (jk && d > jk[0] - 0.05 && d < jk[1] + 0.05 && z > jk[2] - 0.05 && z < jk[3] + 0.05)
      return d > jk[0] && d < jk[1] && z > jk[2] && z < jk[3] ? KACA_KABIN : BINGKAI;
    if (d > p.kabinSisi)
      for (const c of p.pintu) {
        const e = Math.abs(x - c);
        const h = p.lebarPintu / 2;
        if (e >= h || z <= p.lantai || z >= p.pintuAtas) continue;
        return RUANG;
      }
    for (const [a, b] of panes)
      if (x > a - 0.05 && x < b + 0.05 && z > p.kaca[0] - 0.05 && z < p.kaca[1] + 0.05)
        return x > a && x < b && z > p.kaca[0] && z < p.kaca[1] ? KACA : BINGKAI;
    return p.sisi(x, z, d, warna);
  };

  const zSisi = urut([
    p.bawah,
    p.bawah + 0.03,
    p.lantai,
    p.pintuAtas,
    p.kaca[0] - 0.05,
    p.kaca[0],
    p.kaca[1],
    p.kaca[1] + 0.05,
    ...(jk ? [jk[2] - 0.05, jk[2], jk[3], jk[3] + 0.05] : []),
    ...p.zBatas,
    ...(kabin ? p.kacaMuka.slice(1) : []),
    p.sisiAtas,
  ]).filter((z) => z >= p.bawah && z <= p.sisiAtas);
  const tAtap = p.puncak - p.sisiAtas;
  const sudutAtap = urut([
    ...Array.from({ length: 8 }, (_, k) => ((k + 1) / 8) * (Math.PI / 2)),
    ...p.zBatas.filter((z) => z > p.sisiAtas && z < p.puncak).map((z) => Math.asin(((z - p.sisiAtas) / tAtap) ** 1.5)),
  ]);
  const H: [number, number][] = [
    ...zSisi.map((z): [number, number] => [hw, z]),
    ...sudutAtap.map((t): [number, number] =>
      t > Math.PI / 2 - 1e-9 ? [0, p.puncak] : [hw * Math.cos(t) ** (2 / 3), p.sisiAtas + tAtap * Math.sin(t) ** (2 / 3)],
    ),
  ];
  const cincin: [number, number][] = [...H.map(([h, z]): [number, number] => [-h, z]), ...H.slice(0, -1).reverse()];
  const n = cincin.length;

  const h = p.lebarPintu / 2;
  const xs0 = [-XE, -XE + 0.03, XE - 0.03, XE, ...panes.flatMap(([a, b]) => [a - 0.05, a, b, b + 0.05])];
  for (const c of p.pintu) xs0.push(c - h, c + h);
  if (kabin) {
    for (let k = 1; k < 16; k++) xs0.push(XE - (p.zona * k) / 16);
    xs0.push(XE - p.kabinSisi, ...(p.xKabin ?? []).map((d) => XE - d));
    if (jk) xs0.push(...[jk[0] - 0.05, jk[0], jk[1], jk[1] + 0.05].map((d) => XE - d));
  }
  const xs = urut(xs0.filter((x) => x >= -XE && x <= XE));

  const x0 = XE - p.zona;
  const def = (x: number, y: number, z: number): V3 => {
    if (!kabin || x <= x0) return [x, y, z];
    return [x0 + ((x - x0) / p.zona) * (hidungX(p, y, z) - x0), y, z];
  };

  for (let j = 0; j < n; j++) {
    const a = cincin[j];
    const b = cincin[(j + 1) % n];
    const warnaSel = (i: number) => (j === n - 1 ? KOLONG : kelas((xs[i] + xs[i + 1]) / 2, (a[1] + b[1]) / 2));
    // Sel sewarna yang bersebelahan jadi satu segi empat (segitiga jauh lebih sedikit).
    // Deformasi kabin linear di x setelah x0, jadi bentuknya tetap asal tidak menyeberangi x0.
    let w = warnaSel(0);
    for (let i = 0, k = 1; k < xs.length; k++) {
      const lanjut = k < xs.length - 1 ? warnaSel(k) : null;
      if (lanjut && lanjut[0] === w[0] && lanjut[1] === w[1] && (!kabin || xs[k + 1] <= x0 || xs[i] >= x0)) continue;
      const masuk = w === RUANG ? 1 - DALAM_PINTU / hw : 1;
      const A = def(xs[i], a[0] * masuk, a[1]);
      const B = def(xs[k], a[0] * masuk, a[1]);
      const C = def(xs[k], b[0] * masuk, b[1]);
      const D = def(xs[i], b[0] * masuk, b[1]);
      r.tri(w, A, B, C);
      r.tri(w, A, C, D);
      i = k;
      if (lanjut) w = lanjut;
    }
  }

  const [lebarKaca, z0, z1] = p.kacaMuka;
  const tutup = (us: number[], x: number, muka: boolean) => {
    for (let i = 0; i < H.length - 1; i++)
      for (let j = 0; j < us.length - 1; j++) {
        const t = (ii: number, jj: number): V3 => (muka ? def(x, us[jj] * H[ii][0], H[ii][1]) : [x, us[jj] * H[ii][0], H[ii][1]]);
        const zm = (H[i][1] + H[i + 1][1]) / 2;
        const kacaDepan = muka && Math.abs((us[j] + us[j + 1]) / 2) * hw < lebarKaca && zm > z0 && zm < z1;
        const w = kacaDepan ? KACA_KABIN : p.sisi(x, zm, muka ? 0 : Infinity, warna);
        const [A, B, C, D] = [t(i, j), t(i, j + 1), t(i + 1, j + 1), t(i + 1, j)];
        if (x > 0) {
          r.tri(w, A, B, C);
          r.tri(w, A, C, D);
        } else {
          r.tri(w, A, C, B);
          r.tri(w, A, D, C);
        }
        if (muka)
          for (const [vx, vy, vz] of [A, B, C, A, C, D]) {
            tempel.pos.push(vx + 0.006, vy, vz);
            tempel.uv.push(...uvMuka(p, vy, vz));
          }
      }
  };
  tutup(kabin ? urut([...Array.from({ length: 21 }, (_, i) => i / 10 - 1), lebarKaca / hw, -lebarKaca / hw]) : [-1, 1], XE, kabin);
  tutup([-1, 1], -XE, false);

  // kusen lubang pintu
  const kusen = p.garisPintu ?? BINGKAI;
  for (const c of p.pintu)
    for (const s of [-1, 1]) {
      const y: [number, number] = s > 0 ? [hw - DALAM_PINTU, hw + 0.004] : [-hw - 0.004, -hw + DALAM_PINTU];
      for (const e of [-1, 1]) r.kotak(kusen, c + e * (h - 0.015) - 0.015, c + e * (h - 0.015) + 0.015, ...y, p.lantai, p.pintuAtas);
      r.kotak(kusen, c - h, c + h, ...y, p.pintuAtas - 0.03, p.pintuAtas);
      r.kotak(["baja", "#8f959b"], c - h, c + h, ...y, p.lantai - 0.02, p.lantai + 0.012);
    }

  // lukisan sisi; bagian kabin mengikuti lengkung hidung per ketinggian
  const zs = kabin ? zSisi : [p.bawah, p.sisiAtas];
  const xSisi = kabin ? [-XE, x0, XE] : [-XE, XE];
  for (const s of [-1, 1])
    for (let i = 1; i < zs.length; i++)
      for (let j = 1; j < xSisi.length; j++) {
        // kiri lalu kanan bagi yang melihat dari sisi itu
        const [kiri, kanan] = s > 0 ? [xSisi[j], xSisi[j - 1]] : [xSisi[j - 1], xSisi[j]];
        const [A, B, C, D] = [[kiri, zs[i - 1]], [kanan, zs[i - 1]], [kanan, zs[i]], [kiri, zs[i]]];
        for (const [x, z] of [A, B, C, A, C, D]) {
          const [vx] = def(x, s * hw, z);
          sisi.pos.push(vx, s * (hw + 0.003), z);
          sisi.uv.push(...uvSisi(p, kabin, x, z));
        }
      }
  // lukisan atap mengikuti lengkungnya; hidung kabin dibiarkan polos
  const lengkung = H.slice(zSisi.length - 1);
  const xa = kabin ? x0 : XE;
  for (const s of [-1, 1])
    for (let i = 1; i < lengkung.length; i++) {
      const [a, b] = s < 0 ? [lengkung[i - 1], lengkung[i]] : [lengkung[i], lengkung[i - 1]];
      for (const [x, [y, z]] of [[-XE, a], [xa, a], [xa, b], [-XE, a], [xa, b], [-XE, b]] as [number, [number, number]][]) {
        sisi.pos.push(x, s * y * (1 + 0.003 / hw), z + 0.003);
        sisi.uv.push(...uvAtap(p, panto, x, s * y));
      }
    }
}

const LIPATAN: Cat[] = [
  ["cat", "#3b3f45"],
  ["cat", "#1d1f23"],
];
const KABEL: Cat = ["cat", "#111316"];
// Sambungan akordeon: lipatan lebar dan sempit bergantian, bertemu dengan milik gerbong sebelah di tengah celah.
function sambungan(r: Rakit, p: Profil, s: -1 | 1) {
  const kotak = (w: Cat, a: number, b: number, y: number, z0: number, z1: number) =>
    r.kotak(w, s > 0 ? XE + a : -XE - b, s > 0 ? XE + b : -XE - a, -y, y, z0, z1);
  kotak(BINGKAI, -0.02, 0.05, p.lorong + 0.14, p.lantai - 0.08, p.pintuAtas + 0.16);
  const n = 6;
  const w = 0.57 / n;
  for (let k = 0; k < n; k++) {
    const e = k % 2 ? 0.07 : 0;
    kotak(LIPATAN[k % 2], 0.05 + k * w, 0.05 + (k + 1) * w, p.lorong + 0.06 - e, p.lantai - 0.04 + e, p.pintuAtas + 0.1 - e);
  }
  // batang tarik dan kabel antargerbong
  kotak(["baja", "#4b4f55"], -0.1, 0.62, 0.1, 0.62, 0.84);
  for (const y of [-0.5, 0.5]) {
    r.batang(KABEL, [s * XE, y * 1.1, 0.98], [s * (XE + 0.32), y, 0.74], 0.045);
    r.batang(KABEL, [s * (XE + 0.32), y, 0.74], [s * (XE + 0.61), y, 0.7], 0.045);
  }
}

// [x0, x1, setengah lebar, dasar, warna] peralatan di bawah lantai
const ALAT: [number, number, number, number, string][] = [
  [-4.8, -3.5, 1.2, 0.5, "#34383d"],
  [-3.2, -1.3, 1.25, 0.42, "#2a2d31"],
  [-1.0, 0.3, 1.1, 0.6, "#4a4f55"],
  [0.6, 2.5, 1.25, 0.45, "#303439"],
  [2.8, 4.7, 1.15, 0.55, "#26292d"],
];

function kolong(r: Rakit, p: Profil, kabin: boolean) {
  const hw = p.lebar / 2;
  const h = p.lebarPintu / 2;
  const RANGKA: Cat = ["cat", "#33373c"];
  for (const c of [-(XE - 3.1), XE - 3.1]) {
    r.kotak(RANGKA, c - 0.32, c + 0.32, -1.0, 1.0, 0.45, 0.92);
    for (const s of [-1, 1]) {
      r.kotak(RANGKA, c - 1.4, c + 1.4, s * 1.02 - 0.07, s * 1.02 + 0.07, 0.5, 0.7);
      r.silinder(["cat", "#5d636a"], 0.17, 0.26, c, s * 1.02, 0.82, "z"); // pegas udara
      for (const dx of [-1.05, 1.05]) {
        r.silinder(["baja", "#7a7f86"], 0.43, 0.13, c + dx, s * 0.74, 0.43);
        r.silinder(["cat", "#3a3e43"], 0.3, 0.02, c + dx, s * 0.815, 0.43);
        r.kotak(["cat", "#22252a"], c + dx - 0.15, c + dx + 0.15, s * 1.04 - 0.09, s * 1.04 + 0.09, 0.3, 0.56);
      }
    }
    for (const dx of [-1.05, 1.05]) r.kotak(["baja", "#565b61"], c + dx - 0.07, c + dx + 0.07, -0.7, 0.7, 0.36, 0.5);
  }
  for (const [a, b, y, z, w] of ALAT) {
    r.kotak(["cat", w], a, b, -y, y, z, p.bawah);
    r.kotak(["cat", "#16181b"], a + 0.15, b - 0.15, -y - 0.01, y + 0.01, z + 0.12, p.bawah - 0.16); // kisi
  }
  // talang air di tepi atap
  for (const s of [-1, 1]) r.kotak(["cat", "#8b9198"], -XE + 0.02, XE - (kabin ? p.zona + 0.05 : 0.02), s * (hw + 0.012) - 0.022, s * (hw + 0.012) + 0.022, p.sisiAtas - 0.02, p.sisiAtas + 0.025);
  r.kotak(KOLONG, -XE + 0.3, XE - (kabin ? p.zona + 0.2 : 0.3), -hw + 0.03, hw - 0.03, p.bawah - 0.07, p.bawah);
  for (const c of p.pintu)
    for (const s of [-1, 1]) {
      r.kotak(["cat", "#c9a53a"], c - h, c + h, s * (hw + 0.018) - 0.024, s * (hw + 0.018) + 0.024, p.lantai - 0.05, p.lantai - 0.02);
      if (!p.pegangan) continue;
      r.kotak(["baja", "#8f959b"], c - h, c + h, s * (hw + 0.02) - 0.13, s * (hw + 0.02) + 0.13, 0.78, 0.82);
      for (const e of [-1, 1]) {
        const x = c + e * (h + 0.14);
        r.batang(["baja", "#d5d9dd"], [x, s * (hw + 0.07), 1.3], [x, s * (hw + 0.07), 2.55], 0.035);
      }
    }
  sambungan(r, p, -1);
  if (!kabin) sambungan(r, p, 1);
}

const TERANG: Cat = ["baja", "#cdd2d7"];

// Bagian kecil yang hanya digambar dari dekat: bingkai jendela, pegangan, alur atap, dan isi bogie.
function halus(r: Rakit, p: Profil, kabin: boolean) {
  const hw = p.lebar / 2;
  const h = p.lebarPintu / 2;
  const luar = (s: number, t: number): [number, number] => (s > 0 ? [hw, hw + t] : [-hw - t, -hw]);
  const bingkai: Cat = p.palangKaca ? ["baja", "#aeb4ba"] : ["cat", "#1a1d21"];
  const [z0, z1] = p.kaca;
  for (const s of [-1, 1]) {
    for (const [a, b] of panelSisi(p, kabin)) {
      r.kotak(bingkai, a - 0.035, b + 0.035, ...luar(s, 0.016), z1, z1 + 0.035);
      r.kotak(bingkai, a - 0.035, b + 0.035, ...luar(s, 0.024), z0 - 0.035, z0);
      r.kotak(bingkai, a - 0.035, a, ...luar(s, 0.016), z0, z1);
      r.kotak(bingkai, b, b + 0.035, ...luar(s, 0.016), z0, z1);
      if (p.palangKaca) r.kotak(bingkai, a, b, ...luar(s, 0.01), p.palangKaca - 0.018, p.palangKaca + 0.018);
    }
    for (const c of p.pintu) r.kotak(["cat", "#7d838a"], c - h - 0.12, c + h + 0.12, ...luar(s, 0.045), p.pintuAtas + 0.1, p.pintuAtas + 0.125);
    for (const x of kabin ? [-XE + 0.14] : [-XE + 0.14, XE - 0.14]) r.batang(TERANG, [x, s * (hw + 0.06), 1.3], [x, s * (hw + 0.06), 2.5], 0.03);
    // pipa rem dan kabel sepanjang rangka
    for (const z of [0.88, 0.95]) r.kotak(["baja", "#5f656c"], -XE + 4.7, XE - 4.7, s * 1.3 - 0.02, s * 1.3 + 0.02, z - 0.02, z + 0.02);
    for (const x of kabin ? [-9.1] : [-9.1, 9.1]) r.silinder(["baja", "#737a82"], 0.16, 1.1, x, s * 0.62, 0.7, "x"); // tabung angin
    for (const c of [-(XE - 3.1), XE - 3.1]) {
      for (const dx of [-1.05, 1.05]) {
        for (let k = 0; k < 4; k++) r.silinder(["baja", "#b98f2e"], 0.1, 0.03, c + dx, s * 1.04, 0.6 + k * 0.06, "z"); // pegas ulir
        r.silinder(TERANG, 0.08, 0.06, c + dx, s * 1.15, 0.43);
        r.silinder(["baja", "#a9aeb4"], 0.46, 0.025, c + dx, s * 0.67, 0.46); // flens roda
        r.silinder(["baja", "#8d939a"], 0.25, 0.05, c + dx, s * 0.52, 0.43); // cakram rem
      }
      r.batang(["cat", "#c9a53a"], [c - 0.55, s * 1.13, 0.6], [c + 0.45, s * 1.13, 0.88], 0.05); // peredam
      r.batang(["cat", "#17191c"], [c + 0.2, s * 0.95, 0.95], [c + 0.75, s * 1.05, 0.62], 0.035);
    }
  }
  for (const [a, b, y, z] of ALAT) {
    const n = Math.round((b - a) / 0.42);
    for (let k = 1; k < n; k++) r.kotak(["cat", "#0f1113"], a + ((b - a) * k) / n - 0.01, a + ((b - a) * k) / n + 0.01, -y - 0.014, y + 0.014, z + 0.04, p.bawah - 0.04);
  }
  // alur dan perlengkapan atap
  const zAtap = (y: number) => p.sisiAtas + (p.puncak - p.sisiAtas) * Math.cbrt(1 - (Math.abs(y) / hw) ** 3);
  const atap = p.sisi(0, p.puncak - 0.01, Infinity, PENANDA);
  const ujung = kabin ? XE - p.zona - 0.25 : XE - 0.12;
  for (const y of [-0.82, -0.58, -0.3, 0.3, 0.58, 0.82].map((k) => k * hw)) r.kotak(atap, -XE + 0.12, ujung, y - 0.022, y + 0.022, zAtap(y) - 0.04, zAtap(y) + 0.022);
  for (const s of [-1, 1]) r.silinder(["baja", "#9aa0a7"], 0.08, 0.14, -9.3, s * 0.55 * hw, zAtap(0.55 * hw) + 0.05, "z", 0.06);
  if (!kabin) return;

  const xk = XE - p.zona - 0.45;
  for (const y of [-0.22, 0.22]) r.silinder(TERANG, 0.03, 0.34, xk, y, p.puncak + 0.08, "x", 0.085); // klakson
  r.kotak(["cat", "#e8eaec"], xk - 0.95, xk - 0.6, -0.05, 0.05, p.puncak - 0.02, p.puncak + 0.13); // antena
  if (p.jendelaKabin) {
    const [a, b] = [XE - p.jendelaKabin[1] - 0.15, XE - p.jendelaKabin[0] + 0.15];
    for (const s of [-1, 1]) {
      for (const x of [a, b]) r.batang(TERANG, [x, s * (hw + 0.055), 1.22], [x, s * (hw + 0.055), 2.3], 0.028);
      for (const z of [0.55, 0.82]) r.kotak(["baja", "#8f959b"], a + 0.06, b - 0.06, s * (hw - 0.02) - 0.09, s * (hw - 0.02) + 0.09, z, z + 0.03);
    }
  }
  rinciMuka(r, p);
}

// Ring lampu, wiper, dan pegangan sungguhan di atas lukisan muka; letaknya dibaca dari lukisan itu sendiri.
function rinciMuka(r: Rakit, p: Profil) {
  const kosong = () => {};
  const titik = (y: number, z: number, keluar: number): V3 => [hidungX(p, y, z) + keluar, y, z];
  const kuas: Kuas = {
    isi: kosong,
    bentuk: kosong,
    garis: kosong,
    teks: kosong,
    poli: kosong,
    kaca: kosong,
    led: kosong,
    lampu(_jenis, y0, z, jari) {
      for (const y of [-y0, y0]) {
        const e = 0.02;
        const arah = new THREE.Vector3(1, (hidungX(p, y - e, z) - hidungX(p, y + e, z)) / (2 * e), (hidungX(p, y, z - e) - hidungX(p, y, z + e)) / (2 * e)).normalize();
        const m = new THREE.Matrix4().compose(new THREE.Vector3(...titik(y, z, 0.012)), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), arah), new THREE.Vector3(1, 1, 1));
        r.geo(TERANG, new THREE.TorusGeometry(jari * 1.22, jari * 0.2, 6, 18), m);
      }
    },
    wiper(y0, z) {
      for (const s of [-1, 1]) {
        const siku = titik(s * y0 * 0.55, z + 0.14, 0.04);
        r.batang(["cat", "#0b0c0e"], titik(s * y0 * 0.25, z, 0.03), siku, 0.026);
        r.batang(["cat", "#0b0c0e"], siku, titik(s * y0 * 0.75, z + 0.42, 0.03), 0.02);
      }
    },
  };
  p.lukis(kuas, PENANDA);
  const z = p.kacaMuka[1] - 0.1;
  const l = p.kacaMuka[0] * 0.9;
  for (let k = 0; k < 6; k++) r.batang(TERANG, titik(-l + (l * k) / 3, z, 0.05), titik(-l + (l * (k + 1)) / 3, z, 0.05), 0.022);
}

// Bentuk sederhana untuk peta bayangan. Sedikit lebih kecil dari badan aslinya; alat atapnya asli supaya bayangannya terbaca.
// Sengaja menyentuh tanah: kalau kolongnya tembus cahaya, bayangan sore lepas dari tapak dan kereta tampak melayang.
function pembayang(p: Profil, kabin: boolean, panto: boolean) {
  const r = new Rakit();
  const w: Cat = ["cat", "#000000"];
  const hw = p.lebar / 2 - 0.05;
  const zp = p.puncak - 0.05;
  const bawah = hw * 0.86;
  r.prisma(w, -XE, kabin ? XE - 0.4 * p.zona : XE, [[-bawah, 0.04], [bawah, 0.04], [hw, p.bawah], [hw, p.sisiAtas], [hw * 0.7, zp], [-hw * 0.7, zp], [-hw, p.sisiAtas], [-hw, p.bawah]]);
  r.kotak(w, -XE - 0.61, kabin ? 0 : XE + 0.61, -p.lorong, p.lorong, p.lantai, p.pintuAtas);
  p.atas(r, panto ? "panto" : "tengah", p);
  const geo = mergeGeometries(r.bagian().map((b) => b.geo));
  geo.deleteAttribute("normal");
  geo.deleteAttribute("color");
  return geo;
}
export const BAHAN_BAYANG = new THREE.MeshBasicMaterial();

// Logo dan papan LED di kedua sisi, di antara dua pintu pertama.
function stikerSisi(tempel: Tempel, p: Profil) {
  const y = p.lebar / 2 + 0.006;
  const x = (p.pintu[0] + p.pintu[1]) / 2;
  const daftar: [number[], number, number][] = [
    [UV_LOGO, 1.2, p.logo.z],
    [UV_LED, 0.46, p.kaca[1] + 0.14],
  ];
  for (const s of [-1, 1])
    for (const [[u0, v0, u1, v1], lebar, z] of daftar) {
      const t = (lebar * RASIO_PITA) / 2;
      // kiri ke kanan bagi yang melihat: ke -x di sisi +y, ke +x di sisi -y
      const a = x + (s * lebar) / 2;
      const b = x - (s * lebar) / 2;
      const [A, B, C, D] = [[a, z - t, u0, v0], [b, z - t, u1, v0], [b, z + t, u1, v1], [a, z + t, u0, v1]];
      for (const [vx, vz, u, v] of [A, B, C, A, C, D]) {
        tempel.pos.push(vx, s * y, vz);
        tempel.uv.push(u, v);
      }
    }
}

function daunPintu(p: Profil, arah: -1 | 1) {
  const r = new Rakit();
  const hw = p.lebar / 2;
  const h = p.lebarPintu / 2;
  for (const c of p.pintu) {
    const [a, b] = arah < 0 ? [c - h + 0.01, c - 0.004] : [c + 0.004, c + h - 0.01];
    const [ka, kb] = arah < 0 ? [a + 0.13, b - 0.1] : [a + 0.1, b - 0.13];
    for (const s of [-1, 1]) {
      const y = (d0: number, d1: number): [number, number] => (s > 0 ? [hw - d0, hw - d1] : [-hw + d1, -hw + d0]);
      r.kotak(p.pintuWarna, a, b, ...y(0.075, 0.035), p.lantai, p.pintuAtas - 0.03);
      r.kotak(BINGKAI, ka - 0.025, kb + 0.025, ...y(0.05, 0.031), p.kacaPintu - 0.025, p.kaca[1] + 0.025);
      r.kotak(KACA, ka, kb, ...y(0.05, 0.027), p.kacaPintu, p.kaca[1]);
      const karet = arah < 0 ? b : a;
      r.kotak(BINGKAI, karet - 0.012, karet + 0.012, ...y(0.05, 0.03), p.lantai, p.pintuAtas - 0.03);
    }
  }
  return r.bagian();
}

// Gagang cekung, pelat tendang, bingkai kaca, dan stiker jaga tangan; ikut bergeser bersama daunnya.
function daunHalus(p: Profil, arah: -1 | 1) {
  const r = new Rakit();
  const hw = p.lebar / 2;
  const h = p.lebarPintu / 2;
  for (const c of p.pintu) {
    const [a, b] = arah < 0 ? [c - h + 0.01, c - 0.004] : [c + 0.004, c + h - 0.01];
    const [ka, kb] = arah < 0 ? [a + 0.13, b - 0.1] : [a + 0.1, b - 0.13];
    const gagang = arah < 0 ? b - 0.055 : a + 0.055;
    for (const s of [-1, 1]) {
      const y = (d: number): [number, number] => (s > 0 ? [hw - 0.05, hw - d] : [-hw + d, -hw + 0.05]);
      r.kotak(["cat", "#23272c"], gagang - 0.018, gagang + 0.018, ...y(0.029), 1.5, 1.82);
      r.kotak(["baja", "#d3d7db"], a + 0.03, b - 0.03, ...y(0.031), p.lantai + 0.02, p.lantai + 0.2);
      r.kotak(["cat", "#e7b416"], (ka + kb) / 2 - 0.05, (ka + kb) / 2 + 0.05, ...y(0.032), p.kacaPintu - 0.16, p.kacaPintu - 0.06);
      for (const z of [p.kacaPintu - 0.02, p.kaca[1]]) r.kotak(TERANG, ka - 0.02, kb + 0.02, ...y(0.024), z, z + 0.02);
      for (const x of [ka - 0.02, kb]) r.kotak(TERANG, x, x + 0.02, ...y(0.024), p.kacaPintu, p.kaca[1]);
    }
  }
  return r.bagian();
}

export const DIESEL: Partial<Record<KunciGaya, boolean>> = { prameks: true, yia: true };

type Bagian = Cetak[number] & { putar: boolean };
export const kunciGerbong = (x: { gaya: KunciGaya; jenis: JenisGerbong; warna: string }) =>
  `${x.gaya}|${x.jenis}|${PROFIL[x.gaya].warnaJalur ? x.warna : ""}`;

// Warna jalur sementara; diganti warna asli di warnai(). Tidak ada cat lain yang hijaunya tepat nol.
const PENANDA = "#ff00ff";
type Dasar = { bagian: Cetak; stiker: THREE.BufferGeometry; sisi: THREE.BufferGeometry; bayang: THREE.BufferGeometry };
const dasar = new Map<string, Dasar>();
// Bentuk dibangun sekali per tipe; gerbong depan/belakang dan semua warna jalur memakai bentuk yang sama.
function bentuk(g: KunciGaya, kabin: boolean, panto: boolean) {
  const kunci = `${g}|${kabin}|${panto}`;
  let hasil = dasar.get(kunci);
  if (hasil) return hasil;
  const p = PROFIL[g];
  const tempel: Tempel = { pos: [], uv: [] };
  const sisi: Tempel = { pos: [], uv: [] };
  const inti = new Rakit();
  badan(inti, tempel, sisi, p, kabin, panto, PENANDA);
  stikerSisi(tempel, p);
  const rinci = new Rakit();
  kolong(rinci, p, kabin);
  p.atas(rinci, panto ? "panto" : "tengah", p);
  if (kabin) p.depan(rinci, p, PENANDA);
  const dekat = new Rakit();
  halus(dekat, p, kabin);

  const geser = (c: Cetak, arah: number) => {
    for (const { geo } of c) geo.setAttribute("geser", new THREE.BufferAttribute(new Float32Array(geo.getAttribute("position").count).fill(arah), 1));
    return c;
  };
  const bagian = susun([
    [...geser(inti.bagian(), 0), ...geser(daunPintu(p, -1), -1), ...geser(daunPintu(p, 1), 1)],
    geser(rinci.bagian(), 0),
    [...geser(dekat.bagian(), 0), ...geser(daunHalus(p, -1), -1), ...geser(daunHalus(p, 1), 1)],
  ]);
  // gerbong sebelah ikut meneduhi ujung gerbong
  panggangAO(bagian, (x, y, z) => (x < -XE - 1.1 || (!kabin && x > XE + 1.1)) && Math.abs(y) < p.lebar / 2 && z < p.puncak);

  const jadiStiker = (t: Tempel) => {
    const datar = new THREE.BufferGeometry();
    datar.setAttribute("position", new THREE.Float32BufferAttribute(t.pos, 3));
    datar.setAttribute("uv", new THREE.Float32BufferAttribute(t.uv, 2));
    const x = mergeVertices(datar);
    x.computeVertexNormals();
    return x;
  };
  hasil = { bagian, stiker: jadiStiker(tempel), sisi: jadiStiker(sisi), bayang: pembayang(p, kabin, panto) };
  dasar.set(kunci, hasil);
  return hasil;
}

// Salinan ringan: titik, normal, dan indeks dipakai bersama; hanya warna yang disalin.
function warnai(geo: THREE.BufferGeometry, warna?: string) {
  const x = new THREE.BufferGeometry();
  x.setIndex(geo.index);
  for (const [nama, a] of Object.entries(geo.attributes)) x.setAttribute(nama, a);
  if (!warna) return x;
  const w = keWarna(warna);
  const c = geo.getAttribute("color").clone() as THREE.BufferAttribute;
  for (let i = 0; i < c.count; i++) {
    const k = c.getX(i);
    if (k > 0 && c.getY(i) === 0) c.setXYZ(i, w.r * k, w.g * k, w.b * k);
  }
  x.setAttribute("color", c);
  return x;
}

const cetakan = new Map<string, Bagian[]>();
export function gerbong(g: KunciGaya, jenis: JenisGerbong, warna: string, kunci: string) {
  let hasil = cetakan.get(kunci);
  if (hasil) return hasil;
  const p = PROFIL[g];
  const putar = jenis === "belakang";
  const { bagian, stiker, sisi, bayang } = bentuk(g, putar || jenis === "depan", jenis === "panto" && Boolean(p.panto));
  hasil = bagian.map(({ geo, mat, batas }) => ({ geo: warnai(geo, p.warnaJalur ? warna : undefined), mat: PINTU(mat), putar, batas }));
  // sisi lebih dulu: sesama transparan digambar menurut urutan dibuat, dan logo ada di atas lukisan sisi
  const batas = [Infinity];
  hasil.push({ geo: warnai(sisi), mat: bahanSisi(p, warna, `${g}|${p.warnaJalur ? warna : ""}`, (k) => panelSisi(p, k)), putar, batas });
  hasil.push({ geo: warnai(stiker), mat: bahanStiker(p, putar, warna, `${g}|${putar}|${p.warnaJalur ? warna : ""}`), putar, batas });
  hasil.push({ geo: bayang, mat: BAHAN_BAYANG, putar, batas });
  cetakan.set(kunci, hasil);
  return hasil;
}
