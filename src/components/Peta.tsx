"use client";
import { tx, useBahasa } from "@/lib/bahasa";
import { LEBAR_KORIDOR_KM, ZOOM_IKON_STASIUN, ZOOM_CCTV, KOSONG, ZOOM_3D, LABEL_LAIN, PALET } from "@/lib/peta/konstanta";
import { geoWilayah } from "@/lib/peta/geo";
import { ikonWarna, buatIkon } from "@/lib/peta/kereta2d";
import { mulaiAnimasi } from "@/lib/peta/animasi";
import { useKeretaPilihan } from "@/components/kontrol/keretaPilihan";
import KartuKereta from "@/components/kontrol/KartuKereta";
import JalurAtas from "@/components/kontrol/JalurAtas";
import TombolPeta from "@/components/kontrol/TombolPeta";
import Legenda from "@/components/kontrol/Legenda";
import PanelWaktu from "@/components/kontrol/PanelWaktu";
import PetaMini from "@/components/kontrol/PetaMini";
import LapisanPeta from "@/components/kontrol/LapisanPeta";
import PenandaPeta from "@/components/kontrol/PenandaPeta";
import { setWorkerUrl, type ExpressionSpecification, type FilterSpecification, type Map as MaplibreMap } from "maplibre-gl";
import Map, { type MapRef } from "react-map-gl/maplibre";
import { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useData } from "@/lib/konteks";
import type { GrupSistem } from "@/lib/data";
import { koridor } from "@/lib/koridor";
import { kirimGalat } from "@/lib/galat";
import { jamDigeser, langgananJam, versiJam, waktu } from "@/lib/jam";
import { jejak, menitDari, menitTrip, posisi, type Aktif, type Stasiun } from "@/lib/posisi";
import { panjangRangkaian, skalaZoom } from "@/lib/gerbong";
import { faktorSenja, faktorSiang, langitPada, cahayaPada } from "@/lib/langit";
import "maplibre-gl/dist/maplibre-gl.css";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
const RASIO_PIKSEL = typeof window === "undefined" ? 1 : Math.min(window.devicePixelRatio, 1.5);
const RADIUS_JALAN = 500;

export type Pilihan = { no: string; rute: string; tujuan: string };

type Props = {
  gelap: boolean;
  fokus: { lat: number; lng: number; kereta?: boolean } | null;
  pilihan: Pilihan | null;
  onPilih: (no: string) => void;
  onPilihStasiun: (kode: string) => void;
  onPilihKamera: (id: string) => void;
  sistem: GrupSistem;
  stasiun: string | null;
  tertutup: boolean; // HP: panel bawah sedang setengah atau penuh
};

