import type { JenisGerbong, KunciGaya } from "@/lib/gerbong";
import { denahGerbong } from "./denah";
import { kursiMasinis } from "./kabin";
import { acakDari, type Sosok, sosokAcak } from "./orang";
import { PROFIL } from "./profil";
import { buatTingkah, type Kebiasaan, type Tingkah } from "./tingkah";

export type Langkah = { laju: number; arah: 1 | -1; jeda: number; y: number; bolak?: number };
export type Penumpang = {
  x: number;
  y: number;
  z: number;
  hadap: number;
  sosok: Sosok;
  tingkah: Tingkah;
  langkah?: Langkah;
  kursi?: number;
};

const benihTeks = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const undi = <T>(a: () => number, pilihan: [number, T][]): T => {
  let t = a();
  for (const [bobot, x] of pilihan) if ((t -= bobot) < 0) return x;
  return pilihan[pilihan.length - 1][1];
};
const DUDUK: [number, Kebiasaan][] = [
  [0.46, "dudukPonsel"],
  [0.4, "duduk"],
  [0.14, "tidur"],
];
const BERDIRI: [number, Kebiasaan][] = [
  [0.36, "ponsel"],
  [0.64, "santai"],
];

const puncak = (jam: number, tengah: number, lebar: number) => Math.exp(-(((jam - tengah) / lebar) ** 2));
export const ramaiPada = (menit: number) => {
  const jam = (menit / 60) % 24;
  return Math.min(1, 0.22 + 0.72 * puncak(jam, 7.2, 1.5) + 0.75 * puncak(jam, 17.8, 1.7) + 0.2 * puncak(jam, 12.5, 3));
};

const MAKS_GERBONG = 48;
const TINGGI_KURSI_MASINIS = 0.5;
const gerbongCache = new Map<string, Penumpang[]>();
export function penumpangGerbong(no: string, urut: number, g: KunciGaya, jenis: JenisGerbong, ramai: number): Penumpang[] {
  const tingkat = Math.round(ramai * 5) / 5;
  const kunci = `${no}|${urut}|${jenis}|${tingkat}`;
  const ada = gerbongCache.get(kunci);
  if (ada) return ada;
  const d = denahGerbong(g, jenis);
  const benih = benihTeks(`${no}|${urut}`);
  const a = acakDari(benih);
  const hasil: Penumpang[] = [];
  const isi = 0.24 + 0.58 * tingkat;
  d.kursi.forEach((k, i) => {
    const [u, w, f, s] = [a(), a(), Math.floor(a() * 1e6), Math.floor(a() * 1e6)];
    if (u > isi) return;
    const sosok = sosokAcak(s);
    hasil.push({
      x: k.x,
      y: k.y,
      z: d.zl,
      hadap: k.hadap,
      sosok,
      tingkah: buatTingkah(
        undi(() => w, DUDUK),
        acakDari(f),
        d.tinggiKursi / sosok.tinggi,
      ),
      kursi: i,
    });
  });
  for (const { x, y } of d.gantungan) {
    const [u, f, n] = [a(), Math.floor(a() * 1e6), Math.floor(a() * 1e6)];
    if (u > 1.5 * (tingkat - 0.3)) continue;
    const s = Math.sign(y);
    const sosok = sosokAcak(n);
    hasil.push({
      x: x - s * 0.11 * sosok.tinggi,
      y: y - s * 0.27 * sosok.tinggi,
      z: d.zl,
      hadap: (s * Math.PI) / 2,
      sosok,
      tingkah: buatTingkah("pegang", acakDari(f)),
    });
  }
  d.pintu.forEach((c) => {
    for (const s of [-1, 1]) {
      const [u, w, f, n, e] = [a(), a(), Math.floor(a() * 1e6), Math.floor(a() * 1e6), a() < 0.5 ? -1 : 1];
      if (u > 0.12 + 0.5 * tingkat) continue;
      hasil.push({
        x: c + e * (d.lebarPintu / 2 - 0.03),
        y: s * (d.yw - 0.3),
        z: d.zl,
        hadap: (-s * Math.PI) / 2 + (w - 0.5) * 0.9,
        sosok: sosokAcak(n),
        tingkah: buatTingkah(
          undi(() => w, BERDIRI),
          acakDari(f),
        ),
      });
    }
  });
  if (jenis === "depan") {
    const [x, y, z] = kursiMasinis(PROFIL[g]);
    const sosok = sosokAcak(benih);
    hasil.push({
      x,
      y,
      z: z - TINGGI_KURSI_MASINIS,
      hadap: 0,
      tingkah: buatTingkah("masinis", a, TINGGI_KURSI_MASINIS / sosok.tinggi),
      sosok: { ...sosok, model: 1, ragam: [1, 0, 0.93, 0], warna: [sosok.warna[0], 0xe8ecef, 0x1d2430, 0] },
    });
  }
  if (gerbongCache.size >= MAKS_GERBONG) gerbongCache.delete(gerbongCache.keys().next().value!);
  gerbongCache.set(kunci, hasil);
  return hasil;
}

