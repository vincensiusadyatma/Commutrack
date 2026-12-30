import type { Perlintasan, Pohon, lapisanKereta3d } from "@/lib/model3d";
import { KOSONG, ZOOM_3D, ZOOM_LABEL_DETAIL, mpp, LABEL_LAIN } from "./konstanta";
import { LAPIS_DASAR } from "./gaya";
import { ruteDipilih, geoWilayah } from "./geo";
import { DIAM, type Dunia, kameraJalan, kameraMasinis, majukan, type Pandangan, type Pejalan, pemainDari, type StatusJalan } from "./jalan";
import { mataOrang } from "./mataOrang";
import { badanKereta, kanvasKereta, poseKereta, type KanvasKereta } from "./kereta2d";
import { HEMAT_3D, penjagaJalan, penjagaMutu, rasioHemat } from "./mutu";
import { cariPerlintasan, cariPohon } from "./pindai";
import type { Pilihan } from "@/components/Peta";
import type { GeoJSONSource, Map as MaplibreMap } from "maplibre-gl";
import type { MapRef } from "react-map-gl/maplibre";
import type { RefObject } from "react";
import type { Data, GrupSistem } from "@/lib/data";
import { lajuJam, versiJam, waktu } from "@/lib/jam";
import { jejak, keretaAktif, menitDari, mungkinBerjalan, posisi, type Aktif, type Trip } from "@/lib/posisi";
import { gerbong3d, type KunciGaya, panjangRangkaian, skalaZoom, titikSepanjang } from "@/lib/gerbong";
import { ZOOM_POHON } from "@/lib/langit";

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
const siap3d = new WeakSet<MaplibreMap>();
const GESER_MIN_PX = 0.3;
const jedaKereta = (zoom: number, lat: number) => Math.min(500, 30 * mpp(zoom, lat)) / Math.max(1, lajuJam());
const gayaLalu = new WeakMap<HTMLElement, Record<string, string>>();
const setel = (el: HTMLElement, k: string, v: string) => {
  let m = gayaLalu.get(el);
  if (!m) gayaLalu.set(el, (m = {}));
  if (m[k] === v) return;
  m[k] = v;
  el.style.setProperty(k, v);
};

export type ModeKamera = "masinis" | "sinema" | "jalan" | null;
export const setinggiMata = (m: ModeKamera) => m === "masinis" || m === "jalan";
const SKALA_ASLI = { panjang: 1, lebar: 1 };
const JANGKAU_KERETA = 420;
const JANGKAU_LIHAT = 1800;
const JEDA_CEK_TIPE = 1500;
const TUNGGU_PETAK = [150, 6000];
const ARAH_PETAK = 4;
const JEJAK_MASINIS = 60;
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
  onMaju3d: (maju: number) => void;
  modeRef: RefObject<ModeKamera>;
  jalanRef: RefObject<Pejalan | null>;
  duniaRef: RefObject<Dunia | null>;
  mataRef: RefObject<ReturnType<typeof mataOrang> | null>;
  gelapJalanRef: RefObject<HTMLDivElement | null>;
  onJalan: (s: StatusJalan) => void;
  ikut: RefObject<boolean>;
  cariRef: RefObject<(x: number, y: number) => string | undefined>;
  kartuRef: RefObject<HTMLDivElement | null>;
  labelRef: RefObject<HTMLDivElement | null>;
  kompasRef: RefObject<HTMLButtonElement | null>;
  miniRef: RefObject<HTMLDivElement | null>;
  miniPandangRef: RefObject<SVGPolygonElement | null>;
  miniKeretaRef: RefObject<SVGPathElement | null>;
  miniPilihRef: RefObject<SVGCircleElement | null>;
};

