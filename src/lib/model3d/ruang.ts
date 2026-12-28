import * as THREE from "three";
import { Y_LAMPU } from "./bahanPamer";
import { UV, UV_POSTER } from "./gambarDalam";
import type { Profil } from "./profil";
import { type Cat, Rakit, urut, type V3, XE } from "./rakit";

// Isi gerbong sungguhan untuk penampil model: dinding berlubang jendela, bangku, tiang, gantungan tangan, rak, langit-langit
// berlampu, layar, dan sambungan antargerbong. Semua ukuran dari profil keretanya, jadi pas dengan badan luarnya.
export const TEBAL_DINDING = 0.085; // dari kulit luar ke dinding dalam; daun pintu bergeser di antaranya
export const ukuranRuang = (p: Profil, kabin: boolean) => ({
  yw: p.lebar / 2 - TEBAL_DINDING,
  zl: p.lantai + 0.015,
  zp: p.puncak - 0.25, // langit-langit
  zc: p.sisiAtas - 0.17, // mulai melengkung ke langit-langit
  xa: -XE + 0.12,
  xb: kabin ? XE - p.kabinSisi : XE - 0.12,
});
type Ukuran = ReturnType<typeof ukuranRuang>;

const DINDING: Cat = ["panel", "#e3e0d7"];
const PLAFON: Cat = ["panel", "#eceae3"];
const BAWAH: Cat = ["panel", "#a8adb1"];
const GELAP: Cat = ["panel", "#1b1e21"];
const KARET: Cat = ["panel", "#2b2e32"];
const NIRKARAT: Cat = ["pipa", "#d4d8db"];
const LAMPU: Cat = ["lampu", "#ffffff"];

// sisi: -1 di y negatif, 1 di y positif. Semua fungsi di bawah menulis y sebagai jarak dari sumbu tengah.
const SISI = [-1, 1] as const;
type Sisi = (typeof SISI)[number];
const apit = (s: Sisi, a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);

// Bidang tegak di dinding sisi, menghadap ke dalam gerbong.
const tegak = (r: Rakit, w: Cat, s: Sisi, x0: number, x1: number, y: number, z0: number, z1: number) =>
  r.lembar(w, [s > 0 ? x0 : x1, s * y, z0], [s * (x1 - x0), 0, 0], [0, 0, z1 - z0]);
const gambarTegak = (r: Rakit, w: "gambar" | "layar", uv: number[], s: Sisi, x0: number, x1: number, y: number, z0: number, z1: number) =>
  r.gambar([w, "#ffffff"], uv, [s > 0 ? x0 : x1, s * y, z0], [s * (x1 - x0), 0, 0], [0, 0, z1 - z0]);

