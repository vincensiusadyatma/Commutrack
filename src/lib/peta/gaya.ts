import type { ExpressionSpecification, FilterSpecification, StyleSpecification } from "maplibre-gl";
import { campur } from "@/lib/langit";
import { mpp } from "./konstanta";

const ASAL = "https://tiles.openfreemap.org";
const WARNA = {
  tanah: ["#f5f5f2", "#1d2127"],
  permukiman: ["#eeeeea", "#22272e"],
  industri: ["#e3e4ea", "#282c35"],
  niaga: ["#fbf2d2", "#2f2e2b"],
  sekolah: ["#e4edf5", "#24303b"],
  sakit: ["#fbe0e3", "#37292f"],
  hutan: ["#98d29c", "#1c3f2d"],
  rumput: ["#c4eab2", "#214130"],
  sawah: ["#e0f0bc", "#28382b"],
  rawa: ["#b4e2d2", "#1d3e3c"],
  pasir: ["#fbeebd", "#3b3729"],
  taman: ["#abe39f", "#1f4834"],
  lapangan: ["#8ad69a", "#25563c"],
  makam: ["#cce2c1", "#253b2f"],
  laut: ["#74c5f8", "#0e3253"],
  danau: ["#55b3f6", "#123f69"],
  sungai: ["#379ff0", "#1b5f9e"],
  tepiAir: ["#2a8ddd", "#2b79bf"],
  bandara: ["#dde4ef", "#2a313b"],
  landasan: ["#b5c1d4", "#414b5a"],
  gedung: ["#e4e2dd", "#2c323b"],
  tepiGedung: ["#cdcac2", "#3c4550"],
  jalan: ["#ffffff", "#3d444e"],
  sedang: ["#ffffff", "#4b545f"],
  besar: ["#ffeaa3", "#6f6650"],
  tol: ["#ffd166", "#978051"],
  tepi: ["#cfd4da", "#14171b"],
  tepiBesar: ["#e3c869", "#1a1b1b"],
  tepiTol: ["#dda534", "#1b1a17"],
  rel: ["#878d96", "#69717c"],
  teks: ["#3c4043", "#d5dae1"],
  teksJalan: ["#5f6368", "#a7afba"],
  teksAir: ["#1261b0", "#86bff5"],
  halo: ["#ffffff", "#1a1e23"],
} as const;

export type Suasana = { malam: number; senja: number };
export const gradasi = (siang: string, malam: string, s: Suasana) => campur(campur(siang, malam, s.malam), "#ffc9a0", 0.09 * s.senja);

const KELAS: ExpressionSpecification = ["get", "class"];
const kelas = (...k: string[]): FilterSpecification => ["in", KELAS, ["literal", k]];
const sejak = (k: string, zoom: number) => ["all", ["==", KELAS, k], [">=", ["zoom"], zoom]] as ExpressionSpecification;
const LEBAR: [number, number, number, number, number, number][] = [
  [9, 0.5, 1.1, 0.8, 0.4, 0],
  [13, 1.3, 4, 3.2, 2.3, 1.2],
  [16, 2, 12, 10.5, 8, 4.6],
  [20, 3, 130, 115, 88, 56],
];
const lebarJalan = (tepi: 0 | 1, kali = 1) =>
  [
    "interpolate",
    ["exponential", 1.75],
    ["zoom"],
    ...LEBAR.flatMap(([z, t, ...lebar]) => {
      const [tol, besar, sedang, kecil] = lebar.map((l) => l * kali + tepi * t);
      return [z, ["match", KELAS, "motorway", tol, ["trunk", "primary"], besar, ["secondary", "tertiary"], sedang, kecil]];
    }),
  ] as unknown as ExpressionSpecification;
const LEBAR_METER = [18, 14, 9.5, 5.6];
const jalanNyata = (zoom: number, tepi: 0 | 1) => {
  const [tol, besar, sedang, kecil] = LEBAR_METER.map((m) => (m + 0.5 * tepi) / mpp(zoom, -7));
  return ["match", KELAS, "motorway", tol, ["trunk", "primary"], besar, ["secondary", "tertiary"], sedang, kecil] as unknown as ExpressionSpecification;
};
const URUT_JALAN: ExpressionSpecification = ["match", KELAS, "motorway", 5, "trunk", 4, "primary", 3, "secondary", 2, "tertiary", 1, 0];

const lebarAir: ExpressionSpecification = [
  "interpolate",
  ["exponential", 1.5],
  ["zoom"],
  9,
  ["match", KELAS, "river", 0.9, 0],
  13,
  ["match", KELAS, "river", 3, "canal", 1.6, 0.8],
  18,
  ["match", KELAS, "river", 20, "canal", 11, 5],
];
const NAMA: ExpressionSpecification = ["coalesce", ["get", "name:latin"], ["get", "name"]];

