import { type AsetOrang, JUMLAH_TULANG, type Klip, LAJUR, type NamaKlip } from "./asetOrang";

export const KOLOM_RANGKA = (JUMLAH_TULANG + 1) * 3;
const INDUK = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 9, 3, 11, 12, 13, 14, 0, 16, 17, 18, 0, 20, 21, 22];
const T = { pinggang: 1, dada: 3, leher: 4, kepala: 5, lenganKanan: 7, tanganKanan: 9, jariKanan: 10, kakiKanan: 18, kakiKiri: 22 };
const MATA_KAKI = 0.1;

export type Raga = {
  klip: NamaKlip;
  waktu: number;
  lama: NamaKlip;
  waktuLama: number;
  alih: number;
  langkah: NamaKlip;
  jalan: number;
  lari: number;
  fase: number;
  atas: number;
  ponsel: boolean;
  toleh: number;
  angguk: number;
  condong: number;
  goyang: number;
  naik: number;
};

const halus = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const kini = new Float32Array(LAJUR);
const lain = new Float32Array(LAJUR);
const lari = new Float32Array(LAJUR);
const G = new Float64Array(JUMLAH_TULANG * 4);
const P = new Float64Array(JUMLAH_TULANG * 3);

const baca = ({ n, data }: Klip, bingkai: number, keluar: Float32Array) => {
  const x = bingkai - Math.floor(bingkai / n) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const t = x - i;
  const [a, b, c, d] = [((i + n - 1) % n) * LAJUR, i * LAJUR, ((i + 1) % n) * LAJUR, ((i + 2) % n) * LAJUR];
  const s = 0.5 / 8191;
  const [wa, wb, wc, wd] = [s * t * (2 * t - t * t - 1), s * (2 + t * t * (3 * t - 5)), s * t * (1 + t * (4 - 3 * t)), s * t * t * (t - 1)];
  for (let k = 0; k < LAJUR; k++) keluar[k] = data[a + k] * wa + data[b + k] * wb + data[c + k] * wc + data[d + k] * wd;
};
const campurkan = (a: Float32Array, b: Float32Array, t: number, dari = 0, sampai = JUMLAH_TULANG) => {
  for (let i = dari * 4; i < sampai * 4; i += 4) {
    const s = a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3] < 0 ? -t : t;
    for (let k = i; k < i + 4; k++) a[k] = a[k] * (1 - t) + b[k] * s;
  }
  if (!dari) for (let k = LAJUR - 3; k < LAJUR; k++) a[k] += (b[k] - a[k]) * t;
};
const putar = (i: number, miring: number, maju: number, belok: number) => {
  const [cr, sr, cp, sp, cy, sy] = [
    Math.cos(miring / 2),
    Math.sin(miring / 2),
    Math.cos(maju / 2),
    Math.sin(maju / 2),
    Math.cos(belok / 2),
    Math.sin(belok / 2),
  ];
  const [a, b, c, d] = [sr * cp * cy - cr * sp * sy, cr * sp * cy + sr * cp * sy, cr * cp * sy - sr * sp * cy, cr * cp * cy + sr * sp * sy];
  const [x, y, z, w] = [G[i], G[i + 1], G[i + 2], G[i + 3]];
  G[i] = d * x + a * w + b * z - c * y;
  G[i + 1] = d * y - a * z + b * w + c * x;
  G[i + 2] = d * z + a * y - b * x + c * w;
  G[i + 3] = d * w - a * x - b * y - c * z;
};

const selisih = new WeakMap<Float32Array, Float32Array>();
const selisihTulang = (ikat: Float32Array) => {
  let s = selisih.get(ikat);
  if (s) return s;
  s = new Float32Array(JUMLAH_TULANG * 3);
  for (let i = 1; i < JUMLAH_TULANG; i++) {
    const [a, b] = [i * 7, INDUK[i] * 7];
    const [vx, vy, vz] = [ikat[a] - ikat[b], ikat[a + 1] - ikat[b + 1], ikat[a + 2] - ikat[b + 2]];
    const [x, y, z, w] = [-ikat[b + 3], -ikat[b + 4], -ikat[b + 5], ikat[b + 6]];
    const [tx, ty, tz] = [2 * (y * vz - z * vy), 2 * (z * vx - x * vz), 2 * (x * vy - y * vx)];
    s.set([vx + w * tx + y * tz - z * ty, vy + w * ty + z * tx - x * tz, vz + w * tz + x * ty - y * tx], i * 3);
  }
  selisih.set(ikat, s);
  return s;
};