// Penampang (y, z) yang ditarik sepanjang x dengan normal halus; geser membentuk tiap irisannya.
function sapu(r: Rakit, w: Cat, penampang: [number, number][], xs: number[], s: Sisi = 1, geser?: (x: number, i: number) => [number, number]) {
  const pos: number[] = [];
  const ix: number[] = [];
  const n = penampang.length;
  for (const x of xs)
    penampang.forEach(([y, z], i) => {
      const [dy, dz] = geser?.(x, i) ?? [0, 0];
      pos.push(x, s * (y + dy), z + dz);
    });
  for (let k = 1; k < xs.length; k++)
    for (let i = 1; i < n; i++) {
      const [a, b, c, d] = [(k - 1) * n + i - 1, k * n + i - 1, k * n + i, (k - 1) * n + i];
      if (s > 0) ix.push(a, b, c, a, c, d);
      else ix.push(a, c, b, a, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  r.geo(w, g, new THREE.Matrix4());
}
const bagi = (a: number, b: number, petak: number) => {
  const n = Math.max(1, Math.ceil((b - a) / petak));
  return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
};

// Ruas dinding di antara pintu: [awal, akhir, ada pintu di awal, ada pintu di akhir]
function ruasBangku(p: Profil, { xa, xb }: Ukuran): [number, number, boolean, boolean][] {
  const h = p.lebarPintu / 2 + 0.17;
  const batas = [xa + 0.03, ...p.pintu.flatMap((c) => [c - h, c + h]), xb - 0.03];
  return Array.from({ length: batas.length / 2 }, (_, i): [number, number, boolean, boolean] => [batas[2 * i], batas[2 * i + 1], i > 0, 2 * i + 2 < batas.length]).filter(([a, b]) => b - a > 0.42);
}

function lantai(r: Rakit, p: Profil, { yw, zl, xa, xb }: Ukuran) {
  const h = p.lebarPintu / 2 + 0.05;
  const xs = [xa, ...p.pintu.flatMap((c) => [c - h, c + h]), xb];
  const [lorong, tepi, muka] = p.modern ? ["#7f858a", "#62686e", "#6f757b"] : ["#a19f97", "#86857f", "#8f8d86"];
  for (let i = 1; i < xs.length; i++) {
    const [a, b] = [xs[i - 1], xs[i]];
    if (b <= a) continue;
    const pintu = i % 2 === 0;
    r.lembar(["alas", lorong], [a, -0.6, zl], [b - a, 0, 0], [0, 1.2, 0]);
    for (const s of SISI) {
      const [y0, y1] = apit(s, 0.6, yw);
      r.lembar(["alas", pintu ? muka : tepi], [a, y0, zl], [b - a, 0, 0], [0, y1 - y0, 0]);
      if (!pintu) continue;
      // jalur kuning bergerigi dan ambang baja di depan pintu
      const [k0, k1] = apit(s, yw - 0.13, yw - 0.02);
      r.kotak(["alas", "#d8a21c"], a + 0.06, b - 0.06, k0, k1, zl, zl + 0.004);
      if (r.bundar >= 1) for (let x = a + 0.1; x < b - 0.08; x += 0.05) r.lembar(["alas", "#b98612"], [x, k0 + 0.012, zl + 0.006], [0.02, 0, 0], [0, k1 - k0 - 0.024, 0]);
      r.kotak(NIRKARAT, a + 0.05, b - 0.05, ...apit(s, yw - 0.02, p.lebar / 2), zl - 0.03, zl + 0.004);
    }
  }
  // sela lantai dan dinding dibulatkan
  for (const s of SISI) for (const [a, b] of ruasBangku(p, { xa, xb } as Ukuran)) sapu(r, KARET, [[yw - 0.07, zl + 0.002], [yw - 0.03, zl + 0.012], [yw - 0.008, zl + 0.035], [yw - 0.004, zl + 0.09]], [a - 0.1, b + 0.1], s);
}

function dinding(r: Rakit, p: Profil, u: Ukuran, panes: [number, number][]) {
  const { yw, zl, zc, xa, xb } = u;
  const hw = p.lebar / 2;
  const h = p.lebarPintu / 2 + 0.02;
  const [k0, k1] = p.kaca;
  const kaca = panes.filter(([a, b]) => a > xa && b < xb);
  const xs = urut([xa, xb, ...p.pintu.flatMap((c) => [c - h, c + h]), ...kaca.flat()]).filter((x) => x >= xa && x <= xb);
  const zs = urut([zl, zl + 0.34, k0, k1, p.pintuAtas, zc]);
  for (const s of SISI) {
    for (let i = 1; i < xs.length; i++)
      for (let j = 1; j < zs.length; j++) {
        const [x, z] = [(xs[i] + xs[i - 1]) / 2, (zs[j] + zs[j - 1]) / 2];
        if (z < p.pintuAtas && p.pintu.some((c) => Math.abs(x - c) < h)) continue;
        if (z > k0 && z < k1 && kaca.some(([a, b]) => x > a && x < b)) continue;
        tegak(r, z < zl + 0.34 ? BAWAH : DINDING, s, xs[i - 1], xs[i], yw, zs[j - 1], zs[j]);
      }
    for (const [a, b] of kaca) {
      // ceruk jendela sampai ke kacanya, lalu bingkai aluminium bersudut bulat
      const dalam = apit(s, yw, hw - 0.012);
      for (const x of [a, b]) r.kotak(BAWAH, x - 0.006, x + 0.006, ...dalam, k0, k1);
      for (const z of [k0, k1]) r.kotak(BAWAH, a, b, ...dalam, z - 0.006, z + 0.006);
      const tepi = apit(s, yw - 0.016, yw + 0.008);
      const W: Cat = ["panel", "#b4b9bc"];
      r.bulat(W, a - 0.035, b + 0.035, ...tepi, k1 - 0.004, k1 + 0.034, 0.007);
      r.bulat(W, a - 0.035, b + 0.035, ...apit(s, yw - 0.03, yw + 0.008), k0 - 0.034, k0 + 0.004, 0.009);
      for (const x of [a - 0.017, b + 0.017]) r.bulat(W, x - 0.018, x + 0.018, ...tepi, k0, k1, 0.007);
      tegak(r, ["sekat", "#ffffff"], s, a, b, hw - 0.022, k0, k1);
      if (!p.palangKaca) continue;
      r.kotak(W, a, b, ...apit(s, hw - 0.055, hw - 0.018), p.palangKaca - 0.02, p.palangKaca + 0.02);
      for (const x of [a + 0.12, b - 0.12]) r.bulat(GELAP, x - 0.03, x + 0.03, ...apit(s, hw - 0.075, hw - 0.05), p.palangKaca - 0.012, p.palangKaca + 0.03, 0.006); // kait jendela geser
    }
  }
}

// Kusen, kepala pintu dengan layar atau peta rute, dan tombol darurat.
function mukaPintu(r: Rakit, p: Profil, { yw, zl, zp }: Ukuran) {
  const h = p.lebarPintu / 2;
  const [z0, z1] = [p.pintuAtas - 0.012, zp - 0.07];
  const y = yw - 0.17;
  const tengah = (z0 + z1) / 2;
  for (const c of p.pintu)
    for (const s of SISI) {
      for (const e of [-1, 1]) r.bulat(NIRKARAT, c + e * (h + 0.02) - 0.03, c + e * (h + 0.02) + 0.03, ...apit(s, yw - 0.02, yw + 0.05), zl, p.pintuAtas, 0.008);
      sapu(r, PLAFON, [[yw, z0], [y + 0.025, z0], [y + 0.006, z0 + 0.008], [y, z0 + 0.03], [y, z1 - 0.03], [y + 0.01, z1]], [c - h - 0.14, c + h + 0.14], s);
      for (const e of [-1, 1]) r.lembar(PLAFON, [c + e * (h + 0.14), e * s > 0 ? s * y : s * yw, z0], [0, e * s > 0 ? s * (yw - y) : s * (y - yw), 0], [0, 0, z1 - z0]);
      if (p.modern)
        for (const e of [-1, 1]) {
          const x = c + e * 0.3;
          r.bulat(GELAP, x - 0.27, x + 0.27, ...apit(s, y - 0.014, y + 0.01), tengah - 0.115, tengah + 0.115, 0.01);
          gambarTegak(r, "layar", e * s < 0 ? UV.rute : UV.info, s, x - 0.25, x + 0.25, y - 0.0155, tengah - 0.098, tengah + 0.098);
        }
      else {
        r.kotak(["pipa", "#b8bcc0"], c - 0.6, c + 0.6, ...apit(s, y - 0.006, y + 0.01), tengah - 0.092, tengah + 0.092);
        gambarTegak(r, "gambar", UV.petaRute, s, c - 0.59, c + 0.59, y - 0.0075, tengah - 0.082, tengah + 0.082);
      }
      // tuas buka darurat dan stiker jaga jarak di samping pintu
      const x = c + s * (h + 0.1);
      r.bulat(["licin", "#c4262b"], x - 0.045, x + 0.045, ...apit(s, yw - 0.022, yw), zl + 1.36, zl + 1.5, 0.008);
      gambarTegak(r, "gambar", UV.darurat, s, x - 0.045, x + 0.045, yw - 0.004, zl + 1.52, zl + 1.6);
    }
}

// Pelapis dalam daun pintu; ikut bergeser bersama daunnya.
export function daunDalam(p: Profil, arah: -1 | 1, dekat: boolean) {
  const r = new Rakit(dekat ? 1 : JAUH);
  const hw = p.lebar / 2;
  const h = p.lebarPintu / 2;
  const [z0, z1] = [p.kacaPintu, p.kaca[1]];
  const W: Cat = p.modern ? ["panel", "#d3d7da"] : ["pipa", "#c3c8cc"];
  for (const c of p.pintu) {
    const [a, b] = arah < 0 ? [c - h + 0.01, c - 0.004] : [c + 0.004, c + h - 0.01];
    const [ka, kb] = arah < 0 ? [a + 0.13, b - 0.1] : [a + 0.1, b - 0.13];
    for (const s of SISI) {
      const y = apit(s, hw - 0.0795, hw - 0.074);
      r.kotak(W, a, b, ...y, p.lantai, z0);
      r.kotak(W, a, b, ...y, z1, p.pintuAtas - 0.03);
      r.kotak(W, a, ka, ...y, z0, z1);
      r.kotak(W, kb, b, ...y, z0, z1);
      const tepi = apit(s, hw - 0.0835, hw - 0.078);
      for (const x of [ka - 0.012, kb + 0.012]) r.bulat(KARET, x - 0.014, x + 0.014, ...tepi, z0 - 0.026, z1 + 0.026, 0.0025);
      for (const z of [z0 - 0.012, z1 + 0.012]) r.bulat(KARET, ka, kb, ...tepi, z - 0.014, z + 0.014, 0.0025);
      const karet = arah < 0 ? b : a;
      r.kotak(KARET, karet - 0.014, karet + 0.014, ...apit(s, hw - 0.083, hw - 0.03), p.lantai, p.pintuAtas - 0.03);
      const gagang = arah < 0 ? b - 0.052 : a + 0.052;
      r.bulat(KARET, gagang - 0.016, gagang + 0.016, ...apit(s, hw - 0.0815, hw - 0.076), 1.98, 2.28, 0.0025);
      gambarTegak(r, "gambar", arah < 0 ? UV.sandar : UV.jari, s, (ka + kb) / 2 - 0.075, (ka + kb) / 2 + 0.075, hw - 0.081, z0 - 0.21, z0 - 0.06);
    }
  }
  return r;
}

function plafon(r: Rakit, p: Profil, { yw, zp, zc, xa, xb }: Ukuran) {
  const xs = bagi(xa, xb, 0.4);
  const lengkung = Array.from({ length: 8 }, (_, i): [number, number] => {
    const t = (i / 7) * (Math.PI / 2);
    return [yw - 0.305 * (1 - Math.cos(t)), zc + (zp - zc) * Math.sin(t)];
  });
  const [l0, l1] = Y_LAMPU;
  for (const s of SISI) {
    sapu(r, PLAFON, lengkung, xs, s);
    const datar = (w: Cat, a: number, b: number, z: number) => {
      const [y0, y1] = apit(s, a, b);
      r.lembar(w, [xa, y1, z], [xb - xa, 0, 0], [0, y0 - y1, 0], 0.4);
    };
    datar(PLAFON, l1 + 0.055, yw - 0.3, zp);
    datar(PLAFON, 0.27, l0 - 0.055, zp);
    // rumah lampu dan penutup lampunya, bersambung tiap 1,2 m
    for (const [a, b] of [[l1, l1 + 0.055], [l0 - 0.055, l0]]) r.kotak(PLAFON, xa, xb, ...apit(s, a, b), zp - 0.022, zp + 0.01);
    for (const [a, b] of p.modern ? [[xa + 0.1, xb - 0.1]] : bagi(xa + 0.1, xb - 0.1, 1.25).slice(1).map((x, i, xs2) => [i ? xs2[i - 1] + 0.02 : xa + 0.1, x - 0.02])) {
      sapu(r, LAMPU, [[l1, zp - 0.02], [l1 - 0.03, zp - 0.032], [(l0 + l1) / 2, zp - 0.036], [l0 + 0.03, zp - 0.032], [l0, zp - 0.02]], [a, b], s);
    }
    r.kotak(BAWAH, xa, xb, ...apit(s, l0, l1), zp - 0.012, zp); // punggung lampu; tanpa ini matahari menembus celahnya
    // saluran udara di tengah dengan celah embusan bersirip
    r.kotak(PLAFON, xa, xb, ...apit(s, 0.225, 0.27), zp - 0.055, zp + 0.01);
    datar(PLAFON, 0, 0.15, zp - 0.055);
    r.kotak(PLAFON, xa, xb, ...apit(s, 0.148, 0.156), zp - 0.055, zp - 0.02);
    datar(GELAP, 0.156, 0.225, zp - 0.02);
    if (r.bundar < 1) continue;
    const [y0, y1] = apit(s, 0.156, 0.225);
    for (let x = xa + 0.1; x < xb; x += 0.1) r.lembar(BAWAH, [x, y1, zp - 0.05], [0.006, 0, 0], [0, y0 - y1, 0]);
    // pengeras suara dan detektor asap
    for (let x = xa + 1.6; x < xb - 1; x += 4.7) {
      r.silinder(BAWAH, 0.085, 0.012, x, s * 0.36, zp - 0.004, "z");
      for (const q of [0.062, 0.042, 0.022]) r.geo(GELAP, new THREE.TorusGeometry(q, 0.004, 3, 16), new THREE.Matrix4().makeTranslation(x, s * 0.36, zp - 0.011));
      r.silinder(["licin", "#f2f2ee"], 0.035, 0.035, x + 2.1, s * 0.36, zp - 0.016, "z", 0.05);
    }
  }
  // Penghalang matahari di rongga atap, tidak pernah terlihat: tanpa ini cahaya bocor di pertemuan plafon dan dinding ujung.
  r.lembar(GELAP, [-XE + 0.02, 0.06 - yw, zp + 0.07], [0, 2 * yw - 0.12, 0], [xb - xa + 0.2, 0, 0], 1);
  // sambungan panel tiap 2,4 m
  for (let x = xa + 2.4; x < xb - 0.6; x += 2.4) for (const s of SISI) r.kotak(BAWAH, x - 0.003, x + 0.003, ...apit(s, l1 + 0.055, yw - 0.28), zp - 0.0015, zp + 0.004);
}

// Bangku memanjang: dudukan dan sandaran satu lengkungan, cekung di tiap tempat duduk dan berlekuk di jahitannya.
function bangku(r: Rakit, p: Profil, { yw, zl }: Ukuran, s: Sisi, x0: number, x1: number) {
  const plastik = p.modern === "plastik";
  const orang = Math.max(1, Math.round((x1 - x0) / 0.46));
  const l = (x1 - x0) / orang;
  const irisan = r.bundar < 1 ? [0, 0.04, 0.5, 0.96] : [0, 0.025, 0.09, 0.28, 0.5, 0.72, 0.91, 0.975];
  const xs = [...Array.from({ length: orang }, (_, i) => irisan.map((t) => x0 + (i + t) * l)).flat(), x1];
  // [jarak dari dinding, tinggi dari lantai, seberapa cekung ke dalam, ke bawah]
  const lengkung: [number, number, number, number][] = [
    [0.40, 0.335, 0, 0], [0.49, 0.343, 0, 0], [0.516, 0.378, 0, 0], [0.505, 0.42, 0, 0.3], [0.465, 0.44, 0, 0.8], [0.34, 0.44, 0, 1],
    [0.2, 0.426, 0, 1], [0.146, 0.432, 0.4, 0.7], [0.122, 0.48, 0.9, 0], [0.1, 0.66, 1, 0], [0.076, 0.82, 0.7, 0], [0.058, 0.888, 0.1, 0], [0.012, 0.905, 0, 0],
  ];
  const cekung = plastik ? 0.03 : 0.013;
  sapu(
    r,
    [plastik ? "licin" : "kain", p.kursi[0]],
    lengkung.map(([d, z]): [number, number] => [yw - d, zl + z]),
    xs,
    s,
    (x, i) => {
      const t = Math.min(1, Math.max(0, (x - x0) / l - Math.min(orang - 1, Math.floor((x - x0) / l + 1e-6))));
      const tepi = Math.min(t, 1 - t);
      // tengah tempat duduk melesak; jahitan di batasnya masuk tajam
      const lekuk = cekung * Math.sin(Math.PI * t) ** 0.7 + (tepi < 0.03 && !plastik ? 0.011 : 0);
      return [lengkung[i][2] * lekuk, -lengkung[i][3] * lekuk];
    },
  );
  // tutup kedua ujungnya
  for (const [x, arah] of [[x0, -1], [x1, 1]] as const) {
    const bentuk = new THREE.Shape([...lengkung.map(([d, z]) => new THREE.Vector2(d, z)), new THREE.Vector2(0.012, 0.335)]);
    const g = new THREE.ShapeGeometry(bentuk);
    // bidang gambar (d, z) ke (y, z) gerbong; sisi muka dipilih supaya menghadap keluar bangku
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -s, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-s, 0, 0)).setPosition(x, s * yw, zl);
    if (-s !== arah) g.index!.array.reverse();
    g.deleteAttribute("normal");
    g.computeVertexNormals();
    r.geo([plastik ? "licin" : "kain", p.kursi[0]], g, m);
  }
  if (p.modern) {
    // bangku gantung: rangka dan penyangga miring
    r.bulat(BAWAH, x0 + 0.02, x1 - 0.02, ...apit(s, yw - 0.43, yw), zl + 0.29, zl + 0.34, 0.012);
    for (let i = 0; i <= orang; i += 2) {
      const x = Math.min(x1 - 0.06, Math.max(x0 + 0.06, x0 + i * l));
      r.batang(["pipa", "#9aa0a5"], [x, s * (yw - 0.4), zl + 0.3], [x, s * (yw - 0.02), zl + 0.1], 0.035);
    }
  } else {
    // kotak pemanas dan peralatan di kolong bangku, berkisi
    r.kotak(["pipa", "#a3a8ac"], x0 + 0.01, x1 - 0.01, ...apit(s, yw - 0.36, yw), zl + 0.02, zl + 0.335);
    if (r.bundar >= 1) for (let i = 0; i < orang; i++) for (let k = 0; k < 5; k++) tegak(r, GELAP, s, x0 + (i + 0.14) * l, x0 + (i + 0.86) * l, yw - 0.3625, zl + 0.09 + k * 0.036, zl + 0.103 + k * 0.036);
    r.bulat(["pipa", "#b4b9bd"], x0, x1, ...apit(s, yw - 0.44, yw - 0.3), zl + 0.315, zl + 0.34, 0.008);
  }
}

