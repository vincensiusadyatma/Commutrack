import * as THREE from "three";
import type { Cat, Rakit, V3 } from "./rakit";

type Gambar = "gambar" | "layar";
export type Instrumen = {
  jarum?: { m: THREE.Matrix4; warna: string };
  jam?: THREE.Matrix4;
  angka?: { m: THREE.Matrix4; warna: string; latar: string; desimal: number };
};

export const BAJA: Cat = ["pipa", "#c3c8cc"];
export const HITAM: Cat = ["panel", "#17191c"];
export const KILAP: Cat = ["licin", "#1a1d20"];
const TEGAK = new THREE.Vector3(0, 0, 1);
const KE_LUAR = new THREE.Matrix4().makeRotationX(Math.PI / 2);
const TANPA_UBAH = new THREE.Matrix4();
const PANJANG_JARUM = 0.089;

export class Bidang {
  r: Rakit;
  m: THREE.Matrix4;
  constructor(r: Rakit, asal: V3, arah: number, rebah: number) {
    const kanan = new THREE.Vector3(Math.sin(arah), -Math.cos(arah), 0);
    const naik = new THREE.Vector3(Math.cos(arah), Math.sin(arah), 0).multiplyScalar(Math.sin(rebah)).addScaledVector(TEGAK, Math.cos(rebah));
    this.r = r;
    this.m = new THREE.Matrix4().makeBasis(kanan, naik, new THREE.Vector3().crossVectors(kanan, naik)).setPosition(...asal);
  }
  pada(u: number, v: number, k = 0, putar = 0) {
    return this.m.clone().multiply(new THREE.Matrix4().makeRotationZ(putar).setPosition(u, v, k));
  }
  di(u: number, v: number, k = 0): V3 {
    return new THREE.Vector3(u, v, k).applyMatrix4(this.m).toArray();
  }
  segi(n: number) {
    return Math.max(6, Math.round(n * Math.min(1, this.r.bundar)));
  }
  papan(w: Cat, u: number, v: number, l: number, t: number, k0: number, k1: number, jari = 0.003, empuk = false, putar = 0) {
    this.r.bulat(w, -l / 2, l / 2, -t / 2, t / 2, k0, k1, jari, empuk, this.pada(u, v, 0, putar));
  }
  bulat(w: Cat, u: number, v: number, jari: number, k0: number, k1: number, jari1 = jari, segi = 18) {
    this.r.geo(w, new THREE.CylinderGeometry(jari1, jari, k1 - k0, this.segi(segi)), this.pada(u, v, (k0 + k1) / 2).multiply(KE_LUAR));
  }
  cincin(w: Cat, u: number, v: number, jari: number, tebal: number, k = 0) {
    this.r.geo(w, new THREE.TorusGeometry(jari, tebal, 6, this.segi(26)), this.pada(u, v, k));
  }
  bola(w: Cat, u: number, v: number, k: number, jari: number, gepeng = 1) {
    this.r.geo(w, new THREE.SphereGeometry(jari, this.segi(16), this.segi(12)), this.pada(u, v, k).multiply(new THREE.Matrix4().makeScale(1, 1, gepeng)));
  }
  batang(w: Cat, a: V3, b: V3, jari: number) {
    this.r.pipa(w, [this.di(...a), this.di(...b)], jari, 10);
  }
  gambar(jenis: Gambar, uv: number[], u: number, v: number, l: number, t: number, k: number, putar = 0) {
    const m = this.pada(u, v, k, putar);
    const [x, y] = [0, 1].map((i) => new THREE.Vector3().setFromMatrixColumn(m, i));
    this.r.gambar(
      [jenis, "#ffffff"],
      uv,
      new THREE.Vector3(-l / 2, -t / 2, 0).applyMatrix4(m).toArray(),
      x.multiplyScalar(l).toArray(),
      y.multiplyScalar(t).toArray(),
    );
  }
  tempel([L, T]: number[], [x, y, l, t]: number[], u: number, v: number, lebar: number, tinggi: number, k: number) {
    return this.pada(u + lebar * ((x + l / 2) / L - 0.5), v + tinggi * (0.5 - (y + t / 2) / T), k).scale(
      new THREE.Vector3((lebar * l) / L, (tinggi * t) / T, 1),
    );
  }
  piringan(jenis: Gambar, uv: number[], u: number, v: number, jari: number, k: number) {
    this.r.lingkaran([jenis, "#ffffff"], uv, jari, this.pada(u, v, k));
  }

