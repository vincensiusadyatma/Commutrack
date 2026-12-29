import * as THREE from "three";
import type { V3 } from "./rakit";
import { INDUK, PANJANG_HASTA, PANJANG_LENGAN, SENDI, SUDUT_LENGAN, TULANG } from "./tubuh";

const T = TULANG;
const RAD = Math.PI / 180;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const v = (p: V3) => new THREE.Vector3(...p);
const putar = (sumbu: THREE.Vector3, derajat: number) => new THREE.Quaternion().setFromAxisAngle(sumbu, derajat * RAD);
const arahLengan = (s: number) => new THREE.Vector3(0, s * Math.sin(SUDUT_LENGAN), -Math.cos(SUDUT_LENGAN));
const engselSiku = (s: number) => arahLengan(s).cross(X).normalize();
const TELAPAK = [-0.07, 0.12, 0.185];
const PINGGUL_DUDUK = 0.105;

class Rangka {
  geser = new THREE.Vector3();
  q = SENDI.map(() => new THREE.Quaternion());

  atur(tulang: number, rebah = 0, tunduk = 0, toleh = 0) {
    this.q[tulang] = putar(Z, toleh).multiply(putar(Y, tunduk)).multiply(putar(X, rebah));
    return this;
  }
  lengan(s: number, ayun: number, buka: number, siku: number, pilin = 0) {
    const i = +(s < 0);
    this.q[T.lengan + i] = putar(Y, -ayun)
      .multiply(putar(X, s * (buka - SUDUT_LENGAN / RAD)))
      .multiply(putar(arahLengan(s), s * pilin));
    this.q[T.hasta + i] = putar(engselSiku(s), siku);
    return this;
  }
  raih(s: number, target: V3, kutub: V3, telapak = 0, tekuk = 0) {
    const i = +(s < 0);
    const S = v(SENDI[T.lengan + i]);
    const t = v(target).sub(S);
    const D = Math.min(t.length(), PANJANG_LENGAN + PANJANG_HASTA - 0.004);
    t.normalize();
    const p = v(kutub).addScaledVector(t, -v(kutub).dot(t)).normalize();
    const b = Math.acos((PANJANG_LENGAN ** 2 + D * D - PANJANG_HASTA ** 2) / (2 * PANJANG_LENGAN * D));
    const u = t.clone().multiplyScalar(Math.cos(b)).addScaledVector(p, Math.sin(b));
    const f = t.clone().multiplyScalar(D).addScaledVector(u, -PANJANG_LENGAN).normalize();
    const h = new THREE.Vector3().crossVectors(u, f).normalize();
    const d0 = arahLengan(s);
    const h0 = engselSiku(s);
    const asal = new THREE.Matrix4().makeBasis(d0, h0, new THREE.Vector3().crossVectors(d0, h0));
    const tuju = new THREE.Matrix4().makeBasis(u, h, new THREE.Vector3().crossVectors(u, h));
    this.q[T.lengan + i].setFromRotationMatrix(tuju.multiply(asal.transpose()));
    this.q[T.hasta + i] = new THREE.Quaternion().setFromAxisAngle(h0, u.angleTo(f)).multiply(putar(d0, s * telapak));
    this.q[T.tangan + i] = putar(X, s * tekuk);
    return this;
  }
  kaki(s: number, pinggul: number, lutut: number, tumit: number, buka = 0, serong = 0) {
    const i = +(s < 0);
    this.q[T.paha + i] = putar(Y, -pinggul)
      .multiply(putar(X, s * buka))
      .multiply(putar(Z, s * serong));
    this.q[T.betis + i] = putar(Y, lutut);
    this.q[T.kaki + i] = putar(Y, -tumit);
    return this;
  }

