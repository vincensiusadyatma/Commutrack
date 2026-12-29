import * as THREE from "three";
import type { V3 } from "./rakit";

type Medan = (x: number, y: number, z: number) => number;

const elips =
  (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): Medan =>
  (x, y, z) => {
    const a = (x - cx) / rx;
    const b = (y - cy) / ry;
    const c = (z - cz) / rz;
    const k = Math.sqrt(a * a + b * b + c * c);
    const p = a / rx;
    const q = b / ry;
    const r = c / rz;
    const m = Math.sqrt(p * p + q * q + r * r);
    return m < 1e-9 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / m;
  };

const kapsul = (a: V3, b: V3, ra: number, rb: number): Medan => {
  const [ax, ay, az] = a;
  const [bx, by, bz] = [b[0] - ax, b[1] - ay, b[2] - az];
  const l2 = bx * bx + by * by + bz * bz;
  const rr = ra - rb;
  const a2 = l2 - rr * rr;
  return (px, py, pz) => {
    const x = px - ax;
    const y = py - ay;
    const z = pz - az;
    const s = x * bx + y * by + z * bz;
    const t = s - l2;
    const ux = x * l2 - bx * s;
    const uy = y * l2 - by * s;
    const uz = z * l2 - bz * s;
    const x2 = ux * ux + uy * uy + uz * uz;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(t) * a2 * t * t * l2 > k) return Math.sqrt(x2 + t * t * l2) / l2 - rb;
    if (Math.sign(s) * a2 * s * s * l2 < k) return Math.sqrt(x2 + s * s * l2) / l2 - ra;
    return (Math.sqrt((x2 * a2) / l2) + s * rr) / l2 - ra;
  };
};

const lebur = (a: number, b: number, k: number) => {
  const h = k - Math.abs(a - b);
  const m = a < b ? a : b;
  return h > 0 ? m - (h * h) / (4 * k) : m;
};
const gabung =
  (k: number, ...m: Medan[]): Medan =>
  (x, y, z) => {
    let d = m[0](x, y, z);
    for (let i = 1; i < m.length; i++) d = lebur(d, m[i](x, y, z), k);
    return d;
  };
const cekung =
  (k: number, dasar: Medan, ...lubang: Medan[]): Medan =>
  (x, y, z) => {
    let d = dasar(x, y, z);
    for (const m of lubang) d = -lebur(-d, m(x, y, z), k);
    return d;
  };
const tebal =
  (m: Medan, t: number): Medan =>
  (x, y, z) =>
    m(x, y, z) - t;
const kembar = (m: (s: 1 | -1) => Medan): [Medan, Medan] => [m(1), m(-1)];

const halus = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const campur = (a: number, b: number, t: number) => a + (b - a) * t;
const deret = (n: number, a: number, b: number) => Array.from({ length: n }, (_, i) => campur(a, b, n > 1 ? i / (n - 1) : 0));

const lempar = (m: Medan, [ox, oy, oz]: V3, [dx, dy, dz]: V3, jauh: number) => {
  let a = 0;
  let fa = m(ox, oy, oz);
  let b = jauh;
  let fb = m(ox + dx * b, oy + dy * b, oz + dz * b);
  if (fa >= 0 || fb <= 0) {
    for (let i = 0; i < 40 && b > 0 && fb > 4e-4; i++) {
      b -= fb * 0.9;
      fb = m(ox + dx * b, oy + dy * b, oz + dz * b);
    }
    return Math.max(0, b);
  }
  let t = b;
  let sisi = 0;
  for (let i = 0; i < 14; i++) {
    t = (a * fb - b * fa) / (fb - fa);
    const f = m(ox + dx * t, oy + dy * t, oz + dz * t);
    if (Math.abs(f) < 3e-4) break;
    if (f > 0) {
      b = t;
      fb = f;
      if (sisi > 0) fa *= 0.5;
      sisi = 1;
    } else {
      a = t;
      fa = f;
      if (sisi < 0) fb *= 0.5;
      sisi = -1;
    }
  }
  return t;
};

export const TULANG = {
  panggul: 0,
  pinggang: 1,
  dada: 2,
  leher: 3,
  kepala: 4,
  lengan: 5,
  hasta: 7,
  tangan: 9,
  paha: 11,
  betis: 13,
  kaki: 15,
  jari: 17,
} as const;
export const INDUK = [-1, 0, 1, 2, 3, 2, 2, 5, 6, 7, 8, 0, 0, 11, 12, 13, 14, 15, 16];
export const SUDUT_LENGAN = (35 * Math.PI) / 180;
const ARAH_LENGAN: V3 = [0, Math.sin(SUDUT_LENGAN), -Math.cos(SUDUT_LENGAN)];
export const PANJANG_LENGAN = 0.285;
export const PANJANG_HASTA = 0.25;

const maju = (p: V3, d: V3, t: number): V3 => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];
const sisi = (p: V3, s: number): V3 => [p[0], p[1] * s, p[2]];
const BAHU: V3 = [-0.01, 0.17, 1.385];
const SIKU = maju(BAHU, ARAH_LENGAN, PANJANG_LENGAN);
const PERGELANGAN = maju(SIKU, ARAH_LENGAN, PANJANG_HASTA);
const PAHA: V3 = [0, 0.088, 0.9];
const LUTUT: V3 = [0.012, 0.098, 0.49];
const TUMIT: V3 = [-0.012, 0.105, 0.085];
const BOLA: V3 = [0.12, 0.119, 0.012];
export const SENDI: V3[] = [
  [0, 0, 0.94],
  [-0.01, 0, 1.03],
  [-0.015, 0, 1.17],
  [-0.015, 0, 1.44],
  [-0.004, 0, 1.51],
  ...[BAHU, SIKU, PERGELANGAN, PAHA, LUTUT, TUMIT, BOLA].flatMap((p) => [p, sisi(p, -1)]),
];

const BAGIAN = { kulit: 0, wajah: 1, baju: 2, celana: 3, rambut: 4, sepatu: 5, tas: 6, ponsel: 7, layar: 8, kain: 9 } as const;
type Bagian = (typeof BAGIAN)[keyof typeof BAGIAN];
type Bobot = (x: number, y: number, z: number) => [number, number, number];
type Bidang = { medan: Medan; min: V3; maks: V3 };
const JANGKAU_TEDUH = 0.1;

