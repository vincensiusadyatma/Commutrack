import * as THREE from "three";
import { UV } from "./gambarDalam";
import type { KunciGaya } from "@/lib/gerbong";
import { BAJA, type Instrumen, pita } from "./bidang";
import { mejaCli125 } from "./mejaCli125";
import { mejaJr205 } from "./mejaJr205";
import { mejaKfw } from "./mejaKfw";
import { mejaTm7000 } from "./mejaTm7000";
import { hidungX, type Profil, PROFIL, Y_MASINIS, yMasinis } from "./profil";
import { type Cat, Rakit, type V3, XE } from "./rakit";
import { ukuranRuang } from "./denah";

const MEJA_KRL = { kfw: mejaKfw, jr205: mejaJr205, tm7000: mejaTm7000, cli125: mejaCli125 };
const MEJA: Cat = ["panel", "#3b4147"];
const GELAP: Cat = ["panel", "#17191c"];
const LICIN: Cat = ["licin", "#1c1f22"];
const TOMBOL = ["#2a2e32", "#d8d8d2", "#2a2e32", "#9c2a26", "#2a2e32", "#b98f2c", "#2a2e32", "#3f7a50"];

const lantaiMasinis = (p: Profil) => ukuranRuang(p, true).zl + (p.kokpit?.lantai ?? 0);
const letakMeja = (p: Profil) => {
  const { zl } = ukuranRuang(p, true);
  const yd = p.lebar / 2 - 0.12 - 0.36 * p.sudut;
  const zh = Math.min(p.kacaMuka[1] - 0.03, zl + 1.03);
  const xg = Math.min(hidungX(p, 0, zh), hidungX(p, yd, zh)) - 0.07;
  return { yd, zh, xg, xd: xg - 0.8 };
};
const xKursi = (p: Profil) => (p.kokpit ? XE - p.kokpit.tepi - 0.385 : letakMeja(p).xd - 0.3);
export const kursiMasinis = (p: Profil): V3 => [xKursi(p) + 0.03, yMasinis(p), lantaiMasinis(p) + 0.52];
export const mataMasinis = (g: KunciGaya): { letak: V3; tunduk: number } => {
  const p = PROFIL[g];
  if (p.kokpit) return { letak: [XE - p.kokpit.mata[0], p.kokpit.y, p.kokpit.mata[1]], tunduk: 0.24 };
  const [x, y, z] = kursiMasinis(p);
  return { letak: [x - 0.14, y, Math.max(z + 0.76, p.kacaMuka[1] + 0.32)], tunduk: 0.2 };
};
export const pandangKabin = (p: Profil): [V3, V3] => {
  const { xb, zl } = ukuranRuang(p, true);
  if (!p.kokpit)
    return [
      [xb + 0.34, -0.42, zl + 1.62],
      [xb + 1.7, 0.2, zl + 1.02],
    ];
  const { y, mata } = p.kokpit;
  if (!y)
    return [
      [xb + 0.5, 0, mata[1] + 0.44],
      [XE - 0.6, 0, mata[1] - 0.58],
    ];
  const samping = -Math.sign(y) * 0.46;
  return [
    [xb + 0.3, y + samping, mata[1] + 0.3],
    [XE - 0.5, y + 0.1 * samping, mata[1] - 0.5],
  ];
};
const panelMeja = (p: Profil) => {
  const { zh, xd } = letakMeja(p);
  const [xi, xa, zw] = [xd + 0.34, xd + 0.52, ukuranRuang(p, true).zl + 0.74];
  const naik = new THREE.Vector3(xa - xi, 0, zh - zw).normalize();
  const kanan = new THREE.Vector3(0, -1, 0);
  const keluar = new THREE.Vector3().crossVectors(kanan, naik);
  const tinggi = Math.hypot(xa - xi, zh - zw);
  const di = (y: number, t: number, k: number): V3 => [xi + naik.x * t + keluar.x * k, y, zw + naik.z * t + keluar.z * k];
  return { xi, xa, zw, naik, kanan, keluar, tinggi, di };
};
const Y_LAJU = Y_MASINIS + 0.09;
const Y_TIMS = Y_MASINIS + 0.36;
const LEBAR_TIMS = 0.3;
const tinggiLayar = (tinggi: number) => Math.min(0.2, tinggi - 0.05);
const instrumenUmum = (p: Profil): Instrumen => {
  const { naik, kanan, keluar, tinggi, di } = panelMeja(p);
  const pada = (y: number) => new THREE.Matrix4().makeBasis(kanan, naik, keluar).setPosition(...di(y, tinggi / 2, 0.018));
  const jarum = { m: pada(Y_LAJU), warna: "#c4262b" };
  if (Y_TIMS + LEBAR_TIMS / 2 > letakMeja(p).yd) return { jarum };
  const [l, t] = [LEBAR_TIMS - 0.012, tinggiLayar(tinggi) - 0.01];
  const jam = pada(Y_TIMS)
    .multiply(new THREE.Matrix4().makeTranslation(l * (240 / 292 - 0.5), t * (0.5 - 16 / 212), 0))
    .scale(new THREE.Vector3((l * 96) / 292, (t * 26) / 212, 1));
  return { jarum, jam };
};
const hidup = new Map<Profil, Instrumen>();
export const instrumenMasinis = (g: KunciGaya) => hidup.get(PROFIL[g]);

