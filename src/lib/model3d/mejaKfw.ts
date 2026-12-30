import { BAJA, bagianUv, Bidang, gagang, HITAM, type Instrumen, kabelUlir, KILAP, kurva, lempeng, lengkung, pita } from "./bidang";
import { ukuranRuang } from "./denah";
import { UV_KABIN, UV_NYALA } from "./gambarKabin";
import { hidungX, type Profil } from "./profil";
import type { Cat, Rakit, V3 } from "./rakit";

const UV = UV_KABIN.kfw;
const PLASTIK: Cat = ["panel", "#646c72"];
const MEJA: Cat = ["panel", "#6d757a"];
const STAINLES: Cat = ["pipa", "#8f8d85"];
const LAPIS: Cat = ["pipa", "#a9adae"];
const SERONG = 0.35;
const REBAH = 0.38;
const TINGGI = 0.315;
const [X_MUKA, SETENGAH] = [9.57, 0.24];

const tongkat = (b: Bidang, u: number, v: number, k: number) => {
  b.bulat(KILAP, u, v, 0.013, k, k + 0.01, 0.008);
  b.batang(BAJA, [u, v, k + 0.008], [u + 0.002, v + 0.004, k + 0.033], 0.0034);
  b.bulat(KILAP, u + 0.002, v + 0.004, 0.0095, k + 0.028, k + 0.041, 0.0078);
  b.bola(["panel", "#e0662a"], u + 0.002, v + 0.004, k + 0.044, 0.0055);
};

