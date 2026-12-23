import type { Perlintasan, Pohon, lapisanKereta3d } from "@/lib/model3d";
import { KOSONG, ZOOM_3D, mpp, LABEL_LAIN, ZOOM_IKON_HILANG } from "./konstanta";
import { ruteDipilih, geoWilayah } from "./geo";
import { jedaUpdate, titikKereta, badanKereta } from "./kereta2d";
import { type Lapis, cariPerlintasan, cariPohon } from "./pindai";
import type { Pilihan } from "@/components/Peta";
import { LngLat, type GeoJSONSource, type Map as MaplibreMap } from "maplibre-gl";
import type { MapRef } from "react-map-gl/maplibre";
import type { RefObject } from "react";
import type { Data, GrupSistem } from "@/lib/data";
import { waktu } from "@/lib/jam";
import { jejak, kedepan, keretaAktif, menitDari, mungkinBerjalan, posisi, type Aktif, type Trip } from "@/lib/posisi";
import { gerbong3d, panjangRangkaian, skalaZoom, titikSepanjang } from "@/lib/gerbong";
import { ZOOM_POHON } from "@/lib/langit";

// Model dipasang jauh sebelum ZOOM_3D supaya geometri dan shader sudah siap saat kamera sampai di kereta.
const ZOOM_MUAT_MODEL = 12.5;
let modul3d: typeof import("@/lib/model3d") | null = null;
let memuat3d = false;
function muat3d() {
  if (memuat3d) return;
  memuat3d = true;
  import("@/lib/model3d").then(
    (m) => (modul3d = m),
    () => setTimeout(() => (memuat3d = false), 5000),
  );
}
const ID_MODEL = "kereta-model";
const DI_ATAS_MODEL = new Set(["kereta-ikon", "kereta-label", "stasiun-titik", "stasiun-nama"]);
const modelPeta = new WeakMap<MaplibreMap, ReturnType<typeof lapisanKereta3d>>();
const JARAK_BADGE = 80;
const gayaLalu = new WeakMap<HTMLElement, Record<string, string>>();
// Tulis gaya hanya bila nilainya berubah: menulis ulang var CSS tiap frame memaksa hitung ulang gaya + gambar ulang masker layar penuh.
const setel = (el: HTMLElement, k: string, v: string) => {
  let m = gayaLalu.get(el);
  if (!m) gayaLalu.set(el, (m = {}));
  if (m[k] === v) return;
  m[k] = v;
  el.style.setProperty(k, v);
};

export type RefPeta = {
  ref: RefObject<MapRef | null>;
  sistemRef: RefObject<GrupSistem>;
  jalurRef: RefObject<string[] | null>;
  pilihRef: RefObject<Pilihan | null>;
  gelapRef: RefObject<boolean>;
  kabinRef: RefObject<boolean>;
  ikut: RefObject<boolean>;
  terlihatRef: RefObject<Aktif[]>;
  lapisRef: RefObject<Lapis>;
  efekRef: RefObject<HTMLDivElement | null>;
  labelRef: RefObject<HTMLDivElement | null>;
  kompasRef: RefObject<HTMLButtonElement | null>;
  miniRef: RefObject<HTMLDivElement | null>;
  miniPandangRef: RefObject<SVGPolygonElement | null>;
  miniKeretaRef: RefObject<SVGPathElement | null>;
  miniPilihRef: RefObject<SVGCircleElement | null>;
};

