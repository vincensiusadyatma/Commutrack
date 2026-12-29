import * as THREE from "three";
import { panjangSiklus } from "@/lib/peta/jalan";
import type { V3 } from "./rakit";
import { INDUK, PANJANG_HASTA, PANJANG_LENGAN, SENDI, SUDUT_LENGAN, TULANG } from "./tubuh";

const T = TULANG;
const RAD = Math.PI / 180;
const PUTAR = 2 * Math.PI;
export const KOLOM_RANGKA = SENDI.length * 3;

const jepit = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const halus = (x: number) => {
  const t = jepit(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const campur = (a: number, b: number, t: number) => a + (b - a) * t;
const desir = (t: number, k: number) => 0.6 * Math.sin(t * (0.83 + 0.13 * k) + k * 2.1) + 0.4 * Math.sin(t * (1.61 + 0.21 * k) + k * 4.7);

type Qua = readonly [number, number, number, number];
type Lengan = readonly [Qua, Qua, Qua];
const vek = (p: V3) => new THREE.Vector3(...p);
const angka = (q: THREE.Quaternion): Qua => [q.x, q.y, q.z, q.w];
const SUMBU_X = vek([1, 0, 0]);
const arahLengan = (s: number) => vek([0, s * Math.sin(SUDUT_LENGAN), -Math.cos(SUDUT_LENGAN)]);
const engselSiku = (s: number) => arahLengan(s).cross(SUMBU_X).normalize();
const putar = (sumbu: THREE.Vector3, derajat: number) => new THREE.Quaternion().setFromAxisAngle(sumbu, derajat * RAD);

const raih = (s: 1 | -1, target: V3, kutub: V3, telapak = 0, tekuk = 0): Lengan => {
  const t = vek(target).sub(vek(SENDI[T.lengan + +(s < 0)]));
  const D = Math.min(t.length(), PANJANG_LENGAN + PANJANG_HASTA - 0.004);
  t.normalize();
  const p = vek(kutub).addScaledVector(t, -vek(kutub).dot(t)).normalize();
  const b = Math.acos((PANJANG_LENGAN ** 2 + D * D - PANJANG_HASTA ** 2) / (2 * PANJANG_LENGAN * D));
  const u = t.clone().multiplyScalar(Math.cos(b)).addScaledVector(p, Math.sin(b));
  const f = t.clone().multiplyScalar(D).addScaledVector(u, -PANJANG_LENGAN).normalize();
  const h = new THREE.Vector3().crossVectors(u, f).normalize();
  const [d0, h0] = [arahLengan(s), engselSiku(s)];
  const asal = new THREE.Matrix4().makeBasis(d0, h0, new THREE.Vector3().crossVectors(d0, h0));
  const tuju = new THREE.Matrix4().makeBasis(u, h, new THREE.Vector3().crossVectors(u, h));
  return [
    angka(new THREE.Quaternion().setFromRotationMatrix(tuju.multiply(asal.transpose()))),
    angka(new THREE.Quaternion().setFromAxisAngle(h0, u.angleTo(f)).multiply(putar(d0, s * telapak))),
    angka(putar(SUMBU_X, s * tekuk)),
  ];
};
const cermin = ([x, y, z]: V3): V3 => [x, -y, z];
const duaTangan = (target: V3, kutub: V3, telapak = 0, tekuk = 0): [Lengan, Lengan] => [
  raih(1, target, kutub, telapak, tekuk),
  raih(-1, cermin(target), cermin(kutub), telapak, tekuk),
];
const SIKAP = {
  bebas: [null, null],
  ponsel: [null, raih(-1, [0.265, -0.045, 1.175], [-0.25, -0.5, -1], -55, 12)],
  silang: [raih(1, [0.165, -0.115, 1.2], [-0.2, 0.6, -1], 40), raih(-1, [0.2, 0.1, 1.225], [-0.2, -0.6, -1], 40)],
  pegang: [null, raih(-1, [0.27, -0.11, 1.625], [0.1, -1, -0.5], 20)],
  saku: duaTangan([0.075, 0.195, 0.925], [-1, 0.55, 0.1], 10),
  tali: [null, raih(-1, [0.13, -0.1, 1.25], [-0.15, -0.8, -1], 50, 25)],
  bicara: [raih(1, [0.27, 0.15, 1.1], [-0.3, 0.5, -1], -40, 6), raih(-1, [0.2, -0.17, 1.02], [-0.4, -0.5, -1], -30)],
  tunjuk: [raih(1, [0.3, 0.21, 1.23], [-0.2, 0.6, -1], -60, -10), raih(-1, [0.24, -0.1, 1.09], [-0.3, -0.6, -1], -45, 8)],
  jam: [raih(1, [0.235, 0.0, 1.21], [-0.1, 0.8, -0.7], 70), null],
  pangku: duaTangan([0.315, 0.085, 1.0], [-0.4, 0.8, -0.5], 10),
  pangkuPonsel: [raih(1, [0.25, 0.052, 1.115], [-0.25, 0.7, -0.8], -62, 10), raih(-1, [0.255, -0.05, 1.115], [-0.25, -0.7, -0.8], -58, 12)],
  dekap: [raih(1, [0.255, -0.01, 1.01], [-0.3, 0.8, -0.6], 10), raih(-1, [0.25, 0.015, 1.03], [-0.3, -0.8, -0.6], 10)],
} satisfies Record<string, readonly [Lengan | null, Lengan | null]>;
export type NamaSikap = keyof typeof SIKAP;

const siklus = (kunci: [number, number][], f: number) => {
  const n = kunci.length;
  let i = 0;
  while (i < n - 1 && kunci[i + 1][0] <= f) i++;
  const di = (k: number): [number, number] => {
    const [a, b] = kunci[((k % n) + n) % n];
    return [a + Math.floor(k / n), b];
  };
  const [p0, p1, p2, p3] = [di(i - 1), di(i), di(i + 1), di(i + 2)];
  const h = p2[0] - p1[0];
  const m1 = (h * (p2[1] - p0[1])) / (p2[0] - p0[0]);
  const m2 = (h * (p3[1] - p1[1])) / (p3[0] - p1[0]);
  const u = (f - p1[0]) / h;
  return (2 * u ** 3 - 3 * u ** 2 + 1) * p1[1] + (u ** 3 - 2 * u ** 2 + u) * m1 + (3 * u ** 2 - 2 * u ** 3) * p2[1] + (u ** 3 - u ** 2) * m2;
};
const N_TABEL = 96;
const tabel = (...kunci: [number, number][]) => Float32Array.from({ length: N_TABEL + 1 }, (_, i) => RAD * siklus(kunci, (i % N_TABEL) / N_TABEL));
const baca = (t: Float32Array, f: number) => {
  const x = (f - Math.floor(f)) * N_TABEL;
  const i = x | 0;
  return t[i] + (t[i + 1] - t[i]) * (x - i);
};
const PIJAK = { jalan: 0.62, lari: 0.28 };
const TAPAK_JALAN = tabel(
  [0, 19],
  [0.06, 6],
  [0.12, 0],
  [0.34, 0],
  [0.44, -9],
  [0.52, -22],
  [0.58, -45],
  [0.63, -62],
  [0.71, -50],
  [0.8, -14],
  [0.89, 10],
  [0.96, 19],
);
const TAPAK_LARI = tabel([0, 6], [0.05, 0], [0.13, 0], [0.2, -20], [0.28, -56], [0.38, -82], [0.55, -64], [0.74, -16], [0.9, 8]);

const JEJAK = { tumit: 0.058, bola: 0.132, ujung: 0.186, mata: 0.085 };
const kaki = { x: 0, z: 0, tapak: 0, jari: 0 };
function pijakan(h: number, D: number, depan: number, L: number, k: number, lari: number) {
  const t = h / D;
  const putaran = campur(k * baca(TAPAK_JALAN, t * PIJAK.jalan), baca(TAPAK_LARI, t * PIJAK.lari), lari);
  const [c, s] = [Math.cos(putaran), Math.sin(putaran)];
  const x = depan - L * h;
  kaki.tapak = putaran;
  kaki.jari = 0;
  if (putaran >= 0) {
    kaki.x = x - JEJAK.tumit + JEJAK.tumit * c - JEJAK.mata * s;
    kaki.z = JEJAK.tumit * s + JEJAK.mata * c;
    return;
  }
  const lepas = halus((t - 0.8) / 0.2);
  const b = campur(JEJAK.bola, JEJAK.ujung, lepas);
  kaki.x = x + b - b * c - JEJAK.mata * s;
  kaki.z = -b * s + JEJAK.mata * c;
  kaki.jari = -putaran * (1 - lepas);
}
function langkahKaki(h: number, D: number, depan: number, L: number, k: number, lari: number) {
  if (h < D) return pijakan(h, D, depan, L, k, lari);
  pijakan(D, D, depan, L, k, lari);
  const { x: x0, z: z0 } = kaki;
  pijakan(0, D, depan, L, k, lari);
  const { x: x1, z: z1 } = kaki;
  const u = (h - D) / (1 - D);
  const [u2, u3] = [u * u, u * u * u];
  const laju = -L * (1 - D);
  kaki.x = (2 * u3 - 3 * u2 + 1) * x0 + (u3 - 2 * u2 + u) * 0.15 * laju + (3 * u2 - 2 * u3) * x1 + (u3 - u2) * 0.6 * laju;
  const angkat = campur(k * 0.05 * Math.sin(Math.PI * Math.min(1, u / 0.55)), 0.21 * Math.sin(Math.PI * Math.min(1, u ** 0.8 / 0.95)), lari);
  kaki.z = campur(z0, z1, halus(u)) + angkat;
  kaki.tapak = campur(k * baca(TAPAK_JALAN, campur(PIJAK.jalan, 1, u)), baca(TAPAK_LARI, campur(PIJAK.lari, 1, u)), lari);
  kaki.jari = 0;
}

export type Raga = {
  waktu: number;
  laju: number;
  fase: number;
  langkah: number;
  beban: number;
  kuda: readonly [number, number, number];
  toleh: number;
  angguk: number;
  telengk: number;
  condong: number;
  goyang: number;
  dari: NamaSikap;
  ke: NamaSikap;
  alih: number;
  duduk: number;
  kursi: number;
};

const Q = new Float64Array(11 * 4);
const P = new Float64Array(11 * 3);
const q = new Float64Array(4);
const R = new Float64Array(9);
const H = new Float64Array(6);
const A = new Float64Array(12);
const SELISIH = SENDI.map((p, i) => (INDUK[i] < 0 ? p : p.map((x, k) => x - SENDI[INDUK[i]][k])) as V3);
const satuan = (v: V3): V3 => v.map((x) => x / Math.hypot(...v)) as V3;
const silang = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dasarRuas = (a: number, b: number) => {
  const d = SENDI[b].map((x, k) => x - SENDI[a][k]) as V3;
  const u = satuan(d);
  const h = satuan([-u[0] * u[1], 1 - u[1] * u[1], -u[2] * u[1]]);
  return { panjang: Math.hypot(...d), basis: [u, h, silang(u, h)] };
};
const PAHA = [0, 1].map((i) => dasarRuas(T.paha + i, T.betis + i));
const BETIS = [0, 1].map((i) => dasarRuas(T.betis + i, T.kaki + i));
const L1 = PAHA[0].panjang;
const L2 = BETIS[0].panjang;
const JANGKAU_KAKI = (L1 + L2) * 0.998;
const SIKU = [1, -1].map((s) => engselSiku(s).toArray());
const POROS = [1, -1].map((s) => arahLengan(s).toArray());
const DEPAN = [1, 0, 0] as const;

const dariEuler = (roll: number, pitch: number, yaw: number) => {
  const [cr, sr, cp, sp, cy, sy] = [Math.cos(roll / 2), Math.sin(roll / 2), Math.cos(pitch / 2), Math.sin(pitch / 2), Math.cos(yaw / 2), Math.sin(yaw / 2)];
  q[0] = sr * cp * cy - cr * sp * sy;
  q[1] = cr * sp * cy + sr * cp * sy;
  q[2] = cr * cp * sy - sr * sp * cy;
  q[3] = cr * cp * cy + sr * sp * sy;
};
const kaliSumbu = (sumbu: readonly number[], besar: number) => {
  const s = Math.sin(besar / 2);
  const [x, y, z, w] = q;
  const [a, b, c, d] = [sumbu[0] * s, sumbu[1] * s, sumbu[2] * s, Math.cos(besar / 2)];
  q[0] = w * a + x * d + y * c - z * b;
  q[1] = w * b - x * c + y * d + z * a;
  q[2] = w * c + x * b - y * a + z * d;
  q[3] = w * d - x * a - y * b - z * c;
};
const lawan = (i: number) => {
  const [a, b, c, d] = [-Q[i * 4], -Q[i * 4 + 1], -Q[i * 4 + 2], Q[i * 4 + 3]];
  const [x, y, z, w] = q;
  q[0] = d * x + a * w + b * z - c * y;
  q[1] = d * y - a * z + b * w + c * x;
  q[2] = d * z + a * y - b * x + c * w;
  q[3] = d * w - a * x - b * y - c * z;
};
const menuju = (sasaran: Qua, t: number) => {
  const searah = q[0] * sasaran[0] + q[1] * sasaran[1] + q[2] * sasaran[2] + q[3] * sasaran[3] < 0 ? -t : t;
  let l = 0;
  for (let k = 0; k < 4; k++) l += (q[k] = q[k] * (1 - t) + sasaran[k] * searah) ** 2;
  l = 1 / Math.sqrt(l);
  for (let k = 0; k < 4; k++) q[k] *= l;
};
const padukan = (dari: Qua | undefined, ke: Qua | undefined, t: number) => {
  if (!dari && !ke) return;
  const bebas: Qua = [q[0], q[1], q[2], q[3]];
  if (dari) q.set(dari);
  menuju(ke ?? bebas, t);
};
const sudut = (sumbu: readonly number[], besar: number) => {
  q.fill(0);
  q[3] = 1;
  kaliSumbu(sumbu, besar);
};
const sambung = (i: number) => {
  const p = INDUK[i];
  const [a, b, c, d] = [Q[p * 4], Q[p * 4 + 1], Q[p * 4 + 2], Q[p * 4 + 3]];
  const [x, y, z, w] = q;
  Q[i * 4] = d * x + a * w + b * z - c * y;
  Q[i * 4 + 1] = d * y - a * z + b * w + c * x;
  Q[i * 4 + 2] = d * z + a * y - b * x + c * w;
  Q[i * 4 + 3] = d * w - a * x - b * y - c * z;
  const [vx, vy, vz] = SELISIH[i];
  const [tx, ty, tz] = [2 * (b * vz - c * vy), 2 * (c * vx - a * vz), 2 * (a * vy - b * vx)];
  P[i * 3] = P[p * 3] + vx + d * tx + b * tz - c * ty;
  P[i * 3 + 1] = P[p * 3 + 1] + vy + d * ty + c * tx - a * tz;
  P[i * 3 + 2] = P[p * 3 + 2] + vz + d * tz + a * ty - b * tx;
};
const dariKuaternion = (i: number) => {
  const [x, y, z, w] = [Q[i * 4], Q[i * 4 + 1], Q[i * 4 + 2], Q[i * 4 + 3]];
  R[0] = 1 - 2 * (y * y + z * z);
  R[1] = 2 * (x * y - z * w);
  R[2] = 2 * (x * z + y * w);
  R[3] = 2 * (x * y + z * w);
  R[4] = 1 - 2 * (x * x + z * z);
  R[5] = 2 * (y * z - x * w);
  R[6] = 2 * (x * z - y * w);
  R[7] = 2 * (y * z + x * w);
  R[8] = 1 - 2 * (x * x + y * y);
};
const dariRuas = ([a, b, c]: V3[], ux: number, uy: number, uz: number, hx: number, hy: number, hz: number) => {
  const [tx, ty, tz] = [uy * hz - uz * hy, uz * hx - ux * hz, ux * hy - uy * hx];
  for (let k = 0; k < 3; k++) {
    R[k] = ux * a[k] + hx * b[k] + tx * c[k];
    R[3 + k] = uy * a[k] + hy * b[k] + ty * c[k];
    R[6 + k] = uz * a[k] + hz * b[k] + tz * c[k];
  }
};
const dariTapak = (naik: number, arah: number) => {
  const [c, s, cy, sy] = [Math.cos(naik), Math.sin(naik), Math.cos(arah), Math.sin(arah)];
  R[0] = cy * c;
  R[1] = -sy;
  R[2] = -cy * s;
  R[3] = sy * c;
  R[4] = cy;
  R[5] = -sy * s;
  R[6] = s;
  R[7] = 0;
  R[8] = c;
};
const tulis = (m: ArrayLike<number>, keluar: Float32Array, o: number, tulang: number, x: number, y: number, z: number) => {
  const [bx, by, bz] = SENDI[tulang];
  const tx = x - R[0] * bx - R[1] * by - R[2] * bz;
  const ty = y - R[3] * bx - R[4] * by - R[5] * bz;
  const tz = z - R[6] * bx - R[7] * by - R[8] * bz;
  for (let i = 0, k = o + tulang * 12; i < 3; i++, k += 4) {
    const [a, b, c] = [m[i], m[4 + i], m[8 + i]];
    keluar[k] = a * R[0] + b * R[3] + c * R[6];
    keluar[k + 1] = a * R[1] + b * R[4] + c * R[7];
    keluar[k + 2] = a * R[2] + b * R[5] + c * R[8];
    keluar[k + 3] = a * tx + b * ty + c * tz + m[12 + i];
  }
};

export function rangkai(r: Raga, m: ArrayLike<number>, keluar: Float32Array, o: number) {
  const { waktu: t, laju, beban: b, duduk: u, toleh, angguk } = r;
  const jalan = halus(laju / 0.5) * (1 - u);
  const lari = halus((laju - 2.5) / 0.8);
  const L = panjangSiklus(laju) * r.langkah;
  const k = Math.min(1.15, L / 1.4);
  const a = PUTAR * r.fase;
  const [sa, ca, s2, c2] = [Math.sin(a), Math.cos(a), Math.sin(2 * a), Math.cos(2 * a)];
  const napas = Math.sin((PUTAR * t) / 4.2);

  const depan = campur(L / 4 - 0.025, 0.31, lari);
  const jauh = Math.min(0.45, L / 4 - 0.037);
  const turun = Math.max(0.006, 0.8 - Math.sqrt(0.66 - jauh * jauh));
  const gerak = (diam: number, j: number, l: number) => campur(diam, campur(j, l, lari), jalan) * (1 - u);
  const px = gerak(0.004 * desir(t, 1), 0.012 * k * s2, 0) - 0.02 * u;
  const py = gerak(0.042 * b + 0.004 * desir(t, 2), 0.02 * Math.sin(a - 0.31), 0.012 * Math.sin(a - 0.2));
  let pz = campur(
    0.94 + gerak(-0.004 - 0.012 * Math.abs(b), -0.004 - (turun - 0.004) * (0.5 + 0.5 * c2), -0.045 + 0.04 * Math.cos(2 * a - PUTAR * 0.78)),
    r.kursi + 0.105,
    u,
  );
  const bungkuk = Math.sin(Math.PI * u);
  const miringPanggul = gerak(0.062 * b + 0.004 * desir(t, 3), 0.07 * k * Math.sin(a + 0.5), 0.05 * Math.sin(a + 0.4)) + 0.3 * r.goyang;
  const majuPanggul = gerak(0, 0.045, 0.13) - 0.14 * u + 0.3 * bungkuk + 0.35 * r.condong;
  const belokPanggul = gerak(-0.04 * b, -0.095 * k * ca, -0.15 * ca);
  const miringDada = gerak(-0.022 * b + 0.01 * desir(t, 4), -0.018 * k * Math.sin(a + 0.5), -0.015 * sa) + 0.012 * u * desir(t, 4) + r.goyang;
  const majuDada = gerak(0.035, 0.07 + 0.015 * c2, 0.2) + 0.012 * napas + 0.03 * u + 0.5 * bungkuk + r.condong;
  const belokDada = gerak(0.02 * desir(t, 5), 0.11 * k * ca, 0.22 * ca) + 0.2 * toleh;

  dariEuler(miringPanggul, majuPanggul, belokPanggul);
  Q.set(q);
  dariKuaternion(0);
  for (let i = 0; i < 2; i++) {
    const [x, y, z] = SELISIH[T.paha + i];
    H[i * 3] = px + R[0] * x + R[1] * y + R[2] * z;
    H[i * 3 + 1] = py + R[3] * x + R[4] * y + R[5] * z;
    H[i * 3 + 2] = R[6] * x + R[7] * y + R[8] * z;
  }
  const D = campur(PIJAK.jalan - 0.05 * halus(laju - 1.2), PIJAK.lari, lari);
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1;
    const h = r.fase + 0.5 * i;
    langkahKaki(h - Math.floor(h), D, depan, Math.max(L, 0.05), k, lari);
    const [diamX, diamY, diamArah] = [r.kuda[i], s * (0.1 + r.kuda[2]), s * (0.08 + 1.4 * r.kuda[2])];
    const g = i * 6;
    A[g] = campur(campur(diamX, kaki.x, jalan), 0.43 + 0.6 * r.kuda[i], u);
    A[g + 1] = campur(campur(diamY, s * campur(0.062, 0.04, lari), jalan), s * (0.105 + 0.4 * r.kuda[2]), u);
    A[g + 2] = campur(campur(JEJAK.mata, kaki.z, jalan), JEJAK.mata, u);
    A[g + 3] = kaki.tapak * jalan;
    A[g + 4] = campur(diamArah, s * 0.03, jalan);
    A[g + 5] = kaki.jari * jalan;
    const datar = Math.hypot(A[g] - H[i * 3], A[g + 1] - H[i * 3 + 1]);
    if (u < 0.5) pz = Math.min(pz, A[g + 2] + Math.sqrt(Math.max(0.01, JANGKAU_KAKI ** 2 - datar * datar)) - H[i * 3 + 2]);
  }
  P[0] = px;
  P[1] = py;
  P[2] = pz;
  tulis(m, keluar, o, 0, px, py, pz);

  const setengah = [(miringDada - miringPanggul) / 2, (majuDada - majuPanggul) / 2, (belokDada - belokPanggul) / 2];
  dariEuler(setengah[0], setengah[1], setengah[2]);
  sambung(T.pinggang);
  sambung(T.dada);
  const [miringKepala, majuKepala, belokKepala] = [r.telengk - miringDada, angguk - majuDada, toleh - belokDada];
  dariEuler(0.45 * miringKepala, 0.42 * majuKepala, 0.42 * belokKepala);
  sambung(T.leher);
  dariEuler(0.55 * miringKepala, 0.58 * majuKepala, 0.58 * belokKepala);
  sambung(T.kepala);

  const alih = halus(r.alih);
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1;
    const h = PUTAR * (r.fase + 0.5 * i);
    const kedepan = -Math.cos(h - 0.2);
    const susul = 0.5 - 0.5 * Math.cos(h - 0.55);
    const ayun = RAD * gerak(4 + 1.5 * desir(t, 6 + i), 2 + (8 + 9 * k) * kedepan, 36 * kedepan);
    const buka = RAD * gerak(8 + 0.8 * desir(t, 8 + i), 7.5 - 3 * Math.max(0, kedepan), 12);
    const siku = RAD * gerak(15 + 2 * desir(t, 10 + i), 15 + (8 + 7 * k) * susul, 82 + 16 * susul);
    const [dari, ke] = [SIKAP[r.dari][i] as Lengan | null, SIKAP[r.ke][i] as Lengan | null];
    dariEuler(s * (buka - SUDUT_LENGAN), -ayun, 0.6 * belokDada);
    kaliSumbu(POROS[i], s * RAD * campur(8, 16, lari * jalan));
    lawan(T.dada);
    padukan(dari?.[0], ke?.[0], alih);
    sambung(T.lengan + i);
    sudut(SIKU[i], siku);
    padukan(dari?.[1], ke?.[1], alih);
    sambung(T.hasta + i);
    sudut(DEPAN, s * 0.1);
    padukan(dari?.[2], ke?.[2], alih);
    sambung(T.tangan + i);
  }
  for (let i = 1; i < 11; i++) {
    dariKuaternion(i);
    tulis(m, keluar, o, i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  }

  for (let i = 0; i < 2; i++) {
    const g = i * 6;
    const [hx, hy, hz] = [H[i * 3], H[i * 3 + 1], H[i * 3 + 2] + pz];
    const [dx, dy, dz] = [A[g] - hx, A[g + 1] - hy, A[g + 2] - hz];
    const jarak = Math.hypot(dx, dy, dz);
    const d = Math.min(jarak, JANGKAU_KAKI);
    const [nx, ny, nz] = [dx / jarak, dy / jarak, dz / jarak];
    const arah = 0.7 * A[g + 4] + 0.5 * belokPanggul;
    const [fx, fy] = [Math.cos(arah), Math.sin(arah)];
    const searah = fx * nx + fy * ny;
    let [kx, ky, kz] = [fx - searah * nx, fy - searah * ny, -searah * nz];
    const kl = Math.hypot(kx, ky, kz) || 1;
    [kx, ky, kz] = [kx / kl, ky / kl, kz / kl];
    const cos = jepit((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const sin = Math.sqrt(1 - cos * cos);
    const [ux, uy, uz] = [nx * cos + kx * sin, ny * cos + ky * sin, nz * cos + kz * sin];
    const [lx, ly, lz] = [hx + ux * L1, hy + uy * L1, hz + uz * L1];
    const [ax, ay, az] = [hx + nx * d, hy + ny * d, hz + nz * d];
    const [wx, wy, wz] = [(ax - lx) / L2, (ay - ly) / L2, (az - lz) / L2];
    const [ex, ey, ez] = [ky * nz - kz * ny, kz * nx - kx * nz, kx * ny - ky * nx];
    dariRuas(PAHA[i].basis, ux, uy, uz, ex, ey, ez);
    tulis(m, keluar, o, T.paha + i, hx, hy, hz);
    dariRuas(BETIS[i].basis, wx, wy, wz, ex, ey, ez);
    tulis(m, keluar, o, T.betis + i, lx, ly, lz);
    dariTapak(A[g + 3], A[g + 4]);
    tulis(m, keluar, o, T.kaki + i, ax, ay, az);
    const [jx, jy, jz] = SELISIH[T.jari + i];
    const [bx, by, bz] = [ax + R[0] * jx + R[1] * jy + R[2] * jz, ay + R[3] * jx + R[4] * jy + R[5] * jz, az + R[6] * jx + R[7] * jy + R[8] * jz];
    dariTapak(A[g + 3] + A[g + 5], A[g + 4]);
    tulis(m, keluar, o, T.jari + i, bx, by, bz);
  }
}