class Perajut {
  pos: number[] = [];
  nor: number[] = [];
  sendi: number[] = [];
  bagian: number[] = [];
  ix: number[] = [];
  bidang: Bidang[] = [];
  tercatat = 0;
  teduh: Rinci["teduh"];

  constructor(teduh: Rinci["teduh"]) {
    this.teduh = teduh;
  }

  kisi(nu: number, nv: number, lingkar: boolean, titik: (i: number, v: number) => V3, bentuk: Medan, bagian: Bagian, bobot: Bobot, kerut = 0) {
    const awal = this.pos.length / 3;
    const kolom = lingkar ? nv : nv + 1;
    const e = 0.0015;
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j < kolom; j++) {
        const [x, y, z] = titik(i, j / nv);
        const a = bentuk(x + e, y - e, z - e);
        const b = bentuk(x - e, y - e, z + e);
        const c = bentuk(x - e, y + e, z - e);
        const d = bentuk(x + e, y + e, z + e);
        let nx = a - b - c + d;
        let ny = c + d - a - b;
        let nz = b + d - a - c;
        if (kerut) {
          nx += 2 * kerut * e * Math.sin(z * 71 + 4 * Math.sin(y * 13 + x * 9));
          ny += 2 * kerut * e * Math.sin(z * 53 + 3 * Math.sin(x * 17 - y * 11) + 1.7);
          nz += 2 * kerut * e * Math.sin(z * 64 + 5 * Math.sin(x * 11 + y * 7) + 0.6);
        }
        const l = Math.hypot(nx, ny, nz) || 1;
        this.pos.push(x, y, z);
        this.nor.push(nx / l, ny / l, nz / l);
        this.sendi.push(...bobot(x, y, z));
        this.bagian.push(bagian);
      }
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const k = (j + 1) % kolom;
        const [a, b, c, d] = [awal + i * kolom + j, awal + (i + 1) * kolom + j, awal + (i + 1) * kolom + k, awal + i * kolom + k];
        this.segi(a, b, c);
        this.segi(a, c, d);
      }
  }

  segi(a: number, b: number, c: number) {
    const { pos, nor } = this;
    const [i, j, k] = [a * 3, b * 3, c * 3];
    const ux = pos[j] - pos[i];
    const uy = pos[j + 1] - pos[i + 1];
    const uz = pos[j + 2] - pos[i + 2];
    const vx = pos[k] - pos[i];
    const vy = pos[k + 1] - pos[i + 1];
    const vz = pos[k + 2] - pos[i + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-14) return;
    const hadap = nx * (nor[i] + nor[j] + nor[k]) + ny * (nor[i + 1] + nor[j + 1] + nor[k + 1]) + nz * (nor[i + 2] + nor[j + 2] + nor[k + 2]);
    if (hadap < 0) this.ix.push(a, c, b);
    else this.ix.push(a, b, c);
  }

  kotak(pusat: V3, sumbu: [V3, V3, V3], bagian: Bagian, tulang: number) {
    for (let k = 0; k < 3; k++)
      for (const s of [-1, 1]) {
        const awal = this.pos.length / 3;
        const [n, u, v] = [sumbu[k], sumbu[(k + 1) % 3], sumbu[(k + 2) % 3]];
        const l = Math.hypot(...n);
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          this.pos.push(...[0, 1, 2].map((i) => pusat[i] + s * n[i] + a * u[i] + b * v[i]));
          this.nor.push(...n.map((x) => (s * x) / l));
          this.sendi.push(tulang, tulang, 0);
          this.bagian.push(bagian);
        }
        this.segi(awal, awal + 1, awal + 2);
        this.segi(awal, awal + 2, awal + 3);
      }
  }

  catat(medan: Medan) {
    const min: V3 = [Infinity, Infinity, Infinity];
    const maks: V3 = [-Infinity, -Infinity, -Infinity];
    for (let i = this.tercatat; i < this.pos.length; i++) {
      const k = i % 3;
      min[k] = Math.min(min[k], this.pos[i] - JANGKAU_TEDUH);
      maks[k] = Math.max(maks[k], this.pos[i] + JANGKAU_TEDUH);
    }
    this.tercatat = this.pos.length;
    this.bidang.push({ medan, min, maks });
  }

  jadi() {
    const { pos, nor, sendi, bagian, bidang, teduh } = this;
    const n = pos.length / 3;
    const data = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
      let gelap = 0;
      for (const [d, w] of teduh) {
        const [px, py, pz] = [x + nor[i * 3] * d, y + nor[i * 3 + 1] * d, z + nor[i * 3 + 2] * d];
        let dekat = d;
        for (const { medan, min, maks } of bidang)
          if (px > min[0] && py > min[1] && pz > min[2] && px < maks[0] && py < maks[1] && pz < maks[2]) dekat = Math.min(dekat, medan(px, py, pz));
        gelap += w * (d - dekat);
      }
      data.set([sendi[i * 3], sendi[i * 3 + 1], sendi[i * 3 + 2], 1 - (bagian[i] === BAGIAN.wajah ? 0.3 : 0.7) * Math.min(1, gelap)], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("sendi", new THREE.BufferAttribute(data, 4));
    g.setAttribute("bagian", new THREE.Float32BufferAttribute(bagian, 1));
    g.setIndex(this.ix);
    return g;
  }
}

const T = TULANG;
const bobotBadan: Bobot = (_x, y, z) => {
  const lateral = z > 1.27 ? 0.45 * halus(0.11, 0.2, Math.abs(y)) : 0;
  if (lateral) return [T.dada, T.lengan + +(y < 0), lateral];
  return z < 1.09 ? [T.panggul, T.pinggang, halus(0.96, 1.08, z)] : [T.pinggang, T.dada, halus(1.1, 1.24, z)];
};
const sepanjangLengan = (s: number, y: number, z: number) => (y * s - BAHU[1]) * ARAH_LENGAN[1] + (z - BAHU[2]) * ARAH_LENGAN[2];
const bobotLengan =
  (s: number): Bobot =>
  (_x, y, z) => {
    const i = +(s < 0);
    const t = sepanjangLengan(s, y, z);
    if (t < 0.12) return [T.dada, T.lengan + i, halus(-0.07, 0.07, t)];
    if (t < PANJANG_LENGAN + 0.1) return [T.lengan + i, T.hasta + i, halus(PANJANG_LENGAN - 0.045, PANJANG_LENGAN + 0.045, t)];
    return [T.hasta + i, T.tangan + i, halus(PANJANG_LENGAN + PANJANG_HASTA - 0.025, PANJANG_LENGAN + PANJANG_HASTA + 0.015, t)];
  };
