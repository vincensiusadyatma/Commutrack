"use client";
import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import Map, { Layer, Marker, Source, type MapRef } from "react-map-gl/maplibre";
import { setWorkerUrl, type ExpressionSpecification, type FilterSpecification, type GeoJSONSource, type Map as MaplibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { jejak, keretaAktif, menitDari, posisi, sisaMenit, urutan, type Aktif, type Stasiun } from "@/lib/posisi";
import { gerbong3d, letakIkon, panjangRangkaian, skalaZoom } from "@/lib/gerbong";
import { koridor } from "@/lib/koridor";
import type { Data, GrupSistem } from "@/lib/data";
import { useData } from "@/lib/konteks";
import { IkonKurang, IkonLokasi, IkonTambah } from "./Ikon";

const LEBAR_KORIDOR_KM = 4;
const ZOOM_LABEL_DETAIL = 12;

// Turbopack membundel maplibre-gl, jadi worker bawaannya (dicari di sebelah modul) tidak tersaji
setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

const KOSONG = { type: "FeatureCollection" as const, features: [] };

// YIA, Kutoarjo, dan Kebumen berbagi rel di barat Yogyakarta: digeser ke samping (piksel) agar tampil berdampingan.
// Saat zoom dekat geseran hilang, supaya garis dan kereta sama-sama tepat di atas rel.
const GESER: Record<string, number> = { yia: -3.5, kebumen: 3.5 };
const GESER_ZOOM: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"], 14, ["get", "geser"], 16, 0];

const ZOOM_3D = 15; // di bawah ini kereta tampil sebagai ikon

// garis angin di sekitar kereta saat kamera terbang: x/y dalam px relatif ke kereta (sumbu x = arah jalan);
// y dijauhkan dari 0 supaya tidak melintasi kereta. Tunda negatif: garis sudah mengalir saat muncul.
const ANGIN = Array.from({ length: 18 }, (_, i) => ({
  x: ((i * 71) % 220) - 150,
  y: (i % 2 ? 1 : -1) * (34 + ((i * 53) % 90)),
  lebar: 36 + ((i * 29) % 70),
  tunda: `-${((i * 37) % 10) * 0.09}s`,
  durasi: `${0.8 + ((i * 13) % 5) * 0.12}s`,
}));
// DOF: lingkaran --r di sekitar kereta tetap tajam (sebesar rangkaian), di luarnya memudar sejauh 170 px
const MASKA_DOF = "radial-gradient(circle calc(var(--r) + 170px) at var(--x) var(--y), transparent var(--r), #000 calc(var(--r) + 170px))";

// meter per piksel MapLibre (tile 512 px) di lintang `lat`
const mpp = (zoom: number, lat: number) => (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);

// Ikon rangkaian 4 gerbong untuk zoom jauh; kepala di kanan (timur), diputar sesuai arah gerak
// satu gambar ikon per warna (bukan per rute): banyak rute berbagi warna lini yang sama
const ikonWarna = (warna: string) => `kereta-${warna}`;
const LEBAR_IKON = 52; // px pada icon-size 1 (kanvas 104 px, pixelRatio 2)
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
    g.fillRect(x + 4, H / 2 - 3, w - 8, 6); // jendela
  }
  return g.getImageData(0, 0, W, H);
}

// ukuran ikon per zoom; di ZOOM_3D sama panjang dengan model 3D yang menggantikannya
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

