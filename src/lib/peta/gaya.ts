import type { ExpressionSpecification, FilterSpecification, StyleSpecification } from "maplibre-gl";
import { campur } from "@/lib/langit";

// Gaya peta sendiri di atas petak OpenFreeMap (skema OpenMapTiles). Tiap layer digambar per petak di setiap frame, jadi
// jumlah layerlah yang menentukan mulusnya peta saat digeser: di sini 12, sedangkan gaya Bright 119.
const ASAL = "https://tiles.openfreemap.org";
const WARNA = {
  terang: { tanah: "#f7f1e5", permukiman: "#f0e7d7", industri: "#ebe3d8", umum: "#f8e8c4", hutan: "#aed691", rumput: "#cfe8b1", sawah: "#eaeec6", pasir: "#f6e8b8", taman: "#c6e3a6", air: "#cbe3e4", gedung: "#eadfcb", tepi: "#e0d3bb", jalan: "#ffffff", sedang: "#ffefb8", besar: "#ffd778", tol: "#ffb649", rel: "#b7aa97", teks: "#5b4a32", halo: "#fffaf0" },
  gelap: { tanah: "#1b1610", permukiman: "#231c14", industri: "#262018", umum: "#2b2215", hutan: "#1f2a18", rumput: "#232c1a", sawah: "#25271a", pasir: "#2f281a", taman: "#222c1a", air: "#1a2627", gedung: "#2d251b", tepi: "#14100b", jalan: "#3a3024", sedang: "#4b3c28", besar: "#614a29", tol: "#805d28", rel: "#51473a", teks: "#dccbaa", halo: "#1b1610" },
};

const KELAS: ExpressionSpecification = ["get", "class"];
const kelas = (...k: string[]): FilterSpecification => ["in", KELAS, ["literal", k]];
// Lebar jalan per kelas: [tol, jalan besar, jalan sedang, jalan kecil] di beberapa zoom; mulai zoom 16 mendekati lebar aslinya.
const LEBAR: [number, number, number, number, number][] = [
  [9, 1.7, 1.2, 0.7, 0],
  [13, 4.4, 3.6, 2.5, 1.2],
  [16, 12, 10.5, 8, 4.6],
  [20, 130, 115, 88, 56],
];
const lebarJalan = (tambah: number) =>
  [
    "interpolate",
    ["exponential", 1.75],
    ["zoom"],
    ...LEBAR.flatMap(([z, tol, besar, sedang, kecil]) => [z, ["match", KELAS, ["motorway", "trunk"], tol + tambah, "primary", besar + tambah, ["secondary", "tertiary"], sedang + tambah, kecil + tambah]]),
  ] as unknown as ExpressionSpecification;
const URUT_JALAN: ExpressionSpecification = ["match", KELAS, "motorway", 5, "trunk", 4, "primary", 3, "secondary", 2, "tertiary", 1, 0];

// koridor: poligon di sekitar jalur; nama tempat di luarnya disembunyikan
export function gayaPeta(tema: "terang" | "gelap", koridor: [number, number][][]): StyleSpecification {
  const w = WARNA[tema];
  const petak = { source: "openmaptiles" } as const;
  const jalan = { ...petak, "source-layer": "transportation" } as const;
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
          "fill-color": ["match", KELAS, ["industrial", "railway", "quarry", "garages", "military"], w.industri, ["school", "university", "college", "kindergarten", "hospital", "commercial", "retail", "stadium"], w.umum, ["cemetery", "pitch", "playground", "zoo", "theme_park"], w.rumput, w.permukiman],
        },
      },
      {
        id: "hijau",
        type: "fill",
        ...petak,
        "source-layer": "landcover",
        paint: { "fill-antialias": false, "fill-color": ["match", KELAS, "wood", w.hutan, "farmland", w.sawah, "sand", w.pasir, w.rumput], "fill-opacity": 0.85 },
      },
      { id: "taman", type: "fill", ...petak, "source-layer": "park", paint: { "fill-antialias": false, "fill-color": w.taman, "fill-opacity": 0.5 } },
      { id: "air", type: "fill", ...petak, "source-layer": "water", paint: { "fill-color": w.air } },
      {
        id: "sungai",
        type: "line",
        ...petak,
        "source-layer": "waterway",
        minzoom: 12,
        filter: kelas("river", "canal"),
        paint: { "line-color": w.air, "line-width": ["interpolate", ["exponential", 1.4], ["zoom"], 12, 1, 18, 14] },
      },
      { id: "bangunan", type: "fill", ...petak, "source-layer": "building", minzoom: 14.5, paint: { "fill-color": w.gedung, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14.5, 0, 15.2, 1] } },
      {
        id: "jalan-tepi",
        type: "line",
        ...jalan,
        minzoom: 13.5,
        filter: kelas("motorway", "trunk", "primary", "secondary", "tertiary", "minor"),
        layout: { "line-join": "round" },
        paint: { "line-color": w.tepi, "line-width": lebarJalan(1.8) },
      },
      {
        id: "jalan-kecil",
        type: "line",
        ...jalan,
        minzoom: 13,
        filter: ["any", ["==", KELAS, "minor"], ["all", ["==", KELAS, "service"], [">=", ["zoom"], 16]]],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": w.jalan, "line-width": lebarJalan(0) },
      },
      {
        id: "jalan-besar",
        type: "line",
        ...jalan,
        filter: kelas("motorway", "trunk", "primary", "secondary", "tertiary"),
        layout: { "line-join": "round", "line-cap": "round", "line-sort-key": URUT_JALAN },
        paint: { "line-color": ["match", KELAS, ["motorway", "trunk"], w.tol, "primary", w.besar, w.sedang], "line-width": lebarJalan(0) },
      },
      // rel memudar (bukan disembunyikan) saat rel milik aplikasi muncul, supaya tetap bisa dikueri untuk mencari rel layang
      {
        id: "rel-dasar",
        type: "line",
        ...jalan,
        minzoom: 11,
        filter: kelas("rail"),
        paint: { "line-color": w.rel, "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.6, 15, 1.4], "line-opacity": ["interpolate", ["linear"], ["zoom"], 15, 1, 15.5, 0] },
      },
      {
        id: "nama-tempat",
        type: "symbol",
        ...petak,
        "source-layer": "place",
        filter: ["all", kelas("city", "town", "suburb"), ["any", ...koridor.map((c) => ["within", { type: "Polygon", coordinates: [c] }])]] as unknown as FilterSpecification,
        layout: {
          "text-field": ["coalesce", ["get", "name:latin"], ["get", "name"]],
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
// Untuk pindaian perlintasan sebidang (pindai.ts).
export const LAPIS_DASAR = { jalan: ["jalan-kecil", "jalan-besar"], rel: ["rel-dasar"] };

// Gradasi warna seluruh kanvas di tampilan 3D: siang cerah, senja hangat.
export const gradasiPeta = (siang: number, senja: number) =>
  `saturate(${(1.06 + 0.1 * siang + 0.12 * senja).toFixed(2)}) contrast(${(1.07 - 0.03 * siang).toFixed(2)}) sepia(${(0.1 * senja).toFixed(2)})`;

// Gedung 3D diredupkan di malam hari dan dihangatkan saat senja.
export const warnaGedung = (hex: string, siang: number, senja: number) => campur(campur(hex, "#2a2016", 0.6 * (1 - siang)), "#f3b98a", 0.3 * senja);