const bobotKaki =
  (s: number): Bobot =>
  (_x, _y, z) => {
    const i = +(s < 0);
    if (z > 0.7) return [T.paha + i, T.panggul, halus(0.82, 0.96, z)];
    if (z > 0.3) return [T.betis + i, T.paha + i, halus(0.43, 0.55, z)];
    return [T.kaki + i, T.betis + i, halus(0.07, 0.12, z)];
  };
const bobotPinggul: Bobot = (_x, y, z) => [T.panggul, T.paha + +(y < 0), halus(0.93, 0.78, z) * halus(0.0, 0.07, Math.abs(y))];
const bobotKepala: Bobot = (_x, _y, z) => (z < 1.475 ? [T.dada, T.leher, halus(1.4, 1.46, z)] : [T.leher, T.kepala, halus(1.475, 1.53, z)]);
const tetap =
  (b: number): Bobot =>
  () => [b, b, 0];

export type Rupa = {
  wanita?: boolean;
  kepala: "pendek" | "samping" | "panjang" | "hijab" | "topi" | "peci";
  lengan: "pendek" | "panjang";
  bawahan: "celana" | "rok";
  perut?: number;
  tunik?: boolean;
  jaket?: boolean;
  tas?: "ransel" | "selempang";
};

type Rinci = {
  badan: [number, number[], number];
  lengan: number;
  kaki: number;
  kepala: [number[], number];
  rambut: [number, number];
  dekat: boolean;
  teduh: [number, number][];
};
const RINCI: Rinci[] = [
  {
    badan: [7, [0.1, 0.2, 0.32, 0.46, 0.62, 0.8, 0.98], 20],
    lengan: 10,
    kaki: 12,
    kepala: [[-76, -58, -47, -40, -35, -30.5, -26.5, -23, -19.5, -15, -9, -3, 3, 9, 16, 25, 37, 51, 66, 79, 90], 26],
    rambut: [9, 26],
    dekat: true,
    teduh: [
      [0.025, 14],
      [0.085, 5],
    ],
  },
  {
    badan: [4, [0.2, 0.44, 0.74], 12],
    lengan: 6,
    kaki: 8,
    kepala: [[-76, -45, -30, -19, -8, 3, 16, 34, 60, 90], 13],
    rambut: [5, 13],
    dekat: false,
    teduh: [[0.05, 10]],
  },
  { badan: [2, [0.4], 7], lengan: 4, kaki: 4, kepala: [[-76, -30, 0, 35, 90], 7], rambut: [3, 7], dekat: false, teduh: [[0.05, 10]] },
];
export const TINGKAT_ORANG = RINCI.length;

const lingkaran = (a: number, e = 0): V3 => [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)];
const PUTAR = 2 * Math.PI;

const kepalaDasar = (w: boolean): Medan => {
  const l = w ? 0.94 : 1;
  const inti = gabung(
    0.03,
    elips(-0.012, 0, 1.622, 0.096, 0.076 * l, 0.082),
    elips(0.028, 0, 1.612, 0.062, 0.063 * l, 0.066),
    elips(0.04, 0, 1.572, 0.053, 0.061 * l, 0.058),
    elips(0.03, 0, 1.53, w ? 0.053 : 0.056, 0.051 * (w ? 0.86 : 1), 0.047),
    elips(w ? 0.069 : 0.071, 0, 1.503, 0.021, 0.026 * (w ? 0.72 : 1), 0.02),
  );
  const mata = kembar((s) => elips(0.112, s * 0.032, 1.594, 0.024, 0.021, 0.0145));
  const bola = kembar((s) => elips(0.0765, s * 0.0315, 1.5925, 0.0165, 0.0155, 0.013));
  const alis = kembar((s) => kapsul([w ? 0.088 : 0.091, s * 0.013, 1.611], [w ? 0.077 : 0.08, s * 0.047, 1.613], 0.0075, 0.006));
  return gabung(
    0.007,
    gabung(0.016, cekung(0.02, inti, ...mata), ...alis),
    ...bola,
    gabung(
      0.011,
      kapsul([0.089, 0, 1.6], [w ? 0.1045 : 0.1085, 0, 1.566], 0.0078, w ? 0.0086 : 0.0108),
      elips(w ? 0.1045 : 0.108, 0, 1.561, 0.011, w ? 0.0088 : 0.0105, 0.009),
      ...kembar((s) => elips(0.0985, s * (w ? 0.0098 : 0.0115), 1.557, 0.01, 0.007, 0.0072)),
    ),
    elips(w ? 0.0935 : 0.092, 0, 1.5355, 0.0105, 0.0225, w ? 0.0066 : 0.0055),
    elips(w ? 0.092 : 0.0905, 0, 1.527, 0.0105, 0.0185, w ? 0.0072 : 0.0062),
  );
};

function wajah(r: Perajut, rinci: Rinci, w: boolean, telinga: boolean) {
  const kulit = kepalaDasar(w);
  const leher = kapsul([-0.022, 0, 1.38], [-0.006, 0, 1.535], w ? 0.05 : 0.057, w ? 0.044 : 0.052);
  const bentuk = gabung(0.022, kulit, leher);
  const [sudut, nv] = rinci.kepala;
  const O: V3 = [0.012, 0, 1.592];
  r.kisi(
    sudut.length - 1,
    nv,
    true,
    (i, v) => {
      const d = lingkaran(PUTAR * v - 0.5 * Math.sin(PUTAR * v), (sudut[i] * Math.PI) / 180);
      return maju(O, d, lempar(kulit, O, d, 0.16));
    },
    bentuk,
    BAGIAN.wajah,
    bobotKepala,
  );
  r.catat(kulit);
  r.kisi(
    2,
    Math.max(5, nv >> 1),
    true,
    (i, v) => {
      const o: V3 = [campur(-0.022, -0.004, i / 2), 0, campur(1.39, 1.545, i / 2)];
      const d = lingkaran(PUTAR * v);
      return maju(o, d, lempar(leher, o, d, 0.12));
    },
    bentuk,
    BAGIAN.kulit,
    bobotKepala,
  );
  r.catat(leher);
  if (!rinci.dekat || !telinga) return;
  for (const s of [1, -1]) {
    const pusat: V3 = [-0.004, s * 0.07, 1.582];
    const daun = cekung(
      0.008,
      gabung(0.01, elips(-0.006, s * 0.0755, 1.588, 0.017, 0.0075, 0.024), elips(0.0, s * 0.0725, 1.564, 0.0095, 0.0065, 0.013)),
      elips(0.004, s * 0.084, 1.586, 0.009, 0.007, 0.014),
    );
    r.kisi(
      5,
      9,
      true,
      (i, v) => {
        const e = campur(0.02, Math.PI * 0.62, i / 5);
        const d: V3 = [Math.cos(PUTAR * v) * Math.sin(e), s * Math.cos(e), Math.sin(PUTAR * v) * Math.sin(e)];
        return maju(pusat, d, lempar(daun, pusat, d, 0.05));
      },
      daun,
      BAGIAN.kulit,
      tetap(T.kepala),
    );
  }
}

