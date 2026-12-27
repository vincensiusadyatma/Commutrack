import type { Map as MaplibreMap } from "maplibre-gl";
import type { Data } from "@/lib/data";
import { gerbong3d, JARAK_GERBONG, PANJANG, panjangRangkaian, skalaZoom, type Skala } from "@/lib/gerbong";
import { mercX, mercY } from "@/lib/langit";
import { jejak, type Aktif } from "@/lib/posisi";
import { mpp } from "./konstanta";
import { GPU_LEMAH } from "./mutu";

const pose = (kereta: Aktif[], skala: Skala, d: Data, panjang: number, jumlah?: number) =>
  kereta.map((k) => ({
    k,
    gerbong: gerbong3d([{ gaya: d.gayaRute(k.rute), pintu: k.pintu, laju: k.kmj, jejak: jejak(k, d.stasiunRute(k.rute), d.relRute(k.rute), panjang) }], skala, jumlah),
  }));

// Susunan gerbong untuk model 3D.
export const badanKereta = (kereta: Aktif[], skala: Skala, d: Data) => pose(kereta, skala, d, panjangRangkaian(skala.panjang) + 300).flatMap((x) => x.gerbong);

// ---- kereta dua dimensi
// Dari jauh tiap rangkaian digambar dengan panjang piksel tetap dan gerbong lebih sedikit, supaya kereta yang
// berdekatan tidak menyambung; mulai zoom ini memakai susunan aslinya.
const ZOOM_ASLI = 15.5;
const gerbongJauh = (zoom: number) => (zoom < 12 ? 2 : zoom < 13.5 ? 3 : 4);
const LEBAR_KERETA_M = 3;
const PANJANG_PX: [number, number][] = [[9.5, 20], [12, 30], [13.5, 58], [ZOOM_ASLI, 137]];
const LEBAR_PX: [number, number][] = [[9.5, 8], [12, 10], [16, 14], [18, 16]];
const antara = (z: number, t: [number, number][]) => {
  const i = Math.max(1, t.findIndex(([a]) => a >= z));
  const [[a, x], [b, y]] = z >= t[t.length - 1][0] ? [t[t.length - 2], t[t.length - 1]] : [t[i - 1], t[i]];
  return x + (y - x) * Math.min(1, Math.max(0, (z - a) / (b - a)));
};
const KELILING = 40_075_016.686;
const TEPI: [string, number][] = [["rgba(36,23,7,0.4)", 6.5], ["#ffffff", 4.5]];
const TEPI_PILIH: [string, number][] = [["#241707", 11], ["#ffb02e", 8], ["#ffffff", 3]];

// sudut: per gerbong 4 titik merkator (belakang kiri, depan kiri, depan kanan, belakang kanan); px: hal yang sama di layar
type Rangkaian = { k: Aktif; warna: string; sudut: Float64Array; px: Float64Array; tampak: boolean };

// Proyeksi bidang tanah ke layar (homografi) dari empat titik di sekitar pusat peta; berlaku juga saat peta dimiringkan.
function proyeksi(map: MaplibreMap) {
  const { lng, lat } = map.getCenter();
  const D = 60 / 2 ** map.getZoom(); // derajat, setara ±85 px
  const [x0, y0, lx, ly] = [mercX(lng - D), mercY(lat - D), mercX(lng + D) - mercX(lng - D), mercY(lat + D) - mercY(lat - D)];
  const [a, b, c, d] = [[-D, -D], [D, -D], [D, D], [-D, D]].map(([p, q]) => map.project([lng + p, lat + q]));
  const [dx1, dy1, dx2, dy2] = [b.x - c.x, b.y - c.y, d.x - c.x, d.y - c.y];
  const [sx, sy] = [a.x - b.x + c.x - d.x, a.y - b.y + c.y - d.y];
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  const [ax, bx, ay, by] = [b.x - a.x + g * b.x, d.x - a.x + h * d.x, b.y - a.y + g * b.y, d.y - a.y + h * d.y];
  return (r: Rangkaian) => {
    for (let i = 0; i < r.sudut.length; i += 2) {
      const u = (r.sudut[i] - x0) / lx;
      const v = (r.sudut[i + 1] - y0) / ly;
      const w = g * u + h * v + 1;
      if (w < 0.05) return false; // di belakang kamera
      r.px[i] = (ax * u + bx * v + a.x) / w;
      r.px[i + 1] = (ay * u + by * v + a.y) / w;
    }
    return true;
  };
}

