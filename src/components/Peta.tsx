"use client";
import { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Clock, Navigation2 } from "lucide-react";
import { jamDigeser, kembaliSekarang, lajuJam, langgananJam, setelLaju, setelWaktu, versiJam, waktu } from "@/lib/jam";
import Map, { Layer, Marker, Source, type MapRef } from "react-map-gl/maplibre";
import { LngLat, setWorkerUrl, type ExpressionSpecification, type SkySpecification, type FilterSpecification, type GeoJSONSource, type Map as MaplibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { jamDari, jejak, kedepan, keberangkatan, keretaAktif, menitDari, menitTrip, posisi, sisaMenit, urutan, type Aktif, type Stasiun } from "@/lib/posisi";
import { gerbong3d, letakIkon, panjangRangkaian, potongJejak, skalaZoom, titikSepanjang } from "@/lib/gerbong";
import { faktorSiang, lapisanKereta3d, type Peron } from "@/lib/model3d";
import { koridor } from "@/lib/koridor";
import type { Data, GrupSistem } from "@/lib/data";
import { useData } from "@/lib/konteks";
import { IkonKabin, IkonKurang, IkonLokasi, IkonTambah } from "./Ikon";

const LEBAR_KORIDOR_KM = 4;
const ZOOM_LABEL_DETAIL = 12;

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

const KOSONG = { type: "FeatureCollection" as const, features: [] };

const GESER: Record<string, number> = { yia: -3.5, kebumen: 3.5 };
const GESER_ZOOM: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"], 14, ["get", "geser"], 16, 0];

const ZOOM_3D = 15;
const ID_MODEL = "kereta-model";
const DI_ATAS_MODEL = new Set(["kereta-ikon", "kereta-label", "stasiun-titik", "stasiun-nama"]);
const modelPeta = new WeakMap<MaplibreMap, ReturnType<typeof lapisanKereta3d>>();

const ANGIN = Array.from({ length: 18 }, (_, i) => ({
  x: ((i * 71) % 220) - 150,
  y: (i % 2 ? 1 : -1) * (34 + ((i * 53) % 90)),
  lebar: 36 + ((i * 29) % 70),
  tunda: `-${((i * 37) % 10) * 0.09}s`,
  durasi: `${0.8 + ((i * 13) % 5) * 0.12}s`,
}));
const MASKA_DOF = "radial-gradient(circle calc(var(--r) + 170px) at var(--x) var(--y), transparent var(--r), #000 calc(var(--r) + 170px))";

const mpp = (zoom: number, lat: number) => (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);

const meterPx = (m: number, min = 0) =>
  [
    "interpolate",
    ["exponential", 2],
    ["zoom"],
    ...[15, 16, 17, 18, 20, 22].flatMap((z) => [z, Math.sign(m) * Math.max(min, (Math.abs(m) * skalaZoom(z).lebar) / mpp(z, -7.5))]),
  ] as ExpressionSpecification;
const LEBAR_SEPUR = 1.067;
const OPAS_PILIHAN: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"], 15.5, 1, 16.5, 0.45];
const LABEL_LAIN = 6;
const MINI = { w: 168, h: 120 };
const RASIO_PIKSEL = typeof window === "undefined" ? 1 : Math.min(window.devicePixelRatio, 2);
const RADIUS_JALAN = 500;
const JARAK_BADGE = 80;

const ruteDipilih = (k: Aktif, d: Data) => {
  const s = d.stasiunRute(k.rute);
  const rel = d.relRute(k.rute);
  const geser = (GESER[k.rute] ?? 0) * (k.tujuan === s[0].nama ? -1 : 1);
  const f = (jenis: string, coordinates: [number, number][]) => ({
    type: "Feature" as const,
    properties: { jenis, warna: d.warnaRute(k.rute), geser },
    geometry: { type: "LineString" as const, coordinates },
  });
  return { type: "FeatureCollection" as const, features: [f("lewat", jejak(k, s, rel, Infinity)), f("depan", kedepan(k, s, rel))] };
};

const formatJarak = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`);
const hitungMundur = (menit: number) => {
  const s = Math.max(0, Math.round(menit * 60));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const ikonWarna = (warna: string) => `kereta-${warna}`;
const LEBAR_IKON = 52;
function buatIkon(warna: string) {
  const W = 104;
  const H = 28;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.beginPath();
  g.roundRect(0, 0, W, H, 10);
  g.fill();
  const n = 4;
  const pad = 4;
  const celah = 3;
  const w = (W - pad * 2 - celah * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const x = pad + i * (w + celah);
    g.fillStyle = warna;
    g.beginPath();
    g.roundRect(x, pad, w, H - pad * 2, i === n - 1 ? [3, 9, 9, 3] : 3);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.8)";
    g.fillRect(x + 4, H / 2 - 3, w - 8, 6);
  }
  return g.getImageData(0, 0, W, H);
}

const UKURAN_IKON: [number, number][] = [
  [9, 0.8],
  [13, 1.3],
  [ZOOM_3D, panjangRangkaian(skalaZoom(ZOOM_3D).panjang) / mpp(ZOOM_3D, -7.8) / LEBAR_IKON],
];
const UKURAN_IKON_ZOOM = ["interpolate", ["linear"], ["zoom"], ...UKURAN_IKON.flat()] as ExpressionSpecification;
const ukuranIkon = (zoom: number) => {
  const [a, b] = zoom <= UKURAN_IKON[1][0] ? [UKURAN_IKON[0], UKURAN_IKON[1]] : [UKURAN_IKON[1], UKURAN_IKON[2]];
  const t = Math.min(1, Math.max(0, (zoom - a[0]) / (b[0] - a[0])));
  return a[1] + (b[1] - a[1]) * t;
};

const ZOOM_IKON_HILANG = ZOOM_3D + 0.5;
const PANJANG_EKOR = 2.4;
const jedaUpdate = (zoom: number) => (zoom >= ZOOM_3D ? 16 : zoom >= 13 ? 66 : 250);

const titikKereta = (kereta: Aktif[], zoom: number, d: Data) => {
  const ekor: { type: "Feature"; properties: { geser: number }; geometry: { type: "LineString"; coordinates: [number, number][] } }[] = [];
  const titikFitur = kereta.map((k) => {
    let titik: [number, number] = [k.lng, k.lat];
    let rotasi = 0;
    if (zoom < ZOOM_IKON_HILANG) {
      const m = mpp(zoom, k.lat);
      const s = d.stasiunRute(k.rute);
      const arah = k.tujuan === s[0].nama ? -1 : 1;
      const geser = (GESER[k.rute] ?? 0) * Math.min(1, Math.max(0, (16 - zoom) / 2)) * arah * m;
      const panjang = LEBAR_IKON * ukuranIkon(zoom) * m;
      const j = jejak(k, s, d.relRute(k.rute), panjang * PANJANG_EKOR + 100);
      ({ titik, rotasi } = letakIkon(j, panjang, geser));
      if (!k.berhenti) ekor.push({ type: "Feature", properties: { geser: (GESER[k.rute] ?? 0) * arah }, geometry: { type: "LineString", coordinates: potongJejak(j, panjang * 0.9, panjang * PANJANG_EKOR) } });
    }
    return {
      type: "Feature" as const,
      properties: { no: k.no, label: `→ ${k.tujuan}`, ikon: ikonWarna(d.warnaRute(k.rute)), rotasi },
      geometry: { type: "Point" as const, coordinates: titik },
    };
  });
  return { titik: { type: "FeatureCollection" as const, features: titikFitur }, ekor: { type: "FeatureCollection" as const, features: ekor } };
};

const badanKereta = (kereta: Aktif[], skala: { panjang: number; lebar: number }, d: Data) => {
  const panjang = panjangRangkaian(skala.panjang) + 300;
  return gerbong3d(
    kereta.map((k) => ({
      no: k.no,
      rute: k.rute,
      tujuan: k.tujuan,
      gaya: d.gayaRute(k.rute),
      pintu: k.pintu,
      gas: k.gas,
      laju: k.kmj,
      jejak: jejak(k, d.stasiunRute(k.rute), d.relRute(k.rute), panjang),
    })),
    (k) => d.warnaRute(k.rute ?? ""),
    skala,
  );
};

function bangunGeo(d: Data) {
  const GARIS_RUTE = {
    type: "FeatureCollection" as const,
    features: d.JALUR.map(({ rute }) => ({
      type: "Feature" as const,
      properties: { rute: rute.id, warna: rute.warna, geser: GESER[rute.id] ?? 0 },
      geometry: { type: "LineString" as const, coordinates: d.garisRute(rute.id) },
    })),
  };

  const titikKoridor = (rute: string) => {
    const g = d.garisRute(rute);
    const hasil = [g[0]];
    for (const x of g) {
      const a = hasil[hasil.length - 1];
      if (Math.hypot((x[0] - a[0]) * Math.cos((x[1] * Math.PI) / 180), x[1] - a[1]) * 111_320 > 2000) hasil.push(x);
    }
    hasil.push(g[g.length - 1]);
    return hasil.map(([lng, lat]) => ({ lng, lat }));
  };

  const ruteDiStasiun: Record<string, Set<string>> = {};
  for (const r of d.RUTE) for (const s of d.stasiunRute(r.id)) (ruteDiStasiun[s.kode] ??= new Set<string>()).add(r.id);
  const TITIK_STASIUN = {
    type: "FeatureCollection" as const,
    features: d.SEMUA_STASIUN.map((s) => ({
      type: "Feature" as const,
      properties: { nama: s.nama, kode: s.kode, transit: (ruteDiStasiun[s.kode]?.size ?? 0) > 1 ? 1 : 0 },
      geometry: { type: "Point" as const, coordinates: [s.lng, s.lat] },
    })),
  };

  const lng = d.SEMUA_STASIUN.map((s) => s.lng);
  const lat = d.SEMUA_STASIUN.map((s) => s.lat);
  const rute: [number, number, number, number] = [Math.min(...lng), Math.min(...lat), Math.max(...lng), Math.max(...lat)];
  const maks: [number, number, number, number] = [rute[0] - 0.06, rute[1] - 0.06, rute[2] + 0.06, rute[3] + 0.01];
  const BATAS = { rute, maks };

  const ujung = new Set(d.JALUR.flatMap(({ stasiun }) => [stasiun[0]?.kode, stasiun[stasiun.length - 1]?.kode]));
  const peronDi: Record<string, Peron> = {};
  for (const r of d.RUTE) {
    const st = d.stasiunRute(r.id);
    const rel = d.relRute(r.id);
    st.forEach((s, i) => {
      if (peronDi[s.kode]) return;
      const tetangga = st[i + 1] ?? st[i - 1] ?? s;
      const g: [number, number][] = rel?.[i] ?? (rel?.[i - 1] ? [...rel[i - 1]].reverse() : [[s.lng, s.lat], [tetangga.lng, tetangga.lat]]);
      const a = g[0];
      const kx = Math.cos((a[1] * Math.PI) / 180);
      const b = g.find((x) => Math.hypot((x[0] - a[0]) * kx, x[1] - a[1]) * 111_320 > 60) ?? g[g.length - 1];
      const besar = (ruteDiStasiun[s.kode]?.size ?? 0) > 1 || ujung.has(s.kode);
      peronDi[s.kode] = { lng: a[0], lat: a[1], arah: Math.atan2(b[1] - a[1], (b[0] - a[0]) * kx), nama: s.nama, besar };
    });
  }
  const PERON = Object.values(peronDi);

  const WARNA_STASIUN: Record<string, string[]> = {};
  for (const [kode, rute] of Object.entries(ruteDiStasiun)) WARNA_STASIUN[kode] = [...new Set([...rute].map(d.warnaRute))];

  const KAWAT = d.JALUR.filter(({ rute }) => ["krl", "mrt"].includes(d.gayaRute(rute.id))).map(({ rute }) => d.garisRute(rute.id));

  const kx = Math.cos((((rute[1] + rute[3]) / 2) * Math.PI) / 180);
  const lebarMini = (rute[2] - rute[0]) * kx;
  const tinggiMini = rute[3] - rute[1];
  const skalaMini = Math.min((MINI.w - 12) / lebarMini, (MINI.h - 12) / tinggiMini);
  const keMini = ([x, y]: [number, number]): [number, number] => [
    MINI.w / 2 + (x - (rute[0] + rute[2]) / 2) * kx * skalaMini,
    MINI.h / 2 - (y - (rute[1] + rute[3]) / 2) * skalaMini,
  ];
  const JALUR_MINI = d.JALUR.map(({ rute: r }) => ({
    warna: r.warna,
    d: d
      .garisRute(r.id)
      .filter((_, i, g) => i % 8 === 0 || i === g.length - 1)
      .map((t, i) => `${i ? "L" : "M"}${keMini(t).map((n) => n.toFixed(1)).join(" ")}`)
      .join(""),
  }));

  return { GARIS_RUTE, titikKoridor, TITIK_STASIUN, BATAS, PERON, WARNA_STASIUN, KAWAT, keMini, JALUR_MINI };
}
const geoCache = new WeakMap<Data, ReturnType<typeof bangunGeo>>();
const geoWilayah = (d: Data) => {
  let g = geoCache.get(d);
  if (!g) geoCache.set(d, (g = bangunGeo(d)));
  return g;
};

const PALET = {
  terang: { style: "https://tiles.openfreemap.org/styles/bright", labelTeks: "#4b5058", labelHalo: "#fff", stasiunIsi: "#fff", stasiunGaris: "#3f434a", rutePinggir: "#fff", gedung: "#d9d9de", kereta: "#1f2328", keretaHalo: "#fff", kerikil: "#cfcac0", bantalan: "#8f857a", rel: "#5f656c", ruteLewat: "#8b9097", malam: 0.3, ekor: ["rgba(31,35,40,0)", "rgba(31,35,40,0.45)"] },
  gelap: { style: "https://tiles.openfreemap.org/styles/dark", labelTeks: "#d4d4d8", labelHalo: "#18181b", stasiunIsi: "#18181b", stasiunGaris: "#d4d4d8", rutePinggir: "#18181b", gedung: "#3f3f46", kereta: "#fafafa", keretaHalo: "#18181b", kerikil: "#3d3a36", bantalan: "#5c554d", rel: "#a3a9b0", ruteLewat: "#71717a", malam: 0.15, ekor: ["rgba(250,250,250,0)", "rgba(250,250,250,0.45)"] },
} as const;

const LANGIT: [number, string, string, string][] = [
  [0, "#0b1026", "#1b2347", "#141a33"],
  [5.3, "#0b1026", "#1b2347", "#141a33"],
  [6, "#3d5a99", "#f2a65a", "#e7b48a"],
  [7.5, "#6fa8dc", "#cfe4f5", "#dfe9f2"],
  [12, "#5b9bd5", "#d6e8f7", "#e6eef5"],
  [16.5, "#5b9bd5", "#d6e8f7", "#e6eef5"],
  [17.8, "#4a5b9c", "#f08a5d", "#e0a07e"],
  [18.6, "#0b1026", "#1b2347", "#141a33"],
  [24, "#0b1026", "#1b2347", "#141a33"],
];
const campur = (a: string, b: string, t: number) => {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  return `#${[16, 8, 0].map((s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t).toString(16).padStart(2, "0")).join("")}`;
};
const langitPada = (menit: number, gelap: boolean): SkySpecification => {
  const h = (menit / 60) % 24;
  const i = LANGIT.findIndex(([j]) => j > h);
  const [j0, ...a] = LANGIT[i - 1];
  const [j1, ...b] = LANGIT[i];
  const [langit, cakrawala, kabut] = a.map((w, k) => campur(w, b[k], (h - j0) / (j1 - j0)));
  return {
    "sky-color": langit,
    "horizon-color": cakrawala,
    "fog-color": gelap ? campur(kabut, "#18181b", 0.6) : kabut,
    "sky-horizon-blend": 0.6,
    "horizon-fog-blend": 0.7,
    "fog-ground-blend": 0.65,
    "atmosphere-blend": 0,
  };
};