const GARIS_RAMBUT: [number, number, number][] = [
  [0, 0.52, 0.64],
  [0.42, 0.56, 0.5],
  [0.82, 0.44, 0.28],
  [1.2, 0.08, 0.02],
  [1.48, -0.13, -0.14],
  [1.75, -0.02, -0.02],
  [2.08, -0.48, -0.54],
  [Math.PI, -0.76, -0.88],
];
const garisRambut = (a: number, k: 1 | 2) => {
  const b = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  let i = 1;
  while (i < GARIS_RAMBUT.length - 1 && GARIS_RAMBUT[i][0] < b) i++;
  const [p, q] = [GARIS_RAMBUT[i - 1], GARIS_RAMBUT[i]];
  return campur(p[k], q[k], halus(p[0], q[0], b));
};

function rambut(r: Perajut, rinci: Rinci, { wanita = false, kepala }: Rupa) {
  const kulit = kepalaDasar(wanita);
  const [nu, nv] = rinci.rambut;
  const O: V3 = [-0.004, 0, 1.604];
  const tertutup = kepala === "topi" || kepala === "peci";
  const gumpal = gabung(
    0.035,
    elips(-0.02, 0, 1.634, 0.111, 0.0905, 0.0965),
    kapsul([0.064, -0.034, 1.684], [0.06, 0.036, 1.69 + (kepala === "samping" ? 0.012 : 0)], 0.023, 0.026),
    ...(wanita ? [elips(-0.045, 0, 1.6, 0.087, 0.088, 0.092)] : []),
  );
  const helai: Medan = (x, y, z) => {
    const a = Math.atan2(y, x + 0.004);
    return gumpal(x, y, z) - 0.0017 * Math.sin(a * 23 + 3 * Math.sin(z * 60)) - 0.0013 * Math.sin(a * 41 + z * 40);
  };
  r.kisi(
    nu,
    nv,
    true,
    (i, v) => {
      const u = i / nu;
      const a = PUTAR * v;
      const d = lingkaran(a, campur(garisRambut(a, wanita || kepala === "samping" ? 2 : 1), tertutup ? 0.62 : Math.PI / 2, u));
      const dasar = lempar(kulit, O, d, 0.16) + 0.0015;
      const penuh = halus(0, 0.2, u) * (tertutup ? 0.4 * halus(1, 0.7, u) : 1);
      return maju(O, d, Math.max(dasar, campur(dasar, lempar(helai, O, d, 0.2), penuh)));
    },
    helai,
    BAGIAN.rambut,
    tetap(T.kepala),
  );
  r.catat(gumpal);
  if (kepala !== "panjang") return;
  const urai = gabung(
    0.05,
    elips(-0.045, 0, 1.6, 0.084, 0.09, 0.092),
    ...kembar((s) => kapsul([-0.062, s * 0.03, 1.56], [-0.088, s * 0.05, 1.34], 0.054, 0.034)),
    ...kembar((s) => kapsul([0.004, s * 0.07, 1.6], [0.022, s * 0.084, 1.41], 0.023, 0.016)),
  );
  const lembut: Medan = (x, y, z) => urai(x, y, z) - 0.0024 * Math.sin(Math.atan2(y, x + 0.03) * 26 + 2 * Math.sin(z * 22));
  r.kisi(
    nu,
    nv,
    false,
    (i, v) => {
      const u = i / nu;
      const buka = campur(1.5, 1.32, halus(0, 0.35, u));
      const o: V3 = [campur(-0.02, -0.05, u), 0, campur(1.66, 1.325, u)];
      const d = lingkaran(campur(buka, PUTAR - buka, v));
      const tepi = halus(0, 0.07, Math.min(v, 1 - v)) * halus(1.02, 0.88, u);
      return maju(o, d, lempar(lembut, o, d, 0.25) * campur(0.74, 1, tepi));
    },
    lembut,
    BAGIAN.rambut,
    (_x, _y, z) => [T.dada, T.kepala, halus(1.34, 1.52, z)],
  );
  r.catat(urai);
}

const medanTorso = ({ wanita, perut = 0, jaket }: Rupa): Medan =>
  tebal(
    wanita
      ? gabung(
          0.07,
          elips(-0.008, 0, 1.25, 0.104, 0.142, 0.19),
          elips(-0.002, 0, 1.05, 0.096, 0.126, 0.14),
          elips(-0.014, 0, 0.92, 0.12, 0.165, 0.12),
          ...kembar((s) => elips(0.062, s * 0.058, 1.262, 0.05, 0.056, 0.052)),
          ...kembar((s) => kapsul([-0.012, s * 0.05, 1.4], [-0.012, s * 0.146, 1.385], 0.05, 0.05)),
          kapsul([-0.02, 0, 1.44], [-0.018, 0, 1.38], 0.05, 0.07),
        )
      : gabung(
          0.06,
          elips(-0.008, 0, 1.255, 0.12, 0.166, 0.2),
          elips(0.002 + 0.035 * perut, 0, 1.05, 0.108 + 0.045 * perut, 0.146 + 0.02 * perut, 0.16),
          elips(-0.012, 0, 0.92, 0.118, 0.156, 0.12),
          ...kembar((s) => elips(0.052, s * 0.072, 1.292, 0.056, 0.076, 0.055)),
          ...kembar((s) => kapsul([-0.014, s * 0.05, 1.405], [-0.012, s * 0.156, 1.386], 0.055, 0.055)),
          kapsul([-0.022, 0, 1.45], [-0.02, 0, 1.38], 0.055, 0.08),
        ),
    jaket ? 0.02 : 0.008,
  );
