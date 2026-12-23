import type { Peron, Perlintasan, Pohon } from "@/lib/model3d";
import type { FilterSpecification, Map as MaplibreMap } from "maplibre-gl";
import { JANGKAU_POHON, mercX, mercY } from "@/lib/langit";

// Pindai sekitar pusat peta: perlintasan sebidang dan lahan untuk pohon.
export type Lapis = { jalan: string[]; rel: string[] };
const KELAS_JALAN = new Set(["trunk", "primary", "secondary", "tertiary", "minor", "service"]);
const POTONG_REL = 120;
const JANGKAU_PALANG_M = 1500;

// Cari perlintasan sebidang di sekitar pusat peta. Rel dipotong ±120 m; tiap potongan = satu kueri kecil
// ke jalan yang tergambar di layar (pakai indeks petak MapLibre, bukan memindai seluruh tile).
// Generator: satu kueri per langkah, dicicil antar-frame supaya tidak tersendat.
export function* cariPerlintasan(map: MaplibreMap, rel: [number, number][][], peron: Peron[], lapis: Lapis, hasil: Perlintasan[], selesai: () => void) {
  const c = map.getCenter();
  const kx = Math.cos((c.lat * Math.PI) / 180);
  const meter = (dx: number, dy: number) => Math.hypot(dx * kx, dy) * 111_320;
  const keSeg = (x: number, y: number, a: number[], b: number[]) => {
    const dx = (b[0] - a[0]) * kx;
    const dy = b[1] - a[1];
    const px = (x - a[0]) * kx;
    const py = y - a[1];
    const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - t * dx, py - t * dy) * 111_320;
  };
  // Buang perlintasan yang sudah jauh dari pusat; tanpa ini daftar terus membesar saat peta digeser.
  let buang = false;
  for (let i = hasil.length - 1; i >= 0; i--)
    if (meter(hasil[i].lng - c.lng, hasil[i].lat - c.lat) > JANGKAU_PALANG_M * 1.5) {
      hasil.splice(i, 1);
      buang = true;
    }
  const dLat = JANGKAU_PALANG_M / 111_320;
  const dLng = dLat / kx;
  const potong: number[][] = [];
  const sudah = new Set<string>();
  for (const g of rel)
    for (let i = 1; i < g.length; i++) {
      const [a, b] = [g[i - 1], g[i]];
      if (Math.max(a[0], b[0]) < c.lng - dLng || Math.min(a[0], b[0]) > c.lng + dLng || Math.max(a[1], b[1]) < c.lat - dLat || Math.min(a[1], b[1]) > c.lat + dLat) continue;
      const n = Math.max(1, Math.ceil(meter(b[0] - a[0], b[1] - a[1]) / POTONG_REL));
      for (let k = 0; k < n; k++) {
        const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n];
        const kunci = `${Math.round((p[0] + p[2]) * 5e3)},${Math.round((p[1] + p[3]) * 5e3)}`;
        if (sudah.has(kunci)) continue;
        sudah.add(kunci);
        potong.push(p);
      }
    }
  yield;
  let baru = false;
  for (const [ax, ay, bx, by] of potong) {
    const layers = [...lapis.jalan, ...lapis.rel].filter((id) => map.getLayer(id));
    const kanvas = map.getCanvas();
    const p = map.project([ax, ay]);
    const q = map.project([bx, by]);
    const [x0, x1, y0, y1] = [Math.min(p.x, q.x) - 16, Math.max(p.x, q.x) + 16, Math.min(p.y, q.y) - 16, Math.max(p.y, q.y) + 16];
    // Lewati potongan di luar layar / di belakang kamera.
    if (!layers.length || !(x1 > 0 && y1 > 0 && x0 < kanvas.clientWidth && y0 < kanvas.clientHeight) || x1 - x0 > kanvas.clientWidth) {
      yield;
      continue;
    }
    const jalan: number[][][] = [];
    const layang: number[][][] = [];
    for (const f of map.queryRenderedFeatures([[x0, y0], [x1, y1]], { layers })) {
      const g = f.geometry;
      const garis = g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : [];
      if (f.properties.class === "rail") {
        if (f.properties.brunnel === "bridge") layang.push(...garis);
      } else if (KELAS_JALAN.has(f.properties.class) && !f.properties.brunnel) jalan.push(...garis);
    }
    const qx = bx - ax;
    const qy = by - ay;
    const arahRel = Math.atan2(qy, qx * kx);
    for (const l of jalan)
      for (let i = 1; i < l.length; i++) {
        const [cx, cy] = l[i - 1];
        const rx = l[i][0] - cx;
        const ry = l[i][1] - cy;
        const den = rx * qy - ry * qx;
        if (!den) continue;
        const t = ((ax - cx) * qy - (ay - cy) * qx) / den;
        const u = ((ax - cx) * ry - (ay - cy) * rx) / den;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const lng = cx + t * rx;
        const lat = cy + t * ry;
        const arahJalan = Math.atan2(ry, rx * kx);
        if (Math.abs(Math.sin(arahJalan - arahRel)) < 0.35) continue;
        if (hasil.some((h) => meter(h.lng - lng, h.lat - lat) < 30)) continue;
        if (peron.some((h) => meter(h.lng - lng, h.lat - lat) < 100)) continue;
        if (layang.some((g) => g.some((x, j) => j > 0 && keSeg(lng, lat, g[j - 1], x) < 15))) continue;
        hasil.push({ lng, lat, jalan: arahJalan, rel: arahRel });
        baru = true;
      }
    yield;
  }
  if (baru || buang) selesai();
}