  sekrup(titik: [number, number][], k = 0, jari = 0.0036) {
    for (const [u, v] of titik) this.bulat(["pipa", "#9aa0a4"], u, v, jari, k, k + 0.0018, jari * 0.8, 8);
  }
  tombol(w: Cat, u: number, v: number, jari: number, tinggi = 0.009, k = 0) {
    this.bulat(BAJA, u, v, jari * 1.38, k, k + 0.004, jari * 1.25);
    this.bulat(w, u, v, jari, k + 0.003, k + tinggi, jari * 0.94);
  }
  lampu(uv: number[], u: number, v: number, jari: number, k = 0) {
    this.bulat(BAJA, u, v, jari * 1.38, k, k + 0.004, jari * 1.25);
    this.piringan("layar", uv, u, v, jari, k + 0.0052);
  }
  jamur(w: Cat, u: number, v: number, jari: number, tinggi: number, k = 0) {
    this.bulat(["panel", "#d8b22c"], u, v, jari * 1.25, k, k + 0.004);
    this.bulat(KILAP, u, v, jari * 0.55, k, k + tinggi * 0.6);
    this.bulat(w, u, v, jari * 0.88, k + tinggi * 0.55, k + tinggi * 0.72, jari);
    this.bulat(w, u, v, jari, k + tinggi * 0.72, k + tinggi, jari * 0.8);
  }
  kenop(u: number, v: number, jari: number, tinggi: number, putar = 0, w: Cat = HITAM, k = 0) {
    this.bulat(w, u, v, jari, k, k + tinggi * 0.45, jari * 0.92);
    this.papan(w, u, v, jari * 0.62, jari * 2.1, k + tinggi * 0.4, k + tinggi, 0.002, false, putar);
    this.papan(
      ["panel", "#e9e9e4"],
      u - Math.sin(putar) * jari * 0.62,
      v + Math.cos(putar) * jari * 0.62,
      jari * 0.12,
      jari * 0.7,
      k + tinggi,
      k + tinggi + 0.0006,
      0.0001,
      false,
      putar,
    );
  }
  sakelar(u: number, v: number, naik = true, l = 0.024, t = 0.04, k = 0) {
    this.papan(["panel", "#0c0d0f"], u, v, l, t, k, k + 0.002, 0.001);
    this.r.batang(["licin", "#2a2e32"], this.di(u, v, k), this.di(u, v + (naik ? 1 : -1) * t * 0.28, k + 0.022), l * 0.34);
  }
  meter(uv: number[], u: number, v: number, sisi: number, gaya: "kotak" | "bulat", k = 0) {
    if (gaya === "kotak") {
      this.papan(HITAM, u, v, sisi, sisi, k, k + 0.012, 0.004);
      this.bulat(["licin", "#0b0c0e"], u, v, sisi * 0.47, k + 0.011, k + 0.0165, sisi * 0.455, 28);
      const s = sisi * 0.42;
      this.sekrup(
        [
          [u - s, v - s],
          [u + s, v - s],
          [u - s, v + s],
          [u + s, v + s],
        ],
        k + 0.012,
        sisi * 0.028,
      );
    } else {
      this.bulat(["licin", "#0b0c0e"], u, v, sisi * 0.5, k, k + 0.013, sisi * 0.48, 28);
      this.cincin(["pipa", "#777d82"], u, v, sisi * 0.475, sisi * 0.018, k + 0.0135);
    }
    this.piringan("gambar", uv, u, v, sisi * 0.445, k + (gaya === "kotak" ? 0.017 : 0.0138));
    return this.pada(u, v, k + 0.0195).scale(new THREE.Vector3(1, 1, 1).setScalar((sisi * 0.445) / PANJANG_JARUM));
  }
}

export function pita(r: Rakit, w: Cat, a: V3[], b: V3[]) {
  const n = a.length;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b].flat(), 3));
  g.setIndex(Array.from({ length: n - 1 }, (_, i) => [i, n + i, n + i + 1, i, n + i + 1, i + 1]).flat());
  g.computeVertexNormals();
  r.geo(w, g, new THREE.Matrix4());
}

export function pitaGambar(r: Rakit, uv: number[], kiri: V3[], kanan: V3[]) {
  const n = kiri.length;
  const panjang = kiri.map((x, i) => (i ? Math.hypot(...x.map((v, k) => v - kiri[i - 1][k])) : 0));
  const total = panjang.reduce((a, b) => a + b, 0);
  let tempuh = 0;
  const v = panjang.map((l) => uv[3] - ((tempuh += l) / total) * (uv[3] - uv[1]));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...kiri, ...kanan].flat(), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([...v.flatMap((x) => [uv[0], x]), ...v.flatMap((x) => [uv[2], x])], 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(6 * n).fill(1), 3));
  g.setIndex(Array.from({ length: n - 1 }, (_, i) => [i, i + 1, n + i + 1, i, n + i + 1, n + i]).flat());
  g.computeVertexNormals();
  r.ekstra.gambar.push(g);
}

export function lempeng(r: Rakit, w: Cat, titik: [number, number][], z0: number, z1: number, sisi: Cat = w) {
  const v = titik.map(([x, y]) => new THREE.Vector2(x, y));
  if (THREE.ShapeUtils.isClockWise(v)) v.reverse();
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      v.flatMap(({ x, y }) => [x, y, z1]),
      3,
    ),
  );
  g.setIndex(THREE.ShapeUtils.triangulateShape(v, []).flat());
  g.computeVertexNormals();
  r.geo(w, g, TANPA_UBAH);
  const tepi = [...v, v[0]];
  pita(
    r,
    sisi,
    tepi.map(({ x, y }): V3 => [x, y, z1]),
    tepi.map(({ x, y }): V3 => [x, y, z0]),
  );
}