// Titik kereta. Zoom jauh: ikon diletakkan di tengah potongan rel sepanjang ikon itu & searah rel,
// lalu digeser ke samping sama seperti garis rutenya, jadi ikon tepat di atas garis. Zoom dekat: di kepala (label 3D).
const titikKereta = (kereta: Aktif[], zoom: number, d: Data) => ({
  type: "FeatureCollection" as const,
  features: kereta.map((k) => {
    let titik: [number, number] = [k.lng, k.lat];
    let rotasi = 0;
    if (zoom < ZOOM_3D) {
      const m = mpp(zoom, k.lat);
      const s = d.stasiunRute(k.rute);
      // line-offset positif = kanan arah garis (dari stasiun pertama); kereta yang berlawanan arah → sisi kiri geraknya
      const arah = k.tujuan === s[0].nama ? -1 : 1;
      const geser = (GESER[k.rute] ?? 0) * Math.min(1, Math.max(0, (16 - zoom) / 2)) * arah * m;
      const panjang = LEBAR_IKON * ukuranIkon(zoom) * m;
      ({ titik, rotasi } = letakIkon(jejak(k, s, d.relRute(k.rute), panjang + 100), panjang, geser));
    }
    return {
      type: "Feature" as const,
      properties: { no: k.no, label: `→ ${k.tujuan}`, ikon: ikonWarna(d.warnaRute(k.rute)), rotasi },
      geometry: { type: "Point" as const, coordinates: titik },
    };
  }),
});

const badanKereta = (kereta: Aktif[], skala: { panjang: number; lebar: number }, d: Data) => {
  const panjang = panjangRangkaian(skala.panjang) + 300; // jejak harus lebih panjang dari rangkaian
  return gerbong3d(
    kereta.map((k) => ({ no: k.no, rute: k.rute, tujuan: k.tujuan, jejak: jejak(k, d.stasiunRute(k.rute), d.relRute(k.rute), panjang) })),
    (k) => d.warnaRute(k.rute ?? ""),
    skala,
  );
};

// geometri peta per wilayah: garis rute, titik stasiun, dan kotak pembatas; dihitung sekali per data
function bangunGeo(d: Data) {
  // garis tiap rute mengikuti rel OSM, diwarnai sesuai rutenya
  const GARIS_RUTE = {
    type: "FeatureCollection" as const,
    features: d.JALUR.map(({ rute }) => ({
      type: "Feature" as const,
      properties: { rute: rute.id, warna: rute.warna, geser: GESER[rute.id] ?? 0 },
      geometry: { type: "LineString" as const, coordinates: d.garisRute(rute.id) },
    })),
  };

  // koridor label: titik rel tiap ~2 km (garis rel rapat & berkelok membuat pita offset terlipat)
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

  // stasiun pertukaran (dilayani 2 rute atau lebih) digambar lebih besar
  // (objek biasa, bukan Map: nama Map di file ini sudah dipakai komponen peta)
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

  // kotak pembatas semua jalur: tampilan awal pas rute, peta tidak bisa digeser jauh dari koridor
  const lng = d.SEMUA_STASIUN.map((s) => s.lng);
  const lat = d.SEMUA_STASIUN.map((s) => s.lat);
  // format [barat, selatan, timur, utara]
  const rute: [number, number, number, number] = [Math.min(...lng), Math.min(...lat), Math.max(...lng), Math.max(...lat)];
  // sisi utara dipangkas: di luar stasiun utara hanya laut (Teluk Jakarta), jadi pandangan tidak perlu jauh ke sana
  const maks: [number, number, number, number] = [rute[0] - 0.06, rute[1] - 0.06, rute[2] + 0.06, rute[3] + 0.01];
  const BATAS = { rute, maks };

  return { GARIS_RUTE, titikKoridor, TITIK_STASIUN, BATAS };
}
const geoCache = new WeakMap<Data, ReturnType<typeof bangunGeo>>();
const geoWilayah = (d: Data) => {
  let g = geoCache.get(d);
  if (!g) geoCache.set(d, (g = bangunGeo(d)));
  return g;
};

// warna layer peta menurut tema; style dasar ikut berganti (positron terang, dark gelap)
const PALET = {
  terang: { style: "https://tiles.openfreemap.org/styles/bright", labelTeks: "#4b5058", labelHalo: "#fff", stasiunIsi: "#fff", stasiunGaris: "#3f434a", rutePinggir: "#fff", gedung: "#d9d9de", kereta: "#1f2328", keretaHalo: "#fff" },
  gelap: { style: "https://tiles.openfreemap.org/styles/dark", labelTeks: "#d4d4d8", labelHalo: "#18181b", stasiunIsi: "#18181b", stasiunGaris: "#d4d4d8", rutePinggir: "#18181b", gedung: "#3f3f46", kereta: "#fafafa", keretaHalo: "#18181b" },
} as const;

