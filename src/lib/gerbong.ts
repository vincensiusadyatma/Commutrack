// jejak: [lng, lat], jejak[0] = kepala kereta, titik berikutnya mundur menyusuri jalur yang sudah dilewati
type Kereta3d = { no?: string; rute?: string; tujuan: string; jejak: [number, number][] };
type Xy = [number, number];
type Skala = { panjang: number; lebar: number };

const JUMLAH = 8; // rangkaian 8 gerbong
const PANJANG = 20; // meter per gerbong (ukuran asli)
const CELAH = 1.2;
const LEBAR = 3;
const M_PER_DERAJAT = 111_320;

// Skala model menurut zoom. Penampang (lebar & tinggi) dibesarkan supaya selebar garis rute (±8 px),
// panjang hanya sedikit, supaya rangkaian tetap di atas garis rel. Zoom ≥ 18: ukuran asli.
export const skalaZoom = (zoom: number): Skala => ({
  panjang: 2 ** (Math.max(0, 17 - zoom) * 0.3),
  lebar: 2 ** (Math.max(0, 18 - zoom) * 0.88),
});
export const panjangRangkaian = (skalaPanjang: number) => JUMLAH * (PANJANG + CELAH) * skalaPanjang;

// Bagian tiap gerbong (ukuran asli, meter): [dasar, puncak, faktor lebar, warna, dari, sampai (fraksi panjang gerbong)]
// warna null = warna rute, "pintu" = warna rute digelapkan
const PINTU = [0.12, 0.37, 0.63, 0.88]; // 4 pintu per sisi
const TIANG = [0.245, 0.5, 0.755]; // tiang di antara jendela
const BAGIAN: [number, number, number, string | null, number, number][] = [
  [0.25, 1.0, 0.8, "#26282c", 0.05, 0.95], // bogie & kolong
  [1.0, 2.0, 1, null, 0, 1], // badan bawah
  [2.0, 2.15, 1, "#ffffff", 0, 1], // garis putih
  [2.15, 2.95, 0.95, "#1c222b", 0, 1], // kaca jendela, sedikit masuk
  [2.95, 3.35, 1, null, 0, 1], // badan atas
  [3.35, 3.7, 0.9, "#e6e8ec", 0, 1], // atap
  [3.7, 4.05, 0.55, "#b4b9c1", 0.14, 0.36], // AC depan
  [3.7, 4.05, 0.55, "#b4b9c1", 0.64, 0.86], // AC belakang
  ...PINTU.map((x): [number, number, number, string, number, number] => [0.95, 3.0, 1.02, "pintu", x - 0.033, x + 0.033]),
  ...TIANG.map((x): [number, number, number, null, number, number] => [2.15, 2.95, 1, null, x - 0.01, x + 0.01]),
];

