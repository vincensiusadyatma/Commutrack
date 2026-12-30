"use client";
import { tx, useBahasa } from "@/lib/bahasa";
import { ZOOM_IKON_STASIUN, ZOOM_CCTV, ZOOM_LABEL_DETAIL, KOSONG, ZOOM_LAPANG, LABEL_LAIN, PALET } from "@/lib/peta/konstanta";
import { gayaPeta, LAPIS_DIAM, LAPIS_JALAN } from "@/lib/peta/gaya";
import { geoWilayah, lahanStasiun } from "@/lib/peta/geo";
import { GPU_LEMAH, pilihMutu3d } from "@/lib/peta/mutu";
import { mulaiAnimasi, type ModeKamera, setinggiMata } from "@/lib/peta/animasi";
import { DIAM, type Dunia, pejalanDi, type Pejalan, type StatusJalan } from "@/lib/peta/jalan";
import { type mataOrang, zoomOrang } from "@/lib/peta/mataOrang";
import { useKeretaPilihan } from "@/components/kontrol/keretaPilihan";
import KartuKereta from "@/components/kontrol/KartuKereta";
import JalurAtas from "@/components/kontrol/JalurAtas";
import TombolPeta from "@/components/kontrol/TombolPeta";
import Legenda from "@/components/kontrol/Legenda";
import ModeJalan from "@/components/kontrol/ModeJalan";
import PanelWaktu from "@/components/kontrol/PanelWaktu";
import BadgeCuaca from "@/components/kontrol/BadgeCuaca";
import PeringatanBerat from "@/components/kontrol/PeringatanBerat";
import PetaMini from "@/components/kontrol/PetaMini";
import LayarBangun from "@/components/kontrol/LayarBangun";
import LapisanPeta from "@/components/kontrol/LapisanPeta";
import PenandaPeta from "@/components/kontrol/PenandaPeta";
import { LngLat, setWorkerUrl, type ExpressionSpecification, type Map as MaplibreMap, type Point } from "maplibre-gl";
import Map, { type MapRef } from "react-map-gl/maplibre";
import { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useData } from "@/lib/konteks";
import type { GrupSistem } from "@/lib/data";
import { kirimGalat } from "@/lib/galat";
import { jamDigeser, kembaliSekarang, langgananJam, setelWaktu, versiJam, waktu } from "@/lib/jam";
import { jejak, keberangkatan, menitDari, menitTrip, posisi, urutan, type Keberangkatan, type Stasiun, type Trip } from "@/lib/posisi";
import type { KunciGaya } from "@/lib/gerbong";
import { TINGGI_SEPARUH } from "@/components/panel/useLembar";
import { X } from "lucide-react";
import { arahCahaya, cahayaPada, faktorSenja, faktorSiang, langitPada } from "@/lib/langit";
import { useAkses } from "@/lib/akses";
import { cuacaPada, suasanaDari, useCuaca } from "@/lib/cuaca";
import { ambil, taruh } from "@/lib/simpan";
import "maplibre-gl/dist/maplibre-gl.css";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
const RASIO_PIKSEL = typeof window === "undefined" ? 1 : Math.min(window.devicePixelRatio, document.documentElement.hasAttribute("data-ringan") ? 1 : 1.5);
const RADIUS_JALAN = 500;
const MIRING = { pitch: 55, bearing: -20, duration: 1000 };
const SENTUH_STASIUN_PX = 16;
const RADIAN_PER_PX = 0.004;
const JANGKAU_LAHAN = [900, 3000];
const JEDA_TERLIHAT_MS = 300;

export type Pilihan = { no: string; rute: string; tujuan: string };

type Props = {
  gelap: boolean;
  fokus: { lat: number; lng: number; kereta?: boolean } | null;
  pilihan: Pilihan | null;
  onPilih: (no: string) => void;
  onPilihStasiun: (kode: string) => void;
  onPilihKamera: (id: string) => void;
  onModel: (gaya: KunciGaya) => void;
  onLepas: () => void;
  sistem: GrupSistem;
  stasiun: string | null;
  onSiap: () => void;
  tertutup: boolean;
  tersembunyi: boolean;
  berhenti: boolean;
};