  matriks() {
    const hasil: THREE.Matrix4[] = [];
    SENDI.forEach((p, i) => {
      const m = new THREE.Matrix4()
        .makeTranslation(...p)
        .multiply(new THREE.Matrix4().makeRotationFromQuaternion(this.q[i]))
        .multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
      hasil.push(i ? hasil[INDUK[i]].clone().multiply(m) : m.premultiply(new THREE.Matrix4().makeTranslation(...this.geser.toArray())));
    });
    return hasil;
  }
  pijak(angkat = 0) {
    const m = this.matriks();
    let bawah = Infinity;
    for (const i of [0, 1])
      for (const x of TELAPAK) {
        const p = new THREE.Vector3(x, SENDI[T.kaki + i][1], 0).applyMatrix4(m[T.kaki + i]);
        bawah = Math.min(bawah, p.z);
      }
    this.geser.z += angkat - bawah;
    return this;
  }
}

const siklus = (kunci: [number, number][], f: number) => {
  const n = kunci.length;
  const t = ((f % 1) + 1) % 1;
  let i = 0;
  while (i < n - 1 && kunci[i + 1][0] <= t) i++;
  const di = (k: number): [number, number] => {
    const [a, b] = kunci[((k % n) + n) % n];
    return [a + Math.floor(k / n), b];
  };
  const [p0, p1, p2, p3] = [di(i - 1), di(i), di(i + 1), di(i + 2)];
  const h = p2[0] - p1[0];
  const m1 = (h * (p2[1] - p0[1])) / (p2[0] - p0[0]);
  const m2 = (h * (p3[1] - p1[1])) / (p3[0] - p1[0]);
  const u = (t - p1[0]) / h;
  return (2 * u ** 3 - 3 * u ** 2 + 1) * p1[1] + (u ** 3 - 2 * u ** 2 + u) * m1 + (3 * u ** 2 - 2 * u ** 3) * p2[1] + (u ** 3 - u ** 2) * m2;
};
const g = (f: number, geser = 0, kali = 1) => Math.sin(2 * Math.PI * (f * kali + geser));

const JALAN = {
  pinggul: [
    [0, 27],
    [0.12, 22],
    [0.3, 5],
    [0.48, -11],
    [0.58, -9],
    [0.72, 14],
    [0.86, 30],
    [0.95, 29],
  ],
  lutut: [
    [0, 5],
    [0.13, 18],
    [0.3, 7],
    [0.43, 6],
    [0.52, 16],
    [0.62, 42],
    [0.72, 60],
    [0.84, 34],
    [0.94, 6],
  ],
  tumit: [
    [0, 3],
    [0.08, -6],
    [0.3, 7],
    [0.46, 11],
    [0.57, -10],
    [0.64, -15],
    [0.8, 1],
    [0.93, 4],
  ],
} satisfies Record<string, [number, number][]>;
const LARI = {
  pinggul: [
    [0, 38],
    [0.14, 22],
    [0.32, -13],
    [0.44, -16],
    [0.58, 8],
    [0.74, 46],
    [0.88, 52],
  ],
  lutut: [
    [0, 20],
    [0.12, 40],
    [0.28, 20],
    [0.38, 26],
    [0.5, 78],
    [0.63, 108],
    [0.78, 74],
    [0.92, 24],
  ],
  tumit: [
    [0, 5],
    [0.14, 18],
    [0.3, -12],
    [0.4, -24],
    [0.6, -4],
    [0.85, 4],
  ],
} satisfies Record<string, [number, number][]>;

const berdiri = (f: number, buka = 9) =>
  new Rangka()
    .atur(T.panggul, 0.5 * g(f), 0, 0)
    .atur(T.pinggang, -0.6 * g(f), 1 + 0.4 * g(f, 0.1, 2))
    .atur(T.dada, 0, 1.2 + 0.7 * g(f, 0, 2))
    .atur(T.leher, 0, 3)
    .atur(T.kepala, 0, -2 - 0.6 * g(f, 0, 2), 5 * g(f, 0.2))
    .lengan(1, 4 + g(f), buka, 14, 8)
    .lengan(-1, 3 - g(f), buka, 15, 8)
    .kaki(1, 1, 3, 2, 1.5, 9)
    .kaki(-1, 0, 2, 2, 1.5, 9);
