import { type V3, type Cat, XE, BAHAN, urut, Rakit, type Cetak, AO_KERETA, KACA, BINGKAI, KOLONG, RUANG } from "./rakit";
import { type Profil, PROFIL } from "./profil";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { JenisGerbong, KunciGaya } from "@/lib/gerbong";

// Geometri satu gerbong dari profilnya (badan, kolong, pintu geser).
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

function badan(r: Rakit, p: Profil, kabin: boolean, ekor: boolean, warna: string) {
  const hw = p.lebar / 2;
  const panes = panelSisi(p, kabin);
  const jk = kabin ? p.jendelaKabin : undefined;

  const kelas = (x: number, z: number): Cat => {
    const d = kabin ? XE - x : Infinity;
    if (z > p.sisiAtas) return p.sisi(x, z, d, warna);
    if (jk && d > jk[0] - 0.05 && d < jk[1] + 0.05 && z > jk[2] - 0.05 && z < jk[3] + 0.05)
      return d > jk[0] && d < jk[1] && z > jk[2] && z < jk[3] ? KACA : BINGKAI;
    if (d > p.kabinSisi)
      for (const c of p.pintu) {
        const e = Math.abs(x - c);
        const h = p.lebarPintu / 2;
        if (e >= h || z <= p.lantai || z >= p.pintuAtas) continue;
        if (e > h - 0.04 || z > p.pintuAtas - 0.04) return p.garisPintu ?? BINGKAI;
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
    p.kacaPintu,
    p.pintuAtas - 0.04,
    p.pintuAtas,
    p.kaca[0] - 0.05,
    p.kaca[0],
    p.kaca[1],
    p.kaca[1] + 0.05,
    ...(jk ? [jk[2] - 0.05, jk[2], jk[3], jk[3] + 0.05] : []),
    ...p.zBatas,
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
  for (const c of p.pintu) xs0.push(c - h, c - h + 0.04, c - h + 0.16, c - 0.08, c - 0.015, c + 0.015, c + 0.08, c + h - 0.16, c + h - 0.04, c + h);
  if (kabin) {
    for (let k = 1; k < 16; k++) xs0.push(XE - (p.zona * k) / 16);
    xs0.push(XE - p.kabinSisi, ...(p.xKabin ?? []).map((d) => XE - d));
    if (jk) xs0.push(...[jk[0] - 0.05, jk[0], jk[1], jk[1] + 0.05].map((d) => XE - d));
  }
  const xs = urut(xs0.filter((x) => x >= -XE && x <= XE));

  const x0 = XE - p.zona;
  const def = (x: number, y: number, z: number): V3 => {
    if (!kabin || x <= x0) return [x, y, z];
    const F = Math.max(x0 + 0.05, XE - p.miring(z) - bulat(Math.abs(y), hw, p.sudut) - bulat(z, p.puncak, p.ujungAtap));
    return [x0 + ((x - x0) / p.zona) * (F - x0), y, z];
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
      const A = def(xs[i], a[0], a[1]);
      const B = def(xs[k], a[0], a[1]);
      const C = def(xs[k], b[0], b[1]);
      const D = def(xs[i], b[0], b[1]);
      r.tri(w, A, B, C);
      r.tri(w, A, C, D);
      i = k;
      if (lanjut) w = lanjut;
    }
  }

  const tutup = (us: number[], x: number, muka: boolean) => {
    for (let i = 0; i < H.length - 1; i++)
      for (let j = 0; j < us.length - 1; j++) {
        const t = (ii: number, jj: number): V3 => (muka ? def(x, us[jj] * H[ii][0], H[ii][1]) : [x, us[jj] * H[ii][0], H[ii][1]]);
        const zm = (H[i][1] + H[i + 1][1]) / 2;
        const w = muka ? p.muka(Math.abs((us[j] + us[j + 1]) / 2), zm, ekor, warna) : p.sisi(x, zm, Infinity, warna);
        const [A, B, C, D] = [t(i, j), t(i, j + 1), t(i + 1, j + 1), t(i + 1, j)];
        if (x > 0) {
          r.tri(w, A, B, C);
          r.tri(w, A, C, D);
        } else {
          r.tri(w, A, C, B);
          r.tri(w, A, D, C);
        }
      }
  };
  tutup(kabin ? urut([...Array.from({ length: 21 }, (_, i) => i / 10 - 1), ...p.uBatas, ...p.uBatas.map((u) => -u)]) : [-1, 1], XE, kabin);
  tutup([-1, 1], -XE, false);
}

function kolong(r: Rakit, p: Profil, kabin: boolean) {
  for (const c of [-(XE - 3.1), XE - 3.1]) {
    r.kotak(KOLONG, c - 1.3, c + 1.3, -1.0, 1.0, 0.42, 0.85);
    for (const dx of [-1.05, 1.05]) for (const y of [-0.74, 0.74]) r.silinder(["baja", "#4a4d52"], 0.43, 0.13, c + dx, y, 0.43);
  }
  r.kotak(["cat", "#303337"], -4.6, -0.4, -1.05, 1.05, 0.5, p.bawah);
  r.kotak(["cat", "#2c2f33"], 0.4, 4.8, -1.05, 1.05, 0.55, p.bawah);
  const bordes: Cat = ["cat", "#2a2c30"];
  r.kotak(bordes, -XE - 0.6, -XE + 0.05, -0.62, 0.62, p.lantai, p.pintuAtas + 0.05);
  if (!kabin) r.kotak(bordes, XE - 0.05, XE + 0.6, -0.62, 0.62, p.lantai, p.pintuAtas + 0.05);
}

function daunPintu(p: Profil, arah: -1 | 1) {
  const r = new Rakit();
  const hw = p.lebar / 2;
  const h = p.lebarPintu / 2;
  for (const c of p.pintu) {
    const [a, b] = arah < 0 ? [c - h + 0.04, c - 0.008] : [c + 0.008, c + h - 0.04];
    const [ka, kb] = arah < 0 ? [a + 0.12, b - 0.07] : [a + 0.07, b - 0.12];
    for (const s of [-1, 1]) {
      const y = (d0: number, d1: number): [number, number] => (s > 0 ? [hw + d0, hw + d1] : [-hw - d1, -hw - d0]);
      r.kotak(p.pintuWarna, a, b, ...y(0.004, 0.04), p.lantai, p.pintuAtas - 0.04);
      r.kotak(KACA, ka, kb, ...y(0.004, 0.055), p.kacaPintu, p.kaca[1]);
    }
  }
  return r.bagian(AO_KERETA);
}

export const DIESEL: Partial<Record<KunciGaya, boolean>> = { prameks: true, yia: true };

const bahanPintu = new Map<THREE.Material, THREE.Material>();
// Daun pintu digeser di shader (atribut `geser` per titik × `buka` per instans), jadi pintu ikut satu draw call dengan badan.
export const PINTU = (m: THREE.Material) => {
  if (m === BAHAN().nyala) return m;
  let x = bahanPintu.get(m);
  if (!x) {
    x = m.clone();
    x.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float geser;\nattribute float buka;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.x += geser * buka;");
    };
    x.customProgramCacheKey = () => "pintu";
    bahanPintu.set(m, x);
  }
  return x;
};