const BANGKU = [-48, -36, -24, -12, 0, 12, 24, 36, 48];
export function penumpangPeron(nama: string, bangunan: "besar" | "kecil" | null): Penumpang[] {
  const a = acakDari(benihTeks(nama));
  const hasil: Penumpang[] = [];
  const tambah = (x: number, y: number, z: number, hadap: number, kebiasaan: Kebiasaan, langkah?: Langkah, kursi = 0) => {
    const sosok = sosokAcak(Math.floor(a() * 1e6));
    hasil.push({ x, y, z, hadap, sosok, tingkah: buatTingkah(kebiasaan, a, kursi / sosok.tinggi, sosok.langkahKecil ? 0.72 : 1), langkah });
  };
  for (const s of [-1, 1]) {
    const keRel = (-s * Math.PI) / 2;
    for (const x of BANGKU) for (const dx of [-0.6, 0.05, 0.65]) if (a() < 0.38) tambah(x + dx, s * 4.62, 0.9, keRel, undi(a, DUDUK), undefined, 0.44);
    tambah(15.5, s * 4.52, 0.9, keRel, "obrol");
    for (let i = 0; i < 15; i++) {
      const x = -55 + a() * 110;
      const y = s * (2.72 + a() * 0.5);
      if (a() < 0.26) {
        const putar = a() * 2 * Math.PI;
        for (const k of [0, 1]) {
          const t = putar + k * Math.PI;
          tambah(x + Math.cos(t) * 0.42, y + Math.sin(t) * 0.3, 0.9, t + Math.PI, "obrol");
        }
      } else tambah(x, y, 0.9, keRel + (a() - 0.5) * (a() < 0.3 ? 5 : 0.9), undi(a, BERDIRI));
    }
    for (let i = 0; i < 4; i++) {
      const arah = (i % 2 ? -s : s) as 1 | -1;
      const y = s * (i % 2 ? 3.95 : 3.42);
      tambah(-60 + 34 * i + 14 * a(), y, 0.9, arah > 0 ? 0 : Math.PI, "jalan", { laju: i % 2 ? 1.12 : 1.28, arah, jeda: 0, y });
    }
  }
  if (bangunan) {
    const [n, x0, y0, l] = bangunan === "besar" ? [10, 10, -24.5, 2.4] : [6, 6, -17, 1.6];
    for (let i = 0; i < n; i++) tambah((a() * 2 - 1) * x0, y0 + a() * l, 0.06, a() * 2 * Math.PI, undi(a, BERDIRI));
    for (let i = 0; i < 3; i++) {
      const arah = i % 2 ? 1 : -1;
      const y = y0 - 0.9 - 0.7 * i;
      tambah(-14 + a() * 28, y, 0.06, arah > 0 ? 0 : Math.PI, "jalan", { laju: 1.05 + 0.3 * a(), arah, jeda: 0, y, bolak: 18 });
    }
  }
  return hasil;
}