// warna hex digelapkan sebesar f (0..1)
function gelap(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((x) => Math.round(x * (1 - f)));
  return `#${c.map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

// titik pada jarak `d` meter menyusuri jejak (diperpanjang lurus melewati ujung jejak)
function titikJejak(p: Xy[], d: number): Xy {
  let sisa = d;
  for (let i = 0; i < p.length - 1; i++) {
    const dx = p[i + 1][0] - p[i][0];
    const dy = p[i + 1][1] - p[i][1];
    const l = Math.hypot(dx, dy);
    if (l === 0) continue;
    if (sisa <= l || i === p.length - 2) return [p[i][0] + (dx / l) * sisa, p[i][1] + (dy / l) * sisa];
    sisa -= l;
  }
  return p[0];
}

function keMeter(jejak: [number, number][]) {
  const [lng0, lat0] = jejak[0];
  const kx = M_PER_DERAJAT * Math.cos((lat0 * Math.PI) / 180);
  const p = jejak.map(([lng, lat]) => [(lng - lng0) * kx, (lat - lat0) * M_PER_DERAJAT] as Xy);
  const balik = ([x, y]: Xy): Xy => [lng0 + x / kx, lat0 + y / M_PER_DERAJAT];
  return { p, balik };
}

// Letak ikon rangkaian (peta jauh) yang mewakili `panjang` meter rel di belakang kepala:
// pusat di tengah potongan rel itu, arah = tali busur ekor→kepala (derajat untuk icon-rotate, 0 = timur),
// lalu digeser `geser` meter ke kanan arah gerak (sama seperti line-offset garis rutenya).
export function letakIkon(jejak: [number, number][], panjang: number, geser = 0) {
  const { p, balik } = keMeter(jejak);
  const ekor = titikJejak(p, panjang);
  const tengah = titikJejak(p, panjang / 2);
  const dx = p[0][0] - ekor[0];
  const dy = p[0][1] - ekor[1];
  const l = Math.hypot(dx, dy) || 1;
  return {
    titik: balik([tengah[0] + (dy / l) * geser, tengah[1] - (dx / l) * geser]),
    rotasi: (-Math.atan2(dy, dx) * 180) / Math.PI,
  };
}

// Poligon tiap bagian gerbong untuk layer fill-extrusion; gerbong mengikuti tikungan jejak
export function gerbong3d(kereta: Kereta3d[], warna: (k: Kereta3d) => string, skala: Skala = { panjang: 1, lebar: 1 }) {
  const sp = skala.panjang;
  const sl = skala.lebar;
  const P = PANJANG * sp;
  const C = CELAH * sp;
  const L = LEBAR * sl;
  const features: {
    type: "Feature";
    properties: { no?: string; dasar: number; puncak: number; warna: string };
    geometry: { type: "Polygon"; coordinates: Xy[][] };
  }[] = [];

  for (const k of kereta) {
    const { p, balik } = keMeter(k.jejak);
    const badan = warna(k);
    const pintu = gelap(badan, 0.28);
    const tambah = (dasar: number, puncak: number, w: string, cincin: Xy[]) =>
      features.push({
        type: "Feature",
        properties: { no: k.no, dasar: dasar * sl, puncak: puncak * sl, warna: w },
        geometry: { type: "Polygon", coordinates: [[...cincin, cincin[0]].map(balik)] },
      });
    // bingkai lokal antara jarak `depan` dan `belakang` di jejak: at(maju dari belakang, ke kiri)
    const ruas = (depan: number, belakang: number) => {
      const F = titikJejak(p, depan);
      const B = titikJejak(p, belakang);
      const l = Math.hypot(F[0] - B[0], F[1] - B[1]) || 1;
      const u: Xy = [(F[0] - B[0]) / l, (F[1] - B[1]) / l];
      const at = (maju: number, kiri: number): Xy => [B[0] + u[0] * maju - u[1] * kiri, B[1] + u[1] * maju + u[0] * kiri];
      const kotak = (a0: number, a1: number, w0: number, w1: number) => [at(a0, w0), at(a1, w0), at(a1, w1), at(a0, w1)];
      return { l, at, kotak };
    };

    for (let i = 0; i < JUMLAH; i++) {
      const depan = i * (P + C);
      const { l, at, kotak } = ruas(depan, depan + P);
      const kabinDepan = i === 0;
      const kabinBelakang = i === JUMLAH - 1;
      const c = Math.min(l * 0.07, L * 0.25); // panjang moncong kabin

      for (const [dasar, puncak, fw, w, dari, sampai] of BAGIAN) {
        const lw = (L * fw) / 2;
        const a = l * dari;
        const b = l * sampai;
        const cincin: Xy[] = [];
        // sisi kanan dari belakang ke depan, lalu sisi kiri dari depan ke belakang; ujung kabin meruncing
        if (kabinBelakang && dari === 0) cincin.push(at(a, -lw * 0.55), at(a + c, -lw));
        else cincin.push(at(a, -lw));
        if (kabinDepan && sampai === 1) cincin.push(at(b - c, -lw), at(b, -lw * 0.55), at(b, lw * 0.55), at(b - c, lw));
        else cincin.push(at(b, -lw), at(b, lw));
        if (kabinBelakang && dari === 0) cincin.push(at(a + c, lw), at(a, lw * 0.55));
        else cincin.push(at(a, lw));
        tambah(dasar, puncak, w === null ? badan : w === "pintu" ? pintu : w, cincin);
      }

      // lampu utama di depan kabin, lampu belakang merah di ujung rangkaian (sedikit menonjol dari moncong)
      if (kabinDepan) for (const sisi of [-1, 1]) tambah(1.2, 1.6, "#fff6c8", kotak(l - 0.3 * sp, l + 0.06 * sp, sisi * 0.1 * L, sisi * 0.24 * L));
      if (kabinBelakang) for (const sisi of [-1, 1]) tambah(1.2, 1.6, "#ff3b30", kotak(-0.06 * sp, 0.3 * sp, sisi * 0.1 * L, sisi * 0.24 * L));
      // sambungan (bordes) ke gerbong berikutnya
      if (i < JUMLAH - 1) {
        const g = ruas(depan + P, depan + P + C);
        tambah(0.4, 3.3, "#30333a", g.kotak(0, g.l, -0.3 * L, 0.3 * L));
      }
    }
  }
  return { type: "FeatureCollection" as const, features };
}