const santai = (f: number) =>
  berdiri(f, 11)
    .atur(T.panggul, 4 + 0.5 * g(f), 0, 4)
    .atur(T.pinggang, -3, 1, -2)
    .atur(T.dada, -2, 1.5 + 0.6 * g(f, 0, 2), -2)
    .atur(T.kepala, 1.5, 2, 12 * g(f, 0.1))
    .kaki(1, 9, 17, -7, 5, 16)
    .kaki(-1, -1, 1, 3, 4, 6);
const duduk = (f: number) => {
  const r = new Rangka()
    .atur(T.panggul, 0, -8)
    .atur(T.pinggang, 0, 5)
    .atur(T.dada, 0, 5 + 0.7 * g(f, 0, 2))
    .atur(T.leher, 0, 4)
    .atur(T.kepala, 0, -5, 4 * g(f, 0.2))
    .kaki(1, 82, 88, 6, 6, 5)
    .kaki(-1, 82, 90, 6, 6, 5);
  r.geser.z = PINGGUL_DUDUK - SENDI[0][2];
  return r;
};

const KLIP = {
  diam: [16, (f) => berdiri(f)],
  santai: [16, santai],
  ponsel: [
    16,
    (f) =>
      berdiri(f)
        .raih(-1, [0.265, -0.045, 1.175 + 0.004 * g(f, 0, 2)], [-0.25, -0.5, -1], -55, 12)
        .atur(T.leher, 0, 14)
        .atur(T.kepala, 0, 20 + g(f, 0, 2), -3),
  ],
  silang: [16, (f) => santai(f).raih(1, [0.165, -0.115, 1.2], [-0.2, 0.6, -1], 40).raih(-1, [0.2, 0.1, 1.225], [-0.2, -0.6, -1], 40)],
  obrol: [
    32,
    (f) =>
      santai(f)
        .raih(1, [0.25 + 0.03 * g(f, 0, 3), 0.17 + 0.04 * g(f, 0.2, 2), 1.13 + 0.07 * g(f, 0, 2)], [-0.3, 0.5, -1], -40, 10 * g(f, 0, 3))
        .atur(T.kepala, 2 * g(f), 2 + 4 * g(f, 0.1, 3), 8 * g(f, 0.3)),
  ],
  pegang: [
    16,
    (f) =>
      berdiri(f)
        .atur(T.panggul, 1.2 * g(f), 0, 2 * g(f, 0.3))
        .raih(-1, [0.27, -0.11, 1.625], [0.1, -1, -0.5], 20)
        .atur(T.dada, 2, 1, -5)
        .atur(T.kepala, 0, 3, 10 * g(f, 0.1)),
  ],
  duduk: [16, (f) => duduk(f).raih(1, [0.315, 0.085, 1.0], [-0.4, 0.8, -0.5], 10).raih(-1, [0.315, -0.085, 1.0], [-0.4, -0.8, -0.5], 10)],
  dudukPonsel: [
    16,
    (f) =>
      duduk(f)
        .raih(1, [0.25, 0.052, 1.115], [-0.25, 0.7, -0.8], -62, 10)
        .raih(-1, [0.255, -0.05, 1.115 + 0.003 * g(f, 0, 2)], [-0.25, -0.7, -0.8], -58, 12)
        .atur(T.leher, 0, 16)
        .atur(T.kepala, 0, 19 + g(f, 0, 2), 0),
  ],
  tidur: [
    16,
    (f) =>
      duduk(f)
        .raih(1, [0.255, -0.01, 1.01], [-0.3, 0.8, -0.6], 10)
        .raih(-1, [0.25, 0.015, 1.03], [-0.3, -0.8, -0.6], 10)
        .atur(T.leher, 5, 15 + 1.6 * g(f))
        .atur(T.kepala, 11, 19 + 1.6 * g(f), -7),
  ],
  toleh: [
    32,
    (f) =>
      duduk(f)
        .raih(1, [0.3, 0.07, 1.0], [-0.4, 0.8, -0.5], 10)
        .raih(-1, [0.29, -0.02, 1.02], [-0.4, -0.8, -0.5], 10)
        .atur(T.leher, 0, 3, 16 * g(f))
        .atur(T.kepala, 0, -3 + 2 * g(f, 0, 2), 30 * g(f, -0.03)),
  ],
  jalan: [
    32,
    (f) => {
      const r = new Rangka()
        .atur(T.panggul, 2.6 * g(f, 0.02), 1, -5 * Math.cos(2 * Math.PI * f))
        .atur(T.pinggang, -2 * g(f, 0.02), 2, 3 * Math.cos(2 * Math.PI * f))
        .atur(T.dada, 0, 2, 8 * Math.cos(2 * Math.PI * f))
        .atur(T.leher, 0, 1, -3 * Math.cos(2 * Math.PI * f))
        .atur(T.kepala, 0, -4 + g(f, 0.1, 2), -3 * Math.cos(2 * Math.PI * f));
      for (const s of [1, -1]) {
        const h = s > 0 ? f : f + 0.5;
        const a = -Math.cos(2 * Math.PI * (h - 0.03));
        r.kaki(s, siklus(JALAN.pinggul, h), siklus(JALAN.lutut, h), siklus(JALAN.tumit, h), 0.5, 5).lengan(s, 4 + 20 * a, 8, 21 + 11 * a, 10);
      }
      r.geser.y = -0.016 * g(f, 0.02);
      return r.pijak();
    },
  ],
  lari: [
    28,
    (f) => {
      const c = Math.cos(2 * Math.PI * f);
      const r = new Rangka()
        .atur(T.panggul, 3 * g(f), 6, -8 * c)
        .atur(T.pinggang, -2 * g(f), 4, 6 * c)
        .atur(T.dada, 0, 4, 12 * c)
        .atur(T.leher, 0, -5, -5 * c)
        .atur(T.kepala, 0, -6, -5 * c);
      for (const s of [1, -1]) {
        const h = s > 0 ? f : f + 0.5;
        const a = -Math.cos(2 * Math.PI * (h - 0.05));
        r.kaki(s, siklus(LARI.pinggul, h), siklus(LARI.lutut, h), siklus(LARI.tumit, h), 0, 3).lengan(s, 2 + 40 * a, 13, 88 + 12 * a, 22);
      }
      return r.pijak(0.055 * Math.max(0, -Math.cos(4 * Math.PI * (f - 0.09))));
    },
  ],
} satisfies Record<string, [number, (f: number) => Rangka]>;
export type NamaKlip = keyof typeof KLIP;