// Sekat di ujung bangku dekat pintu, dengan tiang melengkung sampai ke batang gantungan.
function sekat(r: Rakit, p: Profil, { yw, zl, zp }: Ukuran, s: Sisi, x: number, yb: number, zb: number) {
  const [y0, y1] = apit(s, yw - 0.5, yw - 0.015);
  if (p.modern) {
    r.bulat(["sekat", "#ffffff"], x - 0.006, x + 0.006, y0, y1, zl + 0.3, zl + 1.28, 0.005);
    for (const z of [zl + 0.5, zl + 1.1]) r.bulat(NIRKARAT, x - 0.018, x + 0.018, ...apit(s, yw - 0.53, yw - 0.47), z - 0.025, z + 0.025, 0.006);
  } else {
    r.bulat(["panel", "#d2d3cd"], x - 0.014, x + 0.014, y0, y1, zl + 0.05, zl + 0.98, 0.012);
    r.pipa(NIRKARAT, [[x, s * (yw - 0.01), zl + 1.16], [x, s * (yw - 0.3), zl + 1.16], [x, s * (yw - 0.46), zl + 1.12], [x, s * (yw - 0.52), zl + 1.0]], 0.013, 8, 10);
  }
  r.pipa(NIRKARAT, [[x, s * (yw - 0.52), zl], [x, s * (yw - 0.52), zl + 1.35], [x, s * (yb + 0.02), zb - 0.2], [x, s * yb, zb]], 0.0165, 9, 12);
  r.pipa(NIRKARAT, [[x, s * yb, zb], [x, s * yb, zp]], 0.0165, 10);
  r.silinder(NIRKARAT, 0.034, 0.012, x, s * yb, zp - 0.006, "z");
  r.silinder(NIRKARAT, 0.034, 0.012, x, s * (yw - 0.52), zl + 0.006, "z");
}