type Props = {
  gelap: boolean;
  fokus: { lat: number; lng: number } | null;
  pilihan: { no: string; rute: string; tujuan: string } | null;
  onPilih: (no: string) => void;
  onPilihStasiun: (kode: string) => void;
  sistem: GrupSistem;
  stasiun: string | null;
};

export default memo(function Peta({ gelap, fokus, pilihan, onPilih, onPilihStasiun, sistem, stasiun }: Props) {
  const d = useData();
  const { JALUR, SEMUA_STASIUN } = d;
  const { GARIS_RUTE, titikKoridor, TITIK_STASIUN, BATAS, WARNA_STASIUN, JALUR_MINI } = geoWilayah(d);
  useSyncExternalStore(langgananJam, versiJam, versiJam);
  const [geserBuka, setGeserBuka] = useState(false);
  const digeser = jamDigeser();
  const [, setDetik] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setDetik((x) => x + 1), pilihan || geserBuka || digeser ? 1000 : 60_000);
    return () => clearInterval(id);
  }, [pilihan, geserBuka, digeser]);
  const kini = menitDari(waktu());
  const setelKeMenit = (m: number) => {
    const w = waktu();
    setelWaktu(w.getTime() + (m - menitDari(w)) * 60_000);
  };
  const stasiunPilih = stasiun ? SEMUA_STASIUN.find((s) => s.kode === stasiun) : undefined;
  const jangkauan = useMemo(() => {
    if (!stasiunPilih) return KOSONG;
    const { lng, lat } = stasiunPilih;
    const kx = Math.cos((lat * Math.PI) / 180);
    const r = RADIUS_JALAN / 111_320;
    const cincin = Array.from({ length: 65 }, (_, i): [number, number] => {
      const t = (i / 64) * 2 * Math.PI;
      return [lng + (r * Math.cos(t)) / kx, lat + r * Math.sin(t)];
    });
    return {
      type: "FeatureCollection" as const,
      features: [
        { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [cincin] } },
        { type: "Feature" as const, properties: { label: `±${Math.round(RADIUS_JALAN / 80)} mnt jalan kaki` }, geometry: { type: "Point" as const, coordinates: cincin[16] } },
      ],
    };
  }, [stasiunPilih]);
  const siang = faktorSiang(kini);
  const berangkatJamIni: Record<string, number> = {};
  for (const t of d.TRIPS) if ((kini - (menitTrip(t)[0] % 1440) + 1440) % 1440 < 60) berangkatJamIni[t.rute] = (berangkatJamIni[t.rute] ?? 0) + 1;
  const terpadat = Math.max(1, ...Object.values(berangkatJamIni));
  const lebarFrek: ExpressionSpecification | number = JALUR.length
    ? ([
        "match",
        ["get", "rute"],
        ...JALUR.flatMap(({ rute }) => [rute.id, 3 + (3.5 * (berangkatJamIni[rute.id] ?? 0)) / terpadat]),
        3,
      ] as unknown as ExpressionSpecification)
    : 4.5;
  const labelRef = useRef<HTMLDivElement>(null);
  const kompasRef = useRef<HTMLButtonElement>(null);
  const miniRef = useRef<HTMLDivElement>(null);
  const miniPandangRef = useRef<SVGPolygonElement>(null);
  const miniKeretaRef = useRef<SVGPathElement>(null);
  const miniPilihRef = useRef<SVGCircleElement>(null);
  const menitLangit = Math.floor(kini);
  const langit = useMemo(() => langitPada(menitLangit, gelap), [menitLangit, gelap]);
  const ref = useRef<MapRef>(null);
  const sistemRef = useRef(sistem);
  sistemRef.current = sistem;
  const pilihRef = useRef(pilihan);
  pilihRef.current = pilihan;
  const gelapRef = useRef(gelap);
  gelapRef.current = gelap;
  const efekRef = useRef<HTMLDivElement>(null);
  const pal = gelap ? PALET.gelap : PALET.terang;
  const [tiga, setTiga] = useState(false);
  const [ikonSiap, setIkonSiap] = useState(false);
  const [gagal, setGagal] = useState(false);
  const [zoomDekat, setZoomDekat] = useState(false);
  const [terlihat, setTerlihat] = useState<Stasiun[]>([]);
  const stasiunDiLayar = (map: MaplibreMap) => {
    const b = map.getBounds();
    return SEMUA_STASIUN.filter((s) => b.contains([s.lng, s.lat]));
  };
  const [kursor, setKursor] = useState("");
  const [pesanLokasi, setPesanLokasi] = useState("");
  const [terbang, setTerbang] = useState(false);
  const menunggu = useRef(false);
  const ikut = useRef(false);
  const terlihatWaktu = useRef(0);
  const [kabin, setKabin] = useState(false);
  const [batasKabin, setBatasKabin] = useState(false);
  const kabinRef = useRef(false);
  const masukKabin = () => {
    kabinRef.current = true;
    ikut.current = false;
    setKabin(true);
    setBatasKabin(true);
  };
  const keluarKabin = () => {
    kabinRef.current = false;
    setKabin(false);
    const map = ref.current?.getMap();
    if (!map) return setBatasKabin(false);
    map.once("moveend", () => {
      setBatasKabin(false);
      ikut.current = Boolean(pilihRef.current);
    });
    map.flyTo({ zoom: 16.5, pitch: 55, duration: 1200 });
  };
  useEffect(() => {
    if (pilihan || !kabinRef.current) return;
    kabinRef.current = false;
    setKabin(false);
    setBatasKabin(false);
  }, [pilihan]);
  const tripKepala = d.TRIPS.find((x) => x.no === pilihan?.no);
  const kepala = fokus && tripKepala ? posisi(tripKepala, d.stasiunRute(tripKepala.rute), kini, d.relRute(tripKepala.rute)) : null;
  const stasiunKepala = tripKepala ? d.stasiunRute(tripKepala.rute) : [];
  const urutKepala = tripKepala && stasiunKepala.length ? urutan(tripKepala, stasiunKepala) : [];
  const asal = urutKepala[0]?.nama ?? "";
  const sisaKepala = tripKepala ? sisaMenit(tripKepala, kini) : null;
  const warnaKepala = pilihan ? d.warnaRute(pilihan.rute) : "";
  const layananKepala = pilihan ? d.RUTE.find((r) => r.id === pilihan.rute)?.layanan : undefined;
  const mulaiBerikut = kepala ? (kepala.berhenti ? kepala.ke + 1 : kepala.ke) : 0;
  const stasiunBerikut =
    kepala && tripKepala ? urutKepala.slice(mulaiBerikut, mulaiBerikut + 3).map((s, i) => ({ ...s, jam: tripKepala.jam[mulaiBerikut + i] })) : [];
  const sisaStasiun = kepala ? urutKepala.length - mulaiBerikut : 0;
  const tigaStasiun =
    kepala && tripKepala
      ? [kepala.ke - 1, kepala.ke, kepala.ke + 1]
          .filter((i) => i >= 0 && i < urutKepala.length)
          .map((i) => ({ nama: urutKepala[i].nama, jam: tripKepala.jam[i], posisi: Math.sign(i - kepala.ke) }))
      : [];
  const tibaAkhir = tripKepala?.jam.at(-1);
  const susulan =
    tripKepala && stasiunBerikut[0]
      ? keberangkatan(
          d.TRIPS.filter((t) => t.rute === tripKepala.rute && t.tujuan === tripKepala.tujuan && t.no !== tripKepala.no),
          d.stasiunRute,
          stasiunBerikut[0].kode,
          kini,
          1,
        )[0]
      : undefined;
  const progres =
    kepala && stasiunKepala.length > 1
      ? Math.min(1, Math.max(0, (kepala.berhenti ? kepala.ke : kepala.ke - 1 + kepala.maju) / (stasiunKepala.length - 1)))
      : 0;

  useEffect(() => {
    if (!fokus) return;
    const p = pilihRef.current;
    const trip = p ? d.TRIPS.find((x) => x.no === p.no) : undefined;
    const k = trip ? posisi(trip, d.stasiunRute(trip.rute), menitDari(waktu()), d.relRute(trip.rute)) : null;
    let arah: { pitch?: number; bearing?: number } = {};
    if (k) {
      const ekor = jejak(k, d.stasiunRute(k.rute), d.relRute(k.rute), 300).at(-1)!;
      const dE = (k.lng - ekor[0]) * Math.cos((k.lat * Math.PI) / 180);
      const dU = k.lat - ekor[1];
      const heading = (Math.atan2(dE, dU) * 180) / Math.PI;
      arah = { pitch: 55, bearing: (heading + 270) % 360 };
    }
    menunggu.current = true;
    ikut.current = false;
    setTerbang(false);
    ref.current?.flyTo({ center: [fokus.lng, fokus.lat], zoom: 16.5, ...arah });
  }, [fokus, d]);

  useEffect(() => {
    let id = 0;
    let terakhir = 0;
    let kosong3d = false;
    let terakhirRute = 0;
    let adaRute = false;
    let peronUntuk: unknown = null;
    let cekUrutan = 0;
    let terakhirKlik = 0;
    let terakhirMini = 0;
    let adaIkon = true;
    const labelKereta = (map: MaplibreMap, kereta: Aktif[], kecuali?: string) => {
      const wadah = labelRef.current;
      if (!wadah) return;
      const w = map.getContainer();
      const cx = w.clientWidth / 2;
      const cy = w.clientHeight / 2;
      const dekat = kereta
        .filter((x) => x.no !== kecuali)
        .map((x) => ({ x, p: map.project([x.lng, x.lat]) }))
        .sort((a, b) => Math.hypot(a.p.x - cx, a.p.y - cy) - Math.hypot(b.p.x - cx, b.p.y - cy))
        .slice(0, LABEL_LAIN);
      Array.from(wadah.children).forEach((el, i) => {
        const span = el as HTMLElement;
        const v = dekat[i];
        span.style.display = v ? "block" : "none";
        if (!v) return;
        span.style.transform = `translate(${v.p.x}px, ${v.p.y - 30}px) translate(-50%, -100%)`;
        const teks = `${v.x.no} → ${v.x.tujuan}`;
        if (span.textContent !== teks) span.textContent = teks;
      });
    };
    const loop = (t: number) => {
      id = requestAnimationFrame(loop);
      const map = ref.current?.getMap();
      if (!map) return;
      const efek = efekRef.current;
      const pilih = pilihRef.current;
      const sekarang = menitDari(waktu());
      const zoom = map.getZoom();
      const dekat = zoom >= ZOOM_3D;
      const trip = pilih ? d.TRIPS.find((x) => x.no === pilih.no) : undefined;
      const k = trip ? posisi(trip, d.stasiunRute(trip.rute), sekarang, d.relRute(trip.rute)) : null;
      if (efek) {
        efek.style.setProperty("--dekat", dekat ? "1" : "0");
        efek.style.setProperty("--angin", k && !k.berhenti ? "1" : "0");
      }
      const kompas = kompasRef.current;
      if (kompas) {
        const arah = map.getBearing();
        kompas.style.display = Math.abs(arah) > 0.5 && !kabinRef.current ? "" : "none";
        (kompas.firstElementChild as HTMLElement | null)?.style.setProperty("transform", `rotate(${-arah}deg)`);
      }
      if (kabinRef.current && k) {
        const depan = kedepan(k, d.stasiunRute(k.rute), d.relRute(k.rute));
        const dari = titikSepanjang(depan, 3);
        const ke = titikSepanjang(depan, 90);
        map.jumpTo(map.calculateCameraOptionsFromTo(new LngLat(dari[0], dari[1]), 4.2, new LngLat(ke[0], ke[1]), 0));
      }
      if (efek && k) {
        const jalan = jejak(k, d.stasiunRute(k.rute), d.relRute(k.rute), 300);
        if (ikut.current && !kabinRef.current) map.jumpTo({ center: [k.lng, k.lat] });
        const pusat = map.project([k.lng, k.lat]);
        const ekor = map.project(jalan[jalan.length - 1]);
        const tajam = (panjangRangkaian(skalaZoom(zoom).panjang) / mpp(zoom, k.lat) / 2) * 1.5 + 40;
        efek.style.setProperty("--r", `${tajam}px`);
        efek.style.setProperty("--x", `${pusat.x}px`);
        efek.style.setProperty("--y", `${pusat.y}px`);
        efek.style.setProperty("--arah", `${(Math.atan2(pusat.y - ekor.y, pusat.x - ekor.x) * 180) / Math.PI}deg`);
        efek.style.setProperty("--hx", `${pusat.x}px`);
        efek.style.setProperty("--hy", `${pusat.y - JARAK_BADGE}px`);
      }
      if (t - terakhir < jedaUpdate(zoom)) return;
      terakhir = t;
      const sumber = (nama: string) => map.getSource(nama) as GeoJSONSource | undefined;
      const aktif = keretaAktif(d.TRIPS, d.stasiunRute, sekarang, d.relRute).filter(
        (k) => sistemRef.current === "semua" || d.grupRute(k.rute) === sistemRef.current,
      );
      if (zoom < ZOOM_IKON_HILANG) {
        const ikon = titikKereta(aktif, zoom, d);
        sumber("kereta")?.setData(ikon.titik);
        sumber("kereta-ekor")?.setData(ikon.ekor);
        adaIkon = true;
      } else if (adaIkon) {
        sumber("kereta")?.setData(KOSONG);
        sumber("kereta-ekor")?.setData(KOSONG);
        adaIkon = false;
      }
      if (k ? t - terakhirRute > 250 : adaRute) {
        terakhirRute = t;
        adaRute = Boolean(k);
        sumber("rute-pilihan")?.setData(k ? ruteDipilih(k, d) : KOSONG);
      }
      let model = modelPeta.get(map);
      if (!model && map.getLayer("kereta-3d")) {
        if (map.getLayer(ID_MODEL)) map.removeLayer(ID_MODEL);
        model = lapisanKereta3d(ID_MODEL, gelapRef.current);
        modelPeta.set(map, model);
      }
      if (model && !map.getLayer(ID_MODEL) && map.getLayer("kereta-3d"))
        map.addLayer(model.layer, map.getLayer("stasiun-titik") ? "stasiun-titik" : undefined);
      model?.aturTema(gelapRef.current);
      if (model && t - cekUrutan > 1000) {
        cekUrutan = t;
        const urutan = map.getLayersOrder().filter((id) => id !== ID_MODEL);
        const posisiModel = map.getLayersOrder().indexOf(ID_MODEL);
        let bawahTerakhir = -1;
        urutan.forEach((id, i) => {
          if (!DI_ATAS_MODEL.has(id)) bawahTerakhir = i;
        });
        if (posisiModel >= 0 && posisiModel !== bawahTerakhir + 1) map.moveLayer(ID_MODEL, urutan[bawahTerakhir + 1]);
      }
      if (model && peronUntuk !== model) {
        model.aturPeron(geoWilayah(d).PERON);
        model.aturKawat(geoWilayah(d).KAWAT);
        peronUntuk = model;
      }
      const mini = miniRef.current;
      if (mini && t - terakhirMini > 250) {
        terakhirMini = t;
        const tampil = zoom >= 12.5;
        mini.style.display = tampil ? "" : "none";
        if (tampil) {
          const { keMini } = geoWilayah(d);
          const kanvas = map.getCanvas();
          const w = kanvas.clientWidth;
          const h = kanvas.clientHeight;
          const sudut = [[0, h * 0.25], [w, h * 0.25], [w, h], [0, h]].map(([x, y]) => {
            const ll = map.unproject([x, y]);
            return keMini([ll.lng, ll.lat]).map((n) => n.toFixed(1)).join(",");
          });
          miniPandangRef.current?.setAttribute("points", sudut.join(" "));
          miniKeretaRef.current?.setAttribute(
            "d",
            aktif.map((x) => `M${keMini([x.lng, x.lat]).map((n) => n.toFixed(1)).join(" ")}h0`).join(""),
          );
          const titik = miniPilihRef.current;
          if (titik) {
            titik.style.display = k ? "" : "none";
            if (k) {
              const [x, y] = keMini([k.lng, k.lat]);
              titik.setAttribute("cx", x.toFixed(1));
              titik.setAttribute("cy", y.toFixed(1));
            }
          }
        }
      }
      if (dekat) {
        const skala = skalaZoom(zoom);
        const b = map.getBounds();
        const m = panjangRangkaian(skala.panjang) / 111_320;
        const terlihat = aktif.filter(
          (k) => k.lng > b.getWest() - m && k.lng < b.getEast() + m && k.lat > b.getSouth() - m && k.lat < b.getNorth() + m,
        );
        const { pose, klik } = badanKereta(terlihat, skala, d);
        if (t - terakhirKlik > 200) {
          terakhirKlik = t;
          sumber("kereta-badan")?.setData(klik);
        }
        model?.atur(pose, skala);
        labelKereta(map, terlihat, pilih?.no);
        kosong3d = false;
      } else {
        if (!kosong3d) {
          sumber("kereta-badan")?.setData(KOSONG);
          model?.atur([], skalaZoom(zoom));
          labelKereta(map, []);
        }
        kosong3d = true;
      }
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [d]);

  const toggle3d = () => {
    ikut.current = false;
    const nyala = !tiga;
    setTiga(nyala);
    ref.current?.easeTo({ pitch: nyala ? 60 : 0, bearing: nyala ? -20 : 0 });
  };

  const lokasiku = () => {
    if (!navigator.geolocation) {
      setPesanLokasi("Perangkat ini tidak mendukung lokasi.");
      return;
    }
    setPesanLokasi("");
    navigator.geolocation.getCurrentPosition(
      (p) => ref.current?.flyTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 14 }),
      () => setPesanLokasi("Lokasi tidak bisa dibaca. Izinkan akses lokasi di browser."),
      { timeout: 10000 },
    );
  };

  const tombol =
    "grid h-9 w-9 place-items-center text-[15px] font-semibold text-teks hover:bg-kartu focus-visible:outline-2 focus-visible:outline-teks md:h-11 md:w-11";

  return (
    <div className="relative h-full w-full">
      <Map
        ref={ref}
        initialViewState={{ bounds: BATAS.rute, fitBoundsOptions: { padding: 60 }, pitch: 50, bearing: -15 }}
        styleDiffing={false}
        maxBounds={BATAS.maks}
        minZoom={10}
        maxPitch={batasKabin ? 85 : 55}
        maxZoom={batasKabin ? 24 : 22}
        sky={langit}
        attributionControl={{ compact: true }}
        canvasContextAttributes={{ antialias: true }}
        pixelRatio={RASIO_PIKSEL}
        interactiveLayerIds={ikonSiap ? ["kereta-ikon", "kereta-3d", "stasiun-titik"] : ["kereta-3d", "stasiun-titik"]}
        cursor={kursor}
        onMouseEnter={() => setKursor("pointer")}
        onMouseLeave={() => setKursor("")}
        onMoveEnd={(e) => {
          if (menunggu.current) {
            menunggu.current = false;
            setTerbang(true);
            ikut.current = Boolean(pilihRef.current);
          }
          const v = e.viewState;
          const kini = performance.now();
          if (v.zoom >= ZOOM_LABEL_DETAIL && kini - terlihatWaktu.current > 300) {
            terlihatWaktu.current = kini;
            const baru = stasiunDiLayar(e.target);
            setTerlihat((lama) => (lama.length === baru.length && lama.every((s, i) => s === baru[i]) ? lama : baru));
          }
        }}
        onZoomEnd={(e) => setZoomDekat(e.viewState.zoom >= ZOOM_LABEL_DETAIL)}
        onDragStart={() => {
          ikut.current = false;
        }}
        onClick={(e) => {
          const f = e.features ?? [];
          const no = f.find((x) => x.layer.id !== "stasiun-titik")?.properties?.no;
          const kode = f.find((x) => x.layer.id === "stasiun-titik")?.properties?.kode;
          if (typeof no === "string") onPilih(no);
          else if (typeof kode === "string") onPilihStasiun(kode);
        }}
        style={{ width: "100%", height: "100%" }}
        mapStyle={pal.style}
        onError={() => {
          if (!ref.current?.getMap()?.isStyleLoaded()) setTimeout(() => setGagal(true));
        }}
        onLoad={(e) => {
          const map = e.target;
          const dalam = [
            "any",
            ...JALUR.map((j) => ["within", { type: "Polygon", coordinates: [koridor(titikKoridor(j.rute.id), LEBAR_KORIDOR_KM)] }]),
          ];
          const siapkanStyle = () => {
            for (const l of map.getStyle().layers) {
              if (l.type === "line" && /railway/.test(l.id) && !/^landuse/.test(l.id)) map.setLayerZoomRange(l.id, l.minzoom ?? 0, 15.5);
              if (l.type !== "symbol" || l.source !== "openmaptiles") continue;
              if (!/place_(city|town|suburb|state)|label_(city|town)/.test(l.id)) {
                map.setLayoutProperty(l.id, "visibility", "none");
                continue;
              }
              const f = map.getFilter(l.id);
              map.setFilter(l.id, (f ? ["all", f, dalam] : dalam) as FilterSpecification);
            }
            for (const warna of new Set(JALUR.map(({ rute }) => rute.warna)))
              if (!map.hasImage(ikonWarna(warna))) map.addImage(ikonWarna(warna), buatIkon(warna), { pixelRatio: 2 });
          };
          siapkanStyle();
          map.on("style.load", siapkanStyle);
          setIkonSiap(true);
          setZoomDekat(e.target.getZoom() >= ZOOM_LABEL_DETAIL);
          setTerlihat(stasiunDiLayar(e.target));
        }}
      >
        {tiga && (
          <Layer
            id="gedung-3d"
            type="fill-extrusion"
            source="openmaptiles"
            source-layer="building"
            minzoom={14}
            beforeId="rute-tepi"
            paint={{
              "fill-extrusion-color": pal.gedung,
              "fill-extrusion-height": ["coalesce", ["get", "render_height"], 10],
              "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
              "fill-extrusion-opacity": 0.85,
            }}
          />
        )}
        <Layer id="malam" type="background" paint={{ "background-color": "#0a1233", "background-opacity": pal.malam * (1 - siang) }} />
        <Source id="jangkauan" type="geojson" data={jangkauan}>
          <Layer id="jangkauan-isi" type="fill" filter={["==", ["geometry-type"], "Polygon"]} paint={{ "fill-color": "#d97706", "fill-opacity": 0.08 }} />
          <Layer
            id="jangkauan-garis"
            type="line"
            filter={["==", ["geometry-type"], "Polygon"]}
            paint={{ "line-color": "#d97706", "line-width": 1.5, "line-dasharray": [2, 2], "line-opacity": 0.8 }}
          />
          <Layer
            id="jangkauan-label"
            type="symbol"
            filter={["==", ["geometry-type"], "Point"]}
            layout={{ "text-field": ["get", "label"], "text-font": ["Noto Sans Regular"], "text-size": 11, "text-anchor": "bottom", "text-offset": [0, -0.3] }}
            paint={{ "text-color": pal.labelTeks, "text-halo-color": pal.labelHalo, "text-halo-width": 1.5 }}
          />
        </Source>
        <Source id="rute" type="geojson" data={GARIS_RUTE}>
          <Layer
            id="rute-tepi"
            type="line"
            paint={{ "line-color": pal.rutePinggir, "line-width": pilihan ? 7 : ["+", lebarFrek, 2.5], "line-offset": GESER_ZOOM }}
          />
          <Layer
            id="rute-garis"
            type="line"
            paint={{
              "line-color": ["get", "warna"],
              "line-offset": GESER_ZOOM,
              "line-width": pilihan ? ["case", ["==", ["get", "rute"], pilihan.rute], 6, 4] : lebarFrek,
              "line-opacity": pilihan ? ["case", ["==", ["get", "rute"], pilihan.rute], 0, 0.35] : 0.85,
            }}
          />
          <Layer
            id="rel-kerikil"
            type="line"
            minzoom={15.5}
            layout={{ "line-join": "round" }}
            paint={{ "line-color": pal.kerikil, "line-width": meterPx(3.4), "line-opacity": ["interpolate", ["linear"], ["zoom"], 15.5, 0, 16.2, 1] }}
          />
          <Layer
            id="rel-bantalan"
            type="line"
            minzoom={17}
            paint={{
              "line-color": pal.bantalan,
              "line-width": meterPx(2.4),
              "line-dasharray": [0.09, 0.16],
              "line-opacity": ["interpolate", ["linear"], ["zoom"], 17, 0, 17.5, 1],
            }}
          />
          {[-1, 1].map((sisi) => (
            <Layer
              key={sisi}
              id={`rel-batang-${sisi}`}
              type="line"
              minzoom={15.5}
              layout={{ "line-join": "round" }}
              paint={{
                "line-color": pal.rel,
                "line-width": meterPx(0.12, 1),
                "line-offset": meterPx((sisi * LEBAR_SEPUR) / 2),
                "line-opacity": ["interpolate", ["linear"], ["zoom"], 15.5, 0, 16.2, 1],
              }}
            />
          ))}
        </Source>
        <Source id="rute-pilihan" type="geojson" data={KOSONG}>
          <Layer
            id="pilihan-lewat"
            type="line"
            filter={["==", ["get", "jenis"], "lewat"]}
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{ "line-color": pal.ruteLewat, "line-width": 4, "line-dasharray": [1, 1.6], "line-offset": GESER_ZOOM, "line-opacity": OPAS_PILIHAN }}
          />
          <Layer
            id="pilihan-depan-tepi"
            type="line"
            filter={["==", ["get", "jenis"], "depan"]}
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{ "line-color": pal.rutePinggir, "line-width": 11, "line-offset": GESER_ZOOM, "line-opacity": OPAS_PILIHAN }}
          />
          <Layer
            id="pilihan-depan"
            type="line"
            filter={["==", ["get", "jenis"], "depan"]}
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{ "line-color": ["get", "warna"], "line-width": 7, "line-offset": GESER_ZOOM, "line-opacity": OPAS_PILIHAN }}
          />
        </Source>
        <Source id="kereta-badan" type="geojson" data={KOSONG}>
          <Layer
            id="kereta-3d"
            type="fill-extrusion"
            minzoom={ZOOM_3D}
            paint={{
              "fill-extrusion-color": "#000",
              "fill-extrusion-height": ["get", "puncak"],
              "fill-extrusion-opacity": 0,
            }}
          />
        </Source>
        {stasiunBerikut[0] && (
          <Marker longitude={stasiunBerikut[0].lng} latitude={stasiunBerikut[0].lat} anchor="center" style={{ pointerEvents: "none" }}>
            <span className="denyut block h-6 w-6 rounded-full border-[3px]" style={{ borderColor: warnaKepala }} aria-hidden="true" />
          </Marker>
        )}
        {stasiunBerikut.map((s, i) => (
          <Marker
            key={`jam-${s.kode}`}
            longitude={s.lng}
            latitude={s.lat}
            anchor="bottom"
            offset={[0, zoomDekat ? -42 : -12]}
            style={{ pointerEvents: "none", zIndex: 3 - i }}
          >
            <span
              className={`block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums shadow-md ${i === 0 ? "text-white" : "bg-latar text-teks ring-1 ring-garis"}`}
              style={i === 0 ? { background: warnaKepala } : undefined}
            >
              {s.jam}
            </span>
          </Marker>
        ))}
        {zoomDekat &&
          terlihat.map((s) => (
            <Marker key={s.kode} longitude={s.lng} latitude={s.lat} anchor="bottom" offset={[0, -8]} onClick={() => onPilihStasiun(s.kode)}>
              <button
                type="button"
                aria-label={`Stasiun ${s.nama}`}
                className="group relative grid h-7 w-7 cursor-pointer place-items-center rounded-xl border-2 border-teks bg-latar text-teks shadow-md focus-visible:outline-2 focus-visible:outline-teks"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <rect x="5" y="2.5" width="14" height="13" rx="3" />
                  <path d="M5 10.5h14M9 18.5l-2 3M15 18.5l2 3" />
                  <circle cx="9" cy="13" r="1" fill="currentColor" />
                  <circle cx="15" cy="13" r="1" fill="currentColor" />
                </svg>
                <span className="pointer-events-none absolute left-full top-1/2 ml-1 flex -translate-y-1/2 gap-0.5" aria-hidden="true">
                  {(WARNA_STASIUN[s.kode] ?? []).map((w) => (
                    <span key={w} className="h-2.5 w-2.5 rounded-full ring-2 ring-latar" style={{ background: w }} />
                  ))}
                </span>
                <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-teks px-2 py-1 text-[12px] font-medium text-latar opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{s.nama}</span>
              </button>
            </Marker>
          ))}
        <Source id="kereta-ekor" type="geojson" lineMetrics data={KOSONG}>
          <Layer
            id="kereta-ekor"
            type="line"
            maxzoom={ZOOM_IKON_HILANG}
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{
              "line-gradient": ["interpolate", ["linear"], ["line-progress"], 0, pal.ekor[0], 1, pal.ekor[1]],
              "line-width": ["interpolate", ["linear"], ["zoom"], 9, 3, 15, 7],
              "line-offset": GESER_ZOOM,
              "line-opacity": ["interpolate", ["linear"], ["zoom"], ZOOM_3D, 1, ZOOM_IKON_HILANG, 0],
            }}
          />
        </Source>
        {ikonSiap && (
        <Source id="kereta" type="geojson" data={KOSONG}>
          <Layer
            id="kereta-ikon"
            type="symbol"
            maxzoom={ZOOM_IKON_HILANG}
            paint={{ "icon-opacity": ["interpolate", ["linear"], ["zoom"], ZOOM_3D, 1, ZOOM_IKON_HILANG, 0] }}
            layout={{
              "icon-image": ["get", "ikon"],
              "icon-rotate": ["get", "rotasi"],
              "icon-rotation-alignment": "map",
              "icon-pitch-alignment": "map",
              "icon-size": UKURAN_IKON_ZOOM,
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
            }}
          />
          <Layer
            id="kereta-label"
            type="symbol"
            minzoom={ZOOM_LABEL_DETAIL}
            maxzoom={ZOOM_3D}
            layout={{
              "text-field": ["get", "label"],
              "text-font": ["Noto Sans Bold"],
              "text-size": 12,
              "text-offset": [0, -1.4],
              "text-anchor": "bottom",
              "text-allow-overlap": false,
            }}
            paint={{ "text-color": pal.kereta, "text-halo-color": pal.keretaHalo, "text-halo-width": 2 }}
          />
        </Source>
        )}
        <Source id="stasiun" type="geojson" data={TITIK_STASIUN}>
          <Layer
            id="stasiun-titik"
            type="circle"
            minzoom={ZOOM_LABEL_DETAIL}
            paint={{
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, ["case", ["==", ["get", "transit"], 1], 7.2, 4.5], 13, ["case", ["==", ["get", "transit"], 1], 9.6, 6]],
              "circle-color": pal.stasiunIsi,
              "circle-stroke-width": ["case", ["==", ["get", "transit"], 1], 3, 2],
              "circle-stroke-color": pal.stasiunGaris,
            }}
          />
          <Layer
            id="stasiun-nama"
            type="symbol"
            minzoom={ZOOM_LABEL_DETAIL}
            layout={{
              "text-field": ["upcase", ["get", "nama"]],
              "text-font": ["Noto Sans Regular"],
              "text-size": 11,
              "text-offset": [0, 1.2],
              "text-anchor": "top",
              "text-letter-spacing": 0.05,
            }}
            paint={{ "text-color": pal.labelTeks, "text-halo-color": pal.labelHalo, "text-halo-width": 1.5 }}
          />
        </Source>
      </Map>

      <div ref={labelRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: LABEL_LAIN }, (_, i) => (
          <span
            key={i}
            className="absolute left-0 top-0 whitespace-nowrap rounded-full bg-latar/95 px-2 py-0.5 text-[11px] font-medium text-teks shadow-md ring-1 ring-garis"
            style={{ display: "none" }}
          />
        ))}
      </div>

      {pilihan && !kabin && (
        <div
          ref={efekRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{ "--x": "50%", "--y": "50%", "--r": "90px", "--dekat": "1", "--angin": "1", "--arah": "0deg", "--hx": "50%", "--hy": "50%" } as CSSProperties}
        >
          {terbang && (
            <div
              className="absolute inset-0 bg-latar/30 transition-opacity duration-300 motion-reduce:transition-none"
              style={{ maskImage: MASKA_DOF, WebkitMaskImage: MASKA_DOF, opacity: "var(--dekat)" }}
            />
          )}
          {terbang && (
            <div
              className="absolute left-0 top-0 h-0 w-0 transition-opacity duration-300 motion-reduce:transition-none"
              style={{ transform: "translate(var(--x), var(--y)) rotate(var(--arah))", opacity: "calc(var(--dekat) * var(--angin))" }}
            >
              {ANGIN.map((a, i) => (
                <span key={i} className="garis-angin" style={{ left: a.x, top: a.y, width: a.lebar, animationDelay: a.tunda, animationDuration: a.durasi }} />
              ))}
            </div>
          )}
          <div
            className="absolute w-px bg-teks/60 transition-opacity duration-300 motion-reduce:transition-none"
            style={{ left: "var(--x)", top: "var(--hy)", height: "calc(var(--y) - var(--hy))", transform: "translateX(-50%)", opacity: "var(--dekat)" }}
          />
          <div
            role="status"
            className="absolute w-64 -translate-x-1/2 -translate-y-full rounded-2xl bg-latar/95 px-3.5 py-2.5 text-[12px] shadow-lg ring-1 ring-garis transition-opacity duration-300 motion-reduce:transition-none max-md:w-52 max-md:px-3 max-md:py-2"
            style={{ left: "var(--hx)", top: "var(--hy)", opacity: "var(--dekat)" }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-[11px] font-medium text-teks-redup">
                Kereta {pilihan.no}
                {layananKepala && <span className="max-md:hidden"> · {layananKepala}</span>}
              </span>
              {kepala && <span className="shrink-0 text-[11px] tabular-nums text-teks-redup">{kepala.tiba}</span>}
            </div>
            <p className="mt-0.5 truncate text-[15px] font-semibold text-teks">{pilihan.tujuan}</p>
            {kepala && (
              <>
                <ol className="mt-1.5 space-y-0.5">
                  {tigaStasiun.map((s) => (
                    <li
                      key={s.nama}
                      className={`flex items-center gap-2 ${s.posisi === 0 ? "text-teks" : "text-teks-redup max-md:hidden"}`}
                    >
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full border-2 ${s.posisi === 0 && !kepala.berhenti ? "denyut-kecil" : ""}`}
                        style={{ borderColor: warnaKepala, background: s.posisi < 0 || (s.posisi === 0 && kepala.berhenti) ? warnaKepala : "transparent" }}
                        aria-hidden="true"
                      />
                      <span className={`min-w-0 flex-1 truncate ${s.posisi === 0 ? "font-medium" : ""}`}>
                        {s.posisi === 0 && (kepala.berhenti ? "Berhenti di " : "Menuju ")}
                        {s.nama}
                      </span>
                      <span className="shrink-0 text-[11px] tabular-nums">{s.jam}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-1.5 flex justify-between gap-2 text-[11px] tabular-nums text-teks-redup max-md:hidden">
                  {kepala.berhenti ? (
                    <span>
                      Berangkat dalam <span className="font-medium text-teks">{hitungMundur(kepala.berangkat)}</span>
                    </span>
                  ) : (
                    <>
                      <span>±{Math.round(kepala.kmj)} km/j</span>
                      <span>{formatJarak(kepala.sisaM)} lagi</span>
                    </>
                  )}
                  {sisaStasiun > 0 && <span>{sisaStasiun} stasiun lagi</span>}
                </p>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-garis" aria-hidden="true">
                  <div className="h-full rounded-full bg-aksen" style={{ width: `${progres * 100}%` }} />
                </div>
                <div className="mt-1.5 flex justify-between gap-2 text-[11px] tabular-nums text-teks-redup">
                  <span className="truncate max-md:hidden">{asal}</span>
                  <span className="shrink-0">
                    {sisaKepala !== null ? `±${Math.round(sisaKepala)} mnt lagi` : ""}
                    {tibaAkhir && ` · tiba ${tibaAkhir}`}
                  </span>
                </div>
                {susulan && (
                  <p className="mt-1.5 truncate border-t border-garis pt-1.5 text-[11px] text-teks-redup max-md:hidden">
                    Kereta berikutnya di {stasiunBerikut[0].nama}:{" "}
                    <span className="font-medium tabular-nums text-teks">{susulan.jam}</span> ({Math.round(susulan.lagi)} mnt)
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {kepala && urutKepala.length > 1 && (
        <div
          role="img"
          aria-label={`Posisi kereta: ${kepala.berhenti ? "berhenti di" : "menuju"} ${kepala.berikutnya}, ${sisaStasiun} stasiun lagi ke ${urutKepala[urutKepala.length - 1].nama}`}
          className="pointer-events-none absolute left-1/2 top-3 w-[min(30rem,calc(100%-7.5rem))] -translate-x-1/2 rounded-2xl bg-latar/95 px-4 pb-2 pt-3 shadow-lg ring-1 ring-garis md:top-4"
        >
          <div className="relative mx-1 h-4">
            <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-garis" />
            <div className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full" style={{ width: `${progres * 100}%`, background: warnaKepala }} />
            {urutKepala.map((s, i) => (
              <span
                key={s.kode}
                className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
                style={{ left: `${(i / (urutKepala.length - 1)) * 100}%`, borderColor: warnaKepala, background: i < mulaiBerikut ? warnaKepala : "var(--latar)" }}
              />
            ))}
            <span
              className="absolute top-1/2 h-3.5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-md shadow-md ring-2 ring-latar motion-safe:transition-[left] motion-safe:duration-1000 motion-safe:ease-linear"
              style={{ left: `${progres * 100}%`, background: warnaKepala }}
            />
          </div>
          <div className="mt-1 grid grid-cols-3 gap-2 text-[11px] text-teks-redup">
            <span className="truncate">{urutKepala[0].nama}</span>
            <span className="truncate text-center font-medium text-teks">{kepala.berikutnya}</span>
            <span className="truncate text-right">{urutKepala[urutKepala.length - 1].nama}</span>
          </div>
        </div>
      )}
      {pesanLokasi && (
        <p role="alert" className="absolute bottom-3 right-3 max-w-[12rem] rounded-xl bg-latar px-3 py-2 text-[12px] text-teks shadow-md md:bottom-4 md:right-4">
          {pesanLokasi}
        </p>
      )}
      {gagal && (
        <p role="alert" className="absolute bottom-4 left-4 right-4 rounded-xl bg-latar px-4 py-3 text-[14px] text-teks shadow-md">
          Peta dasar tidak bisa dimuat. Periksa koneksi internet, lalu muat ulang halaman.
        </p>
      )}
      {!ikonSiap && !gagal && <div className="absolute inset-0 animate-pulse bg-kartu" aria-hidden="true" />}
      {!gagal && (
        <div className="absolute bottom-3 left-3 flex max-w-[55%] flex-col gap-0.5 rounded-2xl bg-latar/95 px-2.5 py-1.5 text-[11px] leading-snug text-teks shadow-md md:bottom-4 md:left-4 md:max-w-[60%] md:gap-1 md:px-3 md:py-2 md:text-[12px]">
          {d.legenda.map(({ warna, label }) => (
            <span key={label + warna} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: warna }} aria-hidden="true" />
              {label}
            </span>
          ))}
        </div>
      )}
      <div className="absolute right-3 top-3 flex flex-col gap-1.5 md:right-4 md:top-4 md:gap-2">
        <div className="flex flex-col overflow-hidden rounded-2xl bg-latar/95 shadow-md">
          <button type="button" className={tombol} onClick={toggle3d} aria-pressed={tiga} aria-label="Tampilan 3D">
            {tiga ? "2D" : "3D"}
          </button>
          <button type="button" className={tombol} onClick={lokasiku} aria-label="Lokasiku">
            <IkonLokasi />
          </button>
          {pilihan && (
            <button
              type="button"
              className={`${tombol} ${kabin ? "bg-teks text-latar hover:bg-teks" : ""}`}
              onClick={kabin ? keluarKabin : masukKabin}
              aria-pressed={kabin}
              aria-label="Pandangan kabin masinis"
            >
              <IkonKabin />
            </button>
          )}
          <button
            type="button"
            className={`${tombol} relative ${geserBuka ? "bg-teks text-latar hover:bg-teks" : ""}`}
            onClick={() => setGeserBuka((x) => !x)}
            aria-pressed={geserBuka}
            aria-label="Geser waktu"
          >
            <Clock className="h-5 w-5" aria-hidden="true" />
            {digeser && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-aksen ring-2 ring-latar" aria-hidden="true" />}
          </button>
        </div>
        <div className="flex flex-col overflow-hidden rounded-2xl bg-latar/95 shadow-md">
          <button type="button" className={tombol} onClick={() => ref.current?.zoomIn()} aria-label="Perbesar peta"><IkonTambah /></button>
          <button type="button" className={tombol} onClick={() => ref.current?.zoomOut()} aria-label="Perkecil peta"><IkonKurang /></button>
        </div>
        <button
          ref={kompasRef}
          type="button"
          className={`${tombol} overflow-hidden rounded-2xl bg-latar/95 shadow-md`}
          style={{ display: "none" }}
          onClick={() => ref.current?.easeTo({ bearing: 0 })}
          aria-label="Hadapkan peta ke utara"
        >
          <Navigation2 className="h-5 w-5 fill-current" aria-hidden="true" />
        </button>
      </div>

      {geserBuka && (
        <div className="absolute bottom-3 left-1/2 z-10 w-[min(26rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-2xl bg-latar/95 px-4 py-3 shadow-lg ring-1 ring-garis md:bottom-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[18px] font-semibold tabular-nums text-teks">{jamDari(kini)}</span>
            {digeser ? (
              <span className="truncate rounded-full bg-aksen/15 px-2 py-0.5 text-[11px] font-medium text-aksen-teks">Bukan jam sekarang</span>
            ) : (
              <span className="text-[11px] text-teks-redup">Jam sekarang</span>
            )}
            <button
              type="button"
              onClick={kembaliSekarang}
              disabled={!digeser}
              className="rounded-full bg-kartu px-3 py-1 text-[12px] font-medium text-teks hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks disabled:opacity-40"
            >
              Sekarang
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={1439}
            step={1}
            value={Math.floor(kini)}
            onChange={(e) => setelKeMenit(Number(e.target.value))}
            aria-label="Geser jam"
            aria-valuetext={jamDari(kini)}
            className="mt-2 w-full accent-[var(--aksen)]"
          />
          <div className="mt-0.5 flex justify-between text-[10px] tabular-nums text-teks-redup" aria-hidden="true">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>23:59</span>
          </div>
          <div role="group" aria-label="Kecepatan jam" className="mt-2 flex items-center gap-1.5">
            <span className="mr-1 text-[11px] text-teks-redup">Kecepatan</span>
            {[1, 10, 60].map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => setelLaju(x)}
                aria-pressed={lajuJam() === x}
                className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-teks ${lajuJam() === x ? "bg-teks text-latar" : "bg-kartu text-teks hover:bg-hover"}`}
              >
                {x}×
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        ref={miniRef}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 right-3 overflow-hidden rounded-2xl bg-latar/95 shadow-md ring-1 ring-garis max-md:hidden md:bottom-12 md:right-4"
        style={{ display: "none" }}
      >
        <svg width={MINI.w} height={MINI.h} viewBox={`0 0 ${MINI.w} ${MINI.h}`}>
          {JALUR_MINI.map((j, i) => (
            <path key={i} d={j.d} fill="none" stroke={j.warna} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" opacity={0.85} />
          ))}
          <path ref={miniKeretaRef} fill="none" stroke="var(--teks)" strokeWidth={3} strokeLinecap="round" opacity={0.7} />
          <polygon ref={miniPandangRef} fill="var(--aksen)" fillOpacity={0.15} stroke="var(--aksen)" strokeWidth={1.2} />
          <circle ref={miniPilihRef} r={4} fill={warnaKepala || "var(--aksen)"} stroke="var(--latar)" strokeWidth={2} style={{ display: "none" }} />
        </svg>
      </div>
    </div>
  );
});