export function rangkai(r: Raga, ikat: Float32Array, klip: AsetOrang["klip"], m: ArrayLike<number>, keluar: Float32Array, o: number) {
  const dasar = klip[r.klip];
  baca(dasar, r.waktu * dasar.fps, kini);
  const alih = halus(r.alih);
  if (alih < 1) {
    const k = klip[r.lama];
    baca(k, r.waktuLama * k.fps, lain);
    campurkan(kini, lain, 1 - alih);
  }
  if (r.jalan > 0.001) {
    const k = klip[r.langkah];
    baca(k, r.fase * k.n, lain);
    if (r.lari > 0.001) {
      baca(klip.lariP, r.fase * klip.lariP.n, lari);
      campurkan(lain, lari, r.lari);
    }
    campurkan(kini, lain, r.jalan);
  }
  if (r.atas > 0.001) {
    const k = klip[r.langkah === "jalanW" ? "ponselW" : "ponselP"];
    baca(k, r.waktu * k.fps, lain);
    campurkan(kini, lain, r.atas, T.lenganKanan, T.jariKanan + 1);
  }

  const s = selisihTulang(ikat);
  for (let i = 0; i < JUMLAH_TULANG; i++) {
    const [j, g] = [i * 4, i * 3];
    let [x, y, z, w] = [kini[j], kini[j + 1], kini[j + 2], kini[j + 3]];
    const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
    [x, y, z, w] = [x * l, y * l, z * l, w * l];
    if (!i) {
      G.set([x, y, z, w]);
      P.set([kini[LAJUR - 3], kini[LAJUR - 2], kini[LAJUR - 1] + r.naik]);
      continue;
    }
    const p = INDUK[i];
    const [a, b, c, d] = [G[p * 4], G[p * 4 + 1], G[p * 4 + 2], G[p * 4 + 3]];
    G[j] = d * x + a * w + b * z - c * y;
    G[j + 1] = d * y - a * z + b * w + c * x;
    G[j + 2] = d * z + a * y - b * x + c * w;
    G[j + 3] = d * w - a * x - b * y - c * z;
    const [vx, vy, vz] = [s[g], s[g + 1], s[g + 2]];
    const [tx, ty, tz] = [2 * (b * vz - c * vy), 2 * (c * vx - a * vz), 2 * (a * vy - b * vx)];
    P[g] = P[p * 3] + vx + d * tx + b * tz - c * ty;
    P[g + 1] = P[p * 3 + 1] + vy + d * ty + c * tx - a * tz;
    P[g + 2] = P[p * 3 + 2] + vz + d * tz + a * ty - b * tx;
    if (i === T.pinggang) putar(j, r.goyang, r.condong, 0);
    else if (i === T.dada) putar(j, 0, 0.1 * r.angguk, 0.18 * r.toleh);
    else if (i === T.leher) putar(j, 0, 0.35 * r.angguk, 0.34 * r.toleh);
    else if (i === T.kepala) putar(j, 0, 0.55 * r.angguk, 0.48 * r.toleh);
  }
  const bangkit = alih > 0 && alih < 1 && r.klip.startsWith("duduk") !== r.lama.startsWith("duduk");
  const turun = bangkit ? Math.min(1, 8 * alih * (1 - alih)) * (MATA_KAKI - Math.min(P[T.kakiKanan * 3 + 2], P[T.kakiKiri * 3 + 2])) : 0;

  for (let i = 0; i < JUMLAH_TULANG; i++) {
    const [j, g, k] = [i * 4, i * 3, i * 7];
    const [a, b, c, d] = [G[j], G[j + 1], G[j + 2], G[j + 3]];
    const [e, f, h, l] = [-ikat[k + 3], -ikat[k + 4], -ikat[k + 5], ikat[k + 6]];
    const [x, y, z, w] = [d * e + a * l + b * h - c * f, d * f - a * h + b * l + c * e, d * h + a * f - b * e + c * l, d * l - a * e - b * f - c * h];
    const [r0, r1, r2] = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)];
    const [r3, r4, r5] = [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)];
    const [r6, r7, r8] = [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
    const [bx, by, bz] = [ikat[k], ikat[k + 1], ikat[k + 2]];
    const tx = P[g] - r0 * bx - r1 * by - r2 * bz;
    const ty = P[g + 1] - r3 * bx - r4 * by - r5 * bz;
    const tz = P[g + 2] + turun - r6 * bx - r7 * by - r8 * bz;
    for (let q = 0, n = o + i * 12; q < 3; q++, n += 4) {
      const [u, v, t] = [m[q], m[4 + q], m[8 + q]];
      keluar[n] = u * r0 + v * r3 + t * r6;
      keluar[n + 1] = u * r1 + v * r4 + t * r7;
      keluar[n + 2] = u * r2 + v * r5 + t * r8;
      keluar[n + 3] = u * tx + v * ty + t * tz + m[12 + q];
    }
  }
  const ponsel = o + JUMLAH_TULANG * 12;
  if (r.ponsel) keluar.copyWithin(ponsel, o + T.tanganKanan * 12, o + T.tanganKanan * 12 + 12);
  else keluar.fill(0, ponsel, ponsel + 12);
}