// Batang memanjang di atas tepi bangku dengan gantungan tangan.
function gantungan(r: Rakit, p: Profil, { zp, xa, xb }: Ukuran, yb: number, zb: number) {
  const cincin = p.pegangan3
    ? new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.012], [0.02, 0], [0.056, -0.078], [0.05, -0.1], [0, -0.104], [-0.05, -0.1], [-0.056, -0.078], [-0.02, 0]].map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal"), r.bundar < 1 ? 9 : 18, 0.0075, r.bundar < 1 ? 3 : 4, true)
    : new THREE.TorusGeometry(0.052, 0.0075, r.bundar < 1 ? 3 : 4, r.bundar < 1 ? 8 : 15).rotateX(Math.PI / 2).translate(0, 0, -0.05);
  const TALI: Cat = ["panel", p.modern ? "#3c4146" : "#c9c4b4"];
  const PEGANGAN: Cat = ["licin", p.modern === "kain" ? "#e8b32c" : "#f0eee6"];
  const m = new THREE.Matrix4();
  const q = new THREE.Matrix4();
  for (const s of SISI) {
    const y = s * yb;
    r.pipa(NIRKARAT, [[xa, y, zb], [xb, y, zb]], 0.0145, 10, 1);
    const jarak = 1.55;
    for (let x = xa + 0.7; x < xb - 0.3; x += jarak) {
      r.pipa(NIRKARAT, [[x, y, zb], [x, y, zp]], 0.011, 8);
      r.silinder(NIRKARAT, 0.028, 0.01, x, y, zp - 0.005, "z");
      r.silinder(["pipa", "#a9aeb2"], 0.0195, 0.05, x, y, zb, "x");
    }
    let k = 0;
    for (let x = xa + 0.42; x < xb - 0.3; x += 0.34) {
      if (Math.abs(((x - xa - 0.7) % jarak) - jarak / 2) > jarak / 2 - 0.06) continue;
      // sedikit miring berlainan, seperti baru saja berhenti berayun
      const ayun = 0.045 * Math.sin(k * 2.4 + s) + 0.02 * Math.sin(k++ * 5.1);
      m.makeTranslation(x, y, zb).multiply(q.makeRotationX(ayun)).multiply(q.makeRotationZ(0.12 * Math.sin(k * 3.7)));
      if (r.bundar >= 1) r.geo(TALI, new THREE.CylinderGeometry(0.021, 0.021, 0.034, 9, 1, true).rotateZ(Math.PI / 2), m);
      r.geo(TALI, new THREE.BoxGeometry(0.026, 0.005, 0.15).translate(0, 0, -0.09), m);
      r.geo(PEGANGAN, cincin.clone().translate(0, 0, -0.17), m);
    }
  }
}