export const kurva = (titik: V3[], n: number): V3[] =>
  new THREE.CatmullRomCurve3(
    titik.map((t) => new THREE.Vector3(...t)),
    false,
    "centripetal",
  )
    .getPoints(n)
    .map((t) => t.toArray());
export const lengkung = (titik: [number, number][], n: number): [number, number][] =>
  new THREE.CatmullRomCurve3(
    titik.map(([x, y]) => new THREE.Vector3(x, y, 0)),
    false,
    "centripetal",
  )
    .getPoints(n)
    .map(({ x, y }) => [x, y]);

export const segiTumpul = (x: number, y: number, l: number, d: number, jari: number, n = 6): [number, number][] =>
  [
    [1, 1, 0],
    [-1, 1, 1],
    [-1, -1, 2],
    [1, -1, 3],
  ].flatMap(([sx, sy, q]) =>
    Array.from({ length: n + 1 }, (_, i): [number, number] => {
      const a = ((q + i / n) * Math.PI) / 2;
      return [x + sx * (l / 2 - jari) + jari * Math.cos(a), y + sy * (d / 2 - jari) + jari * Math.sin(a)];
    }),
  );

export function tudung(b: Bidang, l: number, t: number, jari: number, depan: (v: number) => number, belakang: number, luar: Cat, dalam: Cat, tebal = 0.014) {
  const garis = (s: number) => {
    const [h, atas, r] = [l / 2 - s, t - s, Math.max(0.004, jari - s)];
    const sudut = (kanan: boolean) =>
      Array.from({ length: 9 }, (_, i): [number, number] => {
        const a = ((kanan ? 8 - i : i) / 8) * (Math.PI / 2);
        return [(kanan ? 1 : -1) * (h - r + r * Math.cos(a)), atas - r + r * Math.sin(a)];
      });
    return [[-h, 0] as [number, number], ...sudut(false), ...sudut(true), [h, 0] as [number, number]];
  };
  const [o, i] = [garis(0), garis(tebal)];
  const muka = (g: [number, number][]) => g.map(([u, v]) => b.di(u, v, depan(v / t)));
  pita(
    b.r,
    luar,
    o.map(([u, v]) => b.di(u, v, belakang)),
    muka(o),
  );
  pita(
    b.r,
    dalam,
    muka(i),
    i.map(([u, v]) => b.di(u, v, 0)),
  );
  pita(b.r, luar, muka(o), muka(i));
}

export function gagang(b: Bidang, u: number, v: number, k: number, w: Cat, panjang = 0.19, putar = 0) {
  const m = b.pada(u, v, k, putar);
  const p = panjang / 2;
  b.r.bulat(w, -0.016, 0.016, -p + 0.03, p - 0.03, 0.018, 0.042, 0.011, true, m);
  for (const s of [-1, 1]) b.r.bulat(w, -0.025, 0.025, s * (p - 0.024) - 0.026, s * (p - 0.024) + 0.026, 0, 0.036, 0.013, true, m);
}

const LEKUK_REM: [number, number][] = [
  [0, 0],
  [0.012, 0],
  [0.0145, 0.012],
  [0.0125, 0.05],
  [0.016, 0.11],
  [0.0195, 0.155],
  [0.0185, 0.178],
  [0.011, 0.19],
  [0, 0.192],
];
export function gagangRem(b: Bidang, u: number, v: number, k: number, putar: number, w: Cat = KILAP, skala = 1) {
  const g = new THREE.LatheGeometry(
    LEKUK_REM.map(([x, y]) => new THREE.Vector2(x * skala, y * skala)),
    b.segi(14),
  );
  b.r.geo(w, g, b.pada(u, v, k, putar - Math.PI / 2));
}

export function kabelUlir(r: Rakit, w: Cat, a: V3, b: V3, kendur: number, jari = 0.009, lilit = 26) {
  const [A, B] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const C = A.clone().add(B).multiplyScalar(0.5);
  C.z = Math.min(A.z, B.z) - kendur;
  const jalur = new THREE.QuadraticBezierCurve3(A, C, B);
  const n = lilit * 6;
  const [t, u, v] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const titik = Array.from({ length: n + 1 }, (_, i) => {
    const s = i / n;
    jalur.getTangent(s, t);
    u.crossVectors(t, Math.abs(t.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : TEGAK).normalize();
    v.crossVectors(t, u);
    const x = (i / 6) * 2 * Math.PI;
    return jalur
      .getPoint(s)
      .addScaledVector(u, jari * Math.cos(x))
      .addScaledVector(v, jari * Math.sin(x))
      .toArray();
  });
  r.pipa(w, titik, jari * 0.34, 4, r.bundar < 1 ? n : 2 * n);
}

export const bagianUv = ([x0, y0, x1, y1]: number[], i: number, j: number, kolom: number, baris: number) => {
  const [l, t] = [(x1 - x0) / kolom, (y1 - y0) / baris];
  return [x0 + i * l, y1 - (j + 1) * t, x0 + (i + 1) * l, y1 - j * t];
};