export function mulaiAnimasi(d: Data, r: RefPeta) {
  const {
    ref,
    sistemRef,
    jalurRef,
    pilihRef,
    gelapRef,
    tigaRef,
    mendungRef,
    tersembunyiRef,
    berhentiRef,
    onMaju3d,
    modeRef,
    jalanRef,
    duniaRef,
    mataRef,
    gelapJalanRef,
    onJalan,
    ikut,
    cariRef,
    kartuRef,
    labelRef,
    kompasRef,
    miniRef,
    miniPandangRef,
    miniKeretaRef,
    miniPilihRef,
  } = r;
  let id = 0;
  let peta: MaplibreMap | null = null;
  let kanvas: KanvasKereta | null = null;
  let adaKereta = -Infinity;
  let zoomModel = NaN;
  let terakhir = 0;
  let terakhirRute = 0;
  let adaRute: string | undefined;
  let peronUntuk: unknown = null;
  let majuLalu = NaN;
  let cekUrutan = 0;
  let terakhirMini = 0;
  let porosTengah: boolean | undefined;
  let mulaiSinema = 0;
  let arahSinema = 0;
  let laluJalan = 0;
  let kabarJalan = "";
  let masukMata = modeRef.current !== null;
  let noMasinis: string | undefined;
  let cekTipe = 0;
  let tungguSejak = 0;
  let putaran = 0;
  let putarSejak = 0;
  const tenang = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sempit = window.matchMedia("(max-width: 767px)");
  let versi = -1;
  let tripPilih: Trip | undefined;
  const palang: Perlintasan[] = [];
  const pohon = new globalThis.Map<number, Pohon>();
  let kerjaPalang: Generator | null = null;
  let kerjaPohon: Generator | null = null;
  let laluPalang = { lng: 0, lat: 0, t: -Infinity, arah: 0, zoom: 0, lengkap: false };
  let laluPohon = laluPalang;
  let ringan = false;
  const jagaPeta = penjagaMutu((x) => (ringan = x));
  let mutuPeta: { rasio: number; ringan: boolean; jaga: ReturnType<typeof penjagaMutu> } | null = null;
  const jagaMutu = (map: MaplibreMap, t: number, aktif: boolean, jalan: boolean) => {
    if (jalan) mutuPeta ??= { rasio: map.getPixelRatio(), ringan, jaga: penjagaJalan(map, (x) => (ringan = x)) };
    else if (mutuPeta) {
      if (map.getPixelRatio() !== mutuPeta.rasio) map.setPixelRatio(mutuPeta.rasio);
      ringan = mutuPeta.ringan;
      mutuPeta = null;
    }
    (mutuPeta?.jaga ?? jagaPeta)(map, t, aktif);
  };
  let rasio2d: number | null = null;
  const aturRasio = (map: MaplibreMap, tiga: boolean) => {
    if (tiga && HEMAT_3D.nilai && rasio2d === null) {
      rasio2d = map.getPixelRatio();
      const { clientWidth, clientHeight } = map.getContainer();
      map.setPixelRatio(rasioHemat(clientWidth, clientHeight, rasio2d));
    } else if (!tiga && rasio2d !== null) {
      map.setPixelRatio(rasio2d);
      rasio2d = null;
    }
  };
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
  const gambar2d = () => {
    if (!peta || !kanvas || pakai3d(peta)) return;
    kanvas.gambar();
    labelKereta(peta, peta.getZoom() >= ZOOM_LABEL_DETAIL ? kanvas.letak() : [], 14);
  };
  cariRef.current = (x, y) => {
    if (!peta || !pakai3d(peta)) return kanvas?.cari(x, y);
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

  const rawat3d = (map: MaplibreMap, t: number) => {
    const zoom = map.getZoom();
    let model = modelPeta.get(map);
    if (!model) muat3d();
    if (!model && modul3d && map.getLayer("rute-garis")) {
      if (map.getLayer(ID_MODEL)) map.removeLayer(ID_MODEL);
      model = modul3d.lapisanKereta3d(ID_MODEL, gelapRef.current, d.ganda);
      modelPeta.set(map, model);
      const contoh = [...new Set(d.RUTE.map((x) => d.gayaRute(x.id)))].map((gaya) => ({
        gaya,
        pintu: 0,
        laju: 0,
        jejak: [
          [0, 0],
          [0.01, 0],
        ] as [number, number][],
      }));
      model.siapkan(gerbong3d(contoh), () => {
        siap3d.add(map);
        kanvas?.kosongkan();
      });
    }
    if (model && !map.getLayer(ID_MODEL) && map.getLayer("rute-garis")) map.addLayer(model.layer, map.getLayer("stasiun-titik") ? "stasiun-titik" : undefined);
    model?.aturTema(gelapRef.current);
    model?.aturMendung(mendungRef.current);
    model?.aturRingan(ringan || HEMAT_3D.nilai);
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
      model.aturRel(geoWilayah(d).REL_NYATA);
      model.aturPalang(palang);
      model.aturPohon([...pohon.values()]);
      peronUntuk = model;
      zoomModel = NaN;
    }
    if (model && !map.isZooming()) {
      const m = model;
      const c = map.getCenter();
      const kx = Math.cos((c.lat * Math.PI) / 180);
      const pindah = (x: { lng: number; lat: number }) => Math.hypot((c.lng - x.lng) * kx, c.lat - x.lat) * 111_320;
      const geo = geoWilayah(d);
      const arah = map.getBearing();
      const perlu = (x: typeof laluPalang) => pindah(x) > 400 || (!x.lengkap && t - x.t > 4000);
      const catat = () => ({ lng: c.lng, lat: c.lat, t, arah, zoom, lengkap: map.isSourceLoaded("openmaptiles") });
      const pandangBeda = t - laluPalang.t > 8000 && (Math.cos(((arah - laluPalang.arah) * Math.PI) / 180) < 0.75 || Math.abs(zoom - laluPalang.zoom) > 0.7);
      if (!kerjaPalang && zoom >= 16 && (perlu(laluPalang) || pandangBeda)) {
        laluPalang = catat();
        kerjaPalang = cariPerlintasan(map, geo.REL_DATAR, geo.PERON, LAPIS_DASAR, palang, () => m.aturPalang(palang));
      }
      if (!kerjaPohon && (!(ringan || HEMAT_3D.nilai) || setinggiMata(modeRef.current)) && zoom >= ZOOM_POHON && perlu(laluPohon)) {
        laluPohon = catat();
        kerjaPohon = cariPohon(map, geo.SEMUA_REL, geo.PERON, pohon, () => m.aturPohon([...pohon.values()]));
      }
      const batas = performance.now() + 2;
      while ((kerjaPalang || kerjaPohon) && performance.now() < batas) {
        if (kerjaPalang?.next().done) kerjaPalang = null;
        if (kerjaPohon?.next().done) kerjaPohon = null;
      }
    }
  };

  const lapor = (s: StatusJalan) => {
    const kabar = [s.naik, s.pintu].map((x) => x && `${x.no}:${x.urut}`).join("|") + s.kursi;
    if (kabar === kabarJalan) return;
    kabarJalan = kabar;
    onJalan(s);
  };
  const jarakDari = (j: { lng: number; lat: number }, k: { lng: number; lat: number }) =>
    Math.hypot((k.lng - j.lng) * Math.cos((j.lat * Math.PI) / 180), k.lat - j.lat) * 111_320;
  const siapkanMata = (map: MaplibreMap, t: number, gaya: () => KunciGaya[], pandangan: () => Pandangan | null, arahPetak: number) => {
    if (masukMata && t - cekTipe < JEDA_CEK_TIPE) return 1;
    cekTipe = t;
    const maju = modelPeta.get(map)!.siapkanNyata([...new Set(gaya())]);
    if (masukMata) return 1;
    const [jeda, lama] = TUNGGU_PETAK;
    const mata = maju < 1 ? null : pandangan();
    if (!mata) {
      tungguSejak = putarSejak = t;
      putaran = 0;
    } else if (map.areTilesLoaded() && t - putarSejak > jeda) {
      if (putaran === arahPetak) masukMata = true;
      else {
        mataRef.current?.arahkan({ ...mata, arah: mata.arah + (++putaran * 2 * Math.PI) / arahPetak });
        putarSejak = t;
      }
    }
    masukMata ||= t - tungguSejak > lama;
    return masukMata ? 1 : 0.9 + 0.09 * maju;
  };
  const siapkanJalan = (map: MaplibreMap, j: Pejalan, t: number) =>
    siapkanMata(
      map,
      t,
      () => d.RUTE.filter((x) => d.stasiunRute(x.id).some((s) => jarakDari(j, s) < 700)).map((x) => d.gayaRute(x.id)),
      () => duniaRef.current && kameraJalan(j, 0, duniaRef.current, tenang),
      ARAH_PETAK,
    );
  const pandanganMasinis = (k: Aktif) => {
    const g = poseKereta([k], SKALA_ASLI, d, JEJAK_MASINIS)[0].gerbong[0];
    return kameraMasinis(g, modul3d!.mataMasinis(g.gaya));
  };
  const siapkanMasinis = (map: MaplibreMap, k: Aktif, t: number) =>
    siapkanMata(
      map,
      t,
      () => [d.gayaRute(k.rute)],
      () => mataRef.current && pandanganMasinis(k),
      0,
    );
  const kemudikan = (map: MaplibreMap, k: Aktif) => {
    const mata = pandanganMasinis(k);
    mataRef.current ??= mataOrang(map);
    mataRef.current.arahkan(mata);
    modelPeta.get(map)!.aturPemain({
      lng: mata.lng,
      lat: mata.lat,
      z: 0,
      hadap: mata.arah,
      tampak: false,
      laju: 0,
      berputar: false,
      toleh: 0,
      angguk: 0,
      duduk: 0,
      kursi: 0,
      kereta: { no: k.no, urut: 0, kursi: modul3d!.KURSI_MASINIS },
    });
  };
  const jalankan = (map: MaplibreMap, j: Pejalan, t: number, sekarang: number) => {
    const dt = Math.min(0.08, (t - laluJalan) / 1000);
    laluJalan = t;
    const m3 = modul3d!;
    const model = modelPeta.get(map)!;
    const aktif = keretaAktif(tripDekat, d.stasiunRute, sekarang, d.relRute).filter((k) => k.no === j.naik?.no || jarakDari(j, k) < JANGKAU_KERETA);
    if (j.naik && !aktif.some((k) => k.no === j.naik!.no)) {
      const trip = d.TRIPS.find((x) => x.no === j.naik!.no);
      const k = trip && posisi(trip, d.stasiunRute(trip.rute), sekarang, d.relRute(trip.rute));
      if (k) aktif.push(k);
    }
    const w: Dunia = {
      peron: geoWilayah(d).PERON,
      kereta: poseKereta(aktif, SKALA_ASLI, d, panjangRangkaian(1) + 60),
      denah: (p) => m3.denahGerbong(p.gaya, p.jenis),
      penumpang: model.penumpangDi,
      warga: model.wargaPeron,
    };
    duniaRef.current = w;
    const status = majukan(j, dt, w);
    mataRef.current ??= mataOrang(map);
    mataRef.current.arahkan(kameraJalan(j, dt, w, tenang));
    model.aturPemain(pemainDari(j, w));
    if (gelapJalanRef.current) setel(gelapJalanRef.current, "opacity", j.gelap.toFixed(2));
    lapor(status);
  };
  const lepasMata = (map: MaplibreMap) => {
    masukMata = false;
    modelPeta.get(map)?.aturPemain(null);
  };
  const berhentiJalan = (map: MaplibreMap) => {
    lapor(DIAM);
    if (!duniaRef.current) return;
    duniaRef.current = null;
    lepasMata(map);
  };

  const loop = (t: number) => {
    id = requestAnimationFrame(loop);
    const map = ref.current?.getMap();
    if (!map) return;
    const berhenti = berhentiRef.current || (tersembunyiRef.current && sempit.matches);
    if (berhenti) {
      map.repaint = false;
      return;
    }
    if (!kanvas) {
      peta = map;
      kanvas = kanvasKereta(map, d, () => tigaRef.current);
      map.on("render", gambar2d);
    }
    const tiga = tigaRef.current;
    modelPeta.get(map)?.aturTampil(tiga);
    if (tiga) rawat3d(map, t);
    const sekarang = menitDari(waktu());
    const pilih = pilihRef.current;
    if (tripPilih?.no !== pilih?.no) tripPilih = pilih ? d.TRIPS.find((x) => x.no === pilih.no) : undefined;
    const trip = tripPilih;
    const k = trip ? posisi(trip, d.stasiunRute(trip.rute), sekarang, d.relRute(trip.rute)) : null;
    const jalan = modeRef.current === "jalan" ? jalanRef.current : null;
    const masinis = modeRef.current === "masinis" ? k : null;
    if (masinis?.no !== noMasinis) {
      if (noMasinis) {
        lepasMata(map);
        mataRef.current?.lurus();
      }
      noMasinis = masinis?.no;
    }
    const maju = siap3d.has(map)
      ? jalan
        ? siapkanJalan(map, jalan, t)
        : masinis
          ? siapkanMasinis(map, masinis, t)
          : 1
      : gagal3d
        ? -1
        : modul3d
          ? Math.floor(20 * (0.1 + 0.9 * (modelPeta.get(map)?.progres() ?? 0)) + 1e-6) / 20
          : 0;
    if (maju !== majuLalu) onMaju3d((majuLalu = maju));
    if (tiga && maju < 1) {
      if (jalan && siap3d.has(map) && !duniaRef.current) jalankan(map, jalan, t, sekarang);
      if (masinis && siap3d.has(map)) kemudikan(map, masinis);
      return;
    }
    const zoom = map.getZoom();
    const zum = map.isZooming();
    const dekat = zoom >= ZOOM_3D;
    const model3d = pakai3d(map);
    jagaMutu(map, t, model3d || ikut.current || map.isMoving(), Boolean(jalan ?? masinis));
    aturRasio(map, tiga);
    map.repaint = modeRef.current !== null || Boolean(ikut.current && k && !k.berhenti);
    const kompas = kompasRef.current;
    if (kompas) {
      const arah = map.getBearing();
      setel(kompas, "display", Math.abs(arah) > 0.5 && !modeRef.current ? "" : "none");
      const jarum = kompas.firstElementChild as HTMLElement | null;
      if (jarum) setel(jarum, "transform", `rotate(${-Math.round(arah)}deg)`);
    }
    if (masinis) kemudikan(map, masinis);
    if (jalan) jalankan(map, jalan, t, sekarang);
    else berhentiJalan(map);
    if (modeRef.current !== "sinema") mulaiSinema = 0;
    else if (k) {
      const ekor = titikSepanjang(jejak(k, d.stasiunRute(k.rute), d.relRute(k.rute), 80), 40);
      const arah = (Math.atan2((k.lng - ekor[0]) * Math.cos((k.lat * Math.PI) / 180), k.lat - ekor[1]) * 180) / Math.PI;
      if (!mulaiSinema) {
        mulaiSinema = t;
        arahSinema = arah;
      }
      arahSinema = (arahSinema + (((arah - arahSinema + 540) % 360) - 180) * 0.04) % 360;
      const detik = (t - mulaiSinema) / 1000;
      const a = ADEGAN[Math.floor(detik / DETIK_ADEGAN) % ADEGAN.length];
      const s = tenang ? 0 : detik % DETIK_ADEGAN;
      map.jumpTo({ center: [k.lng, k.lat], bearing: arahSinema + a.arah + a.putar * s, pitch: a.pitch, zoom: a.zoom + a.dekati * s });
    }
    if (ikut.current !== porosTengah) {
      porosTengah = ikut.current;
      const opsi = porosTengah ? ({ around: "center" } as const) : undefined;
      map.scrollZoom.disable();
      map.scrollZoom.enable(opsi);
      map.touchZoomRotate.enable(opsi);
    }
    const kartu = kartuRef.current;
    let petaDigambar = map.isMoving();
    if (k) {
      if (ikut.current && !modeRef.current && (map.scrollZoom.isActive() || map.touchZoomRotate.isActive() || !map.isMoving())) {
        const c = map.getCenter();
        const geser = (Math.hypot((k.lng - c.lng) * Math.cos((c.lat * Math.PI) / 180), k.lat - c.lat) * 111_320) / mpp(zoom, c.lat);
        const a = geser > 2 ? Math.min(1, 0.2 * lajuJam()) : 1;
        if (geser > GESER_MIN_PX) {
          map.jumpTo({ center: [c.lng + (k.lng - c.lng) * a, c.lat + (k.lat - c.lat) * a] });
          petaDigambar = true;
        }
      }
      if (kartu) {
        const { x, y } = map.project([k.lng, k.lat]);
        const n = ikut.current ? 0 : 1;
        setel(kartu, "transform", `translate3d(${x.toFixed(n)}px, ${y.toFixed(n)}px, 0)`);
      }
    }
    if (kartu) setel(kartu, "display", k && dekat ? "" : "none");

    const paksa = versi !== versiJam() || calonSistem !== sistemRef.current || calonJalur !== jalurRef.current || k?.no !== adaRute;
    if (!paksa && t - terakhir < (k && dekat ? 0 : jedaKereta(zoom, map.getCenter().lat))) {
      if (zum && !model3d) kanvas.atur(aktif2d, pilih?.no);
      return;
    }
    terakhir = t;
    versi = versiJam();
    if (Math.abs(sekarang - calonMenit) > 0.5 || calonSistem !== sistemRef.current || calonJalur !== jalurRef.current) {
      calonMenit = sekarang;
      calonSistem = sistemRef.current;
      calonJalur = jalurRef.current;
      calon = d.TRIPS.filter(
        (x) => (calonSistem === "semua" || d.grupRute(x.rute) === calonSistem) && (!calonJalur || calonJalur.includes(x.rute)) && mungkinBerjalan(x, sekarang),
      );
    }
    const penuh = paksa || !dekat || lajuJam() > 1 || t - terakhirPenuh >= 250;
    if (penuh) terakhirPenuh = t;
    const aktif = keretaAktif(penuh ? calon : tripDekat, d.stasiunRute, sekarang, d.relRute);
    if (k ? k.no !== adaRute || (!zum && t - terakhirRute > (lajuJam() === 1 ? 1000 : 250)) : adaRute) {
      terakhirRute = t;
      adaRute = k?.no;
      (map.getSource("rute-pilihan") as GeoJSONSource | undefined)?.setData(k ? ruteDipilih(k, d) : KOSONG);
    }

    const model = modelPeta.get(map);
    const mini = miniRef.current;
    const diMata = jalan ?? masinis;
    if (mini && diMata) setel(mini, "display", "none");
    else if (mini && penuh && !sempit.matches && t - terakhirMini >= 500) {
      terakhirMini = t;
      const tampil = zoom >= 12.5;
      setel(mini, "display", tampil ? "block" : "none");
      if (tampil) {
        const { keMini } = geoWilayah(d);
        const w = map.getCanvas().width / map.getPixelRatio();
        const h = map.getCanvas().height / map.getPixelRatio();
        const atas = map.getPitch() > 20 ? h * 0.25 : 0;
        const sudut = [
          [0, atas],
          [w, atas],
          [w, h],
          [0, h],
        ].map(([x, y]) => {
          const ll = map.unproject([x, y]);
          return keMini([ll.lng, ll.lat])
            .map((n) => n.toFixed(1))
            .join(",");
        });
        miniPandangRef.current?.setAttribute("points", sudut.join(" "));
        miniKeretaRef.current?.setAttribute(
          "d",
          aktif
            .map(
              (x) =>
                `M${keMini([x.lng, x.lat])
                  .map((n) => n.toFixed(1))
                  .join(" ")}h0`,
            )
            .join(""),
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

    if (diMata && penuh) {
      terlihat3d = aktif.filter((x) => jarakDari(diMata, x) < JANGKAU_LIHAT);
      const nomor = new Set(terlihat3d.map((x) => x.no));
      tripDekat = calon.filter((x) => nomor.has(x.no));
    } else if (dekat && penuh) {
      const b = map.getBounds();
      const m = panjangRangkaian(skalaZoom(zoom).panjang) / 111_320;
      const nomor = new Set(
        aktif.filter((x) => x.lng > b.getWest() - m && x.lng < b.getEast() + m && x.lat > b.getSouth() - m && x.lat < b.getNorth() + m).map((x) => x.no),
      );
      tripDekat = calon.filter((x) => nomor.has(x.no));
      terlihat3d = aktif.filter((x) => nomor.has(x.no));
    } else if (dekat) terlihat3d = aktif;

    if (model3d && model) {
      kanvas.kosongkan();
      if (terlihat3d.length) adaKereta = t;
      if (t - adaKereta < 4000 || zoom !== zoomModel) {
        const skala = skalaZoom(zoom);
        model.atur(badanKereta(terlihat3d, skala, d), skala);
        zoomModel = zoom;
      }
      labelKereta(map, diMata ? [] : terlihat3d.map((x) => ({ k: x, ...map.project([x.lng, x.lat]) })), 30);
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
    const rasio = rasio2d ?? mutuPeta?.rasio;
    if (rasio) peta?.setPixelRatio(rasio);
    kanvas?.buang();
  };
}