// Rak bagasi pipa di atas jendela (kereta klasik).
function rak(r: Rakit, { yw, zl }: Ukuran, s: Sisi, x0: number, x1: number) {
  const z = zl + 1.7;
  for (const d of [0.05, 0.11, 0.17, 0.23]) r.pipa(NIRKARAT, [[x0, s * (yw - d), z - 0.02 + 0.09 * d], [x1, s * (yw - d), z - 0.02 + 0.09 * d]], 0.0075, 6);
  r.pipa(NIRKARAT, [[x0, s * (yw - 0.3), z + 0.03], [x1, s * (yw - 0.3), z + 0.03]], 0.0125, 8);
  for (const x of bagi(x0 + 0.12, x1 - 0.12, 1.1)) {
    r.pipa(["pipa", "#b4b9bd"], [[x, s * yw, z - 0.09], [x, s * (yw - 0.12), z - 0.045], [x, s * (yw - 0.27), z - 0.005], [x, s * (yw - 0.3), z + 0.03]], 0.011, 6, 8);
    r.bulat(["pipa", "#b4b9bd"], x - 0.022, x + 0.022, ...apit(s, yw - 0.012, yw), z - 0.13, z - 0.03, 0.005);
  }
}

// Poster berbingkai di lengkung atas jendela, dan stiker kursi prioritas di ruas paling ujung.
function hiasan(r: Rakit, p: Profil, { yw, zl, zc, zp }: Ukuran, s: Sisi, x0: number, x1: number, urutan: number) {
  // bidang miring yang menempel di lengkung antara dinding dan langit-langit
  const [a, b]: [V3, V3] = [[0, yw - 0.012, zc + 0.02], [0, yw - 0.13, zp - 0.05]];
  const n = Math.floor((x1 - x0) / 0.72);
  const mulai = (x0 + x1 - n * 0.72) / 2;
  for (let i = 0; i < n; i++) {
    const [k0, k1] = [mulai + i * 0.72 + 0.06, mulai + (i + 1) * 0.72 - 0.06];
    const sudut = (x: number, t: V3, keluar: number): V3 => [x, s * (t[1] - 0.92 * keluar), t[2] - 0.4 * keluar];
    const bidang = (x: number, X: number, keluar: number, rapat: number): [V3, V3, V3] => {
      const [bawah, atas] = [[0, a[1] + (b[1] - a[1]) * rapat, a[2] + (b[2] - a[2]) * rapat], [0, b[1] - (b[1] - a[1]) * rapat, b[2] - (b[2] - a[2]) * rapat]] as V3[];
      const P = sudut(s > 0 ? x : X, bawah, keluar);
      const Q = sudut(s > 0 ? X : x, bawah, keluar);
      const R = sudut(s > 0 ? x : X, atas, keluar);
      return [P, Q.map((v, k) => v - P[k]) as V3, R.map((v, k) => v - P[k]) as V3];
    };
    r.lembar(["pipa", "#b8bcc0"], ...bidang(k0 - 0.018, k1 + 0.018, 0.012, 0), 1);
    r.gambar(["gambar", "#ffffff"], UV_POSTER[(i + urutan) % UV_POSTER.length], ...bidang(k0, k1, 0.0145, 0.07));
  }
  if (urutan > 1) return;
  const x = (x0 + x1) / 2;
  gambarTegak(r, "gambar", UV.prioritas, s, x - 0.17, x + 0.17, yw - 0.003, zl + 0.95 > p.kaca[0] - 0.05 ? p.kaca[1] + 0.05 : zl + 0.95, zl + 0.95 > p.kaca[0] - 0.05 ? p.kaca[1] + 0.13 : zl + 1.03);
}