// Loop per frame di luar React: kamera, efek, ikon/model kereta, dan peta mini. Mengembalikan fungsi berhenti.
export function mulaiAnimasi(d: Data, r: RefPeta) {
  const { ref, sistemRef, jalurRef, pilihRef, gelapRef, kabinRef, ikut, terlihatRef, lapisRef, efekRef, labelRef, kompasRef, miniRef, miniPandangRef, miniKeretaRef, miniPilihRef } = r;
  let id = 0;
  let adaKereta = -Infinity;
  let zoomModel = NaN;
  let terakhir = 0;
  let kosong3d = false;
  let terakhirRute = 0;
  let adaRute = false;
  let peronUntuk: unknown = null;
  let cekUrutan = 0;
  let terakhirMini = 0;
  let adaIkon = true;
  let terakhirIkon = 0;
  let porosTengah: boolean | undefined; // undefined: disamakan di frame pertama
  // three.js diunduh sesudah peta awal tampil, bukan di tengah gerakan zoom pertama.
  const pramuat = setTimeout(muat3d, 2000);
  const palang: Perlintasan[] = [];
  const pohon = new globalThis.Map<number, Pohon>();
  let kerjaPalang: Generator | null = null;
  let kerjaPohon: Generator | null = null;
  let laluPalang = { lng: 0, lat: 0, t: -Infinity };
  let laluPohon = { lng: 0, lat: 0, t: -Infinity };
  let calon: Trip[] = [];
  let calonMenit = -Infinity;
  let calonSistem: GrupSistem | null = null;
  let calonJalur: string[] | null = null;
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
      setel(span, "display", v ? "block" : "none");
      if (!v) return;
      setel(span, "transform", `translate(${Math.round(v.p.x)}px, ${Math.round(v.p.y - 30)}px) translate(-50%, -100%)`);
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
    const zum = map.isZooming();
    const dekat = zoom >= ZOOM_3D;
    const trip = pilih ? d.TRIPS.find((x) => x.no === pilih.no) : undefined;
    const k = trip ? posisi(trip, d.stasiunRute(trip.rute), sekarang, d.relRute(trip.rute)) : null;
    if (efek) {
      setel(efek, "--dekat", dekat ? "1" : "0");
      setel(efek, "--angin", k && !k.berhenti ? "1" : "0");
    }
    const kompas = kompasRef.current;
    if (kompas) {
      const arah = map.getBearing();
      setel(kompas, "display", Math.abs(arah) > 0.5 && !kabinRef.current ? "" : "none");
      const jarum = kompas.firstElementChild as HTMLElement | null;
      if (jarum) setel(jarum, "transform", `rotate(${-Math.round(arah)}deg)`);
    }
    if (kabinRef.current && k) {
      const depan = kedepan(k, d.stasiunRute(k.rute), d.relRute(k.rute));
      const dari = titikSepanjang(depan, 3);
      const ke = titikSepanjang(depan, 90);
      map.jumpTo(map.calculateCameraOptionsFromTo(new LngLat(dari[0], dari[1]), 4.2, new LngLat(ke[0], ke[1]), 0));
    }
    // Saat mengikuti kereta, zoom roda/cubit berporos di tengah: kalau di kursor, tiap frame tergeser lalu ditarik balik (bergetar).
    if (ikut.current !== porosTengah) {
      porosTengah = ikut.current;
      const opsi = porosTengah ? ({ around: "center" } as const) : undefined;
      map.scrollZoom.disable();
      map.scrollZoom.enable(opsi);
      map.touchZoomRotate.enable(opsi);
    }
    if (efek && k) {
      const jalan = jejak(k, d.stasiunRute(k.rute), d.relRute(k.rute), 300);
      // jumpTo memutus animasi kamera (tombol +/-, klik dua kali, kompas), jadi tunggu animasinya selesai; gestur tidak terputus.
      if (ikut.current && !kabinRef.current && (map.scrollZoom.isActive() || map.touchZoomRotate.isActive() || !map.isMoving()))
        map.jumpTo({ center: [k.lng, k.lat] });
      const pusat = map.project([k.lng, k.lat]);
      const ekor = map.project(jalan[jalan.length - 1]);
      const tajam = (panjangRangkaian(skalaZoom(zoom).panjang) / mpp(zoom, k.lat) / 2) * 1.5 + 40;
      const x = Math.round(pusat.x);
      const y = Math.round(pusat.y);
      // Dibulatkan per 32 px: tiap perubahan menggambar ulang masker selayar penuh.
      setel(efek, "--r", `${Math.ceil(tajam / 32) * 32}px`);
      setel(efek, "--x", `${x}px`);
      setel(efek, "--y", `${y}px`);
      setel(efek, "--arah", `${Math.round((Math.atan2(pusat.y - ekor.y, pusat.x - ekor.x) * 180) / Math.PI)}deg`);
      setel(efek, "--hx", `${x}px`);
      setel(efek, "--hy", `${y - JARAK_BADGE}px`);
    }
    if (t - terakhir < jedaUpdate(zoom)) return;
    terakhir = t;
    const sumber = (nama: string) => map.getSource(nama) as GeoJSONSource | undefined;
    // Saring perjalanan yang mungkin jalan cukup tiap ½ menit jadwal (jendelanya ±2 menit), bukan tiap frame.
    if (Math.abs(sekarang - calonMenit) > 0.5 || calonSistem !== sistemRef.current || calonJalur !== jalurRef.current) {
      calonMenit = sekarang;
      calonSistem = sistemRef.current;
      calonJalur = jalurRef.current;
      calon = d.TRIPS.filter((x) => (calonSistem === "semua" || d.grupRute(x.rute) === calonSistem) && (!calonJalur || calonJalur.includes(x.rute)) && mungkinBerjalan(x, sekarang));
    }
    const aktif = keretaAktif(calon, d.stasiunRute, sekarang, d.relRute);
    if (zoom < ZOOM_IKON_HILANG) {
      // Ikon 2D cukup 10×/detik; setData tiap frame menjelang 3D memicu re-tiling terus-menerus.
      if (!adaIkon || t - terakhirIkon >= 100) {
        terakhirIkon = t;
        const ikon = titikKereta(aktif, zoom, d);
        sumber("kereta")?.setData(ikon.titik);
        sumber("kereta-ekor")?.setData(ikon.ekor);
        adaIkon = true;
      }
    } else if (adaIkon) {
      sumber("kereta")?.setData(KOSONG);
      sumber("kereta-ekor")?.setData(KOSONG);
      adaIkon = false;
    }
    if (k ? !zum && t - terakhirRute > 250 : adaRute) {
      terakhirRute = t;
      adaRute = Boolean(k);
      sumber("rute-pilihan")?.setData(k ? ruteDipilih(k, d) : KOSONG);
    }
    let model = modelPeta.get(map);
    if (!model && zoom >= ZOOM_MUAT_MODEL) muat3d();
    if (!model && modul3d && zoom >= ZOOM_MUAT_MODEL && map.getLayer("rute-garis")) {
      if (map.getLayer(ID_MODEL)) map.removeLayer(ID_MODEL);
      model = modul3d.lapisanKereta3d(ID_MODEL, gelapRef.current);
      modelPeta.set(map, model);
      // Satu rangkaian contoh per rute → semua tipe gerbong dibangun dicicil sebelum dibutuhkan.
      const contoh = d.RUTE.map((x) => ({ tujuan: "", rute: x.id, gaya: d.gayaRute(x.id), pintu: 0, gas: 0, laju: 0, jejak: [[0, 0], [0.01, 0]] as [number, number][] }));
      model.siapkan(gerbong3d(contoh, (x) => d.warnaRute(x.rute ?? "")));
    }
    if (model && !map.getLayer(ID_MODEL) && map.getLayer("rute-garis"))
      map.addLayer(model.layer, map.getLayer("stasiun-titik") ? "stasiun-titik" : undefined);
    model?.aturTema(gelapRef.current);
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
    if (model && !zum) {
      const m = model;
      const c = map.getCenter();
      const kx = Math.cos((c.lat * Math.PI) / 180);
      const pindah = (x: { lng: number; lat: number }) => Math.hypot((c.lng - x.lng) * kx, c.lat - x.lat) * 111_320;
      const geo = geoWilayah(d);
      if (!kerjaPalang && zoom >= 16 && (pindah(laluPalang) > 250 || t - laluPalang.t > 8000)) {
        laluPalang = { lng: c.lng, lat: c.lat, t };
        kerjaPalang = cariPerlintasan(map, geo.REL_DATAR, geo.PERON, lapisRef.current, palang, () => m.aturPalang(palang));
      }
      if (!kerjaPohon && zoom >= ZOOM_POHON && (pindah(laluPohon) > 250 || t - laluPohon.t > 6000)) {
        laluPohon = { lng: c.lng, lat: c.lat, t };
        kerjaPohon = cariPohon(map, geo.SEMUA_REL, geo.PERON, pohon, () => m.aturPohon([...pohon.values()]));
      }
      // Cicil pencarian ±2 ms per frame.
      const batas = performance.now() + 2;
      while ((kerjaPalang || kerjaPohon) && performance.now() < batas) {
        if (kerjaPalang?.next().done) kerjaPalang = null;
        if (kerjaPohon?.next().done) kerjaPohon = null;
      }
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
      // Pemilihan kereta 3D lewat jarak (lihat onClick), bukan GeoJSON poligon yang di-setData tiap saat.
      terlihatRef.current = terlihat;
      // Tanpa kereta di layar model tidak digambar ulang (GPU diam); jeda 4 dtk untuk palang terbuka dan asap hilang.
      if (terlihat.length) adaKereta = t;
      if (model && (t - adaKereta < 4000 || zoom !== zoomModel)) {
        model.atur(badanKereta(terlihat, skala, d), skala);
        zoomModel = zoom;
      }
      labelKereta(map, terlihat, pilih?.no);
      kosong3d = false;
    } else {
      if (!kosong3d) {
        terlihatRef.current = [];
        model?.atur([], skalaZoom(zoom));
        labelKereta(map, []);
      }
      kosong3d = true;
      zoomModel = NaN;
    }
  };
  id = requestAnimationFrame(loop);
  return () => {
    clearTimeout(pramuat);
    cancelAnimationFrame(id);
  };
}