export function mejaKfw(r: Rakit, p: Profil): Instrumen {
  const { yw, zl } = ukuranRuang(p, true);
  const ym = p.kokpit!.y;
  const zm = zl + 0.715;
  const belakang = (y: number, z: number) => hidungX(p, y, z) - 0.055;

  const tepi = lengkung(
    [
      [9.37, yw],
      [9.36, 1],
      [9.32, 0.66],
      [9.2, 0.36],
      [9.13, 0.12],
      [9.13, -0.12],
      [9.16, -0.34],
      [9.18, -0.55],
      [9.16, -0.76],
      [9.11, -0.98],
      [9.07, -yw],
    ],
    44,
  );
  lempeng(r, MEJA, [...tepi, ...Array.from({ length: 13 }, (_, i) => -yw + (yw * i) / 6).map((y): [number, number] => [belakang(y, zm), y])], zm - 0.03, zm);
  const diTepi = (z: number) => tepi.map(([x, y]): V3 => [x, y, z]);
  pita(r, LAPIS, diTepi(zm - 0.002), diTepi(zm - 0.085));
  r.pipa(["pipa", "#c4c8c9"], diTepi(zm - 0.006), 0.0085, 6, 44);
  for (let i = 3; i < 44; i += 5) r.silinder(["pipa", "#7f8589"], 0.0055, 0.004, tepi[i][0] - 0.001, tepi[i][1], zm - 0.046, "x");
  r.kotak(["panel", "#454c52"], 9.74, 9.78, -yw, yw, zl, zm - 0.03);
  r.bulat(["pipa", "#92989b"], 9.21, 9.74, 0.02, 0.25, zl, zm - 0.03, 0.02);
  r.bulat(PLASTIK, 9.13, 9.74, -yw, -yw + 0.1, zl, zm - 0.03, 0.015);
  r.bulat(["panel", "#737b81"], 9.44, 9.74, 0.82, yw, zl, zm - 0.03, 0.012);
  r.bulat(["pipa", "#6d7378"], 9.42, 9.64, ym - 0.2, ym + 0.2, zl + 0.05, zl + 0.085, 0.01);

  const zf = zm + 0.008;
  const muka = (s: 1 | -1, l: number) =>
    new Bidang(r, [X_MUKA - (Math.sin(SERONG) * l) / 2, ym + s * (SETENGAH + (Math.cos(SERONG) * l) / 2), zf], s * SERONG, REBAH);
  const [kiri, tengah, kanan] = [muka(1, 0.3), new Bidang(r, [X_MUKA, ym, zf], 0, REBAH), muka(-1, 0.42)];
  for (const [b, l] of [
    [kiri, 0.3],
    [tengah, 2 * SETENGAH],
    [kanan, 0.42],
  ] as const)
    b.papan(STAINLES, 0, TINGGI / 2, l, TINGGI, -0.01, 0, 0.0008);
  r.tri(STAINLES, [X_MUKA, ym + SETENGAH, zf], tengah.di(-SETENGAH, TINGGI), kiri.di(0.15, TINGGI));
  r.tri(STAINLES, [X_MUKA, ym - SETENGAH, zf], kanan.di(-0.21, TINGGI), tengah.di(SETENGAH, TINGGI));

  const rangka: [Bidang, number, number, number][] = [
    [kiri, -0.186, -0.01, 0.012],
    [kiri, -0.19, 0.15, 0.016],
    [kiri, -0.184, 0.285, 0.02],
    [kiri, -0.13, TINGGI + 0.03, 0.026],
    [kiri, 0.08, TINGGI + 0.036, 0.03],
    [tengah, -0.18, TINGGI + 0.04, 0.032],
    [tengah, 0, TINGGI + 0.044, 0.034],
    [tengah, 0.18, TINGGI + 0.04, 0.032],
    [kanan, -0.13, TINGGI + 0.036, 0.03],
    [kanan, 0.17, TINGGI + 0.032, 0.026],
    [kanan, 0.238, 0.285, 0.02],
    [kanan, 0.248, 0.15, 0.016],
    [kanan, 0.244, -0.01, 0.012],
  ];
  const bibir = kurva(
    rangka.map(([b, u, v, k]) => b.di(u, v, k)),
    72,
  );
  r.pipa(PLASTIK, bibir, 0.022, 10, 90);
  pita(
    r,
    PLASTIK,
    kurva(
      rangka.map(([b, u, v, k]) => b.di(u, v, k + 0.018)),
      72,
    ),
    kurva(
      rangka.map(([b, u, v]) => b.di(Math.sign(u) * Math.min(Math.abs(u), b === tengah ? 1 : b === kiri ? 0.144 : 0.204), Math.min(v, TINGGI - 0.008), 0.0016)),
      72,
    ),
  );
  const atap = [...bibir].reverse().map(([x, y, z]): V3 => [x, y, z + 0.014]);
  const sandar = Math.min(p.kacaMuka[1] + 0.02, 2.17);
  pita(
    r,
    PLASTIK,
    atap,
    atap.map(([, y, z]): V3 => [belakang(y, Math.min(z, sandar)), y, Math.min(z, sandar)]),
  );

  const DINDING: Cat = ["panel", p.kokpit!.dinding[1]];
  const [, kaca0, kaca1] = p.kacaMuka;
  const tiang = (y: number, k: number) => [kaca0 - 0.04, (kaca0 + kaca1) / 2, kaca1 + 0.06].map((z): V3 => [belakang(y, z) - k, y, z]);
  pita(r, DINDING, tiang(0.06, 0.035), tiang(-0.06, 0.035));
  pita(r, DINDING, tiang(0.06, -0.03), tiang(0.06, 0.035));
  pita(r, DINDING, tiang(-0.06, 0.035), tiang(-0.06, -0.03));

  const label = (b: Bidang, i: number, u: number, v: number, l = 0.1) => b.gambar("gambar", bagianUv(UV.label, 0, i, 1, 5), u, v, l, 0.0145, 0.0012);
  label(kiri, 0, 0, 0.294);
  kiri.papan(HITAM, 0, 0.231, 0.264, 0.106, 0, 0.007, 0.004);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 2; j++) {
      const [u, v] = [(i - 2) * 0.0508, 0.231 + (0.5 - j) * 0.049];
      kiri.papan(["panel", "#a6a394"], u, v, 0.045, 0.042, 0.006, 0.0128, 0.002);
      kiri.gambar(i === 1 && !j ? "layar" : "gambar", bagianUv(UV.lampu, i, j, 5, 2), u, v, 0.045, 0.042, 0.0132);
    }
  label(kiri, 1, 0, 0.168);
  kiri.papan(KILAP, 0, 0.084, 0.266, 0.15, 0, 0.012, 0.005);
  kiri.gambar("layar", UV.av, 0, 0.084, 0.244, 0.1375, 0.0126);
  kiri.sekrup([
    [-0.14, 0.01],
    [0.14, 0.01],
    [-0.14, 0.302],
    [0.14, 0.302],
  ]);

  const layar = [0, 0.158, 0.312, 0.234] as const;
  tengah.papan(HITAM, 0, 0.157, 0.452, 0.296, 0, 0.009, 0.004);
  tengah.papan(KILAP, 0, 0.158, 0.344, 0.266, 0.009, 0.0155, 0.006);
  tengah.gambar("layar", UV.tcms, ...layar, 0.0161);
  tengah.sekrup(
    [-1, 1].flatMap((s) => [0.022, 0.09, 0.158, 0.226, 0.292].map((v): [number, number] => [s * 0.2, v])),
    0.009,
    0.005,
  );

  label(kanan, 2, -0.1, 0.301, 0.09);
  label(kanan, 3, 0.1, 0.301, 0.11);
  const jarum = kanan.meter(UV.laju, -0.1, 0.216, 0.142, "kotak");
  kanan.meter(UV.tekan, 0.1, 0.216, 0.132, "bulat");
  kanan.papan(HITAM, 0, 0.074, 0.378, 0.126, 0, 0.006, 0.004);
  kanan.gambar("gambar", UV.volt, 0, 0.074, 0.342, 0.1132, 0.0064);
  for (const [u, putar] of [
    [-0.0798, 0.7],
    [0.0798, -0.5],
  ])
    kanan.kenop(u, 0.077, 0.017, 0.024, putar, HITAM, 0.0064);
  kanan.sekrup([
    [-0.2, 0.01],
    [0.2, 0.01],
    [-0.2, 0.302],
    [0.2, 0.302],
  ]);

  const datar = (x: number, u: number, arah: number) => new Bidang(r, [x, ym - u, zm], arah, Math.PI / 2);
  const kunci = new Bidang(r, [9.34, ym + 0.44, zm + 0.04], 0.3, 1.24);
  kunci.papan(PLASTIK, 0, 0, 0.24, 0.244, -0.08, 0, 0.014);
  kunci.papan(HITAM, 0, 0, 0.208, 0.214, 0, 0.004);
  kunci.gambar("gambar", UV.kunci, 0, 0, 0.176, 0.183, 0.0046);
  kunci.sekrup(
    [-1, 1].flatMap((s) => [-1, 1].map((t): [number, number] => [s * 0.097, t * 0.1])),
    0.004,
  );

  const plat = datar(9.35, -0.1, 0);
  plat.papan(STAINLES, 0, 0, 0.33, 0.212, 0, 0.0034, 0.0015);
  plat.sekrup(
    [-1, 1].flatMap((s) => [-1, 1].map((t): [number, number] => [s * 0.153, t * 0.094])),
    0.0034,
  );
  tongkat(plat, -0.1, 0.055, 0.0034);
  tongkat(plat, 0.09, 0.055, 0.0034);
  plat.papan(HITAM, -0.1, -0.045, 0.064, 0.048, 0.003, 0.0105);
  plat.kenop(-0.1, -0.045, 0.017, 0.028, 0.9, KILAP, 0.0105);
  plat.tombol(KILAP, 0.09, -0.045, 0.0145, 0.014, 0.0034);
  plat.tombol(["licin", "#a3231f"], -0.008, -0.05, 0.011, 0.012, 0.0034);
  plat.sakelar(-0.008, 0.05, true, 0.022, 0.038, 0.0034);

  const pelat = datar(9.345, 0.29, -0.08);
  pelat.papan(HITAM, 0, 0, 0.374, 0.198, 0, 0.003, 0.002);
  pelat.gambar("gambar", UV.pelat, 0, 0, 0.36, 0.1855, 0.0034);
  pelat.sekrup(
    [-1, 1].flatMap((s) => [-1, 1].map((t): [number, number] => [s * 0.176, t * 0.088])),
    0.003,
  );
  pelat.bulat(BAJA, -0.123, 0.043, 0.0115, 0.003, 0.013);
  pelat.papan(["pipa", "#c9b98a"], -0.123, 0.043, 0.024, 0.0045, 0.012, 0.036, 0.002);
  pelat.kenop(-0.0513, 0.012, 0.0185, 0.03, 0.75, KILAP, 0.003);
  pelat.lampu(UV_NYALA.hijau, -0.0796, -0.051, 0.0115, 0.003);
  pelat.papan(["panel", "#0d0f11"], 0.0731, -0.006, 0.05, 0.078, 0.003, 0.02, 0.009, true);
  pelat.batang(["pipa", "#4c5257"], [0.0731, -0.006, 0.012], [0.0731, 0.01, 0.1], 0.0095);
  pelat.bulat(KILAP, 0.0731, 0.01, 0.0125, 0.075, 0.118, 0.023);
  pelat.papan(KILAP, 0.0731, 0.011, 0.134, 0.041, 0.11, 0.146, 0.017, true);

  const berkas = new Bidang(r, [9.58, 0.15, zm], -0.04, 0.24);
  berkas.papan(HITAM, 0, 0.17, 0.262, 0.346, -0.014, 0, 0.004);
  berkas.gambar("gambar", UV.jadwal, 0, 0.17, 0.236, 0.3166, 0.0006);
  const tulis = new Bidang(r, [9.32, 0.13, zm + 0.032], 0, 1.36);
  tulis.papan(["panel", "#737b81"], 0, 0, 0.3, 0.25, -0.06, 0, 0.01);
  tulis.papan(["panel", "#939a9f"], 0, 0, 0.276, 0.226, 0, 0.004, 0.003);
  tulis.gambar("gambar", UV.catatan, 0, 0.006, 0.222, 0.1715, 0.0046, 0.03);
  tulis.bulat(BAJA, 0, -0.102, 0.008, 0.004, 0.018, 0.0065);

  const radio = new Bidang(r, [9.44, 0.6, zm], 0.14, 0.42);
  radio.papan(["panel", "#8fb3a4"], 0, 0.1, 0.345, 0.2, -0.16, 0, 0.01);
  radio.gambar("gambar", UV.radio, 0, 0.15, 0.322, 0.0878, 0.0006);
  for (const [w, u, v] of [
    ["#b8261f", -0.13, 0.082],
    ["#b8261f", -0.082, 0.082],
    ["#d9a91f", -0.034, 0.082],
    ["#244fae", -0.13, 0.034],
    ["#1f7d43", -0.082, 0.034],
    ["#1f7d43", -0.034, 0.034],
  ] as const)
    radio.tombol(["licin", w], u, v, 0.012, 0.014);
  radio.kenop(0.034, 0.082, 0.014, 0.022, 0.6);
  radio.kenop(0.034, 0.034, 0.014, 0.022, -0.4);
  radio.kenop(0.12, 0.05, 0.02, 0.026, 0.2);
  const atasRadio = new Bidang(r, radio.di(0, 0.2, -0.09), 0.14, Math.PI / 2 - 0.05);
  for (const u of [-0.06, 0.06]) atasRadio.papan(["panel", "#7a9c8e"], u, 0, 0.03, 0.06, 0, 0.02, 0.006);
  gagang(atasRadio, 0, 0, 0.018, KILAP, 0.21, Math.PI / 2);
  kabelUlir(r, HITAM, atasRadio.di(-0.09, 0, 0.03), radio.di(-0.172, 0.05, -0.05), 0.05);

  r.bulat(["panel", "#b8261f"], 9.66, 9.76, 0.9, 1.1, zm, zm + 0.075, 0.006);
  for (const [a, b] of [
    [0.026, 0.008],
    [0.008, 0.026],
  ])
    r.kotak(["panel", "#f2f2ee"], 9.6585, 9.6595, 1 - a, 1 + a, zm + 0.0375 - b, zm + 0.0375 + b);
  r.silinder(HITAM, 0.045, 0.02, 9.52, 0.98, zm + 0.01, "z", 0.036);
  r.pipa(
    HITAM,
    [
      [9.52, 0.98, zm + 0.01],
      [9.53, 0.97, zm + 0.16],
      [9.47, 0.95, zm + 0.29],
      [9.38, 0.93, zm + 0.31],
    ],
    0.0048,
    7,
  );
  r.silinder(KILAP, 0.0115, 0.05, 9.365, 0.927, zm + 0.311, "x");

  return {
    jarum: { m: jarum, warna: "#ff5a36" },
    jam: tengah.tempel([440, 330], [340, 4, 96, 26], ...layar, 0.0182),
    angka: { m: tengah.tempel([440, 330], [163, 113, 94, 44], ...layar, 0.0182), warna: "#ff4a30", latar: "#050607", desimal: 0 },
  };
}