// Kursi berhadapan arah jalan (Prameks, KA Bandara): dua di tiap sisi lorong, bersandaran kepala.
function kursiLintang(r: Rakit, p: Profil, u: Ukuran, s: Sisi, x0: number, x1: number) {
  const { yw, zl } = u;
  const KAIN: Cat = ["kain", p.kursi[0]];
  const JARAK = 0.95;
  const n = Math.floor((x1 - x0 + 0.1) / JARAK);
  const mulai = (x0 + x1 - n * JARAK) / 2 + 0.2;
  for (let i = 0; i < n; i++) {
    const x = mulai + i * JARAK;
    const miring = (w: Cat, l: number, d: number, t: number, jari: number, dx: number, y: number, dz: number, sudut = -0.2) =>
      r.bulat(w, -l / 2, l / 2, -d / 2, d / 2, -t / 2, t / 2, jari, jari > 0.03, new THREE.Matrix4().makeRotationY(sudut).setPosition(x + dx, s * y, zl + dz));
    r.bulat(["pipa", "#8e9499"], x - 0.02, x + 0.36, ...apit(s, 0.5, yw - 0.14), zl + 0.02, zl + 0.28, 0.02);
    for (const k of [0, 1]) {
      const y = 0.36 + 0.235 + k * 0.475;
      miring(KAIN, 0.46, 0.45, 0.13, 0.05, 0.2, y, 0.4, -0.06);
      miring(KAIN, 0.11, 0.45, 0.66, 0.05, -0.06, y, 0.75);
      miring(KAIN, 0.1, 0.36, 0.2, 0.045, -0.145, y, 1.17);
      miring(["panel", "#eceade"], 0.016, 0.3, 0.19, 0.006, -0.09, y, 1.19); // sarung kepala
      for (const e of k ? [0.235] : [-0.235, 0.24]) {
        // sandaran tangan
        r.bulat(["licin", "#2c3034"], x - 0.03, x + 0.36, ...apit(s, y + e - 0.028, y + e + 0.028), zl + 0.62, zl + 0.66, 0.015);
        r.batang(["pipa", "#9aa0a5"], [x + 0.3, s * (y + e), zl + 0.62], [x + 0.26, s * (y + e), zl + 0.36], 0.025);
      }
      // punggung kursi: pelapis plastik, kantong majalah, dan pegangan di pundaknya
      miring(["licin", "#3a4046"], 0.02, 0.41, 0.6, 0.008, -0.125, y, 0.73);
      miring(["panel", "#23272b"], 0.018, 0.34, 0.2, 0.006, -0.142, y, 0.6);
      if (!k) r.pipa(NIRKARAT, [[x - 0.13, s * (y - 0.2), zl + 1], [x - 0.19, s * (y - 0.24), zl + 1.05], [x - 0.21, s * (y - 0.24), zl + 1.18], [x - 0.16, s * (y - 0.17), zl + 1.24]], 0.011, 6);
    }
  }
}

