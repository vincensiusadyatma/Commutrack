import type { Perlintasan, Pohon, lapisanKereta3d } from "@/lib/model3d";
import { KOSONG, ZOOM_3D, ZOOM_LABEL_DETAIL, mpp, LABEL_LAIN } from "./konstanta";
import { LAPIS_DASAR } from "./gaya";
import { ruteDipilih, geoWilayah } from "./geo";
import { badanKereta, kanvasKereta, type KanvasKereta } from "./kereta2d";
import { GPU_LEMAH, penjagaMutu } from "./mutu";
import { cariPerlintasan, cariPohon } from "./pindai";
import type { Pilihan } from "@/components/Peta";
import { LngLat, type GeoJSONSource, type Map as MaplibreMap } from "maplibre-gl";
import type { MapRef } from "react-map-gl/maplibre";
import type { RefObject } from "react";
import type { Data, GrupSistem } from "@/lib/data";
import { lajuJam, versiJam, waktu } from "@/lib/jam";
import { jejak, kedepan, keretaAktif, menitDari, mungkinBerjalan, posisi, type Aktif, type Trip } from "@/lib/posisi";
import { gerbong3d, panjangRangkaian, skalaZoom, titikSepanjang } from "@/lib/gerbong";
import { ZOOM_POHON } from "@/lib/langit";

// Modul 3D (three.js dan semua geometrinya) baru diunduh saat tampilan 3D pertama kali dinyalakan.
let modul3d: typeof import("@/lib/model3d") | null = null;
let memuat3d = false;
let gagal3d = false;
function muat3d() {
  if (memuat3d) return;
  memuat3d = true;
  import("@/lib/model3d").then(
    (m) => {
      modul3d = m;
      gagal3d = false;
    },
    () => {
      gagal3d = true;
      setTimeout(() => (memuat3d = false), 5000);
    },
  );
}
const ID_MODEL = "kereta-model";
const DI_ATAS_MODEL = new Set(["stasiun-titik", "stasiun-nama"]);
const modelPeta = new WeakMap<MaplibreMap, ReturnType<typeof lapisanKereta3d>>();
const siap3d = new WeakSet<MaplibreMap>(); // peta yang semua bagian modelnya sudah dibangun
const GESER_MIN_PX = 0.3; // kamera yang mengikuti kereta tidak digambar ulang untuk geseran lebih kecil dari ini
// Jeda hitung ulang kereta (ms): sesering ia bergeser ±0,35 px. Dari jauh cukup 2×/detik, dari dekat tiap frame.
const jedaKereta = (zoom: number, lat: number) => Math.min(500, 17.5 * mpp(zoom, lat)) / Math.max(1, lajuJam());
const gayaLalu = new WeakMap<HTMLElement, Record<string, string>>();
// Tulis gaya hanya bila nilainya berubah: menulis ulang var CSS tiap frame memaksa hitung ulang gaya + gambar ulang masker layar penuh.
const setel = (el: HTMLElement, k: string, v: string) => {
  let m = gayaLalu.get(el);
  if (!m) gayaLalu.set(el, (m = {}));
  if (m[k] === v) return;
  m[k] = v;
  el.style.setProperty(k, v);
};

export type ModeKamera = "kabin" | "sinema" | null;
// Potongan kamera sinematik, bergantian. arah: derajat dari arah kereta (0 = dari belakang, 180 = dari depan);
// putar: derajat/detik; dekati: zoom/detik.
const DETIK_ADEGAN = 10;
const ADEGAN = [
  { arah: -60, putar: 6, pitch: 64, zoom: 17.2, dekati: 0.04 },
  { arah: 205, putar: -3, pitch: 74, zoom: 18.2, dekati: -0.04 },
  { arah: 90, putar: 0, pitch: 68, zoom: 17.8, dekati: 0.02 },
  { arah: 20, putar: 3, pitch: 42, zoom: 16.4, dekati: 0.05 },
];

