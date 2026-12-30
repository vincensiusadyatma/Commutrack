import * as THREE from "three";
import { BAJA, bagianUv, Bidang, gagang, gagangRem, HITAM, type Instrumen, kabelUlir, KILAP, lempeng, pita, segiTumpul, tudung } from "./bidang";
import { ukuranRuang } from "./denah";
import { UV_KABIN, UV_NYALA } from "./gambarKabin";
import { hidungX, type Profil } from "./profil";
import type { Cat, Rakit, V3 } from "./rakit";

const UV = UV_KABIN.tm7000;
const BIRU: Cat = ["panel", "#2b3842"];
const ARANG: Cat = ["panel", "#1d2023"];
const MINT: Cat = ["panel", "#8da78d"];
const KREM: Cat = ["panel", "#d8d0b8"];
const COKELAT: Cat = ["licin", "#a47d4e"];
const LAPIS: Cat = ["pipa", "#a2a7a9"];
const LANDAI = 0.22;
const Z_TIANG = 2.02;

const tiangKendali = (r: Rakit, x: number, y: number, d: number, l: number, zf: number) => {
  lempeng(r, MINT, segiTumpul(x, y, d - 0.016, l - 0.016, 0.1), zf, Z_TIANG - 0.02);
  lempeng(r, LAPIS, segiTumpul(x, y, d, l, 0.108), Z_TIANG - 0.022, Z_TIANG);
  const b = new Bidang(r, [x, y, Z_TIANG], 0, Math.PI / 2);
  b.sekrup(
    [-1, 1].flatMap((s) => [-1, 1].map((t): [number, number] => [s * (l / 2 - 0.045), t * (d / 2 - 0.045)])),
    0,
    0.005,
  );
  return b;
};