// Dinding ujung dengan lubang lorong, papan teks berjalan, tabung pemadam, dan lemari listrik. arah: ke dalam gerbong.
function ujung(r: Rakit, p: Profil, { yw, zl, zp }: Ukuran, x: number, arah: 1 | -1) {
  const atas = p.pintuAtas - 0.06;
  const w = (a: number, b: number, z0: number, z1: number, cat = DINDING) => r.lembar(cat, [x, arah > 0 ? a : b, z0], [0, arah * (b - a), 0], [0, 0, z1 - z0]);
  w(-yw, -p.lorong, zl, zp);
  w(p.lorong, yw, zl, zp);
  w(-p.lorong, p.lorong, atas, zp);
  const muka = (a: number, b: number): [number, number] => (arah > 0 ? [x + a, x + b] : [x - b, x - a]);
  for (const s of SISI) r.bulat(NIRKARAT, ...muka(-0.02, 0.022), ...apit(s, p.lorong - 0.01, p.lorong + 0.045), zl, atas + 0.045, 0.008);
  r.bulat(NIRKARAT, ...muka(-0.02, 0.022), -p.lorong, p.lorong, atas - 0.01, atas + 0.045, 0.008);
  const zt = (atas + 0.045 + zp - 0.06) / 2;
  r.bulat(GELAP, ...muka(0, 0.045), -0.52, 0.52, zt - 0.062, zt + 0.062, 0.012);
  const xt = x + arah * 0.0465;
  r.gambar(["layar", "#ffffff"], UV.berjalan, [xt, -arah * 0.5, zt - 0.05], [0, arah, 0], [0, 0, 0.1]);
  const sisa = yw - p.lorong - 0.06;
  if (sisa < 0.3) return;
  const y = (yw + p.lorong + 0.03) / 2;
  // pemadam di kiri
  const xp = x + arah * 0.1;
  r.silinder(["licin", "#c01f25"], 0.07, 0.4, xp, y, zl + 0.62, "z");
  r.geo(["licin", "#c01f25"], new THREE.SphereGeometry(0.07, 14, 7, 0, 6.2832, 0, Math.PI / 2).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(xp, y, zl + 0.82));
  r.silinder(GELAP, 0.022, 0.06, xp, y, zl + 0.91, "z");
  r.batang(GELAP, [xp, y, zl + 0.95], [xp + arah * 0.09, y, zl + 0.97], 0.018);
  r.pipa(GELAP, [[xp, y + 0.02, zl + 0.92], [xp + arah * 0.05, y + 0.1, zl + 0.85], [xp + arah * 0.03, y + 0.09, zl + 0.6], [xp + arah * 0.02, y + 0.075, zl + 0.5]], 0.011, 6);
  for (const z of [zl + 0.5, zl + 0.74]) r.geo(NIRKARAT, new THREE.TorusGeometry(0.073, 0.006, 5, 20), new THREE.Matrix4().makeTranslation(xp, y, z));
  r.gambar(["gambar", "#ffffff"], UV.pemadam, [x + arah * 0.003, y - arah * 0.09, zl + 1.08], [0, arah * 0.18, 0], [0, 0, 0.18]);
  // lemari listrik di kanan
  r.bulat(["panel", "#c6c9ca"], ...muka(0, 0.03), -y - sisa / 2 + 0.03, -y + sisa / 2 - 0.03, zl + 0.3, zl + 1.55, 0.008);
  for (let k = 0; k < 7; k++) r.kotak(GELAP, ...muka(0.028, 0.032), -y - 0.1, -y + 0.1, zl + 0.42 + k * 0.028, zl + 0.43 + k * 0.028);
  r.silinder(NIRKARAT, 0.016, 0.014, x + arah * 0.034, -y + sisa / 2 - 0.07, zl + 0.95, "x");
  r.gambar(["gambar", "#ffffff"], UV.listrik, [x + arah * 0.0315, -y - arah * 0.06, zl + 1.28], [0, arah * 0.12, 0], [0, 0, 0.12]);
}