type Bagian = { geo: THREE.BufferGeometry; mat: THREE.Material; putar: boolean };
const cetakan = new Map<string, Bagian[]>();
export function gerbong(g: KunciGaya, jenis: JenisGerbong, warna: string, kunci: string) {
  let hasil = cetakan.get(kunci);
  if (hasil) return hasil;
  const p = PROFIL[g];
  const r = new Rakit();
  const kabin = jenis === "depan" || jenis === "belakang";
  const putar = jenis === "belakang";
  badan(r, p, kabin, putar, warna);
  kolong(r, p, kabin);
  p.atas?.(r, jenis, p);
  if (kabin) p.depan?.(r, warna);
  const perBahan = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const tambahkan = (bagian: Cetak, geser: number) => {
    for (const b of bagian) {
      b.geo.setAttribute("geser", new THREE.BufferAttribute(new Float32Array(b.geo.getAttribute("position").count).fill(geser), 1));
      perBahan.set(b.mat, [...(perBahan.get(b.mat) ?? []), b.geo]);
    }
  };
  tambahkan(r.bagian(AO_KERETA), 0);
  tambahkan(daunPintu(p, -1), -1);
  tambahkan(daunPintu(p, 1), 1);
  hasil = [...perBahan].map(([mat, geos]) => ({ geo: mergeGeometries(geos), mat: PINTU(mat), putar }));
  cetakan.set(kunci, hasil);
  return hasil;
}