type Props = {
  gelap: boolean;
  fokus: { lat: number; lng: number } | null;
  pilihan: { no: string; rute: string; tujuan: string } | null;
  onPilih: (no: string) => void;
  onPilihStasiun: (kode: string) => void;
  sistem: GrupSistem; // filter kelompok sistem dari chip di panel
};

// memo: App render ulang tiap detik (jam), peta cukup render ulang saat fokus/pilihan berubah;
// gerak kereta sudah ditangani loop animasi sendiri
export default memo(function Peta({ gelap, fokus, pilihan, onPilih, onPilihStasiun, sistem }: Props) {
  const d = useData();
  const { JALUR, SEMUA_STASIUN } = d;
  const { GARIS_RUTE, titikKoridor, TITIK_STASIUN, BATAS } = geoWilayah(d);
  const ref = useRef<MapRef>(null);
  // loop animasi membaca filter terbaru tanpa harus dibuat ulang
  const sistemRef = useRef(sistem);
  sistemRef.current = sistem;
  // kereta pilihan dan wadah efek kamera: dibaca/ditulis loop animasi tanpa render ulang React
  const pilihRef = useRef(pilihan);
  pilihRef.current = pilihan;
  const efekRef = useRef<HTMLDivElement>(null);
  const pal = gelap ? PALET.gelap : PALET.terang;
  // posisi peta terakhir, dipakai saat peta dibuat ulang karena ganti tema
  const lihat = useRef<{ longitude: number; latitude: number; zoom: number; bearing: number; pitch: number } | null>(null);
  const [tiga, setTiga] = useState(false);
  const [ikonSiap, setIkonSiap] = useState(false);
  const [gagal, setGagal] = useState(false);
  // ikon stasiun hanya saat zoom cukup dekat; di zoom jauh stasiun saling menumpuk
  const [zoomDekat, setZoomDekat] = useState(false);
  // ikon stasiun hanya untuk stasiun di layar: tiap ikon punya animasi/DOM sendiri, jadi semua stasiun berat saat zoom
  const [terlihat, setTerlihat] = useState<Stasiun[]>([]);
  const stasiunDiLayar = (map: MaplibreMap) => {
    const b = map.getBounds();
    return SEMUA_STASIUN.filter((s) => b.contains([s.lng, s.lat]));
  };
  const [kursor, setKursor] = useState("");
  const [pesanLokasi, setPesanLokasi] = useState(""); // pesan gagal dari tombol Lokasiku
  // efek kamera (garis angin, DOF, badge) tampil setelah kamera sampai di kereta pilihan
  const [terbang, setTerbang] = useState(false);
  const menunggu = useRef(false); // kamera sedang terbang dari klik kereta/stasiun baru
  const ikut = useRef(false); // kamera mengikuti kereta pilihan dari samping; berhenti saat digeser user
  const terlihatWaktu = useRef(0); // waktu terakhir daftar stasiun di layar dihitung
  // info badge: stasiun berikutnya dan jamnya, dihitung saat kamera mulai terbang (tiap klik ganti fokus)
  const tripKepala = d.TRIPS.find((x) => x.no === pilihan?.no);
  const kepala = fokus && tripKepala ? posisi(tripKepala, d.stasiunRute(tripKepala.rute), menitDari(new Date()), d.relRute(tripKepala.rute)) : null;
  const stasiunKepala = tripKepala ? d.stasiunRute(tripKepala.rute) : [];
  const asal = tripKepala && stasiunKepala.length ? urutan(tripKepala, stasiunKepala)[0].nama : "";
  const sisaKepala = tripKepala ? sisaMenit(tripKepala, menitDari(new Date())) : null;
  // progres perjalanan 0..1 menurut indeks stasiun dan fraksi segmen yang sudah ditempuh
  const progres =
    kepala && stasiunKepala.length > 1
      ? Math.min(1, Math.max(0, (kepala.berhenti ? kepala.ke : kepala.ke - 1 + kepala.maju) / (stasiunKepala.length - 1)))
      : 0;

  useEffect(() => {
    if (!fokus) return;
    // kereta pilihan: kamera miring dan dari samping kereta (bearing = heading - 90, kereta melintas mendatar)
    const p = pilihRef.current;
    const trip = p ? d.TRIPS.find((x) => x.no === p.no) : undefined;
    const k = trip ? posisi(trip, d.stasiunRute(trip.rute), menitDari(new Date()), d.relRute(trip.rute)) : null;
    let arah: { pitch?: number; bearing?: number } = {};
    if (k) {
      const ekor = jejak(k, d.stasiunRute(k.rute), d.relRute(k.rute), 300).at(-1)!;
      const dE = (k.lng - ekor[0]) * Math.cos((k.lat * Math.PI) / 180);
      const dU = k.lat - ekor[1];
      const heading = (Math.atan2(dE, dU) * 180) / Math.PI; // searah jarum jam dari utara
      arah = { pitch: 55, bearing: (heading + 270) % 360 };
    }
    menunggu.current = true;
    ikut.current = false;
    setTerbang(false);
    // 15.5: model 3D pasti tampil (≥ ZOOM_3D) begitu kamera sampai
    ref.current?.flyTo({ center: [fokus.lng, fokus.lat], zoom: 15.5, ...arah });
  }, [fokus, d]);

  // Animasi: posisi dihitung ulang dan ditulis langsung ke source peta, tanpa render ulang React.
  // Zoom dekat: tiap frame (~60 fps), model 3D hanya untuk kereta di layar. Zoom jauh: ~30 fps, ikon.
  useEffect(() => {
    let id = 0;
    let terakhir = 0;
    let kosong3d = false;
    const loop = (t: number) => {
      id = requestAnimationFrame(loop);
      const map = ref.current?.getMap();
      if (!map) return;
      // efek kamera: posisi kereta pilihan di layar, arah jalannya, dan titik badge di depan kepalanya (tiap frame)
      const efek = efekRef.current;
      const pilih = pilihRef.current;
      const trip = pilih ? d.TRIPS.find((x) => x.no === pilih.no) : undefined;
      const k = trip ? posisi(trip, d.stasiunRute(trip.rute), menitDari(new Date()), d.relRute(trip.rute)) : null;
      // DOF dan garis angin hanya saat sudah dekat kereta (model 3D), tidak saat zoom out jauh; di luar blok k supaya selalu diperbarui
      if (efek) efek.style.setProperty("--dekat", map.getZoom() >= ZOOM_3D ? "1" : "0");
      // garis angin hanya saat kereta berjalan, hilang saat berhenti di stasiun
      if (efek) efek.style.setProperty("--angin", k && !k.berhenti ? "1" : "0");
      if (efek && k) {
        const jalan = jejak(k, d.stasiunRute(k.rute), d.relRute(k.rute), 300);
        if (ikut.current) {
          // ikut menggeser pusat peta ke kereta tiap frame; putar & miring tetap bebas untuk user
          map.jumpTo({ center: [k.lng, k.lat] });
        }
        const pusat = map.project([k.lng, k.lat]);
        const ekor = map.project(jalan[jalan.length - 1]);
        const dx = pusat.x - ekor.x;
        const dy = pusat.y - ekor.y;
        const l = Math.hypot(dx, dy) || 1;
        const JARAK_BADGE = 80; // px di atas kereta, tepi bawah badge di titik ini
        // setengah panjang rangkaian di layar (+ margin) tetap tajam, supaya seluruh kereta tidak buram
        const sharp = (panjangRangkaian(skalaZoom(map.getZoom()).panjang) / mpp(map.getZoom(), k.lat) / 2) * 1.5 + 40;
        efek.style.setProperty("--r", `${sharp}px`);
        efek.style.setProperty("--x", `${pusat.x}px`);
        efek.style.setProperty("--y", `${pusat.y}px`);
        efek.style.setProperty("--arah", `${(Math.atan2(dy, dx) * 180) / Math.PI}deg`);
        efek.style.setProperty("--hx", `${pusat.x}px`);
        efek.style.setProperty("--hy", `${pusat.y - JARAK_BADGE}px`);
      }
      const zoom = map.getZoom();
      const dekat = zoom >= ZOOM_3D;
      // zoom jauh ~30 fps (ikon); zoom dekat ~60 fps (model 3D) supaya kereta mengikuti kamera dengan mulus
      if (t - terakhir < (dekat ? 16 : 33)) return;
      terakhir = t;
      const sumber = (nama: string) => map.getSource(nama) as GeoJSONSource | undefined;
      const aktif = keretaAktif(d.TRIPS, d.stasiunRute, menitDari(new Date()), d.relRute).filter(
        (k) => sistemRef.current === "semua" || d.grupRute(k.rute) === sistemRef.current,
      );
      sumber("kereta")?.setData(titikKereta(aktif, zoom, d));
      if (dekat) {
        const skala = skalaZoom(zoom);
        const b = map.getBounds();
        const m = panjangRangkaian(skala.panjang) / 111_320; // rangkaian bisa menjorok ke layar dari luar batas
        const terlihat = aktif.filter(
          (k) => k.lng > b.getWest() - m && k.lng < b.getEast() + m && k.lat > b.getSouth() - m && k.lat < b.getNorth() + m,
        );
        sumber("kereta-badan")?.setData(badanKereta(terlihat, skala, d));
        kosong3d = false;
      } else {
        if (!kosong3d) sumber("kereta-badan")?.setData(KOSONG);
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
        key={gelap ? "gelap" : "terang"} // ganti tema = style baru; peta dibuat ulang di posisi yang sama
        ref={ref}
        initialViewState={lihat.current ?? { bounds: BATAS.rute, fitBoundsOptions: { padding: 60 }, pitch: 50, bearing: -15 }}
        maxBounds={BATAS.maks}
        minZoom={10}
        maxPitch={55}
        // di HP: atribusi dilipat jadi ikon "i" supaya tidak menutupi peta
        attributionControl={{ compact: true }}
        // MSAA: tepi model 3D dan gedung halus, tidak bergerigi
        canvasContextAttributes={{ antialias: true }}
        interactiveLayerIds={ikonSiap ? ["kereta-ikon", "kereta-3d", "stasiun-titik"] : ["kereta-3d", "stasiun-titik"]}
        cursor={kursor}
        onMouseEnter={() => setKursor("pointer")}
        onMouseLeave={() => setKursor("")}
        onMoveEnd={(e) => {
          // efek muncul begitu kamera sampai, bukan saat terbang
          if (menunggu.current) {
            menunggu.current = false;
            setTerbang(true);
            ikut.current = Boolean(pilihRef.current); // sampai di kereta: kamera lanjut mengikuti
          }
          const v = e.viewState;
          lihat.current = { longitude: v.longitude, latitude: v.latitude, zoom: v.zoom, bearing: v.bearing, pitch: v.pitch };
          // ikut kereta memicu moveend tiap frame: daftar stasiun di layar dihitung paling sering tiap 300 ms
          const kini = performance.now();
          if (v.zoom >= ZOOM_LABEL_DETAIL && kini - terlihatWaktu.current > 300) {
            terlihatWaktu.current = kini;
            setTerlihat(stasiunDiLayar(e.target));
          }
        }}
        onZoomEnd={(e) => setZoomDekat(e.viewState.zoom >= ZOOM_LABEL_DETAIL)}
        onDragStart={() => {
          // geser peta menghentikan ikutan; putar dan miring tetap mengikuti kereta
          ikut.current = false;
        }}
        onClick={(e) => {
          // kereta di atas stasiun: kalau keduanya kena klik, kereta yang dipilih
          const f = e.features ?? [];
          const no = f.find((x) => x.layer.id !== "stasiun-titik")?.properties?.no;
          const kode = f.find((x) => x.layer.id === "stasiun-titik")?.properties?.kode;
          if (typeof no === "string") onPilih(no);
          else if (typeof kode === "string") onPilihStasiun(kode);
        }}
        style={{ width: "100%", height: "100%" }}
        mapStyle={pal.style}
        // shortcut: style yang belum termuat saat error = peta dasar gagal total; error tile biasa tidak ditandai
        onError={() => {
          // ditunda: onError bisa terpanggil saat Layer sedang dirender, dan setState di situ memicu peringatan React
          if (!ref.current?.getMap()?.isStyleLoaded()) setTimeout(() => setGagal(true));
        }}
        onLoad={(e) => {
          // label peta dasar (nama daerah, jalan, sungai) hanya yang berada di dalam koridor salah satu jalur
          const dalam = [
            "any",
            ...JALUR.map((j) => ["within", { type: "Polygon", coordinates: [koridor(titikKoridor(j.rute.id), LEBAR_KORIDOR_KM)] }]),
          ];
          for (const l of e.target.getStyle().layers) {
            if (l.type !== "symbol" || l.source !== "openmaptiles") continue;
            // seperti peta acuan: hanya nama wilayah (kota, kabupaten, kecamatan); jalan, desa, POI, dan nama air dimatikan
            if (!/place_(city|town|suburb|state)|label_(city|town)/.test(l.id)) {
              e.target.setLayoutProperty(l.id, "visibility", "none");
              continue;
            }
            const f = e.target.getFilter(l.id);
            e.target.setFilter(l.id, (f ? ["all", f, dalam] : dalam) as FilterSpecification);
          }
          for (const warna of new Set(JALUR.map(({ rute }) => rute.warna)))
            if (!e.target.hasImage(ikonWarna(warna))) e.target.addImage(ikonWarna(warna), buatIkon(warna), { pixelRatio: 2 });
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
        <Source id="rute" type="geojson" data={GARIS_RUTE}>
          <Layer
            id="rute-tepi"
            type="line"
            paint={{ "line-color": pal.rutePinggir, "line-width": 7, "line-offset": GESER_ZOOM }}
          />
          <Layer
            id="rute-garis"
            type="line"
            paint={{
              "line-color": ["get", "warna"],
              "line-offset": GESER_ZOOM,
              // ada kereta dipilih: rutenya tebal, rute lain memudar
              "line-width": pilihan ? ["case", ["==", ["get", "rute"], pilihan.rute], 6, 4] : 4.5,
              "line-opacity": pilihan ? ["case", ["==", ["get", "rute"], pilihan.rute], 1, 0.35] : 0.85,
            }}
          />
        </Source>
        <Source id="kereta-badan" type="geojson" data={KOSONG}>
          <Layer
            id="kereta-3d"
            type="fill-extrusion"
            minzoom={ZOOM_3D}
            paint={{
              "fill-extrusion-color": ["get", "warna"],
              "fill-extrusion-base": ["get", "dasar"],
              "fill-extrusion-height": ["get", "puncak"],
            }}
          />
        </Source>
        {/* ikon stasiun di atas titik stasiun yang sedang terlihat */}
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
                <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-teks px-2 py-1 text-[12px] font-medium text-latar opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{s.nama}</span>
              </button>
            </Marker>
          ))}
        {/* gambar ikon didaftarkan saat peta dimuat; layer ikon baru dipasang setelahnya */}
        {ikonSiap && (
        <Source id="kereta" type="geojson" data={KOSONG}>
          <Layer
            id="kereta-ikon"
            type="symbol"
            maxzoom={ZOOM_3D}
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
            // label hanya saat kereta masih ikon: di zoom 3D label per frame memicu penempatan ulang simbol yang mahal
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
            // zoom jauh: hanya jalur, titik stasiun baru muncul saat zoom dekat
            minzoom={ZOOM_LABEL_DETAIL}
            paint={{
              // ekspresi zoom harus di level teratas (tidak boleh di dalam "*"): ukuran transit dikali 1,6 secara manual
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

      {pilihan && (
        <div
          ref={efekRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{ "--x": "50%", "--y": "50%", "--r": "90px", "--dekat": "1", "--angin": "1", "--arah": "0deg", "--hx": "50%", "--hy": "50%" } as CSSProperties}
        >
          {terbang && (
            <div
              className="absolute inset-0 backdrop-blur-[1.5px] transition-opacity duration-300 motion-reduce:transition-none"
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
          {/* tiang penghubung badge ke kereta, seperti label di game */}
          <div
            className="absolute w-px bg-teks/60 transition-opacity duration-300 motion-reduce:transition-none"
            style={{ left: "var(--x)", top: "var(--hy)", height: "calc(var(--y) - var(--hy))", transform: "translateX(-50%)", opacity: "var(--dekat)" }}
          />
          <div
            role="status"
            className="absolute w-56 -translate-x-1/2 -translate-y-full rounded-2xl bg-latar/90 px-3.5 py-2.5 text-[12px] shadow-lg ring-1 ring-garis backdrop-blur-md transition-opacity duration-300 motion-reduce:transition-none"
            style={{ left: "var(--hx)", top: "var(--hy)", opacity: "var(--dekat)" }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-medium text-teks-redup">Kereta {pilihan.no}</span>
              {kepala && <span className="text-[11px] tabular-nums text-teks-redup">{kepala.tiba}</span>}
            </div>
            <p className="mt-0.5 truncate text-[15px] font-semibold text-teks">{pilihan.tujuan}</p>
            {kepala && (
              <>
                <p className="mt-1.5 truncate text-teks-redup">
                  {kepala.berhenti ? "Berhenti di" : "Berikutnya"} <span className="font-medium text-teks">{kepala.berikutnya}</span>
                </p>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-garis" aria-hidden="true">
                  <div className="h-full rounded-full bg-aksen" style={{ width: `${progres * 100}%` }} />
                </div>
                <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-teks-redup">
                  <span className="truncate">{asal}</span>
                  <span className="shrink-0">{sisaKepala !== null ? `±${Math.round(sisaKepala)} mnt lagi` : ""}</span>
                </div>
              </>
            )}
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
        <div className="absolute bottom-3 left-3 flex max-w-[55%] flex-col gap-0.5 rounded-2xl bg-latar/85 px-2.5 py-1.5 text-[11px] leading-snug text-teks shadow-md backdrop-blur-md md:bottom-4 md:left-4 md:max-w-[60%] md:gap-1 md:px-3 md:py-2 md:text-[12px]">
          {d.legenda.map(({ warna, label }) => (
            <span key={label + warna} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: warna }} aria-hidden="true" />
              {label}
            </span>
          ))}
        </div>
      )}
      <div className="absolute right-3 top-3 flex flex-col gap-1.5 md:right-4 md:top-4 md:gap-2">
        <div className="flex flex-col overflow-hidden rounded-2xl bg-latar/85 shadow-md backdrop-blur-md">
          <button type="button" className={tombol} onClick={toggle3d} aria-pressed={tiga} aria-label="Tampilan 3D">
            {tiga ? "2D" : "3D"}
          </button>
          <button type="button" className={tombol} onClick={lokasiku} aria-label="Lokasiku">
            <IkonLokasi />
          </button>
        </div>
        <div className="flex flex-col overflow-hidden rounded-2xl bg-latar/85 shadow-md backdrop-blur-md">
          <button type="button" className={tombol} onClick={() => ref.current?.zoomIn()} aria-label="Perbesar peta"><IkonTambah /></button>
          <button type="button" className={tombol} onClick={() => ref.current?.zoomOut()} aria-label="Perkecil peta"><IkonKurang /></button>
        </div>
      </div>
    </div>
  );
});