export default memo(function Peta({
  gelap,
  fokus,
  pilihan,
  onPilih,
  onPilihStasiun,
  onPilihKamera,
  onModel,
  onLepas,
  sistem,
  stasiun,
  onSiap,
  tertutup,
  tersembunyi,
  berhenti,
}: Props) {
  const bahasa = useBahasa();
  const d = useData();
  const { JALUR, SEMUA_STASIUN } = d;
  const { GARIS_RUTE, RUTE_GRUP, GARIS_REL, KORIDOR, TITIK_STASIUN, BATAS, PERON, WARNA_STASIUN, JALUR_MINI } = geoWilayah(d);
  useSyncExternalStore(langgananJam, versiJam, versiJam);
  const [geserBuka, setGeserBuka] = useState(false);
  const digeser = jamDigeser();
  const [, setDetik] = useState(0);
  const [kameraTampak, setKameraTampak] = useState(false);
  const [mode, setMode] = useState<ModeKamera>(null);
  const [statusJalan, setStatusJalan] = useState<StatusJalan>(DIAM);
  const berjalan = mode === "jalan";
  const diMata = setinggiMata(mode);
  const [zoomJalan, setZoomJalan] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setDetik((x) => x + 1), pilihan || mode || geserBuka || digeser ? 1000 : kameraTampak ? 10_000 : 60_000);
    return () => clearInterval(id);
  }, [pilihan, mode, geserBuka, digeser, kameraTampak]);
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
        {
          type: "Feature" as const,
          properties: { label: tx("±{0} mnt jalan kaki", { 0: Math.round(RADIUS_JALAN / 80) }) },
          geometry: { type: "Point" as const, coordinates: cincin[16] },
        },
      ],
    };
  }, [stasiunPilih, bahasa]);
  const menitLangit = Math.floor(kini);
  const menitFrek = Math.floor(menitLangit / 10) * 10;
  const lebarFrek = useMemo((): ExpressionSpecification | number => {
    const jamIni = (id: string) => d.tripRute(id).filter((t) => (menitFrek - (menitTrip(t)[0] % 1440) + 1440) % 1440 < 60).length;
    const perRute = new globalThis.Map(JALUR.map(({ rute }) => [rute.id, jamIni(rute.id)]));
    const padat = RUTE_GRUP.map((semua) => semua.reduce((n, id) => n + (perRute.get(id) ?? 0), 0));
    const terpadat = Math.max(1, ...padat);
    return padat.length
      ? (["match", ["get", "grup"], ...padat.flatMap((n, i) => [i, 3 + (3.5 * n) / terpadat]), 3] as unknown as ExpressionSpecification)
      : 4.5;
  }, [d, JALUR, RUTE_GRUP, menitFrek]);
  const labelRef = useRef<HTMLDivElement>(null);
  const kompasRef = useRef<HTMLButtonElement>(null);
  const miniRef = useRef<HTMLDivElement>(null);
  const miniPandangRef = useRef<SVGPolygonElement>(null);
  const miniKeretaRef = useRef<SVGPathElement>(null);
  const miniPilihRef = useRef<SVGCircleElement>(null);
  const info = useKeretaPilihan(d, statusJalan.naik ?? pilihan, statusJalan.naik ?? fokus, kini);
  const adaKepala = Boolean(info.kepala);
  const dataCuaca = useCuaca(SEMUA_STASIUN);
  const [stasiunTengah, setStasiunTengah] = useState<Stasiun | null>(null);
  const [efekCuaca, setEfekCuaca] = useState(() => ambil("efek-cuaca") !== "0");
  const stasiunCuaca = info.stasiunBerikut[0] ?? stasiunPilih ?? stasiunTengah;
  const cuaca = dataCuaca && stasiunCuaca ? cuacaPada(dataCuaca, stasiunCuaca, waktu().getTime()) : null;
  const { mendung, kabut } = efekCuaca && cuaca ? suasanaDari(cuaca) : { mendung: 0, kabut: 0 };
  const mendungRef = useRef(mendung);
  mendungRef.current = mendung;
  const langit = useMemo(() => langitPada(menitLangit, gelap, mendung, kabut), [menitLangit, gelap, mendung, kabut]);
  const cahaya = useMemo(() => cahayaPada(gelap ? 0 : menitLangit, mendung), [gelap, menitLangit, mendung]);
  const ref = useRef<MapRef>(null);
  const sistemRef = useRef(sistem);
  sistemRef.current = sistem;
  const pilihRef = useRef(pilihan);
  pilihRef.current = pilihan;
  const gelapRef = useRef(gelap);
  gelapRef.current = gelap;
  const kartuRef = useRef<HTMLDivElement>(null);
  const cariRef = useRef<(x: number, y: number) => string | undefined>(() => undefined);
  const [tiga, setTiga] = useState(false);
  const tigaRef = useRef(false);
  const tigaSebelum = useRef(false);
  const aturTiga = (nyala: boolean) => {
    tigaRef.current = nyala;
    setTiga(nyala);
  };
  const malam = gelap ? 1 : tiga ? Math.round(3 * Math.max(0, 1 - 2 * faktorSiang(menitLangit))) / 3 : 0;
  const senja = gelap || !tiga ? 0 : Math.round(2 * faktorSenja(menitLangit) * (1 - mendung)) / 2;
  const suasana = useMemo(() => ({ malam, senja }), [malam, senja]);
  const pal = malam > 0.5 ? PALET.gelap : PALET.terang;
  const arahSinar = useMemo(() => (tiga ? arahCahaya(gelap ? 0 : menitLangit) : null), [tiga, gelap, menitLangit]);
  const [gaya] = useState(() => gayaPeta(suasana, KORIDOR));
  const [maju3d, setMaju3d] = useState(0);
  const [tunda3d, setTunda3d] = useState<(() => void) | null>(null);
  const masuk3d = (buka: () => void) => {
    if (maju3d > 0) buka();
    else setTunda3d(() => buka);
  };
  const [siap, setSiap] = useState(false);
  const [gagal, setGagal] = useState(false);
  useEffect(() => {
    if (siap || gagal) onSiap();
  }, [siap, gagal, onSiap]);
  useEffect(() => {
    const map = ref.current?.getMap();
    if (!map || !siap) return;
    for (const lapis of gayaPeta(suasana, [], diMata ? zoomJalan : undefined).layers) {
      for (const [sifat, nilai] of Object.entries(lapis.paint ?? {})) map.setPaintProperty(lapis.id, sifat as never, nilai as never);
      if (lapis.type === "background") map.getContainer().style.backgroundColor = String(lapis.paint?.["background-color"]);
      if ("filter" in lapis && LAPIS_JALAN.includes(lapis.id)) map.setFilter(lapis.id, lapis.filter);
    }
  }, [suasana, siap, diMata, zoomJalan]);
  useEffect(() => {
    const map = ref.current?.getMap();
    if (!map || !siap || !diMata) return;
    const aturLapis = (nilai: "none" | "visible") => {
      for (const id of LAPIS_DIAM) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", nilai);
    };
    aturLapis("none");
    return () => aturLapis("visible");
  }, [siap, diMata]);
  const tersembunyiRef = useRef(tersembunyi);
  tersembunyiRef.current = tersembunyi;
  const berhentiRef = useRef(berhenti);
  berhentiRef.current = berhenti;
  const kameraJalan = useMemo(() => (kameraTampak ? d.CCTV.filter((k) => !k.stasiun) : []), [d, kameraTampak]);
  const [zoomDekat, setZoomDekat] = useState(false);
  const [terlihat, setTerlihat] = useState<Stasiun[]>([]);
  const [peronDekat, setPeronDekat] = useState<typeof PERON>([]);
  const lahan = useMemo(() => (peronDekat.length ? lahanStasiun(peronDekat) : null), [peronDekat]);
  const stasiunDiLayar = (map: MaplibreMap) => {
    const b = map.getBounds();
    return SEMUA_STASIUN.filter((s) => b.contains([s.lng, s.lat]));
  };
  const terdekat = ({ lng, lat }: { lng: number; lat: number }) => {
    const jarak = (s: Stasiun) => Math.hypot((s.lng - lng) * Math.cos((lat * Math.PI) / 180), s.lat - lat);
    return SEMUA_STASIUN.reduce((a, b) => (jarak(b) < jarak(a) ? b : a));
  };
  const cariTengah = (map: MaplibreMap) => setStasiunTengah(terdekat(map.getCenter()));
  const stasiunDi = (map: MaplibreMap, titik: Point) => {
    if (map.getZoom() < ZOOM_LABEL_DETAIL) return undefined;
    const s = terdekat(map.unproject(titik));
    return map.project([s.lng, s.lat]).dist(titik) < SENTUH_STASIUN_PX ? s : undefined;
  };
  const tundaTerlihat = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(tundaTerlihat.current), []);
  const perbaruiTerlihat = (map: MaplibreMap) => {
    const zoom = map.getZoom();
    if (zoom < ZOOM_IKON_STASIUN) return;
    terlihatWaktu.current = performance.now();
    const tetap =
      <T,>(baru: T[]) =>
      (lama: T[]) =>
        lama.length === baru.length && lama.every((s, i) => s === baru[i]) ? lama : baru;
    if (setinggiMata(modeRef.current)) {
      const pusat = map.getCenter();
      const [perlu, muat] = JANGKAU_LAHAN.map((r) => PERON.filter((p) => pusat.distanceTo(new LngLat(p.lng, p.lat)) < r));
      setPeronDekat((lama) => (perlu.every((p) => lama.includes(p)) ? lama : muat));
      return;
    }
    setTerlihat(tetap(stasiunDiLayar(map)));
    const batas = map.getBounds();
    setPeronDekat(tetap(zoom < ZOOM_LAPANG ? [] : PERON.filter((p) => batas.contains([p.lng, p.lat]))));
  };
  const [saya, setSaya] = useState<{ lng: number; lat: number } | null>(null);
  const [jalur, setJalur] = useState<string | null>(null);
  const dipilih = d.legenda.find((l) => l.kunci === jalur)?.rute;
  const jalurRute = dipilih && (!pilihan || dipilih.includes(pilihan.rute)) ? dipilih : null;
  const jalurRef = useRef(jalurRute);
  jalurRef.current = jalurRute;
  const berangkat = useMemo(() => {
    const hasil: Record<string, Keberangkatan | undefined> = {};
    const tersaring = (t: Trip) => (sistem === "semua" || d.grupRute(t.rute) === sistem) && (!jalurRute || jalurRute.includes(t.rute));
    if (kameraTampak) for (const s of terlihat) hasil[s.kode] = keberangkatan(d.JADWAL, d.stasiunRute, s.kode, menitLangit, 1, tersaring)[0];
    return hasil;
  }, [d, kameraTampak, terlihat, sistem, jalurRute, menitLangit]);
  const [pesanLokasi, setPesanLokasi] = useState("");
  useEffect(() => {
    if (!pesanLokasi) return;
    const id = setTimeout(() => setPesanLokasi(""), 6000);
    return () => clearTimeout(id);
  }, [pesanLokasi]);
  const menunggu = useRef(false);
  const ikut = useRef(false);
  const ikutSesudah = useRef(false);
  const fokusDituju = useRef<Props["fokus"]>(null);
  const terlihatWaktu = useRef(0);
  const [batasLepas, setBatasLepas] = useState(false);
  const modeRef = useRef<ModeKamera>(null);
  const jalanRef = useRef<Pejalan | null>(null);
  const duniaRef = useRef<Dunia | null>(null);
  const mataRef = useRef<ReturnType<typeof mataOrang> | null>(null);
  const gelapJalanRef = useRef<HTMLDivElement>(null);
  const seretRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const melewati = useRef<number | null>(null);
  const akhiriJalan = () => {
    jalanRef.current = null;
    mataRef.current?.lepas();
    mataRef.current = null;
    if (melewati.current === versiJam()) kembaliSekarang();
    melewati.current = null;
  };
  const masukMode = (m: "masinis" | "sinema" | "jalan") => {
    const map = ref.current?.getMap();
    if (map && setinggiMata(m)) {
      setZoomJalan(zoomOrang(map.getContainer().clientHeight));
      setMaju3d((x) => Math.min(x, 0.9));
    }
    if (!modeRef.current) tigaSebelum.current = tiga;
    if (m !== "jalan") akhiriJalan();
    modeRef.current = m;
    ikut.current = false;
    setMode(m);
    setBatasLepas(true);
    aturTiga(true);
  };
  const berangkatDari = (kode: string) => keberangkatan(d.JADWAL, d.stasiunRute, kode, kini, 1)[0];
  const mulaiJalan = () => {
    const map = ref.current?.getMap();
    if (!map) return;
    const s = stasiunPilih ?? terdekat(map.getCenter());
    const trip = berangkatDari(s.kode)?.trip;
    const urut = trip ? urutan(trip, d.stasiunRute(trip.rute)) : [];
    jalanRef.current = pejalanDi(PERON, s, urut[urut.findIndex((x) => x.kode === s.kode) + 1]);
    menunggu.current = false;
    masukMode("jalan");
    setJalur(null);
    onLepas();
  };
  const lewatiMenunggu = (menit: number) => {
    const digeserSendiri = digeser && melewati.current !== versiJam();
    setelWaktu(waktu().getTime() + menit * 60_000);
    melewati.current = digeserSendiri ? null : versiJam();
  };
  const keluarMode = () => {
    akhiriJalan();
    modeRef.current = null;
    setMode(null);
    aturTiga(tigaSebelum.current);
    const map = ref.current?.getMap();
    if (!map) return setBatasLepas(false);
    map.once("moveend", () => {
      if (modeRef.current) return;
      setBatasLepas(false);
      ikut.current = Boolean(pilihRef.current);
    });
    map.flyTo({ zoom: 16.5, duration: 1200, ...(tigaRef.current ? { pitch: 55 } : { pitch: 0, bearing: 0 }) });
  };
  const [mundur, setMundur] = useState(0);
  const mundurSelesai = useRef(0);
  const lihatSemua = () => {
    akhiriJalan();
    if (modeRef.current) aturTiga(tigaSebelum.current);
    modeRef.current = null;
    ikut.current = false;
    menunggu.current = false;
    setMode(null);
    setJalur(null);
    setMundur((n) => n + 1);
    onLepas();
  };
  useEffect(() => {
    if ((pilihan && adaKepala) || !modeRef.current || modeRef.current === "jalan") return;
    keluarMode();
  }, [pilihan, adaKepala]);

  useEffect(() => {
    const map = ref.current?.getMap();
    if (!map) return;
    for (const x of [map.touchZoomRotate, map.keyboard])
      if (tiga) x.enableRotation();
      else x.disableRotation();
  }, [tiga, siap]);

  useEffect(() => {
    const map = ref.current?.getMap();
    if (!map) return;
    const sempit = window.matchMedia("(max-width: 767px)").matches;
    const bawah = tertutup && sempit ? Math.max(0, map.getContainer().clientHeight - window.innerHeight * (1 - TINGGI_SEPARUH)) : 0;
    map.setPadding({ top: 0, left: 0, right: 0, bottom: bawah });
  }, [tertutup, siap]);

  useEffect(() => {
    const map = ref.current?.getMap();
    if (!map || mundurSelesai.current === mundur) return;
    mundurSelesai.current = mundur;
    map.once("moveend", () => {
      if (!modeRef.current) setBatasLepas(false);
    });
    map.fitBounds(BATAS.rute, { padding: 60, duration: 1600, ...(tigaRef.current ? { pitch: 50, bearing: -15 } : { pitch: 0, bearing: 0 }) });
  }, [mundur, BATAS]);

  useEffect(() => {
    if (!fokus || !ref.current || fokusDituju.current === fokus) return;
    fokusDituju.current = fokus;
    if (modeRef.current === "jalan") {
      akhiriJalan();
      modeRef.current = null;
      setMode(null);
      setBatasLepas(false);
      aturTiga(tigaSebelum.current);
    }
    if (modeRef.current) return;
    const p = pilihRef.current;
    const trip = p ? d.TRIPS.find((x) => x.no === p.no) : undefined;
    const k = trip ? posisi(trip, d.stasiunRute(trip.rute), menitDari(waktu()), d.relRute(trip.rute)) : null;
    let arah: { pitch?: number; bearing?: number } = tigaRef.current ? {} : { pitch: 0, bearing: 0 };
    if (k && fokus.kereta && tigaRef.current) {
      const ekor = jejak(k, d.stasiunRute(k.rute), d.relRute(k.rute), 300).at(-1)!;
      const dE = (k.lng - ekor[0]) * Math.cos((k.lat * Math.PI) / 180);
      const dU = k.lat - ekor[1];
      const heading = (Math.atan2(dE, dU) * 180) / Math.PI;
      arah = { pitch: 55, bearing: (heading + 270) % 360 };
    }
    menunggu.current = true;
    ikutSesudah.current = Boolean(fokus.kereta);
    ikut.current = false;
    const tuju = fokus.kereta && k ? k : fokus;
    ref.current.flyTo({ center: [tuju.lng, tuju.lat], zoom: 16.5, ...arah });
  }, [fokus, d, siap]);

  useEffect(
    () =>
      mulaiAnimasi(d, {
        ref,
        sistemRef,
        jalurRef,
        pilihRef,
        gelapRef,
        tigaRef,
        mendungRef,
        tersembunyiRef,
        berhentiRef,
        onMaju3d: setMaju3d,
        modeRef,
        jalanRef,
        duniaRef,
        mataRef,
        gelapJalanRef,
        onJalan: setStatusJalan,
        ikut,
        cariRef,
        kartuRef,
        labelRef,
        kompasRef,
        miniRef,
        miniPandangRef,
        miniKeretaRef,
        miniPilihRef,
      }),
    [d],
  );

  const sentuhPeta = () => {
    if (modeRef.current === "sinema") keluarMode();
  };

  const toggle3d = () => {
    if (modeRef.current) {
      tigaSebelum.current = false;
      return keluarMode();
    }
    aturTiga(!tiga);
    if (tiga) ref.current?.easeTo({ pitch: 0, bearing: 0, duration: 700 });
    else if (maju3d === 1) ref.current?.easeTo(MIRING);
  };
  useEffect(() => {
    if (maju3d === 1 && tigaRef.current && !modeRef.current) ref.current?.easeTo(MIRING);
  }, [maju3d]);

  const [ringan] = useAkses("ringan");
  useEffect(() => {
    if (!ringan) return;
    if (modeRef.current) {
      tigaSebelum.current = false;
      keluarMode();
    } else if (tigaRef.current) toggle3d();
  }, [ringan]);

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
        menunggu.current = false;
        ikut.current = false;
        ref.current?.flyTo({ center: [lng, lat], zoom: 14 });
      },
      () => setPesanLokasi(tx("Lokasi tidak bisa dibaca. Izinkan akses lokasi di browser.")),
      { timeout: 10000 },
    );
  };

  const tersaring = Boolean(pilihan || jalurRute || sistem !== "semua");
  return (
    <div className="peta relative h-full w-full">
      <Map
        ref={ref}
        initialViewState={{ bounds: BATAS.rute, fitBoundsOptions: { padding: 60 } }}
        fadeDuration={0}
        refreshExpiredTiles={false}
        maxBounds={BATAS.maks}
        minZoom={10}
        maxPitch={diMata ? 140 : batasLepas ? 85 : 55}
        maxZoom={batasLepas ? 24 : 22}
        sky={langit}
        light={cahaya}
        attributionControl={{ compact: true }}
        canvasContextAttributes={{ antialias: !GPU_LEMAH && RASIO_PIKSEL < 1.5 }}
        pixelRatio={RASIO_PIKSEL}
        dragRotate={tiga}
        touchPitch={tiga}
        onMouseMove={(e) => {
          if (e.originalEvent.buttons) return;
          e.target.getCanvas().style.cursor = cariRef.current(e.point.x, e.point.y) || stasiunDi(e.target, e.point) ? "pointer" : "";
        }}
        onMoveEnd={(e) => {
          if (!tigaRef.current && (e.viewState.pitch || e.viewState.bearing)) e.target.easeTo({ pitch: 0, bearing: 0, duration: 500 });
          if (menunggu.current) {
            menunggu.current = false;
            ikut.current = ikutSesudah.current && Boolean(pilihRef.current);
          }
          cariTengah(e.target);
          const map = e.target;
          clearTimeout(tundaTerlihat.current);
          const sisa = JEDA_TERLIHAT_MS - (performance.now() - terlihatWaktu.current);
          if (sisa > 0) tundaTerlihat.current = setTimeout(() => perbaruiTerlihat(map), sisa);
          else perbaruiTerlihat(map);
        }}
        onZoomEnd={(e) => {
          setZoomDekat(e.viewState.zoom >= ZOOM_IKON_STASIUN);
          setKameraTampak(e.viewState.zoom >= ZOOM_CCTV);
        }}
        onResize={(e) => {
          if (diMata) setZoomJalan(zoomOrang(e.target.getContainer().clientHeight));
        }}
        onMouseDown={sentuhPeta}
        onTouchStart={sentuhPeta}
        onWheel={sentuhPeta}
        onDragStart={() => {
          ikut.current = false;
        }}
        onClick={(e) => {
          if (e.originalEvent.target !== e.target.getCanvas()) return;
          const no = cariRef.current(e.point.x, e.point.y);
          const s = no ? undefined : stasiunDi(e.target, e.point);
          if (no) onPilih(no);
          else if (s) onPilihStasiun(s.kode);
        }}
        style={{ width: "100%", height: "100%" }}
        mapStyle={gaya}
        onError={(e) => {
          if (siap || "tile" in e) return;
          kirimGalat(e.error);
          setTimeout(() => setGagal(true));
        }}
        onLoad={(e) => {
          setSiap(true);
          setGagal(false);
          setZoomDekat(e.target.getZoom() >= ZOOM_IKON_STASIUN);
          setKameraTampak(e.target.getZoom() >= ZOOM_CCTV);
          setTerlihat(stasiunDiLayar(e.target));
          cariTengah(e.target);
        }}
      >
        <LapisanPeta
          pal={pal}
          tiga={tiga}
          ganda={d.ganda}
          berjalan={diMata}
          lahan={lahan}
          suasana={suasana}
          cahaya={arahSinar}
          jangkauan={jangkauan}
          garisRute={GARIS_RUTE}
          garisRel={GARIS_REL}
          titikStasiun={TITIK_STASIUN}
          rutePilih={pilihan?.rute}
          lebarFrek={lebarFrek}
          jalur={jalurRute && jalur}
        />
        {!diMata && (
          <PenandaPeta
            berikut={info.stasiunBerikut}
            warna={info.warnaKepala}
            zoomDekat={zoomDekat}
            terlihat={terlihat}
            berangkat={berangkat}
            warnaRute={d.warnaRute}
            warnaStasiun={WARNA_STASIUN}
            onPilihStasiun={onPilihStasiun}
            kamera={kameraJalan}
            onPilihKamera={onPilihKamera}
            saya={saya}
          />
        )}
      </Map>

      <div ref={labelRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: LABEL_LAIN }, (_, i) => (
          <span
            key={i}
            className="absolute left-0 top-0 whitespace-nowrap will-change-transform rounded-full bg-latar px-2.5 py-1 text-kecil font-medium text-teks shadow-[0_4px_14px_-4px_rgb(0_0_0/0.45)]"
            style={{ display: "none" }}
          />
        ))}
      </div>

      {mode === "masinis" && (
        <div
          aria-hidden="true"
          className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            seretRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            const s = seretRef.current;
            if (!e.buttons || s?.id !== e.pointerId) return;
            mataRef.current?.tengok((e.clientX - s.x) * RADIAN_PER_PX, (e.clientY - s.y) * RADIAN_PER_PX);
            [s.x, s.y] = [e.clientX, e.clientY];
          }}
        />
      )}

      {berjalan && maju3d === 1 && (
        <ModeJalan
          jalanRef={jalanRef}
          duniaRef={duniaRef}
          gelapRef={gelapJalanRef}
          status={statusJalan}
          kepala={info.kepala}
          stasiun={stasiunTengah}
          berikut={stasiunTengah ? berangkatDari(stasiunTengah.kode) : undefined}
          waktuBuka={geserBuka}
          onWaktu={() => setGeserBuka((x) => !x)}
          onLewati={lewatiMenunggu}
          onKeluar={keluarMode}
        />
      )}
      {pilihan && !mode && <KartuKereta kartuRef={kartuRef} pilihan={pilihan} info={info} />}
      {mode && <JalurAtas info={info} />}
      {!mode && siap && dataCuaca && cuaca && stasiunCuaca && (
        <BadgeCuaca
          data={dataCuaca}
          cuaca={cuaca}
          stasiun={stasiunCuaca}
          efek={efekCuaca}
          onEfek={(nyala) => {
            taruh("efek-cuaca", nyala ? "1" : "0");
            setEfekCuaca(nyala);
          }}
          turun={geserBuka}
        />
      )}
      {tersaring && !berjalan && (
        <button
          type="button"
          onClick={lihatSemua}
          className={`masuk absolute inset-x-0 mx-auto flex min-h-12 w-fit items-center gap-1.5 rounded-full bg-aksen pl-3.5 pr-4 text-isi font-semibold text-stone-950 shadow-[0_10px_28px_-8px_rgb(0_0_0/0.6)] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teks max-md:bottom-[4.25rem] max-md:group-data-[lembar=separuh]/app:bottom-[calc(56dvh_-_5rem_-_env(safe-area-inset-bottom))] md:min-h-9 ${mode ? "md:top-28" : "md:top-4"}`}
        >
          <X className="h-[18px] w-[18px]" aria-hidden="true" />
          {tx("Lihat semua kereta")}
        </button>
      )}
      {pesanLokasi && (
        <p
          role="alert"
          className="absolute left-3 top-20 max-w-[15rem] rounded-2xl bg-latar px-4 py-3 text-kecil text-teks shadow-[0_8px_28px_-8px_rgb(0_0_0/0.45)] md:bottom-16 md:left-4 md:top-auto"
        >
          {pesanLokasi}
        </p>
      )}
      {gagal && (
        <div
          role="alert"
          className="absolute inset-x-4 top-1/2 mx-auto flex max-w-sm -translate-y-1/2 flex-col items-center gap-3 rounded-2xl bg-latar px-5 py-4 text-center text-isi text-teks shadow-md max-md:group-data-[lembar=separuh]/app:top-1/4"
        >
          {tx("Peta dasar tidak bisa dimuat. Periksa koneksi internet, lalu coba lagi.")}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-11 rounded-full bg-aksen px-5 font-semibold text-stone-950 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teks"
          >
            {tx("Coba lagi")}
          </button>
        </div>
      )}
      {!siap && !gagal && <div className="absolute inset-0 animate-pulse bg-kartu" aria-hidden="true" />}
      {!gagal && !diMata && <Legenda isi={d.legenda} pilih={jalur} onPilih={setJalur} minggir={tersaring} />}
      {!berjalan && (
        <TombolPeta
          petaRef={ref}
          kompasRef={kompasRef}
          tiga={tiga}
          toggle3d={() => (tiga || mode ? toggle3d() : masuk3d(toggle3d))}
          lokasiku={lokasiku}
          onModel={() => onModel(d.gayaRute((pilihan ? pilihan.rute : jalurRute?.[0]) ?? d.RUTE[0].id))}
          adaPilihan={Boolean(pilihan) && adaKepala}
          mode={mode}
          masukMode={(m) => masuk3d(() => masukMode(m))}
          mulaiJalan={() => masuk3d(mulaiJalan)}
          keluarMode={keluarMode}
          geserBuka={geserBuka}
          setGeserBuka={setGeserBuka}
          digeser={digeser}
        />
      )}
      {tunda3d && (
        <PeringatanBerat
          onBatal={() => setTunda3d(null)}
          onPilih={(mutu) => {
            pilihMutu3d(mutu);
            setTunda3d(null);
            tunda3d();
          }}
        />
      )}
      {geserBuka && <PanelWaktu kini={kini} digeser={digeser} />}
      <PetaMini
        miniRef={miniRef}
        miniPandangRef={miniPandangRef}
        miniKeretaRef={miniKeretaRef}
        miniPilihRef={miniPilihRef}
        jalur={JALUR_MINI}
        warnaPilih={info.warnaKepala}
      />
      {(tiga || maju3d > 0) && (
        <LayarBangun
          tampil={tiga && maju3d < 1}
          maju={maju3d}
          judul="Menyiapkan tampilan 3D"
          peron
          onBatal={toggle3d}
          className="z-20 gap-5 [--u:1px] max-md:group-data-[lembar=separuh]/app:gap-2 max-md:group-data-[lembar=separuh]/app:pb-[calc(56dvh_-_5.75rem)] max-md:group-data-[lembar=separuh]/app:[--u:0.6px] md:gap-8 md:[--u:1.7px]"
        />
      )}
    </div>
  );
});
