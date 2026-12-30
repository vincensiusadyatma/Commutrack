import * as THREE from "three";
import { BAJA, bagianUv, Bidang, gagang, gagangRem, HITAM, type Instrumen, kabelUlir, KILAP, pita, pitaGambar, tudung } from "./bidang";
import { ukuranRuang } from "./denah";
import { UV_KABIN, UV_NYALA } from "./gambarKabin";
import type { Profil } from "./profil";
import type { Cat, Rakit, V3 } from "./rakit";

const UV = UV_KABIN.jr205;
const HIJAU: Cat = ["panel", "#2e564d"];
const TUA: Cat = ["panel", "#24433c"];
const MINT: Cat = ["panel", "#93ab91"];
const PUTIH: Cat = ["licin", "#e8e6da"];
const LAPIS: Cat = ["pipa", "#a4a9ab"];
const Z_MEJA = 2.08;
const [DEPAN, JARI] = [9.2, 0.07];
const LENGKUNG = Array.from({ length: 9 }, (_, i) => (i * Math.PI) / 16).map((a) => [DEPAN + JARI - JARI * Math.sin(a), Z_MEJA - JARI + JARI * Math.cos(a)]);

export function mejaJr205(r: Rakit, p: Profil): Instrumen {
  const { yw, zl } = ukuranRuang(p, true);
  const { y: ym, lantai } = p.kokpit!;
  const zf = zl + lantai;
  const zm = Z_MEJA;

  const melintang = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
  const potong = (y0: number, y1: number, turun: number, w: Cat, tebal = 0) =>
    r.prisma(
      w,
      y0,
      y1,
      [
        [-9.93, 1.98],
        [-9.42, 1.93 - turun],
        [-9.28, 1.83 - turun],
        [-DEPAN - 0.015, 1.842 - turun],
        [-DEPAN + tebal, 1.862 - turun],
        ...[...LENGKUNG].reverse().map(([x, z]): [number, number] => [-x + tebal, z + tebal]),
        [-9.93, zm + tebal],
      ],
      melintang,
    );
  potong(ym - 0.17, 1.2, 0, HIJAU);
  potong(-0.25, ym - 0.17, 0.05, HIJAU);
  for (const [y, turun] of [
    [ym + 0.13, 0],
    [ym - 0.17, 0.05],
    [ym - 0.38, 0.05],
  ])
    potong(y - 0.0013, y + 0.0013, turun, ["panel", "#102722"], 0.0009);
  r.bulat(MINT, 9.6, 9.93, 1.2, yw, zf, zm, 0.006);

  const b = new Bidang(r, [9.665, ym + 0.055, zm], 0, 0.16);
  tudung(b, 0.75, 0.388, 0.075, (v) => 0.036 + 0.1 * v ** 1.2, -0.2, HIJAU, TUA);
  b.papan(TUA, 0, 0.19, 0.735, 0.378, -0.01, 0);
  b.papan(HIJAU, 0, 0.182, 0.672, 0.338, 0, 0.004, 0.006);
  b.sekrup(
    [-1, 1].flatMap((s) => [0.028, 0.182, 0.336].map((v): [number, number] => [s * 0.323, v])),
    0.004,
    0.006,
  );
  for (const [uv, u, l] of [
    [UV.lampuKiri, -0.196, 0.24],
    [UV.lampuKanan, 0.206, 0.2143],
  ] as const) {
    b.papan(TUA, u, 0.306, l + 0.012, 0.07, 0.003, 0.012, 0.004);
    b.gambar("gambar", uv, u, 0.306, l, 0.06, 0.0124);
  }
  b.meter(UV.tegangan, -0.237, 0.145, 0.138, "kotak", 0.004);
  const jarum = b.meter(UV.laju, 0.055, 0.156, 0.166, "kotak", 0.004);
  b.meter(UV.tekan, 0.238, 0.145, 0.144, "kotak", 0.004);
  b.papan(MINT, -0.105, 0.158, 0.082, 0.216, 0.003, 0.0075, 0.004);
  b.sekrup(
    [
      [-0.137, 0.06],
      [-0.073, 0.06],
      [-0.137, 0.256],
      [-0.073, 0.256],
    ],
    0.0075,
  );
  b.bulat(KILAP, -0.105, 0.225, 0.02, 0.007, 0.052, 0.022);
  b.bulat(["panel", "#050606"], -0.105, 0.225, 0.0185, 0.0515, 0.0525);
  b.cincin(["pipa", "#b59a55"], -0.105, 0.12, 0.034, 0.005, 0.0085);
  b.piringan("gambar", UV.arloji, -0.105, 0.12, 0.033, 0.0088);
  const kuning = (d: Bidang, i: number, u: number, v: number, l: number, k: number) =>
    d.gambar("gambar", bagianUv(UV.kuning, 0, i, 1, 5), u, v, l, l * 0.185, k);
  kuning(b, 0, 0.055, 0.057, 0.075, 0.0046);
  kuning(b, 1, 0.238, 0.056, 0.085, 0.0046);

  const datar = (u: number, x: number) => new Bidang(r, [x, ym - u, zm], 0, Math.PI / 2);
  const pembalik = datar(-0.42, 9.5);
  pembalik.papan(LAPIS, 0, 0, 0.062, 0.108, 0, 0.003, 0.001);
  pembalik.papan(HITAM, 0, 0, 0.014, 0.074, 0.003, 0.0036, 0.0002);
  pembalik.batang(BAJA, [0, 0, 0], [0, 0.02, 0.078], 0.0068);
  pembalik.bola(KILAP, 0, 0.022, 0.092, 0.0215);

  const ys = ym + 0.3;
  const jalur = (geser: number, x0: number, z1: number): [number, number][] => [
    [x0, zm + geser],
    ...LENGKUNG.map(([x, z], i): [number, number] => {
      const a = (i * Math.PI) / 16;
      return [x - geser * Math.sin(a), z + geser * Math.cos(a)];
    }),
    [DEPAN - geser, z1],
  ];
  const sisi = (t: [number, number][], y: number) => t.map(([x, z]): V3 => [x, y, z]);
  const plat = jalur(0.003, 9.405, 1.9);
  pitaGambar(r, UV.pelatMaskon, sisi(plat, ys + 0.054), sisi(plat, ys - 0.054));
  for (const [s, w] of [
    [1, 0.054],
    [-1, -0.054],
  ])
    pita(r, LAPIS, s > 0 ? sisi(jalur(0, 9.405, 1.9), ys + w) : sisi(plat, ys + w), s > 0 ? sisi(plat, ys + w) : sisi(jalur(0, 9.405, 1.9), ys + w));
  r.pipa(
    BAJA,
    [
      [9.25, ys, 2.05],
      [9.226, ys, 2.1],
      [9.238, ys, 2.165],
      [9.285, ys, 2.222],
    ],
    0.0125,
    12,
    18,
  );
  const kepala = new Bidang(r, [9.292, ys, 2.232], 0, 1.05);
  kepala.bola(KILAP, 0, 0, 0, 0.034, 0.72);

  const kunci = datar(-0.228, 9.57);
  kunci.bulat(BAJA, 0, 0, 0.0185, 0, 0.007, 0.0165);
  kunci.papan(HITAM, 0, 0, 0.004, 0.018, 0.007, 0.0076, 0.0002);
  const eb = datar(-0.138, 9.58);
  eb.papan(KILAP, 0, 0, 0.042, 0.03, 0, 0.006, 0.002);
  eb.gambar("layar", UV_NYALA.hijau, 0, 0, 0.032, 0.02, 0.0064);
  kuning(eb, 4, 0, -0.03, 0.055, 0.0006);
  const reset = datar(-0.045, 9.545);
  reset.bulat(TUA, 0, 0, 0.026, 0, 0.004, 0.0225);
  reset.bulat(PUTIH, 0, 0, 0.0145, 0.003, 0.024, 0.0135);
  const saklar = datar(0.078, 9.545);
  saklar.papan(HITAM, 0, 0, 0.184, 0.054, 0, 0.0024, 0.001);
  for (const [i, u] of [-0.066, -0.022, 0.022, 0.066].entries()) saklar.sakelar(u, 0, i !== 1, 0.026, 0.044, 0.0024);
  for (const v of [0.042, -0.042]) saklar.gambar("gambar", UV.labelSakelar, 0, v, 0.184, 0.0245, 0.0006);

  const rem = datar(0.268, 9.45);
  rem.bulat(LAPIS, 0, 0, 0.074, 0, 0.02, 0.068, 26);
  rem.piringan("gambar", UV.cincinRem, 0, 0, 0.0675, 0.0204);
  rem.bulat(["pipa", "#b9bdbf"], 0, 0, 0.044, 0.02, 0.066, 0.04, 22);
  rem.bulat(["pipa", "#cdd0d1"], 0, 0, 0.0445, 0.064, 0.1, 0.038, 22);
  rem.bola(["pipa", "#cdd0d1"], 0, 0, 0.099, 0.038, 0.35);
  rem.papan(["pipa", "#c3c7c8"], 0.055, -0.006, 0.1, 0.038, 0.068, 0.096, 0.012, true, -0.1);
  gagangRem(rem, 0.098, -0.01, 0.082, -0.1, KILAP, 1.08);

  const muka = new Bidang(r, [DEPAN, ym, 1.94], 0, 0);
  muka.papan(TUA, -0.085, -0.008, 0.07, 0.07, 0, 0.002, 0.004);
  muka.tombol(["licin", "#b3211f"], -0.085, -0.008, 0.0175, 0.014, 0.002);
  kuning(muka, 2, -0.085, 0.043, 0.066, 0.0006);
  for (const [u, i] of [
    [0.03, 3],
    [0.143, 4],
  ]) {
    muka.papan(HIJAU, u, 0.026, 0.074, 0.074, -0.02, 0.02, 0.009);
    kuning(muka, i, u, 0.054, 0.05, 0.0204);
  }
  muka.tombol(PUTIH, 0.03, 0.016, 0.018, 0.016, 0.02);
  muka.papan(KILAP, 0.143, 0.016, 0.042, 0.036, 0.02, 0.025, 0.002);
  muka.gambar("layar", UV_NYALA.hijau, 0.143, 0.016, 0.032, 0.026, 0.0254);
  muka.sekrup(
    [
      [-0.52, -0.05],
      [-0.155, -0.05],
      [0.18, -0.05],
      [0.36, -0.09],
      [0.52, -0.09],
      [0.77, -0.09],
    ],
    0,
    0.0085,
  );

  r.bulat(MINT, 9.63, 9.92, 0.135, 0.226, zm, 2.33, 0.012);
  const usap = new Bidang(r, [9.63, 0.18, 2.22], 0, 0);
  usap.bulat(KILAP, 0, 0, 0.018, 0, 0.026, 0.016);
  const papan = new Bidang(r, [9.56, -0.045, zm], -0.14, 0.17);
  papan.papan(["panel", "#1b1d20"], 0, 0.145, 0.33, 0.29, -0.2, -0.004, 0.012);
  papan.papan(["panel", "#cfcdc0"], 0.004, 0.13, 0.285, 0.205, -0.002, 0.012, 0.003);
  papan.sekrup(
    [
      [-0.12, 0.215],
      [0.128, 0.215],
      [-0.12, 0.045],
      [0.128, 0.045],
    ],
    0.012,
  );
  papan.papan(["pipa", "#8b8f91"], 0.05, 0.05, 0.05, 0.012, 0.012, 0.024, 0.003);

  r.kotak(["panel", "#c9c9c1"], 9.62, 9.65, 0.09, 0.135, zm, 2.38);
  const gps = new Bidang(r, [9.6, 0.125, 2.37], -0.14, 0.06);
  gps.papan(["panel", "#d4d3ca"], 0, 0.052, 0.196, 0.106, -0.075, 0, 0.006);
  gps.papan(HITAM, 0.008, 0.053, 0.152, 0.07, 0, 0.0025, 0.002);
  const layarGps = [0.008, 0.053, 0.142, 0.0568] as const;
  gps.gambar("layar", UV.gps, ...layarGps, 0.0029);
  const suara = new Bidang(r, [9.63, -0.075, 2.375], -0.14, 0.06);
  suara.papan(["panel", "#7f8587"], 0, 0.052, 0.17, 0.104, -0.13, 0, 0.007);
  suara.gambar("gambar", UV.pengeras, 0, 0.052, 0.12, 0.096, 0.0006);
  const lima = new Bidang(r, [9.62, -0.09, 2.483], -0.14, 0.06);
  lima.papan(["panel", "#cfc9b6"], 0, 0.036, 0.262, 0.074, -0.14, 0, 0.005);
  lima.gambar("gambar", UV.kotakLima, 0, 0.036, 0.25, 0.07, 0.0006);

  const telepon = new Bidang(r, [9.71, 1.15, zm], 0.42, 0.06);
  telepon.papan(MINT, 0, 0.19, 0.15, 0.34, -0.05, 0, 0.012);
  gagang(telepon, 0, 0.2, 0.004, ["panel", "#a8c7a3"], 0.235);
  kabelUlir(r, ["panel", "#8c8a55"], telepon.di(0.004, 0.095, 0.03), telepon.di(0.05, 0.03, 0.02), 0.03, 0.009, 24);
  const dinding = (x: number, z: number) => new Bidang(r, [x, yw - 0.012, z], Math.PI / 2, 0);
  const panel = dinding(9.3, 2.16);
  panel.papan(MINT, 0, 0.2, 0.15, 0.44, 0, 0.014, 0.008);
  panel.sekrup(
    [
      [-0.062, 0.4],
      [0.062, 0.4],
      [-0.062, 0],
      [0.062, 0],
    ],
    0.014,
  );
  panel.tombol(PUTIH, 0, 0.32, 0.021, 0.014, 0.014);
  panel.tombol(["pipa", "#b7bbbc"], 0, 0.2, 0.021, 0.014, 0.014);
  panel.tombol(["licin", "#15382f"], 0, 0.08, 0.021, 0.014, 0.014);
  const dua = dinding(9.56, 2.72);
  dua.papan(MINT, 0, 0, 0.29, 0.16, 0, 0.05, 0.01);
  dua.meter(UV.tegangan, -0.068, 0, 0.12, "kotak", 0.05);
  dua.meter(UV.tekan, 0.068, 0, 0.12, "kotak", 0.05);
  const ht = new Bidang(r, [9.36, yw - 0.09, 2.7], 1.05, -0.1);
  ht.papan(KILAP, 0, 0, 0.215, 0.145, -0.05, 0, 0.008);
  ht.gambar("gambar", UV.ht, 0, 0, 0.2, 0.1308, 0.0006);
  gagang(ht, -0.15, -0.01, -0.03, KILAP, 0.17);
  kabelUlir(r, HITAM, ht.di(-0.15, -0.09, -0.01), ht.di(-0.02, -0.075, -0.02), 0.08, 0.008, 22);

  r.kotak(["pipa", "#85898b"], 9.7, 9.72, 0.1, 1.2, zf, 1.97);
  r.pipa(
    BAJA,
    [
      [9.66, 1.0, zf],
      [9.63, 0.99, zf + 0.12],
      [9.53, 0.86, zf + 0.17],
      [9.48, 0.62, zf + 0.175],
      [9.49, 0.36, zf + 0.165],
      [9.56, 0.18, zf + 0.12],
      [9.6, 0.16, zf],
    ],
    0.0145,
    10,
    40,
  );
  const lantaiBordes = new Bidang(r, [9.4, 0.62, zf + 0.004], 0, Math.PI / 2);
  lantaiBordes.gambar("gambar", UV.bordes, 0, 0, 0.98, 0.62, 0);
  const pedal = (u: number, w: Cat) => new Bidang(r, [9.56, ym - u, zf + 0.03], 0, 1.05).papan(w, 0, 0, 0.09, 0.13, 0, 0.014, 0.004);
  pedal(-0.2, ["panel", "#5f94ad"]);
  pedal(0.12, ["pipa", "#8b9092"]);

  r.bulat(MINT, 9.3, 9.92, -0.24, 0.1, zf, 1.79, 0.008);
  const lemari = new Bidang(r, [9.3, -0.07, 1.55], 0, 0);
  lemari.papan(["panel", "#9dbd9b"], 0, 0, 0.27, 0.4, 0, 0.006, 0.005);
  lemari.bulat(BAJA, 0.1, 0.02, 0.012, 0.006, 0.026, 0.014);
  lemari.papan(["pipa", "#8b8f91"], 0.06, 0.02, 0.02, 0.05, 0.006, 0.009);
  r.bulat(KILAP, 9.42, 9.58, 1.17, yw - 0.01, 1.62, 1.76, 0.008);

  return {
    jarum: { m: jarum, warna: "#17191b" },
    angka: { m: gps.tempel([280, 112], [40, 10, 220, 92], ...layarGps, 0.0044), warna: "#ff2f22", latar: "#0a0607", desimal: 1 },
  };
}