export function gayaPeta(suasana: Suasana, koridor: [number, number][][], zoomJalan?: number): StyleSpecification {
  const kecil = zoomJalan ? 15 : 13;
  const lebar = (tepi: 0 | 1) => (zoomJalan ? jalanNyata(zoomJalan, tepi) : lebarJalan(tepi));
  const w = Object.fromEntries(Object.entries(WARNA).map(([k, [siang, malam]]) => [k, gradasi(siang, malam, suasana)])) as Record<keyof typeof WARNA, string>;
  const petak = { source: "openmaptiles" } as const;
  const jalan = { ...petak, "source-layer": "transportation" } as const;
  const BESAR = ["motorway", "trunk", "primary", "secondary", "tertiary"];
  return {
    version: 8,
    glyphs: `${ASAL}/fonts/{fontstack}/{range}.pbf`,
    sources: { openmaptiles: { type: "vector", url: `${ASAL}/planet` } },
    layers: [
      { id: "tanah", type: "background", paint: { "background-color": w.tanah } },
      {
        id: "lahan",
        type: "fill",
        ...petak,
        "source-layer": "landuse",
        minzoom: 10,
        paint: {
          "fill-antialias": false,
          "fill-color": [
            "match",
            KELAS,
            ["industrial", "railway", "quarry", "garages", "military", "bus_station", "dam"],
            w.industri,
            ["commercial", "retail"],
            w.niaga,
            ["school", "university", "college", "kindergarten", "library"],
            w.sekolah,
            "hospital",
            w.sakit,
            ["pitch", "stadium", "track"],
            w.lapangan,
            ["playground", "zoo", "theme_park", "grass"],
            w.rumput,
            "cemetery",
            w.makam,
            w.permukiman,
          ],
        },
      },
      {
        id: "hijau",
        type: "fill",
        ...petak,
        "source-layer": "landcover",
        paint: { "fill-antialias": false, "fill-color": ["match", KELAS, "wood", w.hutan, "farmland", w.sawah, "wetland", w.rawa, "sand", w.pasir, w.rumput] },
      },
      { id: "taman", type: "fill", ...petak, "source-layer": "park", paint: { "fill-antialias": false, "fill-color": w.taman, "fill-opacity": 0.75 } },
      {
        id: "air",
        type: "fill",
        ...petak,
        "source-layer": "water",
        paint: { "fill-color": ["match", KELAS, "ocean", w.laut, "river", w.sungai, w.danau], "fill-outline-color": w.tepiAir },
      },
      {
        id: "sungai",
        type: "line",
        ...petak,
        "source-layer": "waterway",
        minzoom: 9,
        filter: ["all", ["!=", ["get", "brunnel"], "tunnel"], ["any", ["==", KELAS, "river"], [">=", ["zoom"], 13]]],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": w.sungai,
          "line-width": zoomJalan
            ? (["match", KELAS, "river", 12 / mpp(zoomJalan, -7), "canal", 6 / mpp(zoomJalan, -7), 2.4 / mpp(zoomJalan, -7)] as ExpressionSpecification)
            : lebarAir,
        },
      },
      {
        id: "bandara",
        type: "fill",
        ...petak,
        "source-layer": "aeroway",
        minzoom: 11,
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: { "fill-color": ["match", KELAS, ["runway", "taxiway"], w.landasan, w.bandara] },
      },
      {
        id: "landasan",
        type: "line",
        ...petak,
        "source-layer": "aeroway",
        minzoom: 11,
        filter: ["all", ["==", ["geometry-type"], "LineString"], kelas("runway", "taxiway")] as unknown as FilterSpecification,
        paint: {
          "line-color": w.landasan,
          "line-width": ["interpolate", ["exponential", 1.8], ["zoom"], 11, ["match", KELAS, "runway", 2.5, 0.8], 17, ["match", KELAS, "runway", 60, 18]],
        },
      },
      {
        id: "bangunan",
        type: "fill",
        ...petak,
        "source-layer": "building",
        minzoom: 14.5,
        paint: { "fill-color": w.gedung, "fill-outline-color": w.tepiGedung, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14.5, 0, 15.2, 1] },
      },
      {
        id: "cahaya-jalan",
        type: "line",
        ...jalan,
        minzoom: 11,
        filter: kelas("motorway", "trunk", "primary"),
        paint: { "line-color": "#ffd9a0", "line-width": lebarJalan(1, 3), "line-blur": lebarJalan(0, 1.5), "line-opacity": 0.2 * suasana.malam },
      },
      {
        id: "jalan-tepi",
        type: "line",
        ...jalan,
        minzoom: 11,
        filter: ["any", kelas(...BESAR), sejak("minor", kecil)] as unknown as FilterSpecification,
        layout: { "line-join": "round", "line-cap": "round", "line-sort-key": URUT_JALAN },
        paint: { "line-color": ["match", KELAS, "motorway", w.tepiTol, ["trunk", "primary"], w.tepiBesar, w.tepi], "line-width": lebar(1) },
      },
      {
        id: "jalan-kecil",
        type: "line",
        ...jalan,
        minzoom: 13,
        filter: ["any", sejak("minor", kecil), sejak("service", 16)],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": w.jalan, "line-width": lebar(0) },
      },
      {
        id: "jalan-besar",
        type: "line",
        ...jalan,
        filter: kelas(...BESAR),
        layout: { "line-join": "round", "line-cap": "round", "line-sort-key": URUT_JALAN },
        paint: { "line-color": ["match", KELAS, "motorway", w.tol, ["trunk", "primary"], w.besar, w.sedang], "line-width": lebar(0) },
      },
      {
        id: "rel-dasar",
        type: "line",
        ...jalan,
        minzoom: 11,
        filter: kelas("rail"),
        paint: {
          "line-color": w.rel,
          "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.6, 15, 1.4],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 15, 1, 15.5, 0],
        },
      },
      {
        id: "nama-air",
        type: "symbol",
        ...petak,
        "source-layer": "waterway",
        minzoom: 12.5,
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 420,
          "text-field": NAMA,
          "text-font": ["Noto Sans Italic"],
          "text-size": 12,
          "text-letter-spacing": 0.08,
          "text-max-angle": 32,
        },
        paint: { "text-color": w.teksAir, "text-halo-color": w.halo, "text-halo-width": 1.2 },
      },
      {
        id: "nama-jalan",
        type: "symbol",
        ...petak,
        "source-layer": "transportation_name",
        minzoom: 14,
        filter: ["any", kelas(...BESAR), ["all", ["==", KELAS, "minor"], [">=", ["zoom"], 16]]] as unknown as FilterSpecification,
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 380,
          "text-field": NAMA,
          "text-font": ["Noto Sans Regular"],
          "text-size": 11.5,
          "text-max-angle": 32,
          "text-padding": 6,
        },
        paint: { "text-color": w.teksJalan, "text-halo-color": w.halo, "text-halo-width": 1.4 },
      },
      {
        id: "nama-tempat",
        type: "symbol",
        ...petak,
        "source-layer": "place",
        filter: [
          "all",
          kelas("city", "town", "suburb"),
          ["any", ...koridor.map((c) => ["within", { type: "Polygon", coordinates: [c] }])],
        ] as unknown as FilterSpecification,
        layout: {
          "text-field": NAMA,
          "text-font": ["match", KELAS, "suburb", ["literal", ["Noto Sans Regular"]], ["literal", ["Noto Sans Bold"]]],
          "text-size": ["match", KELAS, "city", 15, "town", 13, 11.5],
          "symbol-sort-key": ["coalesce", ["get", "rank"], 99],
          "text-max-width": 7,
          "text-padding": 12,
        },
        paint: { "text-color": w.teks, "text-halo-color": w.halo, "text-halo-width": 1.6 },
      },
    ],
  };
}
export const bayangGedung = (a: { x: number; y: number; z: number } | null): [number, number] => {
  if (!a) return [1.9, 2.3];
  const l = Math.min(13, (5 * Math.hypot(a.x, a.y)) / a.z) / Math.hypot(a.x, a.y);
  return [-a.x * l, a.y * l];
};
export const geserBayangan = ([x, y]: [number, number]) =>
  [
    "interpolate",
    ["exponential", 2],
    ["zoom"],
    ...[14, 25].flatMap((z) => [z, ["literal", [x / mpp(z, -7), y / mpp(z, -7)]]]),
  ] as unknown as ExpressionSpecification;

export const TINGGI_GEDUNG: ExpressionSpecification = ["coalesce", ["get", "render_height"], 10];
export const GEDUNG_DEKAT: ExpressionSpecification = [">=", TINGGI_GEDUNG, ["step", ["zoom"], 35, 14, 14, 15, 0]];
export const LAPIS_JALAN = ["jalan-tepi", "jalan-kecil"];
export const LAPIS_DIAM = [
  "tanah",
  "bandara",
  "landasan",
  "bangunan",
  "bayang-gedung",
  "cahaya-jalan",
  "rel-dasar",
  "nama-air",
  "nama-jalan",
  "nama-tempat",
  "jangkauan-isi",
  "jangkauan-garis",
  "jangkauan-label",
  "rute-tepi",
  "rute-garis",
  "rel-kerikil",
  "rel-bantalan",
  "rel-batang--1",
  "rel-batang-1",
  "pilihan-lewat",
  "pilihan-depan-tepi",
  "pilihan-depan",
  "stasiun-titik",
  "stasiun-nama",
];
export const LAPIS_DASAR = { jalan: ["jalan-kecil", "jalan-besar"], rel: ["rel-dasar"] };