// Sambungan antargerbong dari dalam: pelat lantai bertumpuk dan dinding karet berlipat.
function sambungan(r: Rakit, p: Profil, { zl }: Ukuran, s: Sisi) {
  const [z1, y] = [p.pintuAtas - 0.06, p.lorong];
  const x = (a: number) => s * (XE + a);
  const ruas = Array.from({ length: 23 }, (_, i) => -0.13 + (i * 0.74) / 22);
  // keliling dari lantai kiri, naik, lalu turun di kanan; sudut atasnya membulat
  const keliling: [number, number][] = [[y, zl], [y, zl + 0.5], [y, zl + 1], [y, z1 - 0.12], [y - 0.035, z1 - 0.035], [y - 0.12, z1], [y / 2, z1], [0, z1]];
  for (const k of SISI)
    sapu(
      r,
      KARET,
      s > 0 ? keliling : [...keliling].reverse(),
      ruas.map(x),
      k,
      (px, i) => {
        // lipatan akordeon: masuk-keluar tegak lurus permukaannya
        const l = 0.022 * Math.cos(((s * px - XE) / 0.74) * 11 * 2 * Math.PI);
        const j = s > 0 ? i : keliling.length - 1 - i;
        return j < 4 ? [l, 0] : j === 4 ? [0.7 * l, 0.7 * l] : [0, l];
      },
    );
  const [a, b] = s > 0 ? [x(-0.14), x(0.62)] : [x(0.62), x(-0.14)];
  r.kotak(["pipa", "#9da2a6"], a, b, -y, y, zl - 0.03, zl + 0.003, 0.3);
  for (let k = -Math.floor(y / 0.07); k <= y / 0.07; k++) r.kotak(["pipa", "#b9bec2"], a, b, k * 0.07 - 0.006, k * 0.07 + 0.006, zl + 0.003, zl + 0.006);
}

const JAUH = 0.4;
// dekat: rinci penuh; selain itu rusuknya tajam, pipa bersisi empat, dan pernak-pernik kecil dilewati.
export function ruangGerbong(p: Profil, kabin: boolean, panes: [number, number][], dekat: boolean) {
  const r = new Rakit(dekat ? 1 : JAUH);
  const u = ukuranRuang(p, kabin);
  const { yw, zl, xa, xb } = u;
  lantai(r, p, u);
  dinding(r, p, u, panes);
  mukaPintu(r, p, u);
  plafon(r, p, u);
  ujung(r, p, u, xa, 1);
  sambungan(r, p, u, -1);
  if (!kabin) {
    ujung(r, p, u, xb, -1);
    sambungan(r, p, u, 1);
  }
  const lintang = p.kursi[1];
  const [yb, zb] = [yw - 0.54, zl + 1.86];
  ruasBangku(p, u).forEach(([a, b, pintuA, pintuB], i) => {
    for (const s of SISI) {
      if (lintang) kursiLintang(r, p, u, s, a, b);
      else {
        bangku(r, p, u, s, a + (pintuA ? 0.03 : 0), b - (pintuB ? 0.03 : 0));
        if (pintuA) sekat(r, p, u, s, a, yb, zb);
        if (pintuB) sekat(r, p, u, s, b, yb, zb);
      }
      if (!p.modern && b - a > 1) rak(r, u, s, a + 0.05, b - 0.05);
      hiasan(r, p, u, s, a, b, i);
    }
  });
  if (!lintang) gantungan(r, p, u, yb, zb);
  if (p.modern)
    // tiang bercabang tiga di tengah ruang pintu
    for (const c of p.pintu) {
      r.pipa(NIRKARAT, [[c, 0, zl], [c, 0, zl + 0.75]], 0.0175, 12);
      r.pipa(NIRKARAT, [[c, 0, zl + 1.62], [c, 0, u.zp - 0.055]], 0.0175, 12);
      for (let k = 0; k < 3; k++) {
        const [x, y] = [Math.cos(k * 2.0944) * 0.075, Math.sin(k * 2.0944) * 0.075];
        r.pipa(NIRKARAT, [[c, 0, zl + 0.74], [c + x * 0.75, y * 0.75, zl + 0.86], [c + x, y, zl + 1.02], [c + x, y, zl + 1.36], [c + x * 0.75, y * 0.75, zl + 1.51], [c, 0, zl + 1.63]], 0.0135, 8, 22);
      }
      for (const z of [zl + 0.006, u.zp - 0.061]) r.silinder(NIRKARAT, 0.045, 0.012, c, 0, z, "z");
    }
  return r;
}