// [peluang pohon per sel 11 m, porsi kelapa] per kelas tutupan lahan OpenMapTiles.
const KELAS_POHON: Record<string, [number, number]> = { wood: [0.55, 0.25], park: [0.3, 0.35], cemetery: [0.3, 0.1], grass: [0.07, 0.4], farmland: [0.012, 0.75] };
const KELILING = 40_075_016.686;
const SEL_POHON = 11 / (KELILING * Math.cos((7 * Math.PI) / 180));
const SEL_REL = 12 / (KELILING * Math.cos((7 * Math.PI) / 180));
const acakSel = (i: number, j: number, k: number) => {
  let h = Math.imul(i, 0x9e3779b1) ^ Math.imul(j, 0x85ebca77) ^ Math.imul(k, 0xc2b2ae3d);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const dalamPoligon = (cincin: number[][][], x: number, y: number) => {
  let d = false;
  for (const r of cincin)
    for (let a = 0, b = r.length - 1; a < r.length; b = a++)
      if (r[a][1] > y !== r[b][1] > y && x < ((r[b][0] - r[a][0]) * (y - r[a][1])) / (r[b][1] - r[a][1]) + r[a][0]) d = !d;
  return d;
};

// Tanam pohon di hutan/taman/makam/rumput sekitar pusat peta. Titik = grid merkator dunia + acak dari hash sel,
// jadi hasilnya sama tiap kali dan tidak dobel antar-tile. Menjauhi rel (≥12 m) dan stasiun (100 m).
export function* cariPohon(map: MaplibreMap, rel: [number, number][][], peron: Peron[], hasil: Map<number, Pohon>, selesai: () => void) {
  const c = map.getCenter();
  const cx = mercX(c.lng);
  const cy = mercY(c.lat);
  const r = JANGKAU_POHON / (KELILING * Math.cos((c.lat * Math.PI) / 180));
  if (hasil.size > 8000) for (const [k, t] of hasil) if (Math.abs(t.mx - cx) > 3 * r || Math.abs(t.my - cy) > 3 * r) hasil.delete(k);
  const dekatRel = new Set<number>();
  for (const g of rel)
    for (let i = 1; i < g.length; i++) {
      const [ax, ay, bx, by] = [mercX(g[i - 1][0]), mercY(g[i - 1][1]), mercX(g[i][0]), mercY(g[i][1])];
      if (Math.max(ax, bx) < cx - 1.2 * r || Math.min(ax, bx) > cx + 1.2 * r || Math.max(ay, by) < cy - 1.2 * r || Math.min(ay, by) > cy + 1.2 * r) continue;
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) / (SEL_REL / 2));
      for (let k = 0; k <= n; k++) dekatRel.add(Math.floor((ax + ((bx - ax) * k) / n) / SEL_REL) * 4194304 + Math.floor((ay + ((by - ay) * k) / n) / SEL_REL));
    }
  const stasiun = peron.map((p) => [mercX(p.lng), mercY(p.lat)]);
  const jauhStasiun = 100 / (KELILING * Math.cos((c.lat * Math.PI) / 180));
  const ambil = (sourceLayer: string, filter?: FilterSpecification) => map.querySourceFeatures("openmaptiles", { sourceLayer, filter });
  // Tiap querySourceFeatures dipisah dengan yield supaya tidak memblokir satu frame penuh.
  const hutan = ambil("landcover", ["in", ["get", "class"], ["literal", ["wood", "grass", "farmland"]]]).map((f) => [String(f.properties.class), f] as const);
  yield;
  const taman = ambil("park").map((f) => ["park", f] as const);
  yield;
  const makam = ambil("landuse", ["==", ["get", "class"], "cemetery"]).map((f) => ["cemetery", f] as const);
  const fitur = [...hutan, ...taman, ...makam];
  yield;
  let baru = false;
  let langkah = 0;
  for (const [kelas, f] of fitur) {
    const [peluang, kelapa] = KELAS_POHON[kelas] ?? [0, 0];
    if (!peluang) continue;
    const g = f.geometry;
    for (const cincinLL of g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []) {
      const cincin = cincinLL.map((ring) => ring.map(([lng, lat]) => [mercX(lng), mercY(lat)]));
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x, y] of cincin[0]) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
      [x0, y0, x1, y1] = [Math.max(x0, cx - r), Math.max(y0, cy - r), Math.min(x1, cx + r), Math.min(y1, cy + r)];
      for (let i = Math.floor(x0 / SEL_POHON); i * SEL_POHON < x1; i++)
        for (let j = Math.floor(y0 / SEL_POHON); j * SEL_POHON < y1; j++) {
          if (++langkah % 500 === 0) yield;
          if (acakSel(i, j, 1) >= peluang) continue;
          const kunci = i * 4194304 + j;
          if (hasil.has(kunci)) continue;
          const x = (i + acakSel(i, j, 2)) * SEL_POHON;
          const y = (j + acakSel(i, j, 3)) * SEL_POHON;
          if (!dalamPoligon(cincin, x, y)) continue;
          const ri = Math.floor(x / SEL_REL);
          const rj = Math.floor(y / SEL_REL);
          let rapat = false;
          for (let di = -1; di <= 1 && !rapat; di++) for (let dj = -1; dj <= 1 && !rapat; dj++) rapat = dekatRel.has((ri + di) * 4194304 + rj + dj);
          if (rapat || stasiun.some(([sx, sy]) => Math.abs(sx - x) < jauhStasiun && Math.abs(sy - y) < jauhStasiun)) continue;
          hasil.set(kunci, { mx: x, my: y, jenis: acakSel(i, j, 4) < kelapa ? 1 : 0, besar: 0.75 + 0.55 * acakSel(i, j, 5), putar: acakSel(i, j, 6) * Math.PI * 2, rona: acakSel(i, j, 7) });
          baru = true;
        }
      yield;
    }
  }
  if (baru) selesai();
}