function mejaUmum(r: Rakit, p: Profil): Instrumen {
  const { zl } = ukuranRuang(p, true);
  const ym = Y_MASINIS;
  const { yd, zh, xg, xd } = letakMeja(p);
  const { xi, xa, zw, naik, kanan, keluar, tinggi, di } = panelMeja(p);

  for (const [a, b] of [
    [-yd, ym - 0.36],
    [ym + 0.36, yd],
  ])
    if (b - a > 0.05) r.bulat(MEJA, xd + 0.1, xg, a, b, zl, zw - 0.02, 0.015);
  r.kotak(GELAP, xd + 0.5, xg, ym - 0.37, ym + 0.37, zl, zw - 0.02);
  r.bulat(["pipa", "#6d7378"], xd + 0.3, xd + 0.48, ym - 0.16, ym + 0.16, zl + 0.05, zl + 0.085, 0.01);
  r.bulat(["licin", "#565d63"], xd, xg, -yd, yd, zw - 0.035, zw, 0.014);
  r.prisma(
    MEJA,
    -yd,
    yd,
    [
      [-xg, zw - 0.005],
      [-xi, zw - 0.005],
      [-xa, zh],
      [-xg, zh],
    ],
    new THREE.Matrix4().makeRotationZ(Math.PI / 2),
  );
  r.bulat(LICIN, xa - 0.035, xg, -yd, yd, zh - 0.004, zh + 0.018, 0.009);
  const kotakPanel = (w: Cat, y: number, t: number, l: number, h: number, tebal: number, jari: number) =>
    r.bulat(w, -l / 2, l / 2, -h / 2, h / 2, 0, tebal, jari, false, new THREE.Matrix4().makeBasis(kanan, naik, keluar).setPosition(...di(y, t, 0)));
  const h = tinggiLayar(tinggi);
  const t = tinggi / 2;
  for (const [y, l, uv, jenis] of [
    [Y_TIMS, LEBAR_TIMS, UV.tims, "layar"],
    [Y_LAJU, 0.19, UV.laju, "gambar"],
    [ym - 0.11, 0.19, UV.tekanan, "gambar"],
    [ym - 0.38, 0.3, UV.kamera, "layar"],
  ] as const) {
    if (Math.abs(y) + l / 2 > yd) continue;
    kotakPanel(LICIN, y, t, l + 0.02, h + 0.02, 0.016, 0.006);
    r.gambar([jenis, "#ffffff"], uv, di(y + l / 2 - 0.006, t - h / 2 + 0.005, 0.0168), [0, -(l - 0.012), 0], [naik.x * (h - 0.01), 0, naik.z * (h - 0.01)]);
  }
  for (let y = ym - 0.62; y > -yd + 0.12; y -= 0.075)
    for (const k of [0.25, 0.5, 0.75]) {
      const w = TOMBOL[Math.abs(Math.round(y * 40 + k * 8)) % TOMBOL.length];
      if (k === 0.75) kotakPanel(["licin", w === "#2a2e32" ? "#7d8286" : w], y, tinggi * k, 0.02, 0.012, 0.007, 0.003);
      else {
        kotakPanel(BAJA, y, tinggi * k, 0.034, 0.042, 0.004, 0.0015);
        kotakPanel(LICIN, y, tinggi * k, 0.022, 0.03, 0.015, 0.004);
      }
    }

  for (let i = 0; i < 9; i++)
    for (const [k, x] of [xd + 0.2, xd + 0.265].entries()) {
      const y = ym + 0.16 - i * 0.04;
      r.silinder(BAJA, 0.0135, 0.008, x, y, zw + 0.003, "z");
      r.silinder(["licin", TOMBOL[(i * 3 + k * 5) % TOMBOL.length]], 0.0105, 0.016, x, y, zw + 0.009, "z");
    }
  for (const [y, w] of [
    [ym + 0.3, "#c4262b"],
    [ym - 0.3, "#e4e4de"],
  ] as const) {
    r.bulat(LICIN, xd + 0.07, xd + 0.29, y - 0.055, y + 0.055, zw, zw + 0.045, 0.014);
    r.kotak(GELAP, xd + 0.09, xd + 0.27, y - 0.008, y + 0.008, zw + 0.044, zw + 0.0465);
    r.pipa(
      BAJA,
      [
        [xd + 0.17, y, zw + 0.04],
        [xd + 0.155, y, zw + 0.13],
      ],
      0.009,
      10,
    );
    r.silinder(["licin", w], 0.017, 0.1, xd + 0.153, y, zw + 0.14, "y");
  }
  const yr = Math.max(-yd + 0.16, ym - 0.78);
  r.bulat(LICIN, xd + 0.08, xd + 0.28, yr - 0.05, yr + 0.05, zw, zw + 0.03, 0.01);
  r.bulat(GELAP, xd + 0.07, xd + 0.29, yr - 0.024, yr + 0.024, zw + 0.036, zw + 0.062, 0.011);
  for (const x of [xd + 0.095, xd + 0.265]) r.bulat(GELAP, x - 0.03, x + 0.03, yr - 0.028, yr + 0.028, zw + 0.026, zw + 0.056, 0.012);
  const ulir = Array.from({ length: 90 }, (_, i): V3 => {
    const u = i / 89;
    const a = i * 1.1;
    return [xd + 0.16 - 0.07 * Math.sin(Math.PI * u) + 0.01 * Math.cos(a), yr + 0.06 + 0.17 * u, zw + 0.014 + 0.01 * Math.sin(a)];
  });
  r.pipa(GELAP, ulir, 0.0035, 4, 150);

  const letakPapan = new THREE.Matrix4().makeRotationZ(0.16).setPosition(xd + 0.17, ym - 0.52, zw);
  r.bulat(["licin", "#3a2f27"], -0.12, 0.12, -0.085, 0.085, 0, 0.006, 0.002, false, letakPapan);
  r.bulat(["panel", "#efece2"], -0.11, 0.1, -0.075, 0.075, 0.006, 0.0075, 0.0006, false, letakPapan);
  for (let i = 0; i < 9; i++)
    r.bulat(["panel", "#8d8f90"], 0.075 - i * 0.02, 0.079 - i * 0.02, i % 3 ? -0.02 : -0.065, 0.065, 0.0075, 0.0079, 0.0001, false, letakPapan);
  r.bulat(BAJA, 0.085, 0.112, -0.03, 0.03, 0.006, 0.014, 0.003, false, letakPapan);

  return instrumenUmum(p);
}