export type RefPeta = {
  ref: RefObject<MapRef | null>;
  sistemRef: RefObject<GrupSistem>;
  jalurRef: RefObject<string[] | null>;
  pilihRef: RefObject<Pilihan | null>;
  gelapRef: RefObject<boolean>;
  tigaRef: RefObject<boolean>;
  mendungRef: RefObject<number>;
  tersembunyiRef: RefObject<boolean>;
  berhentiRef: RefObject<boolean>;
  gradasiRef: RefObject<string>;
  onMaju3d: (maju: number) => void; // kemajuan menyiapkan model 3D, 0..1; -1: unduhannya gagal, dicoba lagi
  modeRef: RefObject<ModeKamera>;
  ikut: RefObject<boolean>;
  cariRef: RefObject<(x: number, y: number) => string | undefined>; // nomor kereta di titik layar
  kartuRef: RefObject<HTMLDivElement | null>;
  labelRef: RefObject<HTMLDivElement | null>;
  kompasRef: RefObject<HTMLButtonElement | null>;
  miniRef: RefObject<HTMLDivElement | null>;
  miniPandangRef: RefObject<SVGPolygonElement | null>;
  miniKeretaRef: RefObject<SVGPathElement | null>;
  miniPilihRef: RefObject<SVGCircleElement | null>;
};