const medanLengan =
  ({ wanita, jaket }: Rupa) =>
  (s: 1 | -1) => {
    const [k, t] = [wanita ? 0.88 : 1, jaket ? 0.012 : 0];
    const [S, E, W] = [BAHU, SIKU, maju(PERGELANGAN, ARAH_LENGAN, -0.015)].map((p) => sisi(p, s));
    return gabung(0.02, kapsul(S, E, 0.062 * k + t, 0.05 * k + t), kapsul(E, W, 0.05 * k + t, 0.036 * k + t));
  };

function hijab(r: Perajut, rinci: Rinci, rupa: Rupa) {
  const [nu, nv] = rinci.rambut;
  const O: V3 = [0, 0, 1.59];
  const tudung = gabung(
    0.05,
    elips(-0.014, 0, 1.624, 0.113, 0.0905, 0.0985),
    elips(0.016, 0, 1.55, 0.084, 0.077, 0.082),
    elips(-0.015, 0, 1.49, 0.077, 0.074, 0.06),
  );
  const lipat: Medan = (x, y, z) => tudung(x, y, z) - 0.0016 * Math.sin(38 * Math.atan2(z - 1.56, Math.abs(y) + 0.03) + 24 * x);
  r.kisi(
    nu,
    nv,
    true,
    (i, v) => {
      const a = PUTAR * v;
      const tegak = Math.sin(a);
      const bukaan = campur(0.67, tegak > 0 ? 0.8 : 0.93, tegak * tegak);
      const e = campur(bukaan, Math.PI, Math.max(0, (i - 1) / (nu - 1)));
      const d: V3 = [Math.cos(e), Math.cos(a) * Math.sin(e), tegak * Math.sin(e)];
      return maju(O, d, lempar(lipat, O, d, 0.2) - (i ? 0 : 0.016));
    },
    lipat,
    BAGIAN.kain,
    bobotKepala,
  );
  r.catat(tudung);
  const tubuh = gabung(0.07, medanTorso(rupa), ...kembar(medanLengan(rupa)));
  const jurai = gabung(0.06, tebal(tubuh, 0.012), elips(0.04, 0, 1.235, 0.104, 0.15, 0.14), kapsul([-0.012, 0, 1.4], [0.004, 0, 1.53], 0.076, 0.076));
  const ombak: Medan = (x, y, z) => {
    const a = Math.atan2(y, x);
    return jurai(x, y, z) - 0.0045 * halus(1.47, 1.3, z) * (Math.sin(a * 9 + 0.7) + 0.6 * Math.sin(a * 17));
  };
  const pusat: V3 = [0, 0, 1.25];
  const ruas = Math.max(2, nu - 2);
  r.kisi(
    ruas + 1,
    nv,
    true,
    (i, v) => {
      const a = PUTAR * v;
      const samping = Math.sin(a) ** 2;
      const bawah = campur(Math.cos(a) > 0 ? -0.3 : -0.05, 0.27, halus(0.25, 0.95, samping));
      const d = lingkaran(a, campur(bawah, 1.22, Math.max(0, i - 1) / ruas));
      return maju(pusat, d, lempar(ombak, pusat, d, 0.42) - (i ? 0 : 0.009));
    },
    ombak,
    BAGIAN.kain,
    (_x, y, z) => (Math.abs(y) > 0.12 ? [T.dada, T.lengan + +(y < 0), 0.9 * halus(0.12, 0.23, Math.abs(y))] : [T.dada, T.leher, 0.7 * halus(1.4, 1.52, z)]),
  );
  r.catat(jurai);
}

function topi(r: Perajut, rinci: Rinci, peci: boolean) {
  const [, nv] = rinci.rambut;
  const kain = tetap(T.kepala);
  if (peci) {
    const badan: Medan = (x, y, z) => Math.max((Math.hypot((x + 0.012) / 0.111, y / 0.092) - 1) * 0.092, z - 1.739, 1.6 - z);
    const tepi = [0, 0, 0.5, 0.97, 1, 1];
    const lebar = [0.94, 1, 1.01, 1, 0.965, 0];
    r.kisi(
      5,
      nv,
      true,
      (i, v) => {
        const a = PUTAR * v;
        const bawah = 1.636 + 0.008 * Math.cos(a);
        return [-0.012 + Math.cos(a) * 0.109 * lebar[i], Math.sin(a) * 0.0905 * lebar[i], campur(bawah, 1.739, tepi[i])];
      },
      badan,
      BAGIAN.kain,
      kain,
    );
    return r.catat(badan);
  }
  const O: V3 = [-0.012, 0, 1.648];
  const badan = elips(-0.016, 0, 1.646, 0.113, 0.0945, 0.075);
  const nu = rinci.dekat ? 6 : 3;
  r.kisi(
    nu,
    nv,
    true,
    (i, v) => {
      const d = lingkaran(PUTAR * v, campur(-0.06, Math.PI / 2, i / nu));
      return maju(O, d, lempar(badan, O, d, 0.16));
    },
    badan,
    BAGIAN.kain,
    kain,
  );
  r.catat(badan);
  const z = (x: number, y: number) => 1.652 - 0.3 * (x - 0.08) - 2.4 * y * y;
  const lidah: Medan = (x, y, h) => Math.max((Math.hypot((x - 0.07) / 0.115, y / 0.078) - 1) * 0.078, Math.abs(h - z(x, y)) - 0.0035);
  r.kisi(
    4,
    Math.max(4, nv >> 1),
    false,
    (i, v) => {
      const p = [0, 0.96, 1, 0.96, 0][i];
      const a = campur(-1.25, 1.25, v);
      const [x, y] = [0.07 + 0.115 * p * Math.cos(a), 0.078 * p * Math.sin(a)];
      return [x, y, z(x, y) + (2 - i) * 0.00175];
    },
    lidah,
    BAGIAN.kain,
    kain,
  );
}