export default memo(function Peta({ gelap, fokus, pilihan, onPilih, onPilihStasiun, onPilihKamera, sistem, stasiun, tertutup }: Props) {
  const bahasa = useBahasa(); // Peta di-memo, jadi berlangganan sendiri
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
        { type: "Feature" as const, properties: { label: tx("±{0} mnt jalan kaki", { 0: Math.round(RADIUS_JALAN / 80) }) }, geometry: { type: "Point" as const, coordinates: cincin[16] } },
      ],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- label diterjemahkan lewat tx()
  }, [stasiunPilih, bahasa]);
  const siang = faktorSiang(kini);
  const menitLangit = Math.floor(kini);
  // ketebalan garis rute = padatnya keberangkatan satu jam terakhir
  const lebarFrek = useMemo((): ExpressionSpecification | number => {
    const berangkatJamIni: Record<string, number> = {};
    for (const t of d.TRIPS) if ((menitLangit - (menitTrip(t)[0] % 1440) + 1440) % 1440 < 60) berangkatJamIni[t.rute] = (berangkatJamIni[t.rute] ?? 0) + 1;
    const terpadat = Math.max(1, ...Object.values(berangkatJamIni));
    return JALUR.length
      ? ([
          "match",
          ["get", "rute"],
          ...JALUR.flatMap(({ rute }) => [rute.id, 3 + (3.5 * (berangkatJamIni[rute.id] ?? 0)) / terpadat]),
          3,
        ] as unknown as ExpressionSpecification)
      : 4.5;
  }, [d, JALUR, menitLangit]);
  const labelRef = useRef<HTMLDivElement>(null);
  const kompasRef = useRef<HTMLButtonElement>(null);
  const miniRef = useRef<HTMLDivElement>(null);
  const miniPandangRef = useRef<SVGPolygonElement>(null);
  const miniKeretaRef = useRef<SVGPathElement>(null);
  const miniPilihRef = useRef<SVGCircleElement>(null);
  const langit = useMemo(() => langitPada(menitLangit, gelap), [menitLangit, gelap]);
  const cahaya = useMemo(() => cahayaPada(menitLangit), [menitLangit]);
  const senja = faktorSenja(kini);
  const ref = useRef<MapRef>(null);
  const sistemRef = useRef(sistem);
  sistemRef.current = sistem;
  const pilihRef = useRef(pilihan);
  pilihRef.current = pilihan;
  const gelapRef = useRef(gelap);
  gelapRef.current = gelap;
  const efekRef = useRef<HTMLDivElement>(null);
  const terlihatRef = useRef<Aktif[]>([]);
  const lapisRef = useRef<{ jalan: string[]; rel: string[] }>({ jalan: [], rel: [] });
  const pal = gelap ? PALET.gelap : PALET.terang;
  const [tiga, setTiga] = useState(false);
  const [ikonSiap, setIkonSiap] = useState(false);
  const [gagal, setGagal] = useState(false);
  const [zoomDekat, setZoomDekat] = useState(false);
  const [kameraTampak, setKameraTampak] = useState(false);
  const [terlihat, setTerlihat] = useState<Stasiun[]>([]);
  const stasiunDiLayar = (map: MaplibreMap) => {
    const b = map.getBounds();
    return SEMUA_STASIUN.filter((s) => b.contains([s.lng, s.lat]));
  };
  const [kursor, setKursor] = useState("");
  const [saya, setSaya] = useState<{ lng: number; lat: number } | null>(null);
  // jalur yang dipilih dari legenda; diabaikan bila kereta terpilih ada di jalur lain
  const [jalur, setJalur] = useState<string | null>(null);
  const dipilih = d.legenda.find((l) => l.kunci === jalur)?.rute;
  const jalurRute = dipilih && (!pilihan || dipilih.includes(pilihan.rute)) ? dipilih : null;
  const jalurRef = useRef(jalurRute);
  jalurRef.current = jalurRute;
  const [pesanLokasi, setPesanLokasi] = useState("");
  const [terbang, setTerbang] = useState(false);
  const menunggu = useRef(false);
  const ikut = useRef(false);
  const ikutSesudah = useRef(false); // ikuti kereta setelah penerbangan selesai
  const fokusDituju = useRef<Props["fokus"]>(null);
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
  const info = useKeretaPilihan(d, pilihan, fokus, kini);

  // HP: panel menutupi bagian bawah peta, jadi titik tengah kamera digeser ke bagian yang masih terlihat.
  // Harus di atas efek fokus, supaya terbang ke kereta memakai padding yang baru.
  useEffect(() => {
    const map = ref.current?.getMap();
    if (!map) return;
    const sempit = window.matchMedia("(max-width: 767px)").matches;
    const bawah = tertutup && sempit ? Math.max(0, map.getContainer().clientHeight - window.innerHeight / 2) : 0;
    map.setPadding({ top: 0, left: 0, right: 0, bottom: bawah });
  }, [tertutup, ikonSiap]);

  // ikonSiap: saat dibuka dari tautan, fokus sudah ada sebelum peta dibuat, jadi dijalankan lagi setelah peta siap.
  // fokusDituju: jadwal dimuat ulang (ganti hari) tidak menerbangkan kamera lagi.
  useEffect(() => {
    if (!fokus || !ref.current || fokusDituju.current === fokus) return;
    fokusDituju.current = fokus;
    const p = pilihRef.current;
    const trip = p ? d.TRIPS.find((x) => x.no === p.no) : undefined;
    const k = trip ? posisi(trip, d.stasiunRute(trip.rute), menitDari(waktu()), d.relRute(trip.rute)) : null;
    let arah: { pitch?: number; bearing?: number } = {};
    if (k && fokus.kereta) {
      const ekor = jejak(k, d.stasiunRute(k.rute), d.relRute(k.rute), 300).at(-1)!;
      const dE = (k.lng - ekor[0]) * Math.cos((k.lat * Math.PI) / 180);
      const dU = k.lat - ekor[1];
      const heading = (Math.atan2(dE, dU) * 180) / Math.PI;
      arah = { pitch: 55, bearing: (heading + 270) % 360 };
    }
    menunggu.current = true;
    ikutSesudah.current = Boolean(fokus.kereta);
    ikut.current = false;
    setTerbang(false);
    const tuju = fokus.kereta && k ? k : fokus; // kereta sudah bergerak sejak diklik
    ref.current.flyTo({ center: [tuju.lng, tuju.lat], zoom: 16.5, ...arah });
  }, [fokus, d, ikonSiap]);

  useEffect(
    () =>
      mulaiAnimasi(d, { ref, sistemRef, jalurRef, pilihRef, gelapRef, kabinRef, ikut, terlihatRef, lapisRef, efekRef, labelRef, kompasRef, miniRef, miniPandangRef, miniKeretaRef, miniPilihRef }),
    [d],
  );

  const toggle3d = () => {
    ikut.current = false;
    const nyala = !tiga;
    setTiga(nyala);
    ref.current?.easeTo({ pitch: nyala ? 60 : 0, bearing: nyala ? -20 : 0 });
  };

  const lokasiku = () => {
    if (!navigator.geolocation) {
      setPesanLokasi(tx("Perangkat ini tidak mendukung lokasi."));
      return;
    }
    setPesanLokasi("");
    navigator.geolocation.getCurrentPosition(
      ({ coords: { longitude: lng, latitude: lat } }) => {
        const [barat, selatan, timur, utara] = BATAS.maks;
        if (lng < barat || lng > timur || lat < selatan || lat > utara) {
          setPesanLokasi(tx("Lokasi Anda di luar wilayah peta ini."));
          return;
        }
        setSaya({ lng, lat });
        // kalau sedang mengikuti kereta, kamera tidak boleh ditarik balik dari lokasi pengguna
        menunggu.current = false;
        ikut.current = false;
        ref.current?.flyTo({ center: [lng, lat], zoom: 14 });
      },
      () => setPesanLokasi(tx("Lokasi tidak bisa dibaca. Izinkan akses lokasi di browser.")),
      { timeout: 10000 },
    );
  };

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
        light={cahaya}
        attributionControl={{ compact: true }}
        canvasContextAttributes={{ antialias: RASIO_PIKSEL < 1.5 }}
        pixelRatio={RASIO_PIKSEL}
        interactiveLayerIds={ikonSiap ? ["kereta-ikon", "stasiun-titik"] : ["stasiun-titik"]}
        cursor={kursor}
        onMouseEnter={() => setKursor("pointer")}
        onMouseLeave={() => setKursor("")}
        onMoveEnd={(e) => {
          if (menunggu.current) {
            menunggu.current = false;
            setTerbang(true);
            ikut.current = ikutSesudah.current && Boolean(pilihRef.current);
          }
          const v = e.viewState;
          const kini = performance.now();
          if (v.zoom >= ZOOM_IKON_STASIUN && kini - terlihatWaktu.current > 300) {
            terlihatWaktu.current = kini;
            const baru = stasiunDiLayar(e.target);
            setTerlihat((lama) => (lama.length === baru.length && lama.every((s, i) => s === baru[i]) ? lama : baru));
          }
        }}
        onZoomEnd={(e) => {
          setZoomDekat(e.viewState.zoom >= ZOOM_IKON_STASIUN);
          setKameraTampak(e.viewState.zoom >= ZOOM_CCTV);
        }}
        onDragStart={() => {
          ikut.current = false;
        }}
        onClick={(e) => {
          const f = e.features ?? [];
          let no = f.find((x) => x.layer.id !== "stasiun-titik")?.properties?.no;
          const kode = f.find((x) => x.layer.id === "stasiun-titik")?.properties?.kode;
          // Kereta 3D tidak lagi lewat query layer: ambil yang terdekat dari titik klik (dalam setengah panjang rangkaian).
          if (typeof no !== "string" && e.target.getZoom() >= ZOOM_3D) {
            const kx = Math.cos((e.lngLat.lat * Math.PI) / 180);
            const batas = panjangRangkaian(skalaZoom(e.target.getZoom()).panjang) / 2;
            let jarak = batas;
            for (const k of terlihatRef.current) {
              const j = Math.hypot((k.lng - e.lngLat.lng) * kx, k.lat - e.lngLat.lat) * 111_320;
              if (j < jarak) {
                jarak = j;
                no = k.no;
              }
            }
          }
          if (typeof no === "string") onPilih(no);
          else if (typeof kode === "string") onPilihStasiun(kode);
        }}
        style={{ width: "100%", height: "100%" }}
        mapStyle={pal.style}
        onError={(e) => {
          if (!ref.current?.getMap()?.isStyleLoaded()) kirimGalat(e.error);
          if (!ref.current?.getMap()?.isStyleLoaded()) setTimeout(() => setGagal(true));
        }}
        onLoad={(e) => {
          const map = e.target;
          const dalam = [
            "any",
            ...JALUR.map((j) => ["within", { type: "Polygon", coordinates: [koridor(titikKoridor(j.rute.id), LEBAR_KORIDOR_KM)] }]),
          ];
          const siapkanStyle = () => {
            const lapis: { jalan: string[]; rel: string[] } = { jalan: [], rel: [] };
            for (const l of map.getStyle().layers) {
              // Rel peta dasar memudar (bukan disembunyikan) supaya masih bisa dikueri untuk cek rel layang.
              if (l.type === "line" && /railway/.test(l.id) && !/^landuse/.test(l.id))
                map.setPaintProperty(l.id, "line-opacity", ["interpolate", ["linear"], ["zoom"], 15, 1, 15.5, 0]);
              if (l.type === "line" && l["source-layer"] === "transportation") {
                if (/rail/.test(l.id)) {
                  if (!/hatching|dash/.test(l.id)) lapis.rel.push(l.id);
                } else if (!/casing|tunnel|bridge|path|ferry|pier|cable/.test(l.id)) lapis.jalan.push(l.id);
              }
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
            lapisRef.current = lapis;
          };
          siapkanStyle();
          map.on("style.load", siapkanStyle);
          setIkonSiap(true);
          setZoomDekat(e.target.getZoom() >= ZOOM_IKON_STASIUN);
          setKameraTampak(e.target.getZoom() >= ZOOM_CCTV);
          setTerlihat(stasiunDiLayar(e.target));
        }}
      >
        <LapisanPeta
          pal={pal}
          tiga={tiga}
          siang={siang}
          senja={senja}
          jangkauan={jangkauan}
          garisRute={GARIS_RUTE}
          titikStasiun={TITIK_STASIUN}
          rutePilih={pilihan?.rute}
          lebarFrek={lebarFrek}
          jalurRute={jalurRute}
          ikonSiap={ikonSiap}
        />
        <PenandaPeta berikut={info.stasiunBerikut} warna={info.warnaKepala} zoomDekat={zoomDekat} terlihat={terlihat} warnaStasiun={WARNA_STASIUN} onPilihStasiun={onPilihStasiun} kamera={kameraTampak ? d.CCTV.filter((k) => !k.stasiun) : []} onPilihKamera={onPilihKamera} saya={saya} />
      </Map>

      <div ref={labelRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: LABEL_LAIN }, (_, i) => (
          <span
            key={i}
            className="absolute left-0 top-0 whitespace-nowrap rounded-full bg-latar/95 px-2 py-0.5 text-[12px] font-medium text-teks shadow-md ring-1 ring-garis"
            style={{ display: "none" }}
          />
        ))}
      </div>

      {pilihan && !kabin && <KartuKereta efekRef={efekRef} pilihan={pilihan} terbang={terbang} info={info} />}
      {kabin && <JalurAtas info={info} />}
      {pesanLokasi && (
        <p role="alert" className="absolute left-3 top-3 max-w-[12rem] md:bottom-4 md:left-auto md:right-4 md:top-auto rounded-xl bg-latar px-3 py-2 text-[12px] text-teks shadow-md">
          {pesanLokasi}
        </p>
      )}
      {gagal && (
        <p role="alert" className="absolute bottom-4 left-4 right-4 rounded-xl bg-latar px-4 py-3 text-[14px] text-teks shadow-md">
          {tx("Peta dasar tidak bisa dimuat. Periksa koneksi internet, lalu muat ulang halaman.")}
        </p>
      )}
      {!ikonSiap && !gagal && <div className="absolute inset-0 animate-pulse bg-kartu" aria-hidden="true" />}
      {!gagal && <Legenda isi={d.legenda} pilih={jalur} onPilih={setJalur} />}
      <TombolPeta
        petaRef={ref}
        kompasRef={kompasRef}
        tiga={tiga}
        toggle3d={toggle3d}
        lokasiku={lokasiku}
        adaPilihan={Boolean(pilihan)}
        kabin={kabin}
        masukKabin={masukKabin}
        keluarKabin={keluarKabin}
        geserBuka={geserBuka}
        setGeserBuka={setGeserBuka}
        digeser={digeser}
      />
      {geserBuka && <PanelWaktu kini={kini} digeser={digeser} />}
      <PetaMini miniRef={miniRef} miniPandangRef={miniPandangRef} miniKeretaRef={miniKeretaRef} miniPilihRef={miniPilihRef} jalur={JALUR_MINI} warnaPilih={info.warnaKepala} />
    </div>
  );
});