// Kereta di kanvas sendiri, di antara kanvas peta dan penandanya. Kereta yang bergerak cukup menggambar ulang kanvas ini
// (±1 ms) tanpa menggambar ulang peta; saat kamera bergerak keduanya digambar di frame yang sama.
export function kanvasKereta(map: MaplibreMap, d: Data) {
  const wadah = map.getCanvasContainer();
  wadah.querySelectorAll(".kereta-2d").forEach((x) => x.remove()); // sisa hot reload
  const kanvas = document.createElement("canvas");
  kanvas.className = "kereta-2d";
  kanvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  wadah.insertBefore(kanvas, map.getCanvas().nextSibling);
  const g = kanvas.getContext("2d")!;
  let rangkaian: Rangkaian[] = [];
  let pilih: string | undefined;
  let kosong = true;

  // Susun ulang letak gerbong; menggambarnya terpisah, karena kamera bisa bergerak tanpa keretanya berubah.
  const atur = (kereta: Aktif[], nomor?: string) => {
    pilih = nomor;
    const zoom = map.getZoom();
    const m = mpp(zoom, map.getCenter().lat);
    const jauh = zoom < ZOOM_ASLI;
    const panjang = jauh ? antara(zoom, PANJANG_PX) * m : panjangRangkaian(skalaZoom(zoom).panjang);
    const skala = jauh ? panjang / (gerbongJauh(zoom) * JARAK_GERBONG) : skalaZoom(zoom).panjang;
    const setengahLebar = Math.max(LEBAR_KERETA_M, antara(zoom, LEBAR_PX) * m) / 2;
    const setengahPanjang = (PANJANG * skala) / 2;
    const b = map.getBounds();
    const tepi = panjang / 111_320;
    const dekat = kereta.filter((k) => k.lng > b.getWest() - tepi && k.lng < b.getEast() + tepi && k.lat > b.getSouth() - tepi && k.lat < b.getNorth() + tepi);
    rangkaian = pose(dekat, { panjang: skala, lebar: 1 }, d, panjang + 60, jauh ? gerbongJauh(zoom) : undefined).map(({ k, gerbong }) => {
      const sudut = new Float64Array(gerbong.length * 8);
      gerbong.forEach((x, i) => {
        const perMeter = 1 / (KELILING * Math.cos((x.lat * Math.PI) / 180));
        const [mx, my] = [mercX(x.lng), mercY(x.lat)];
        const [c, s] = [Math.cos(x.arah) * perMeter, Math.sin(x.arah) * perMeter];
        [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([p, l], j) => {
          const [u, v] = [p * setengahPanjang, l * setengahLebar];
          sudut[i * 8 + j * 2] = mx + u * c - v * s;
          sudut[i * 8 + j * 2 + 1] = my - u * s - v * c; // sumbu y merkator menghadap ke selatan
        });
      });
      return { k, warna: d.warnaRute(k.rute), sudut, px: new Float64Array(sudut.length), tampak: false };
    });
    // yang dipilih digambar terakhir, jadi paling atas
    if (pilih) rangkaian.sort((x, y) => +(x.k.no === pilih) - +(y.k.no === pilih));
  };

  const petak = (p: Float64Array, i: number, u0 = 0, u1 = 1, v0 = 0, v1 = 1) => {
    const titik = (u: number, v: number, s: 0 | 1) => (1 - u) * (1 - v) * p[i + s] + u * (1 - v) * p[i + 2 + s] + u * v * p[i + 4 + s] + (1 - u) * v * p[i + 6 + s];
    g.moveTo(titik(u0, v0, 0), titik(u0, v0, 1));
    g.lineTo(titik(u1, v0, 0), titik(u1, v0, 1));
    g.lineTo(titik(u1, v1, 0), titik(u1, v1, 1));
    g.lineTo(titik(u0, v1, 0), titik(u0, v1, 1));
    g.closePath();
  };
  const gambar = () => {
    if (kosong && !rangkaian.length) return;
    const rasio = map.getPixelRatio();
    const asal = map.getCanvas();
    const [w, h] = [asal.width / rasio, asal.height / rasio];
    const tajam = Math.min(GPU_LEMAH ? 1.5 : 2, window.devicePixelRatio);
    if (kanvas.width !== Math.round(w * tajam) || kanvas.height !== Math.round(h * tajam)) {
      kanvas.width = Math.round(w * tajam);
      kanvas.height = Math.round(h * tajam);
    }
    g.setTransform(tajam, 0, 0, tajam, 0, 0);
    g.clearRect(0, 0, w, h);
    kosong = !rangkaian.length;
    if (kosong) return;
    g.lineJoin = "round";
    const ke = proyeksi(map);
    for (const r of rangkaian) {
      r.tampak = ke(r);
      if (!r.tampak) continue;
      const p = r.px;
      const lebar = Math.hypot(p[0] - p[6], p[1] - p[7]);
      const dipilih = r.k.no === pilih;
      g.globalAlpha = pilih && !dipilih ? 0.5 : 1;
      // garis luar gelap dan putih (oranye bila dipilih), badan berwarna jalur, lalu lajur atap dan kaca depan
      g.beginPath();
      for (let i = 0; i < p.length; i += 8) petak(p, i);
      for (const [warna, tebal] of dipilih ? TEPI_PILIH : TEPI) {
        g.strokeStyle = warna;
        g.lineWidth = tebal;
        g.stroke();
      }
      g.fillStyle = g.strokeStyle = r.warna;
      g.lineWidth = Math.min(3, lebar * 0.16); // membulatkan sudut gerbong
      g.fill();
      g.stroke();
      if (lebar < 6) continue;
      g.beginPath();
      for (let i = 0; i < p.length; i += 8) petak(p, i, i ? 0.12 : 0.1, i ? 0.88 : 0.7, 0.3, 0.7);
      g.fillStyle = "rgba(255,255,255,0.72)";
      g.fill();
      g.beginPath();
      petak(p, 0, 0.8, 0.96, 0.16, 0.84);
      g.fillStyle = "#1d1812";
      g.fill();
      if (lebar < 12) continue;
      // cukup dekat: unit AC di atap
      g.beginPath();
      for (let i = 0; i < p.length; i += 8) for (const u of i ? [0.24, 0.6] : [0.2, 0.46]) petak(p, i, u, u + 0.16, 0.36, 0.64);
      g.fillStyle = "rgba(70,58,42,0.42)";
      g.fill();
    }
    g.globalAlpha = 1;
  };

  return {
    atur,
    gambar,
    kosongkan() {
      rangkaian = [];
      gambar();
    },
    // Kereta di titik layar ini: jarak ke sumbu gerbong terdekat, dengan kelonggaran untuk jari.
    cari(x: number, y: number) {
      let dekat = Infinity;
      let no: string | undefined;
      for (const { k, px: p, tampak } of rangkaian) {
        if (!tampak) continue;
        for (let i = 0; i < p.length; i += 8) {
          const [ax, ay, bx, by] = [(p[i] + p[i + 6]) / 2, (p[i + 1] + p[i + 7]) / 2, (p[i + 2] + p[i + 4]) / 2, (p[i + 3] + p[i + 5]) / 2];
          const [dx, dy] = [bx - ax, by - ay];
          const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          const jarak = Math.hypot(x - ax - t * dx, y - ay - t * dy) - Math.hypot(p[i] - p[i + 6], p[i + 1] - p[i + 7]) / 2;
          if (jarak < dekat) [dekat, no] = [jarak, k.no];
        }
      }
      return dekat < 12 ? no : undefined;
    },
    // Letak kepala tiap rangkaian di layar, untuk label.
    letak: () => rangkaian.filter((r) => r.tampak).map(({ k, px: p }) => ({ k, x: (p[2] + p[4]) / 2, y: (p[3] + p[5]) / 2 })),
    buang: () => kanvas.remove(),
  };
}
export type KanvasKereta = ReturnType<typeof kanvasKereta>;