function baju(r: Perajut, rinci: Rinci, rupa: Rupa) {
  const { wanita, lengan, jaket, tunik } = rupa;
  const [bawah, sudut, nv] = rinci.badan;
  const torso = medanTorso(rupa);
  const [kiri, kanan] = kembar(medanLengan(rupa));
  const panjang = lengan === "panjang" ? 0.515 : 0.2;
  const kelim = tunik ? 0.6 : 0.83;
  const longgar = jaket ? 0.012 : 0;
  const ujung: Medan = (x, y, z) => {
    const turun = tunik ? halus(0.95, 0.55, z) : 0;
    const t = halus(1.05, 0.92, z);
    const [rx, ry] = [campur(0.09, 0.146, t) + 0.026 * turun + longgar, campur(0.13, wanita ? 0.183 : 0.188, t) + 0.024 * turun + longgar];
    const a = Math.atan2(y / ry, (x + 0.016) / rx);
    return (Math.hypot((x + 0.016) / rx, y / ry) - 1 - (0.012 + 0.012 * turun) * Math.sin(a * 9)) * rx * 0.95;
  };
  const kain: Medan = (x, y, z) => (z < 1.06 ? lebur(torso(x, y, z), ujung(x, y, z), 0.03) : torso(x, y, z));
  const bentuk = gabung(0.055, kain, kiri, kanan);
  const zc = 1.27;
  const datar = [kelim, ...deret(bawah + 1, kelim, zc)];
  const kerah = jaket
    ? [
        [0.078, 0.076, 1.462, 0.008],
        [0.071, 0.069, 1.487, 0.006],
        [0.064, 0.062, 1.484, 0.006],
      ]
    : [
        [0.0715, 0.0705, 1.447, 0.02],
        [0.0665, 0.0655, 1.4525, 0.02],
        [0.06, 0.059, 1.446, 0.02],
      ];
  const cincin = datar.length + sudut.length + kerah.length - 1;
  const bobot: Bobot = tunik
    ? (x, y, z) => (z < 0.93 ? [T.panggul, T.paha + +(y < 0), halus(0.93, 0.74, z) * campur(0.8, 1, halus(0, 0.08, Math.abs(y)))] : bobotBadan(x, y, z))
    : bobotBadan;
  r.kisi(
    cincin,
    nv,
    true,
    (i, v) => {
      const a = PUTAR * v;
      const k = i - datar.length;
      if (k >= sudut.length) {
        const [rx, ry, z, miring] = kerah[k - sudut.length];
        return [-0.014 + Math.cos(a) * rx, Math.sin(a) * ry, z - miring * Math.cos(a)];
      }
      const o: V3 = [-0.01, 0, k < 0 ? datar[i] : zc];
      const d = lingkaran(a, k < 0 ? 0 : sudut[k]);
      return maju(o, d, lempar(kain, o, d, 0.4) - (i ? 0 : 0.014));
    },
    bentuk,
    BAGIAN.baju,
    bobot,
    0.55,
  );
  r.catat(kain);
  for (const s of [1, -1] as const) {
    const m = s > 0 ? kiri : kanan;
    const [S, D] = [sisi(BAHU, s), sisi(ARAH_LENGAN, s)];
    const n2: V3 = [0, ARAH_LENGAN[2] * s, -ARAH_LENGAN[1]];
    const ruas = Math.max(2, Math.round((lengan === "panjang" ? 1 : 0.5) * rinci.lengan));
    const ts = [...(rinci.dekat ? [-0.048, -0.03] : [-0.025]), ...deret(ruas, 0, panjang), panjang - 0.004];
    r.kisi(
      ts.length - 1,
      rinci.lengan,
      true,
      (i, v) => {
        const a = PUTAR * v;
        const o = maju(S, D, ts[i]);
        const d: V3 = [Math.cos(a), n2[1] * Math.sin(a), n2[2] * Math.sin(a)];
        return maju(o, d, lempar(m, o, d, 0.12) - (i === ts.length - 1 ? 0.011 : 0));
      },
      bentuk,
      BAGIAN.baju,
      bobotLengan(s),
      0.7,
    );
    r.catat((x, y, z) => Math.max(m(x, y, z), sepanjangLengan(s, y, z) - panjang));
  }
}

function tangan(r: Perajut, rinci: Rinci, { wanita, lengan }: Rupa) {
  const k = wanita ? 0.86 : 1;
  for (const s of [1, -1] as const) {
    const i = +(s < 0);
    const [S, E, W, D] = [BAHU, SIKU, PERGELANGAN, ARAH_LENGAN].map((p) => sisi(p, s));
    const dalam: V3 = [0, ARAH_LENGAN[2] * s, -ARAH_LENGAN[1]];
    const pancar = (v: number): V3 => [Math.cos(PUTAR * v), dalam[1] * Math.sin(PUTAR * v), dalam[2] * Math.sin(PUTAR * v)];
    const kulit = gabung(
      0.02,
      kapsul(S, E, 0.047 * k, 0.038 * k),
      kapsul(E, W, 0.0395 * k, 0.0255 * k),
      kapsul(maju(E, D, 0.03), maju(E, D, 0.1), 0.0425 * k, 0.037 * k),
    );
    const ke = (d: number, x: number, m: number): V3 => {
      const p = maju(maju(W, D, d * k), dalam, m * k);
      return [p[0] + x * k, p[1], p[2]];
    };
    const JEJER = [
      [0.0285, 0.088, 0.066],
      [0.0098, 0.092, 0.074],
      [-0.0088, 0.087, 0.067],
      [-0.026, 0.078, 0.053],
    ];
    const telapak = gabung(
      0.013,
      ...JEJER.map(([x, d]) => kapsul(ke(0.004, x * 0.55, 0.001), ke(d, x, 0.003), 0.0135 * k, 0.0105 * k)),
      kapsul(ke(0.012, 0.012, 0.006), ke(0.05, 0.034, 0.011), 0.0145 * k, 0.012 * k),
    );
    const jari: [V3, V3, V3, number][] = [
      ...JEJER.map(([x, d, p]): [V3, V3, V3, number] => [
        ke(d - 0.008, x, 0.003),
        ke(d + p * 0.48, x * 1.05, 0.009),
        ke(d + p * 0.95, x * 1.04, 0.025),
        0.0092,
      ]),
      [ke(0.03, 0.026, 0.009), ke(0.064, 0.05, 0.018), ke(0.094, 0.054, 0.027), 0.0115],
    ];
    const ruasJari = jari.map(([a, b, c, t]) => gabung(0.006, kapsul(a, b, t * k, t * 0.9 * k), kapsul(b, c, t * 0.9 * k, 0.0066 * k)));
    const m = rinci.dekat ? telapak : gabung(0.012, telapak, ...ruasJari);
    const bentuk = gabung(0.014, kulit, m);
    const mulai = lengan === "panjang" ? 0.47 : 0.17;
    const ruas = lengan === "panjang" ? 1 : Math.max(2, Math.round(rinci.lengan * 0.6));
    r.kisi(
      ruas,
      rinci.lengan,
      true,
      (j, v) => {
        const o = maju(S, D, campur(mulai, 0.54, j / ruas));
        const d = pancar(v);
        return maju(o, d, lempar(kulit, o, d, 0.09));
      },
      bentuk,
      BAGIAN.kulit,
      bobotLengan(s),
    );
    const ujung = rinci.dekat ? 0.1 : 0.166;
    const nu = rinci.dekat ? 6 : Math.max(2, rinci.lengan >> 1);
    r.kisi(
      nu,
      rinci.lengan,
      true,
      (j, v) => {
        if (j === nu) return ke(ujung, 0.002, 0.012);
        const u = j / nu;
        const o = ke(campur(-0.006, ujung - 0.012, Math.min(1, u * 1.12)), 0.002, u > 0.6 ? 0.008 : 0.003);
        const d = pancar(v);
        return maju(o, d, lempar(m, o, d, 0.07));
      },
      bentuk,
      BAGIAN.kulit,
      tetap(T.tangan + i),
    );
    r.catat(gabung(0.014, kulit, telapak));
    if (rinci.dekat)
      jari.forEach(([a, b, c], j) => {
        const sumbu = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
        const p = new THREE.Vector3(1, 0, 0).addScaledVector(sumbu, -sumbu.x).normalize();
        const q = new THREE.Vector3().crossVectors(sumbu, p);
        r.kisi(
          4,
          6,
          true,
          (n, v) => {
            if (n === 4) return maju(c, sumbu.toArray(), 0.0064 * k);
            const t = [0, 0.36, 0.7, 1][n];
            const o = (t < 0.5 ? a.map((x, l) => campur(x, b[l], t * 2)) : b.map((x, l) => campur(x, c[l], t * 2 - 1))) as V3;
            const w = PUTAR * v;
            const d = p.clone().multiplyScalar(Math.cos(w)).addScaledVector(q, Math.sin(w)).toArray();
            return maju(o, d, lempar(ruasJari[j], o, d, 0.03));
          },
          ruasJari[j],
          BAGIAN.kulit,
          tetap(T.tangan + i),
        );
      });
    if (s > 0) continue;
    const pusat = ke(0.098, 0.004, 0.03);
    const [u, v, n]: [V3, V3, V3] = [[0.036, 0, 0], D.map((x) => x * 0.074) as V3, dalam.map((x) => x * 0.0042) as V3];
    r.kotak(pusat, [u, v, n], BAGIAN.ponsel, T.tangan + i);
    r.kotak(maju(pusat, dalam, 0.0044), [u.map((x) => x * 0.92) as V3, v.map((x) => x * 0.94) as V3, n.map((x) => x * 0.06) as V3], BAGIAN.layar, T.tangan + i);
  }
}