function kursi(r: Rakit, xs: number, ym: number, zl: number, warna: string) {
  const KULIT: Cat = ["kain", warna];
  r.silinder(["pipa", "#5a6066"], 0.17, 0.025, xs, ym, zl + 0.013, "z", 0.15);
  r.silinder(["pipa", "#777d83"], 0.045, 0.38, xs, ym, zl + 0.2, "z");
  r.bulat(GELAP, xs - 0.15, xs + 0.15, ym - 0.15, ym + 0.15, zl + 0.36, zl + 0.42, 0.02);
  r.bulat(KULIT, xs - 0.24, xs + 0.24, ym - 0.25, ym + 0.25, zl + 0.41, zl + 0.53, 0.05, true);
  const sandaran = (w: Cat, l: number, d: number, z: number, x: number, t: number, jari: number) =>
    r.bulat(w, -l / 2, l / 2, -d / 2, d / 2, -t / 2, t / 2, jari, jari > 0.03, new THREE.Matrix4().makeRotationY(-0.17).setPosition(xs + x, ym, zl + z));
  sandaran(KULIT, 0.11, 0.48, 0.83, -0.25, 0.6, 0.05);
  sandaran(LICIN, 0.03, 0.44, 0.82, -0.31, 0.56, 0.014);
  sandaran(KULIT, 0.09, 0.3, 1.23, -0.32, 0.17, 0.042);
  for (const s of [-1, 1]) {
    r.bulat(LICIN, xs - 0.2, xs + 0.13, ym + s * 0.29 - 0.03, ym + s * 0.29 + 0.03, zl + 0.7, zl + 0.735, 0.015);
    r.batang(GELAP, [xs - 0.12, ym + s * 0.29, zl + 0.71], [xs - 0.16, ym + s * 0.27, zl + 0.5], 0.03);
  }
}

