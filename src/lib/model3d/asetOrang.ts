import * as THREE from "three";

export const JUMLAH_TULANG = 24;
export const LAJUR = JUMLAH_TULANG * 4 + 3;
type Berpasangan = "diam" | "tengok" | "ponsel" | "bicara" | "dengar" | "duduk" | "dudukTengok" | "dudukPonsel" | "pegang" | "jalan";
export type NamaKlip = `${Berpasangan}${"P" | "W"}` | "lirikP" | "cepatP" | "lariP" | "rambutW" | "pindahW";
export type Klip = { fps: number; n: number; langkah: number; data: Int16Array };
export type Badan = { tingkat: THREE.BufferGeometry[]; ikat: Float32Array };
export type AsetOrang = { badan: Badan[]; klip: Record<NamaKlip, Klip>; rupa: THREE.Texture; topeng: THREE.Texture };

type Kepala = {
  model: {
    n: number;
    tingkat: number[];
    min: number[];
    rentang: number[];
    pos: number;
    uv: number;
    nor: number;
    sendi: number;
    bobot: number;
    indeks: number;
    tulang: number;
  }[];
  klip: Record<NamaKlip, { fps: number; n: number; langkah: number; data: number }>;
};

const uraiSelisih = (b: Uint8Array, letak: number, n: number, lajur: number) => {
  const hasil = new Int16Array(n);
  let j = letak;
  for (let l = 0; l < lajur; l++) {
    let x = 0;
    for (let i = l; i < n; i += lajur, j++) {
      const z = b[j] | (b[j + n] << 8);
      hasil[i] = x += (z >>> 1) ^ -(z & 1);
    }
  }
  return hasil;
};
const susunLajur = (b: Uint8Array, letak: number, n: number, lajur: number, lebar: number, selisih: boolean) => {
  const hasil = new Uint8Array(n * lebar);
  let j = letak;
  let x = 0;
  for (let l = 0; l < lajur; l++)
    for (let i = l; i < n * lebar; i += lebar, j++) {
      if (selisih) hasil[i] = x += (b[j] >>> 1) ^ -(b[j] & 1);
      else hasil[i] = b[j];
    }
  return hasil;
};

function uraiBadan(b: Uint8Array, m: Kepala["model"][number]): Badan {
  const { n, tingkat, min, rentang } = m;
  const pos = Float32Array.from(uraiSelisih(b, m.pos, n * 3, 3), (x, i) => min[i % 3] + (x / 16383) * rentang[i % 3]);
  const uv = Float32Array.from(uraiSelisih(b, m.uv, n * 2, 2), (x) => x / 8191);
  const atribut = {
    position: new THREE.BufferAttribute(pos, 3),
    normal: new THREE.BufferAttribute(new Int8Array(susunLajur(b, m.nor, n, 3, 4, true).buffer), 4, true),
    uv: new THREE.BufferAttribute(uv, 2),
    sendi: new THREE.BufferAttribute(susunLajur(b, m.sendi, n, 4, 4, false), 4),
    bobot: new THREE.BufferAttribute(susunLajur(b, m.bobot, n, 4, 4, false), 4, true),
  };
  const jumlah = tingkat.reduce((a, x) => a + x, 0);
  const indeks = new Uint16Array(uraiSelisih(b, m.indeks, jumlah, 1).buffer);
  let awal = 0;
  return {
    ikat: new Float32Array(b.buffer, b.byteOffset + m.tulang, JUMLAH_TULANG * 7),
    tingkat: tingkat.map((x) => {
      const geo = new THREE.InstancedBufferGeometry();
      for (const [nama, a] of Object.entries(atribut)) geo.setAttribute(nama, a);
      geo.setIndex(new THREE.BufferAttribute(indeks.slice(awal, (awal += x)), 1));
      return geo;
    }),
  };
}

const ALAMAT = "/orang/";
const ambil = async (nama: string) => {
  const r = await fetch(ALAMAT + nama);
  if (!r.ok) throw new Error(`${nama}: ${r.status}`);
  return r;
};
const gambar = async (nama: string, lebar: number, warna: boolean) => {
  const kecil = window.matchMedia("(pointer: coarse)").matches ? 2 : 1;
  const x = new THREE.Texture(await createImageBitmap(await (await ambil(nama)).blob(), { resizeWidth: lebar / kecil, resizeQuality: "high" }));
  x.flipY = false;
  if (warna) x.colorSpace = THREE.SRGBColorSpace;
  x.anisotropy = 4;
  x.needsUpdate = true;
  return x;
};

let aset: Promise<AsetOrang> | null = null;
export const muatOrang = () =>
  (aset ??= (async () => {
    const [rupa, topeng, isi] = await Promise.all([
      gambar("rupa.webp", 2048, true),
      gambar("topeng.webp", 1024, false),
      ambil("orang.bin").then((r) => new Response(r.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()),
    ]);
    const panjang = new DataView(isi).getUint32(0, true);
    const kepala: Kepala = JSON.parse(new TextDecoder().decode(new Uint8Array(isi, 4, panjang)));
    const b = new Uint8Array(isi, 4 + panjang);
    return {
      rupa,
      topeng,
      badan: kepala.model.map((m) => uraiBadan(b, m)),
      klip: Object.fromEntries(
        Object.entries(kepala.klip).map(([nama, k]) => [nama, { ...k, data: uraiSelisih(b, k.data, k.n * LAJUR, LAJUR) }]),
      ) as AsetOrang["klip"],
    };
  })().catch((e) => {
    aset = null;
    throw e;
  }));
