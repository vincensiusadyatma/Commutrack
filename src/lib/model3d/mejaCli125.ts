import { BAJA, bagianUv, Bidang, gagang, HITAM, type Instrumen, kabelUlir, KILAP, lempeng, lengkung, pita } from "./bidang";
import { ukuranRuang } from "./denah";
import { UV_KABIN, UV_NYALA } from "./gambarKabin";
import { hidungX, type Profil } from "./profil";
import type { Cat, Rakit, V3 } from "./rakit";

const UV = UV_KABIN.cli125;
const ARANG: Cat = ["panel", "#16181b"];
const MEJA: Cat = ["panel", "#353b40"];
const TEPI: Cat = ["panel", "#1e2226"];
const PUTIH: Cat = ["panel", "#c9cdcb"];
const DEK: Cat = ["panel", "#6d7675"];
const LAPIS: Cat = ["pipa", "#a2a7a9"];
const [X_PUSAT, JARI_X, JARI_Y] = [8.76, 0.8, 1.04];
const [UJUNG, REBAH, TINGGI] = [1.38, 0.32, 0.288];

export function mejaCli125(r: Rakit, p: Profil): Instrumen {
  const { yw, zl } = ukuranRuang(p, true);
  const zm = zl + 0.73;
  const muka = (f: number) =>
    new Bidang(r, [X_PUSAT + JARI_X * Math.cos(f), JARI_Y * Math.sin(f), zm + 0.004], Math.atan2(Math.sin(f) / JARI_Y, Math.cos(f) / JARI_X), REBAH);
  const n = Math.max(20, Math.round(44 * Math.min(1, r.bundar)));
  const busur = Array.from({ length: n + 1 }, (_, i) => muka(-UJUNG + (2 * UJUNG * i) / n));
  const lajur = (v: number, k = 0) => busur.map((b) => b.di(0, v, k));

  const setengah: [number, number][] = [
    [8.7, yw],
    [8.63, 1.18],
    [8.61, 0.94],
    [8.65, 0.77],
    [8.76, 0.67],
    [8.91, 0.6],
    [9.04, 0.48],
    [9.13, 0.3],
    [9.165, 0.12],
  ];
  const tepi = lengkung([...setengah, [9.168, 0], ...[...setengah].reverse().map(([x, y]): [number, number] => [x, -y])], 64);
  lempeng(r, MEJA, [...tepi, [9.3, -yw], [9.62, -1.2], [9.78, -0.8], [9.82, 0], [9.78, 0.8], [9.62, 1.2], [9.3, yw]], zm - 0.03, zm);
  r.pipa(
    TEPI,
    tepi.map(([x, y]): V3 => [x, y, zm - 0.014]),
    0.026,
    10,
    64,
  );

  pita(r, ARANG, lajur(0), lajur(TINGGI));
  pita(r, ARANG, lajur(TINGGI), lajur(TINGGI + 0.012, 0.04));
  const bibir = lajur(TINGGI + 0.016, 0.038);
  r.pipa(ARANG, bibir, 0.015, 8, n);
  const keDinding = ([x, y]: V3): V3 => {
    const l = Math.hypot(x - X_PUSAT, y);
    const [dx, dy] = [(x - X_PUSAT) / l, y / l];
    let s = l;
    while (s < 2 && Math.abs(s * dy) < yw && X_PUSAT + s * dx < hidungX(p, s * dy, 2.15) - 0.05) s += 0.01;
    return [X_PUSAT + s * dx, s * dy, 2.15];
  };
  pita(
    r,
    DEK,
    bibir.map(([x, y, z]): V3 => [x, y, z + 0.012]),
    bibir.map(keDinding),
  );
  for (const s of [-1, 1]) {
    const ujung = busur[s > 0 ? n : 0];
    const [a, b] = [ujung.di(0, 0), ujung.di(0, TINGGI + 0.02, 0.03)];
    const luar = (z: number): V3 => [Math.max(a[0], b[0]) + 0.03, s * yw, z];
    const [bawah, atas] = [
      [a, luar(zm)],
      [b, luar(2.15)],
    ];
    if (s > 0) pita(r, ARANG, bawah, atas);
    else pita(r, ARANG, bawah.reverse(), atas.reverse());
  }

  const mundur = (k: number) =>
    tepi.map(([x, y], i): [number, number] => {
      const [a, b] = [tepi[Math.max(0, i - 1)], tepi[Math.min(tepi.length - 1, i + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [x - (k * (b[1] - a[1])) / l, y + (k * (b[0] - a[0])) / l];
    });
  const [atasBadan, bawahBadan] = [mundur(0.02), mundur(0.11)];
  for (const s of [1, -1]) {
    const sisi = (t: [number, number][], z: number) => t.filter((_, i) => s * tepi[i][1] > 0.36).map(([x, y]): V3 => [x, y, z]);
    const [atas, bawah] = [sisi(atasBadan, zm - 0.03), sisi(bawahBadan, zl)];
    pita(r, PUTIH, atas, bawah);
    const k = s > 0 ? atas.length - 1 : 0;
    const dalam = [
      [atas[k], [9.7, atas[k][1], zm - 0.03] as V3],
      [bawah[k], [9.7, bawah[k][1], zl] as V3],
    ];
    if (s > 0) pita(r, PUTIH, dalam[1], dalam[0]);
    else pita(r, PUTIH, dalam[0], dalam[1]);
  }
  r.kotak(["panel", "#2a2e32"], 9.62, 9.66, -0.5, 0.5, zl, zm - 0.03);
  r.bulat(["pipa", "#6d7378"], 9.3, 9.54, -0.22, 0.22, zl + 0.06, zl + 0.09, 0.01);

  const layarHmi = [0, 0.147, 0.32, 0.2407] as const;
  const hmi = muka(0.17);
  hmi.papan(KILAP, 0, 0.147, 0.356, 0.274, -0.006, 0.026, 0.008);
  hmi.gambar("layar", UV.hmi, ...layarHmi, 0.0264);

  for (const [i, uv] of [UV.volt, UV.baterai, UV.tangki, UV.silinder].entries())
    muka(-0.07 - 0.104 * (i % 2)).meter(uv, 0, i < 2 ? 0.205 : 0.095, 0.1, "bulat", 0.002);

  const tablet = muka(-0.43);
  tablet.papan(ARANG, 0, 0.15, 0.06, 0.1, 0, 0.03, 0.004);
  tablet.papan(["panel", "#c8641e"], 0, 0.152, 0.208, 0.29, 0.028, 0.042, 0.014);
  tablet.papan(ARANG, 0, 0.152, 0.19, 0.272, 0.03, 0.0485, 0.012);
  tablet.gambar("layar", UV.tablet, 0, 0.152, 0.162, 0.2397, 0.0489);

  const cctv = muka(-0.88);
  cctv.papan(KILAP, 0, 0.148, 0.316, 0.244, -0.006, 0.026, 0.008);
  cctv.gambar("layar", UV.cctv, 0, 0.148, 0.288, 0.2096, 0.0264);

  const LAMPU = [
    ["padam", "kuning", "padam", "hijau", "hijau"],
    ["kuning", "putih", "putih", "putih", "padam"],
    ["hijau", "padam", "putih", "padam", "hijau"],
  ] as const;
  LAMPU.forEach((baris, j) =>
    baris.forEach((w, i) => {
      const b = muka(0.8 - i * 0.076);
      const v = 0.222 - j * 0.074;
      if (j && w === "putih") b.tombol(["licin", "#dcdcd4"], 0, v, 0.0135, 0.013);
      else b.lampu(UV_NYALA[w], 0, v, j ? 0.0125 : 0.0115);
      b.papan(["panel", "#8d9395"], 0, v - 0.026, 0.034, 0.0065, 0, 0.0007, 0.0001);
    }),
  );
  const radio = muka(1.1);
  radio.papan(HITAM, 0, 0.18, 0.25, 0.128, -0.006, 0.02, 0.008);
  radio.gambar("gambar", UV.radio, 0, 0.18, 0.236, 0.109, 0.0204);
  for (const u of [-0.075, 0, 0.075]) radio.kenop(u, 0.07, 0.013, 0.02, u * 6, KILAP, 0.004);

  const datar = (x: number, y: number, arah: number, miring = 0) => new Bidang(r, [x, y, zm + 0.001], arah, Math.PI / 2 - miring);
  const pelat = datar(9.31, -0.29, -0.22);
  pelat.papan(ARANG, 0, 0, 0.346, 0.216, 0, 0.003, 0.004);
  pelat.gambar("gambar", UV.pelat, 0, 0, 0.33, 0.2, 0.0034);
  pelat.sekrup(
    [-1, 1].flatMap((s) => [-1, 1].map((t): [number, number] => [s * 0.158, t * 0.093])),
    0.0034,
  );
  pelat.bulat(LAPIS, -0.073, 0.01, 0.026, 0.003, 0.008, 0.024);
  pelat.bulat(KILAP, -0.073, 0.01, 0.0145, 0.008, 0.03, 0.012);
  pelat.papan(KILAP, -0.073, 0.012, 0.062, 0.017, 0.026, 0.041, 0.007, true);
  pelat.papan(KILAP, -0.073, 0.02, 0.017, 0.04, 0.026, 0.041, 0.007, true);
  pelat.papan(["panel", "#0b0c0e"], 0.066, -0.004, 0.052, 0.086, 0.003, 0.02, 0.01, true);
  pelat.batang(["pipa", "#565c60"], [0.066, -0.004, 0.012], [0.066, 0.02, 0.112], 0.011);
  pelat.bulat(KILAP, 0.066, 0.02, 0.0125, 0.096, 0.126, 0.024);
  pelat.papan(KILAP, 0.066, 0.02, 0.142, 0.044, 0.118, 0.142, 0.0115, true);
  const darurat = datar(9.45, -0.1, -0.1);
  darurat.gambar("layar", bagianUv(UV.label, 0, 0, 1, 4), 0, 0, 0.066, 0.0145, 0.0026);
  darurat.papan(ARANG, 0, 0, 0.074, 0.022, 0, 0.0022, 0.002);

  const kunci = new Bidang(r, [9.31, 0.35, zm + 0.018], 0.26, Math.PI / 2 - 0.16);
  kunci.papan(ARANG, 0, 0, 0.194, 0.204, -0.03, 0, 0.008);
  kunci.gambar("gambar", UV.kunci, 0, 0, 0.182, 0.191, 0.0005);
  for (let i = 0; i < 6; i++) {
    const s = datar(9.27 - 0.085 * (i % 2) - 0.045 * Math.floor(i / 2), 0.57 + 0.085 * Math.floor(i / 2) - 0.02 * (i % 2), 0.5);
    s.papan(ARANG, 0, 0, 0.052, 0.052, 0, 0.004, 0.003);
    s.kenop(0, 0, 0.0145, 0.022, (i % 3) * 0.7 - 0.6, KILAP, 0.004);
  }

  const kanan = datar(8.98, -0.9, -1.08);
  kanan.papan(["panel", "#2b3034"], 0, 0, 0.34, 0.24, 0, 0.003, 0.012);
  kanan.sekrup(
    [-1, 1].flatMap((s) => [-1, 1].map((t): [number, number] => [s * 0.152, t * 0.102])),
    0.003,
  );
  kanan.bulat(LAPIS, -0.1, 0.03, 0.03, 0.003, 0.007, 0.028);
  kanan.bulat(["licin", "#e4e4dc"], -0.1, 0.03, 0.023, 0.007, 0.021, 0.02);
  kanan.lampu(UV_NYALA.merah, -0.026, 0.05, 0.0135, 0.003);
  kanan.tombol(["licin", "#e4e4dc"], -0.05, -0.045, 0.0135, 0.012, 0.003);
  kanan.lampu(UV_NYALA.hijau, 0.03, 0.005, 0.0135, 0.003);
  kanan.jamur(["licin", "#c2231d"], 0.092, 0.012, 0.027, 0.06, 0.003);
  kanan.gambar("gambar", bagianUv(UV.label, 0, 1, 1, 4), -0.04, -0.082, 0.07, 0.0105, 0.0034);
  kanan.gambar("gambar", bagianUv(UV.label, 0, 2, 1, 4), 0.03, -0.032, 0.07, 0.0105, 0.0034);

  const kiri = datar(8.95, 0.95, 1.15);
  kiri.papan(ARANG, 0, 0, 0.13, 0.27, 0, 0.012, 0.01);
  gagang(kiri, 0, 0, 0.014, KILAP, 0.215);
  kabelUlir(r, HITAM, kiri.di(0, -0.1, 0.04), kiri.di(0.09, 0.05, 0.004), 0.0, 0.0085, 22);

  const [, , kaca1] = p.kacaMuka;
  const xTirai = (z: number) => hidungX(p, 0, z) - 0.13;
  r.bulat(PUTIH, xTirai(kaca1) - 0.03, xTirai(kaca1) + 0.03, -1.02, 1.02, kaca1 - 0.02, kaca1 + 0.045, 0.014);
  const kain = (y: number) => [kaca1 - 0.19, kaca1].map((z): V3 => [xTirai(z), y, z]);
  pita(r, ["kain", "#b9b6ab"], kain(1), kain(-1));
  r.batang(LAPIS, [xTirai(kaca1 - 0.19), -1.01, kaca1 - 0.195], [xTirai(kaca1 - 0.19), 1.01, kaca1 - 0.195], 0.014);
  for (const y of [-1.03, 1.03]) r.batang(BAJA, [xTirai(kaca1), y, kaca1], [hidungX(p, y, 2.3) - 0.09, y, 2.3], 0.004);

  const strip = new Bidang(r, [8.96, yw - 0.012, 2.28], Math.PI / 2, 0);
  strip.papan(["panel", "#b4baba"], 0, 0.24, 0.075, 0.46, 0, 0.014, 0.008);
  for (const [i, w] of (["merah", "hijau", "padam", "padam", "hijau", "padam"] as const).entries()) strip.lampu(UV_NYALA[w], 0, 0.42 - i * 0.07, 0.0125, 0.014);
  strip.papan(ARANG, 0, -0.08, 0.06, 0.1, 0, 0.05, 0.012);
  kabelUlir(r, HITAM, strip.di(0, -0.13, 0.03), strip.di(0.05, -0.05, 0.02), 0.13, 0.008, 24);

  return {
    jam: hmi.tempel([460, 346], [360, 4, 96, 26], ...layarHmi, 0.0282),
    angka: { m: hmi.tempel([460, 346], [208, 57, 96, 36], ...layarHmi, 0.0282), warna: "#ffffff", latar: "#04070a", desimal: 0 },
  };
}