// Loop per frame di luar React: kamera, efek, ikon/model kereta, dan peta mini. Mengembalikan fungsi berhenti.
export function mulaiAnimasi(d: Data, r: RefPeta) {
  const { ref, sistemRef, jalurRef, pilihRef, gelapRef, tigaRef, mendungRef, tersembunyiRef, berhentiRef, gradasiRef, onMaju3d, modeRef, ikut, cariRef, kartuRef, labelRef, kompasRef, miniRef, miniPandangRef, miniKeretaRef, miniPilihRef } = r;
  let id = 0;
  let peta: MaplibreMap | null = null;
  let kanvas: KanvasKereta | null = null;
  let adaKereta = -Infinity;
  let zoomModel = NaN;
  let terakhir = 0;
  let terakhirRute = 0;
  let adaRute: string | undefined; // nomor kereta yang jalurnya sedang digambar
  let peronUntuk: unknown = null;
  let majuLalu = NaN;
  let cekUrutan = 0;
  let terakhirMini = 0;
  let porosTengah: boolean | undefined; // undefined: disamakan di frame pertama
  let mulaiSinema = 0; // 0: sedang tidak sinematik
  let arahSinema = 0;
  const tenang = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sempit = window.matchMedia("(max-width: 767px)");
  let versi = -1;
  let tripPilih: Trip | undefined;
  const palang: Perlintasan[] = [];
  const pohon = new globalThis.Map<number, Pohon>();
  let kerjaPalang: Generator | null = null;
  let kerjaPohon: Generator | null = null;
  // lengkap: petak peta sudah termuat saat dipindai, jadi tidak perlu diulang di tempat yang sama
  let laluPalang = { lng: 0, lat: 0, t: -Infinity, arah: 0, zoom: 0, lengkap: false };
  let laluPohon = laluPalang;
  let ringan = false;
  const jagaMutu = penjagaMutu((x) => (ringan = x));
  let aktif2d: Aktif[] = [];
  let terlihat3d: Aktif[] = [];
  let tripDekat: Trip[] = [];
  let terakhirPenuh = -Infinity;
  let calon: Trip[] = [];
  let calonMenit = -Infinity;
  let calonSistem: GrupSistem | null = null;
  let calonJalur: string[] | null = null;

  const labelKereta = (map: MaplibreMap, letak: { k: Aktif; x: number; y: number }[], jarak: number) => {
    const wadah = labelRef.current;
    if (!wadah) return;
    const rasio = map.getPixelRatio();
    const [cx, cy] = [map.getCanvas().width / rasio / 2, map.getCanvas().height / rasio / 2];
    const dekat = letak
      .filter(({ k }) => k.no !== pilihRef.current?.no)
      .sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))
      .slice(0, LABEL_LAIN);
    Array.from(wadah.children).forEach((el, i) => {
      const span = el as HTMLElement;
      const v = dekat[i];
      setel(span, "display", v ? "block" : "none");
      if (!v) return;
      setel(span, "transform", `translate3d(${Math.round(v.x)}px, ${Math.round(v.y - jarak)}px, 0) translate(-50%, -100%)`);
      const teks = `${v.k.no} → ${v.k.tujuan}`;
      if (span.textContent !== teks) span.textContent = teks;
    });
  };
  const pakai3d = (map: MaplibreMap) => tigaRef.current && siap3d.has(map) && map.getZoom() >= ZOOM_3D;
  // Dipanggil MapLibre di frame yang sama dengan gambar petanya, jadi kereta 2D tidak tertinggal saat peta digeser.
  const gambar2d = () => {
    if (!peta || !kanvas || pakai3d(peta)) return;
    kanvas.gambar();
    labelKereta(peta, peta.getZoom() >= ZOOM_LABEL_DETAIL ? kanvas.letak() : [], 14);
  };
  cariRef.current = (x, y) => {
    if (!peta || !pakai3d(peta)) return kanvas?.cari(x, y);
    // Model 3D: kereta yang terdekat dari titik di tanah, dalam setengah panjang rangkaian.
    const ll = peta.unproject([x, y]);
    const kx = Math.cos((ll.lat * Math.PI) / 180);
    let jarak = panjangRangkaian(skalaZoom(peta.getZoom()).panjang) / 2;
    let no: string | undefined;
    for (const k of terlihat3d) {
      const j = Math.hypot((k.lng - ll.lng) * kx, k.lat - ll.lat) * 111_320;
      if (j < jarak) [jarak, no] = [j, k.no];
    }
    return no;
  };

  // Unduh modul 3D, rakit modelnya, pasang layernya, lalu cari palang dan pohon di sekitar kamera.
  const rawat3d = (map: MaplibreMap, t: number) => {
    const zoom = map.getZoom();
    let model = modelPeta.get(map);
    if (!model) muat3d();
    if (!model && modul3d && map.getLayer("rute-garis")) {
      if (map.getLayer(ID_MODEL)) map.removeLayer(ID_MODEL);
      model = modul3d.lapisanKereta3d(ID_MODEL, gelapRef.current);
      modelPeta.set(map, model);
      // Satu rangkaian contoh per tipe kereta → semua gerbongnya dibangun dicicil sebelum ditampilkan.
      const contoh = [...new Set(d.RUTE.map((x) => d.gayaRute(x.id)))].map((gaya) => ({ gaya, pintu: 0, laju: 0, jejak: [[0, 0], [0.01, 0]] as [number, number][] }));
      model.siapkan(gerbong3d(contoh), () => {
        siap3d.add(map);
        kanvas?.kosongkan();
      });
    }
    if (model && !map.getLayer(ID_MODEL) && map.getLayer("rute-garis"))
      map.addLayer(model.layer, map.getLayer("stasiun-titik") ? "stasiun-titik" : undefined);
    model?.aturTema(gelapRef.current);
    model?.aturMendung(mendungRef.current);
    model?.aturRingan(ringan);
    if (model && t - cekUrutan > 1000) {
      cekUrutan = t;
      const semua = map.getLayersOrder();
      const urutan = semua.filter((id) => id !== ID_MODEL);
      const posisiModel = semua.indexOf(ID_MODEL);
      let bawahTerakhir = -1;
      urutan.forEach((id, i) => {
        if (!DI_ATAS_MODEL.has(id)) bawahTerakhir = i;
      });
      if (posisiModel >= 0 && posisiModel !== bawahTerakhir + 1) map.moveLayer(ID_MODEL, urutan[bawahTerakhir + 1]);
    }
    if (model && peronUntuk !== model) {
      model.aturPeron(geoWilayah(d).PERON);
      model.aturKawat(geoWilayah(d).KAWAT);
      model.aturPalang(palang);
      model.aturPohon([...pohon.values()]);
      peronUntuk = model;
      zoomModel = NaN;
    }
    // Pindaian kueri peta berat: tidak dijalankan selagi zoom.
    if (model && !map.isZooming()) {
      const m = model;
      const c = map.getCenter();
      const kx = Math.cos((c.lat * Math.PI) / 180);
      const pindah = (x: { lng: number; lat: number }) => Math.hypot((c.lng - x.lng) * kx, c.lat - x.lat) * 111_320;
      const geo = geoWilayah(d);
      const arah = map.getBearing();
      const perlu = (x: typeof laluPalang) => pindah(x) > 400 || (!x.lengkap && t - x.t > 4000);
      const catat = () => ({ lng: c.lng, lat: c.lat, t, arah, zoom, lengkap: map.isSourceLoaded("openmaptiles") });
      // Palang hanya bisa dicari di bagian yang tampak, jadi putaran dan zoom kamera ikut dihitung.
      const pandangBeda = t - laluPalang.t > 8000 && (Math.cos(((arah - laluPalang.arah) * Math.PI) / 180) < 0.75 || Math.abs(zoom - laluPalang.zoom) > 0.7);
      if (!kerjaPalang && zoom >= 16 && (perlu(laluPalang) || pandangBeda)) {
        laluPalang = catat();
        kerjaPalang = cariPerlintasan(map, geo.REL_DATAR, geo.PERON, LAPIS_DASAR, palang, () => m.aturPalang(palang));
      }
      if (!kerjaPohon && !ringan && zoom >= ZOOM_POHON && perlu(laluPohon)) {
        laluPohon = catat();
        kerjaPohon = cariPohon(map, geo.SEMUA_REL, geo.PERON, pohon, () => m.aturPohon([...pohon.values()]));
      }
      // Cicil pencarian ±2 ms per frame.
      const batas = performance.now() + 2;
      while ((kerjaPalang || kerjaPohon) && performance.now() < batas) {
        if (kerjaPalang?.next().done) kerjaPalang = null;
        if (kerjaPohon?.next().done) kerjaPohon = null;
      }
    }
  };

  const loop = (t: number) => {
    id = requestAnimationFrame(loop);
    const map = ref.current?.getMap();
    // Penampil model atau panel penuh (HP) menutupi seluruh peta, jadi tidak ada yang perlu digambar.
    if (!map || berhentiRef.current || (tersembunyiRef.current && sempit.matches)) return;
    if (!kanvas) {
      peta = map;
      kanvas = kanvasKereta(map, d);
      map.on("render", gambar2d);
    }
    const tiga = tigaRef.current;
    modelPeta.get(map)?.aturTampil(tiga);
    if (tiga) rawat3d(map, t);
    // Per 5%, supaya React tidak merender ulang tiap frame.
    const maju = siap3d.has(map) ? 1 : gagal3d ? -1 : modul3d ? Math.floor(20 * (0.1 + 0.9 * (modelPeta.get(map)?.progres() ?? 0)) + 1e-6) / 20 : 0;
    if (maju !== majuLalu) onMaju3d((majuLalu = maju));
    // Layar persiapan menutupi peta: kamera dan kereta menunggu, supaya perakitannya cepat selesai.
    if (tiga && maju < 1) return;
    const pilih = pilihRef.current;
    const sekarang = menitDari(waktu());
    const zoom = map.getZoom();
    const zum = map.isZooming();
    const dekat = zoom >= ZOOM_3D;
    const model3d = pakai3d(map);
    jagaMutu(map, t, model3d || ikut.current || map.isMoving());
    setel(map.getCanvas(), "filter", tiga && !GPU_LEMAH && !ringan ? gradasiRef.current : "none");
    if (tripPilih?.no !== pilih?.no) tripPilih = pilih ? d.TRIPS.find((x) => x.no === pilih.no) : undefined;
    const trip = tripPilih;
    const k = trip ? posisi(trip, d.stasiunRute(trip.rute), sekarang, d.relRute(trip.rute)) : null;
    const kompas = kompasRef.current;
    if (kompas) {
      const arah = map.getBearing();
      setel(kompas, "display", Math.abs(arah) > 0.5 && !modeRef.current ? "" : "none");
      const jarum = kompas.firstElementChild as HTMLElement | null;
      if (jarum) setel(jarum, "transform", `rotate(${-Math.round(arah)}deg)`);
    }
    if (modeRef.current === "kabin" && k) {
      const depan = kedepan(k, d.stasiunRute(k.rute), d.relRute(k.rute));
      const dari = titikSepanjang(depan, 3);
      const ke = titikSepanjang(depan, 90);
      map.jumpTo(map.calculateCameraOptionsFromTo(new LngLat(dari[0], dari[1]), 4.2, new LngLat(ke[0], ke[1]), 0));
    }
    if (modeRef.current !== "sinema") mulaiSinema = 0;
    else if (k) {
      const ekor = titikSepanjang(jejak(k, d.stasiunRute(k.rute), d.relRute(k.rute), 80), 40);
      const arah = (Math.atan2((k.lng - ekor[0]) * Math.cos((k.lat * Math.PI) / 180), k.lat - ekor[1]) * 180) / Math.PI;
      if (!mulaiSinema) {
        mulaiSinema = t;
        arahSinema = arah;
      }
      // Arah rel dihaluskan supaya kamera tidak tersentak di tikungan.
      arahSinema = (arahSinema + (((arah - arahSinema + 540) % 360) - 180) * 0.04) % 360;
      const detik = (t - mulaiSinema) / 1000;
      const a = ADEGAN[Math.floor(detik / DETIK_ADEGAN) % ADEGAN.length];
      const s = tenang ? 0 : detik % DETIK_ADEGAN;
      map.jumpTo({ center: [k.lng, k.lat], bearing: arahSinema + a.arah + a.putar * s, pitch: a.pitch, zoom: a.zoom + a.dekati * s });
    }
    // Saat mengikuti kereta, zoom roda/cubit berporos di tengah: kalau di kursor, tiap frame tergeser lalu ditarik balik (bergetar).
    if (ikut.current !== porosTengah) {
      porosTengah = ikut.current;
      const opsi = porosTengah ? ({ around: "center" } as const) : undefined;
      map.scrollZoom.disable();
      map.scrollZoom.enable(opsi);
      map.touchZoomRotate.enable(opsi);
    }
    const kartu = kartuRef.current;
    let petaDigambar = map.isMoving(); // peta akan digambar di frame ini juga, sekalian dengan kereta 2D-nya
    if (k) {
      // jumpTo memutus animasi kamera (tombol +/-, klik dua kali, kompas), jadi tunggu animasinya selesai; gestur tidak terputus.
      if (ikut.current && !modeRef.current && (map.scrollZoom.isActive() || map.touchZoomRotate.isActive() || !map.isMoving())) {
        const c = map.getCenter();
        const geser = (Math.hypot((k.lng - c.lng) * Math.cos((c.lat * Math.PI) / 180), k.lat - c.lat) * 111_320) / mpp(zoom, c.lat);
        // Sesudah terbang kereta sudah maju beberapa puluh piksel: dikejar halus, tidak melompat.
        const a = geser > 2 ? Math.min(1, 0.2 * lajuJam()) : 1;
        if (geser > GESER_MIN_PX) {
          map.jumpTo({ center: [c.lng + (k.lng - c.lng) * a, c.lat + (k.lat - c.lat) * a] });
          petaDigambar = true;
        }
      }
      if (kartu) {
        const { x, y } = map.project([k.lng, k.lat]);
        const n = ikut.current ? 0 : 1; // diam di tengah layar: dibulatkan supaya tulisannya tajam
        setel(kartu, "transform", `translate3d(${x.toFixed(n)}px, ${y.toFixed(n)}px, 0)`);
      }
    }
    if (kartu) setel(kartu, "display", k && dekat ? "" : "none");

    // Pilihan, saringan, atau jam diubah pengguna: langsung diperbarui tanpa menunggu jeda.
    const paksa = versi !== versiJam() || calonSistem !== sistemRef.current || calonJalur !== jalurRef.current || k?.no !== adaRute;
    if (!paksa && t - terakhir < (k && dekat ? 0 : jedaKereta(zoom, map.getCenter().lat))) {
      // Selagi zoom ukuran kereta di layar tetap, jadi gerbongnya disusun ulang tiap frame dari posisi terakhirnya.
      if (zum && !model3d) kanvas.atur(aktif2d, pilih?.no);
      return;
    }
    terakhir = t;
    versi = versiJam();
    // Saring perjalanan yang mungkin jalan cukup tiap ½ menit jadwal (jendelanya ±2 menit), bukan tiap frame.
    if (Math.abs(sekarang - calonMenit) > 0.5 || calonSistem !== sistemRef.current || calonJalur !== jalurRef.current) {
      calonMenit = sekarang;
      calonSistem = sistemRef.current;
      calonJalur = jalurRef.current;
      calon = d.TRIPS.filter((x) => (calonSistem === "semua" || d.grupRute(x.rute) === calonSistem) && (!calonJalur || calonJalur.includes(x.rute)) && mungkinBerjalan(x, sekarang));
    }
    // Zoom dekat: seluruh kereta dihitung 4×/detik, di antaranya hanya yang ada di sekitar layar.
    const penuh = paksa || !dekat || lajuJam() > 1 || t - terakhirPenuh >= 250;
    if (penuh) terakhirPenuh = t;
    const aktif = keretaAktif(penuh ? calon : tripDekat, d.stasiunRute, sekarang, d.relRute);
    // Tiap setData mengirim ulang seluruh jalur ke worker; batas lewat/depan tertutup badan kereta, jadi cukup 1×/detik.
    if (k ? k.no !== adaRute || (!zum && t - terakhirRute > (lajuJam() === 1 ? 1000 : 250)) : adaRute) {
      terakhirRute = t;
      adaRute = k?.no;
      (map.getSource("rute-pilihan") as GeoJSONSource | undefined)?.setData(k ? ruteDipilih(k, d) : KOSONG);
    }

    const model = modelPeta.get(map);
    const mini = miniRef.current;
    if (mini && penuh && !sempit.matches && t - terakhirMini >= 500) {
      terakhirMini = t;
      const tampil = zoom >= 12.5;
      setel(mini, "display", tampil ? "block" : "none");
      if (tampil) {
        const { keMini } = geoWilayah(d);
        const w = map.getCanvas().width / map.getPixelRatio();
        const h = map.getCanvas().height / map.getPixelRatio();
        const atas = map.getPitch() > 20 ? h * 0.25 : 0; // peta miring: bagian atas layar terlalu jauh untuk ditandai
        const sudut = [[0, atas], [w, atas], [w, h], [0, h]].map(([x, y]) => {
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

    // Kereta di sekitar layar; dipakai lagi di antara dua hitungan penuh.
    if (dekat && penuh) {
      const b = map.getBounds();
      const m = panjangRangkaian(skalaZoom(zoom).panjang) / 111_320;
      const nomor = new Set(aktif.filter((x) => x.lng > b.getWest() - m && x.lng < b.getEast() + m && x.lat > b.getSouth() - m && x.lat < b.getNorth() + m).map((x) => x.no));
      tripDekat = calon.filter((x) => nomor.has(x.no));
      terlihat3d = aktif.filter((x) => nomor.has(x.no));
    } else if (dekat) terlihat3d = aktif;

    if (model3d && model) {
      kanvas.kosongkan();
      // Tanpa kereta di layar model tidak digambar ulang (GPU diam); jeda 4 dtk untuk palang terbuka.
      if (terlihat3d.length) adaKereta = t;
      if (t - adaKereta < 4000 || zoom !== zoomModel) {
        const skala = skalaZoom(zoom);
        model.atur(badanKereta(terlihat3d, skala, d), skala);
        zoomModel = zoom;
      }
      labelKereta(map, terlihat3d.map((x) => ({ k: x, ...map.project([x.lng, x.lat]) })), 30);
      return;
    }
    if (!Number.isNaN(zoomModel)) {
      model?.atur([], skalaZoom(zoom));
      zoomModel = NaN;
    }
    aktif2d = aktif;
    kanvas.atur(aktif2d, pilih?.no);
    if (!petaDigambar) gambar2d();
  };
  id = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(id);
    peta?.off("render", gambar2d);
    kanvas?.buang();
  };
}