function celana(r: Perajut, rinci: Rinci, { wanita }: Rupa) {
  const nv = rinci.kaki;
  const k = wanita ? 0.94 : 1;
  const [kiri, kanan] = kembar((s) =>
    gabung(
      0.03,
      kapsul([-0.005, s * 0.082, 0.86], sisi(LUTUT, s), 0.092 * k, 0.063 * k),
      kapsul(sisi(LUTUT, s), [-0.014, s * 0.105, 0.07], 0.063 * k, 0.057 * k),
    ),
  );
  const pinggul = gabung(
    0.045,
    elips(-0.012, 0, 0.935, 0.118, wanita ? 0.166 : 0.157, 0.1),
    ...kembar((s) => elips(-0.052, s * 0.066, 0.895, 0.088, 0.086, 0.09)),
  );
  const bentuk = gabung(0.04, pinggul, kiri, kanan);
  const nu = Math.max(2, Math.round(nv * 0.4));
  r.kisi(
    nu + 1,
    Math.round(nv * 1.4),
    true,
    (i, v) => {
      if (i > nu) return [-0.012, 0, 0.83];
      const o: V3 = [-0.012, 0, campur(0.985, 0.8, i / nu)];
      const d = lingkaran(PUTAR * v);
      return maju(o, d, lempar(bentuk, o, d, 0.3));
    },
    bentuk,
    BAGIAN.celana,
    bobotPinggul,
    0.4,
  );
  for (const s of [1, -1] as const) {
    const m = s > 0 ? kiri : kanan;
    const zs = [...deret(Math.max(3, Math.round(nv * 0.8)), 0.85, 0.062), 0.066];
    r.kisi(
      zs.length - 1,
      nv,
      true,
      (i, v) => {
        const z = zs[i];
        const [p, q, w] = z > LUTUT[2] ? [PAHA, LUTUT, (0.9 - z) / 0.41] : [LUTUT, TUMIT, (0.49 - z) / 0.405];
        const o: V3 = [campur(p[0], q[0], w), s * campur(p[1], q[1], w), z];
        const d = lingkaran(PUTAR * v);
        return maju(o, d, lempar(m, o, d, 0.15) - (i === zs.length - 1 ? 0.012 : 0));
      },
      bentuk,
      BAGIAN.celana,
      bobotKaki(s),
      0.6,
    );
  }
  r.catat(bentuk);
}

function rok(r: Perajut, rinci: Rinci) {
  const bentuk: Medan = (x, y, z) => {
    const t = halus(0.93, 0.1, z);
    const p = halus(1.02, 0.9, z);
    const [rx, ry] = [campur(0.1, 0.13, p) + 0.075 * t, campur(0.128, 0.172, p) + 0.05 * t];
    const a = Math.atan2(y / ry, (x + 0.01) / rx);
    return (Math.hypot((x + 0.01) / rx, y / ry) - 1 - t * (0.05 * Math.sin(a * 8 + 0.6) + 0.025 * Math.sin(a * 17))) * rx * 0.8;
  };
  const zs = [...deret(Math.max(3, Math.round(rinci.kaki * 0.8)), 1, 0.085), 0.09];
  r.kisi(
    zs.length - 1,
    Math.round(rinci.kaki * 2.2),
    true,
    (i, v) => {
      const o: V3 = [-0.01, 0, zs[i]];
      const d = lingkaran(PUTAR * v);
      return maju(o, d, lempar(bentuk, o, d, 0.35) - (i === zs.length - 1 ? 0.018 : 0));
    },
    bentuk,
    BAGIAN.celana,
    (_x, y, z) => {
      const i = +(y < 0);
      const luar = halus(0, 0.1, Math.abs(y));
      if (z > 0.68) return [T.panggul, T.paha + i, halus(0.94, 0.74, z) * campur(0.6, 1, luar)];
      return [T.paha + i, T.betis + i, halus(0.58, 0.4, z) * campur(0.7, 1, luar)];
    },
  );
  r.catat(bentuk);
}