function lantaiKabin(r: Rakit, p: Profil) {
  const { yw, zl, xb } = ukuranRuang(p, true);
  const naik = p.kokpit?.lantai ?? 0;
  const muka = naik ? xb + 0.36 : xb;
  const petak = (z: number, x0: number, x1: (y: number) => number) => {
    const y = Array.from({ length: 17 }, (_, i) => -yw + (yw * i) / 8);
    pita(
      r,
      ["alas", "#4d5256"],
      y.map((y): V3 => [x0, y, z]),
      y.map((y): V3 => [x1(y), y, z]),
    );
  };
  petak(zl + naik, muka, (y) => hidungX(p, y, zl) - 0.05);
  if (!naik) return;
  petak(zl, xb, () => muka);
  r.kotak(["panel", "#3b4045"], muka - 0.004, muka, -yw, yw, zl, zl + naik);
  r.bulat(["pipa", "#b9a24a"], muka - 0.012, muka + 0.04, -yw, yw, zl + naik - 0.004, zl + naik + 0.006, 0.003);
}

function sekat(r: Rakit, p: Profil) {
  const { yw, zl, zp, xb } = ukuranRuang(p, true);
  const [lebarKaca, , kaca1] = p.kacaMuka;
  const ym = yMasinis(p);
  const DINDING: Cat = ["panel", p.kokpit?.dinding[1] ?? "#b9bdbd"];
  const LEMARI: Cat = ["panel", p.kokpit?.dinding[0] ?? "#a9aeb0"];

  const xk = hidungX(p, 0.5, kaca1) - 0.16;
  r.bulat(["panel", "#2a3a33"], xk - 0.012, xk, ym - 0.38, Math.min(lebarKaca - 0.12, ym + 0.38), kaca1 - 0.2, kaca1 + 0.03, 0.005);
  for (const y of [ym - 0.25, ym + 0.2])
    r.pipa(
      BAJA,
      [
        [xk, y, kaca1 + 0.02],
        [xk + 0.02, y, Math.min(zp, kaca1 + 0.14)],
      ],
      0.006,
      6,
    );
  r.bulat(["panel", "#d9d9d2"], xb + 0.55, xb + 0.95, -0.12, 0.12, zp + 0.09, zp + 0.15, 0.02);

  const pintu: [number, number] = [-0.42, 0.24];
  const atas = Math.min(zl + 1.95, zp - 0.16);
  for (const [x, arah, w] of [
    [xb + 0.045, 1, DINDING],
    [xb, -1, ["panel", "#e3e0d7"] as Cat],
  ] as const) {
    const muka = (a: number, b: number): [number, number] => (arah > 0 ? [x + a, x + b] : [x - b, x - a]);
    r.lembar(w, [x, arah > 0 ? -yw - 0.02 : yw + 0.02, zl], [0, arah * (2 * yw + 0.04), 0], [0, 0, (arah > 0 ? p.puncak - 0.06 : zp) - zl]);
    for (const [y0, y1, z0, z1] of [
      [pintu[0] - 0.045, pintu[0], zl, atas + 0.045],
      [pintu[1], pintu[1] + 0.045, zl, atas + 0.045],
      [pintu[0], pintu[1], atas, atas + 0.045],
    ])
      r.bulat(BAJA, ...muka(-0.01, 0.022), y0, y1, z0, z1, 0.006);
    r.bulat(arah > 0 ? ["panel", "#9aa1a5"] : ["panel", "#d2d3cd"], ...muka(-0.005, 0.008), pintu[0], pintu[1], zl + 0.01, atas, 0.002);
    const [j0, j1] = [pintu[0] + 0.13, pintu[1] - 0.13];
    r.bulat(GELAP, ...muka(0.006, 0.014), j0 - 0.02, j1 + 0.02, zl + 1.05, zl + 1.7, 0.003);
    r.kotak(["licin", "#0c1418"], ...muka(0.013, 0.0155), j0, j1, zl + 1.07, zl + 1.68);
    r.bulat(BAJA, ...muka(0.03, 0.045), pintu[0] + 0.05, pintu[0] + 0.07, zl + 0.86, zl + 1.0, 0.006);
    for (const z of [zl + 0.87, zl + 0.99]) r.kotak(BAJA, ...muka(0.005, 0.035), pintu[0] + 0.052, pintu[0] + 0.068, z - 0.006, z + 0.006);
    r.kotak(BAJA, ...muka(0.007, 0.0095), pintu[0] + 0.02, pintu[1] - 0.02, zl + 0.03, zl + 0.26);
  }
  const x = xb - 0.0035;
  const zt = (atas + 0.05 + zp - 0.05) / 2;
  r.bulat(GELAP, xb - 0.045, xb, -0.52, 0.52, zt - 0.06, zt + 0.06, 0.012);
  r.gambar(["layar", "#ffffff"], UV.berjalan, [xb - 0.0465, 0.5, zt - 0.05], [0, -1, 0], [0, 0, 0.1]);
  r.gambar(["gambar", "#ffffff"], UV.listrik, [x, -0.62, zl + 1.3], [0, -0.16, 0], [0, 0, 0.16]);
  for (const [y0, y1] of [
    [-yw + 0.05, pintu[0] - 0.1],
    [pintu[1] + 0.1, yw - 0.05],
  ]) {
    if (y1 - y0 < 0.3) continue;
    for (const [z0, z1] of [
      [zl + 0.08, zl + 0.86],
      [zl + 0.9, zl + 1.72],
    ]) {
      r.bulat(LEMARI, xb + 0.04, xb + 0.13, y0, y1, z0, z1, 0.012);
      for (let k = 0; k < 6; k++) r.kotak(GELAP, xb + 0.128, xb + 0.1325, y0 + 0.08, y1 - 0.08, z0 + 0.08 + k * 0.03, z0 + 0.092 + k * 0.03);
      r.silinder(BAJA, 0.014, 0.016, xb + 0.135, y1 - 0.06, (z0 + z1) / 2, "x");
    }
  }
  r.gambar(["gambar", "#ffffff"], UV.listrik, [xb + 0.1315, -yw + 0.3, zl + 1.45], [0, 0.14, 0], [0, 0, 0.14]);
}

export function kabinMasinis(p: Profil, bundar = 1) {
  const r = new Rakit(bundar);
  lantaiKabin(r, p);
  hidup.set(p, (p.kokpit ? MEJA_KRL[p.kokpit.meja] : mejaUmum)(r, p));
  kursi(r, xKursi(p), yMasinis(p), lantaiMasinis(p), p.kokpit?.kursi ?? "#20262e");
  sekat(r, p);
  return r;
}