let baris = 0;
const LETAK_KLIP = Object.fromEntries(
  Object.entries(KLIP).map(([nama, [n]]) => {
    const awal = baris;
    baris += n + 1;
    return [nama, [awal, n]];
  }),
) as Record<NamaKlip, [number, number]>;
export const KOLOM_TARI = SENDI.length * 3;
export const BARIS_TARI = baris;

export const barisKlip = (nama: NamaKlip, fase: number) => {
  const [awal, n] = LETAK_KLIP[nama];
  return awal + (fase - Math.floor(fase)) * n;
};

export function panggangTari() {
  const data = new Uint16Array(KOLOM_TARI * BARIS_TARI * 4);
  for (const [nama, [n, buat]] of Object.entries(KLIP)) {
    const [awal] = LETAK_KLIP[nama as NamaKlip];
    for (let i = 0; i <= n; i++)
      buat((i % n) / n)
        .matriks()
        .forEach((m, b) => {
          for (let k = 0; k < 3; k++)
            for (let c = 0; c < 4; c++) data[((awal + i) * KOLOM_TARI + b * 3 + k) * 4 + c] = THREE.DataUtils.toHalfFloat(m.elements[c * 4 + k]);
        });
  }
  const t = new THREE.DataTexture(data, KOLOM_TARI, BARIS_TARI, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