function sepatu(r: Perajut, rinci: Rinci) {
  const nv = rinci.dekat ? 10 : Math.max(4, rinci.lengan);
  const nu = rinci.dekat ? 9 : Math.max(3, rinci.lengan >> 1);
  for (const s of [1, -1] as const) {
    const y0 = s * TUMIT[1];
    const serong = s * 0.12;
    const badan = gabung(
      0.03,
      elips(0.13, 0, 0.034, 0.066, 0.045, 0.033),
      elips(0.06, 0, 0.042, 0.095, 0.04, 0.042),
      elips(-0.038, 0, 0.045, 0.046, 0.036, 0.046),
      kapsul([-0.014, 0, 0.06], [-0.014, 0, 0.115], 0.041, 0.038),
    );
    const m: Medan = (x, y, z) => Math.max(badan(x + serong * (y - y0), y - y0 - serong * x, z), 0.004 - z);
    r.kisi(
      nu,
      nv,
      true,
      (i, v) => {
        const t = Math.sin(campur(-Math.PI / 2, Math.PI / 2, i / nu));
        const x = 0.052 + 0.062 * t;
        const tajam = (Math.sign(t) * Math.max(0, Math.abs(t) - 0.55)) / 0.45;
        const c = Math.sqrt(Math.max(0, 1 - tajam * tajam));
        const o: V3 = [x, y0 + serong * x, 0.034];
        const d: V3 = [tajam, Math.cos(PUTAR * v) * c, Math.sin(PUTAR * v) * c];
        return maju(o, d, lempar(m, o, d, 0.16));
      },
      m,
      BAGIAN.sepatu,
      (x) => [T.kaki + +(s < 0), T.jari + +(s < 0), halus(0.095, 0.145, x)],
    );
    r.catat(m);
  }
}

function tas(r: Perajut, rinci: Rinci, rupa: Rupa) {
  const ransel = rupa.tas === "ransel";
  const pusat: V3 = ransel ? [(rupa.wanita ? -0.165 : -0.185) - (rupa.jaket ? 0.012 : 0), 0, 1.175] : [0.012, 0.212, 0.86];
  const [hx, hy, hz, jari] = ransel ? [0.028, 0.095, 0.155, 0.042] : [0.088, 0.012, 0.062, 0.022];
  const kotak: Medan = (x, y, z) => {
    const [a, b, c] = [Math.abs(x - pusat[0]) - hx, Math.abs(y - pusat[1]) - hy, Math.abs(z - pusat[2]) - hz];
    return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - jari;
  };
  const m = ransel ? gabung(0.02, kotak, elips(pusat[0] - 0.05, 0, 1.1, 0.04, 0.085, 0.085)) : kotak;
  const nv = Math.max(6, rinci.kaki);
  const nu = Math.max(3, nv >> 1);
  r.kisi(
    nu,
    nv,
    true,
    (i, v) => {
      const d = lingkaran(PUTAR * v, campur(-Math.PI / 2, Math.PI / 2, i / nu));
      const o: V3 = [pusat[0] + d[0] * hx * 0.9, pusat[1] + d[1] * hy * 0.9, pusat[2] + d[2] * hz * 0.85];
      return maju(o, d, lempar(m, o, d, 0.16));
    },
    m,
    BAGIAN.tas,
    tetap(ransel ? T.dada : T.panggul),
  );
  r.catat(m);
  if (!rinci.dekat) return;
  const torso = tebal(medanTorso(rupa), 0.006);
  const tali = (daftar: V3[], lebar: number, n: number) => {
    const garis = new THREE.CatmullRomCurve3(daftar.map((p) => new THREE.Vector3(...p)));
    const di = (t: number) => {
      const p = garis.getPoint(Math.min(1, Math.max(0, t)));
      const o: V3 = [-0.01, 0, Math.min(p.z, 1.3)];
      const d = new THREE.Vector3(p.x - o[0], p.y, p.z - o[2]).normalize();
      return { p: new THREE.Vector3(...maju(o, d.toArray(), lempar(torso, o, d.toArray(), 0.4))), d };
    };
    r.kisi(
      n,
      3,
      false,
      (i, v) => {
        const { p, d } = di(i / n);
        const arah = di((i + 0.5) / n).p.sub(di((i - 0.5) / n).p);
        const samping = arah.cross(d).normalize();
        const w = Math.round(v * 3);
        return p
          .addScaledVector(samping, (v - 0.5) * lebar)
          .addScaledVector(d, w % 3 ? 0.004 : -0.004)
          .toArray();
      },
      torso,
      BAGIAN.tas,
      bobotBadan,
    );
  };
  if (ransel)
    for (const s of [1, -1])
      tali(
        [
          [-0.12, s * 0.07, 1.27],
          [-0.07, s * 0.082, 1.38],
          [0.0, s * 0.088, 1.42],
          [0.07, s * 0.092, 1.35],
          [0.1, s * 0.1, 1.23],
          [0.06, s * 0.135, 1.11],
          [-0.03, s * 0.145, 1.05],
        ],
        0.043,
        14,
      );
  else
    tali(
      [
        [0.02, 0.16, 0.93],
        [0.08, 0.08, 1.08],
        [0.1, -0.01, 1.24],
        [0.05, -0.08, 1.37],
        [-0.02, -0.1, 1.41],
        [-0.08, -0.05, 1.33],
        [-0.1, 0.03, 1.18],
        [-0.08, 0.11, 1.03],
        [-0.02, 0.16, 0.93],
      ],
      0.026,
      26,
    );
}

export function rajutOrang(rupa: Rupa, tingkat: number) {
  const rinci = RINCI[tingkat];
  const r = new Perajut(rinci.teduh);
  if (rupa.bawahan === "rok") rok(r, rinci);
  else celana(r, rinci, rupa);
  baju(r, rinci, rupa);
  tangan(r, rinci, rupa);
  sepatu(r, rinci);
  wajah(r, rinci, Boolean(rupa.wanita), rupa.kepala !== "hijab" && rupa.kepala !== "panjang");
  if (rupa.kepala === "hijab") hijab(r, rinci, rupa);
  else rambut(r, rinci, rupa);
  if (rupa.kepala === "topi" || rupa.kepala === "peci") topi(r, rinci, rupa.kepala === "peci");
  if (rupa.tas) tas(r, rinci, rupa);
  return r.jadi();
}