export function mejaTm7000(r: Rakit, p: Profil): Instrumen {
  const { yw, zl } = ukuranRuang(p, true);
  const { y: ym, lantai } = p.kokpit!;
  const zf = zl + lantai;
  const kuning = (d: Bidang, i: number, u: number, v: number, l: number, k: number) =>
    d.gambar("gambar", bagianUv(UV.kuning, 0, i, 1, 5), u, v, l, l * 0.185, k);

  r.prisma(
    BIRU,
    ym - 0.24,
    ym + 0.24,
    [
      [-9.92, 1.92],
      [-9.34, 1.8],
      [-9.232, 1.815],
      [-9.219, 1.983],
      [-9.551, 2.057],
      [-9.92, 2.057],
    ],
    new THREE.Matrix4().makeRotationZ(Math.PI / 2),
  );
  const b = new Bidang(r, [9.6, ym, 2.054], 0, 0.14);
  tudung(b, 0.476, 0.292, 0.04, (v) => 0.052 + 0.03 * v, -0.22, ARANG, HITAM, 0.012);
  b.papan(HITAM, 0, 0.145, 0.462, 0.284, -0.01, 0);
  b.papan(["panel", "#2b2e32"], 0, 0.312, 0.205, 0.06, 0.02, 0.027, 0.014);
  for (const [uv, s] of [
    [UV.kiri, -1],
    [UV.kanan, 1],
  ] as const) {
    b.papan(ARANG, s * 0.166, 0.143, 0.12, 0.23, 0, 0.007, 0.003);
    b.gambar(s < 0 ? "gambar" : "layar", uv, s * 0.166, 0.143, 0.1144, 0.22, 0.0074);
  }
  const jarum = b.meter(UV.laju, 0, 0.146, 0.206, "kotak");

  const miring = new Bidang(r, [9.385, ym, 2.0202], 0, Math.PI / 2 - LANDAI);
  miring.meter(UV.tekan, -0.152, 0.072, 0.118, "bulat");
  miring.meter(UV.arus, 0.152, 0.072, 0.118, "bulat");
  for (const s of [-1, 1]) miring.r.geo(ARANG, new THREE.TorusGeometry(0.061, 0.011, 6, miring.segi(18), Math.PI), miring.pada(s * 0.152, 0.074, 0.012));
  miring.papan(ARANG, 0, 0.118, 0.13, 0.04, 0, 0.014, 0.004);
  miring.papan(["pipa", "#6d7276"], 0, 0.112, 0.05, 0.02, 0.014, 0.04, 0.004);
  miring.bulat(BAJA, 0, -0.012, 0.047, 0, 0.004, 0.043, 26);
  miring.bulat(["panel", "#2f6d4b"], 0, -0.012, 0.038, 0.003, 0.0046, 0.038, 24);
  miring.papan(KILAP, 0, 0.018, 0.026, 0.034, 0.004, 0.0095, 0.002);
  for (const [u, naik] of [
    [-0.196, true],
    [-0.137, false],
    [0.092, true],
    [0.147, true],
    [0.202, false],
  ] as const)
    miring.sakelar(u, -0.048, naik, 0.04, 0.056);
  kuning(miring, 4, -0.166, -0.006, 0.1, 0.0006);
  kuning(miring, 1, 0.147, -0.006, 0.12, 0.0006);
  miring.sekrup([
    [-0.226, 0.155],
    [0.226, 0.155],
    [-0.226, -0.155],
    [0.226, -0.155],
  ]);

  const muka = new Bidang(r, [9.2235, ym, 1.9], 0, 0.07);
  muka.papan(ARANG, 0, 0, 0.058, 0.058, 0, 0.004, 0.012);
  muka.tombol(["licin", "#b3211f"], 0, 0, 0.0175, 0.017, 0.004);
  kuning(muka, 2, 0, -0.048, 0.08, 0.0006);
  muka.sekrup(
    [
      [-0.2, -0.05],
      [0.2, -0.05],
    ],
    0,
    0.009,
  );

  const kiri = tiangKendali(r, 9.42, ym + 0.405, 0.33, 0.31, zf);
  kiri.piringan("gambar", UV.cincinRem, 0.032, 0.03, 0.058, 0.0008);
  kiri.bulat(LAPIS, 0.032, 0.03, 0.03, 0, 0.034, 0.025);
  kiri.bulat(["pipa", "#c3c7c8"], 0.032, 0.03, 0.022, 0.034, 0.058, 0.02);
  kiri.papan(["pipa", "#c3c7c8"], 0.018, -0.026, 0.03, 0.128, 0.044, 0.06, 0.011, true, -0.24);
  kiri.bulat(["pipa", "#c3c7c8"], 0.004, -0.08, 0.0095, 0.054, 0.092, 0.012);
  kiri.bola(COKELAT, 0.004, -0.08, 0.108, 0.034, 0.7);
  kiri.bulat(LAPIS, -0.088, 0.03, 0.017, 0, 0.03, 0.014);
  kiri.papan(["pipa", "#c3c7c8"], -0.103, 0.004, 0.016, 0.076, 0.022, 0.034, 0.006, true, -0.52);
  kiri.bola(COKELAT, -0.121, -0.028, 0.034, 0.0165);
  kuning(kiri, 0, 0.032, 0.108, 0.08, 0.0006);

  const kanan = tiangKendali(r, 9.42, ym - 0.385, 0.31, 0.262, zf);
  kanan.bulat(LAPIS, 0, 0.02, 0.066, 0, 0.012, 0.062, 26);
  kanan.piringan("gambar", UV.cincinRem, 0, 0.02, 0.0615, 0.0124);
  kanan.bulat(["pipa", "#b3b8ba"], 0, 0.02, 0.04, 0.012, 0.062, 0.038, 22);
  kanan.bulat(["pipa", "#cfd2d3"], 0, 0.02, 0.03, 0.062, 0.094, 0.026, 20);
  kanan.papan(["pipa", "#c3c7c8"], 0.03, 0.006, 0.08, 0.03, 0.066, 0.09, 0.01, true, -0.5);
  gagangRem(kanan, 0.058, -0.012, 0.078, -0.5, KILAP, 0.86);
  kuning(kanan, 3, 0, 0.12, 0.07, 0.0006);

  r.bulat(BIRU, 9.57, 9.93, ym + 0.24, yw, 1.965, Z_TIANG + 0.01, 0.008);
  const rak = new Bidang(r, [9.68, ym + 0.42, Z_TIANG + 0.01], 0, Math.PI / 2);
  rak.papan(KILAP, -0.05, 0.06, 0.07, 0.05, 0, 0.005);
  rak.gambar("layar", UV_NYALA.hijau, -0.05, 0.06, 0.03, 0.022, 0.0054);
  rak.bulat(LAPIS, 0.08, 0.02, 0.045, 0, 0.006, 0.042, 24);
  rak.bulat(HITAM, 0.08, 0.02, 0.014, 0.006, 0.026, 0.011);
  r.bulat(BIRU, 9.57, 9.93, ym - 0.5, ym - 0.24, 1.965, Z_TIANG + 0.01, 0.008);

  const berkas = new Bidang(r, [9.6, ym - 0.37, Z_TIANG + 0.01], -0.24, 0.24);
  berkas.papan(ARANG, 0, 0.165, 0.258, 0.34, -0.012, 0, 0.004);
  berkas.gambar("gambar", UV.jadwal, 0, 0.165, 0.232, 0.3112, 0.0006);

  r.bulat(MINT, 9.28, 9.92, -0.2, 0.085, zf, 1.945, 0.008);
  r.bulat(BIRU, 9.26, 9.93, -0.212, 0.09, 1.945, 1.97, 0.006);
  const lemari = new Bidang(r, [9.28, -0.058, 1.6], 0, 0);
  for (const s of [-1, 1]) lemari.papan(["panel", "#98b097"], s * 0.069, 0, 0.13, 0.6, 0, 0.006, 0.004);
  lemari.bulat(BAJA, 0.03, 0.08, 0.011, 0.006, 0.026, 0.014);
  lemari.papan(["pipa", "#8b8f91"], 0.1, -0.02, 0.018, 0.07, 0.006, 0.02);
  r.bulat(MINT, 9.42, 9.6, -0.09, 0.07, 1.97, 2.07, 0.012);
  const telepon = new Bidang(r, [9.51, -0.01, 2.072], -0.2, 1.36);
  for (const v of [-0.06, 0.06]) telepon.papan(["panel", "#7e987f"], 0, v, 0.05, 0.03, 0, 0.016, 0.005);
  gagang(telepon, 0, 0, 0.014, ["panel", "#9fbd9c"], 0.21);
  kabelUlir(r, ["panel", "#6d8a6e"], telepon.di(0, -0.09, 0.03), [9.4, -0.06, 1.99], 0.1, 0.0095, 24);
  const radio = new Bidang(r, [9.72, -0.12, 1.97], -0.36, 0.06);
  radio.papan(["panel", "#40474c"], 0, 0.128, 0.172, 0.25, -0.1, 0, 0.01);
  radio.gambar("gambar", UV.radio, 0, 0.13, 0.156, 0.208, 0.0006);

  r.batang(ARANG, [9.72, -0.12, 2.2], [9.72, -0.12, 2.38], 0.03);
  const gps = new Bidang(r, [9.66, -0.09, 2.34], -0.5, 0.05);
  const layarGps = [0, 0.09, 0.212, 0.1325] as const;
  gps.papan(ARANG, 0, 0.09, 0.246, 0.166, -0.045, 0, 0.007);
  gps.gambar("layar", UV.gps, ...layarGps, 0.0006);

  const gagangKrem = new Bidang(r, [9.71, 1.16, Z_TIANG + 0.03], 0.44, 0.05);
  gagangKrem.papan(["panel", "#c7c3b2"], 0, 0.18, 0.13, 0.32, -0.05, 0, 0.012);
  gagang(gagangKrem, 0, 0.2, 0.004, KREM, 0.225);
  kabelUlir(r, ["panel", "#b9b08f"], gagangKrem.di(0.004, 0.1, 0.03), gagangKrem.di(0.05, 0.02, 0.02), 0.05, 0.0095, 24);
  const sisi = (x: number, z: number) => new Bidang(r, [x, yw - 0.012, z], Math.PI / 2, 0);
  const panel = sisi(9.47, 2.3);
  panel.papan(KILAP, 0, 0.17, 0.17, 0.4, 0, 0.07, 0.01);
  for (const [i, w] of (["merah", "kuning", "kuning"] as const).entries()) {
    panel.papan(ARANG, -0.045, 0.3 - i * 0.055, 0.046, 0.04, 0.07, 0.074, 0.003);
    panel.gambar("layar", UV_NYALA[w], -0.045, 0.3 - i * 0.055, 0.036, 0.03, 0.0745);
  }
  gagang(panel, 0.045, 0.17, 0.074, KILAP, 0.2);
  kabelUlir(r, HITAM, panel.di(0.045, 0.075, 0.1), panel.di(-0.03, -0.02, 0.06), 0.16, 0.0095, 30);
  const ht = new Bidang(r, [9.32, yw - 0.07, 2.92], 1.05, -0.16);
  ht.papan(KILAP, 0, 0, 0.215, 0.145, -0.05, 0, 0.008);
  ht.gambar("gambar", UV.ht, 0, 0, 0.2, 0.1308, 0.0006);
  const kotak = sisi(9.16, 2.02);
  kotak.papan(["panel", "#cfd1c9"], 0, 0.1, 0.17, 0.22, 0, 0.05, 0.01);
  kotak.tombol(["licin", "#b3211f"], 0, 0.13, 0.028, 0.02, 0.05);
  kuning(kotak, 4, 0, 0.055, 0.09, 0.0506);

  const xPintu = (z: number) => hidungX(p, -0.6, z) - 0.07;
  const garis = (y: number, k: number) => [zl + 0.06, 2.1, 3.22].map((z): V3 => [xPintu(z) - k, y, z]);
  pita(r, ["panel", "#c3cabd"], garis(-0.28, 0), garis(-0.95, 0));
  for (const y of [-0.28, -0.95]) pita(r, LAPIS, garis(y + 0.018, 0.006), garis(y - 0.018, 0.006));
  r.batang(BAJA, [xPintu(2.05) - 0.03, -0.36, 2.02], [xPintu(2.05) - 0.03, -0.5, 2.02], 0.016);
  r.bulat(["panel", "#2a2d2f"], xPintu(1.5) - 0.012, xPintu(1.5) + 0.02, -0.8, -0.44, 1.36, 1.62, 0.006);

  r.kotak(["pipa", "#7f8486"], 9.7, 9.72, ym - 0.22, ym + 0.24, zf, 1.9);
  r.bulat(["panel", "#7f8688"], 9.46, 9.66, ym - 0.15, ym + 0.13, 1.52, 1.72, 0.012);
  r.bulat(["panel", "#959c9e"], 9.448, 9.462, ym - 0.13, ym + 0.11, 1.545, 1.695, 0.004);
  const bordes = new Bidang(r, [9.36, ym, zf + 0.004], 0, Math.PI / 2);
  bordes.gambar("gambar", UV.bordes, 0, 0, 0.5, 0.52, 0);
  new Bidang(r, [9.56, ym - 0.1, zf + 0.03], 0, 1.05).papan(["pipa", "#a3a8aa"], 0, 0, 0.09, 0.13, 0, 0.014, 0.004);

  return {
    jarum: { m: jarum, warna: "#d8392c" },
    angka: { m: gps.tempel([320, 200], [150, 116, 130, 58], ...layarGps, 0.0022), warna: "#ff3b2a", latar: "#070b14", desimal: 1 },
  };
}
