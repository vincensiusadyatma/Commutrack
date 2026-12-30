"use client";
import { tx, useBahasa } from "@/lib/bahasa";
import TombolBahasa from "./TombolBahasa";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Accessibility, ArrowLeft, ChevronUp, Map as IkonPeta, MapPin, Moon, PanelLeftClose, Route, Search, Sun, TrainFront, X } from "lucide-react";
import { jamDari, keberangkatan, keretaAktif, menitDari, menitTrip, posisi, urutan } from "@/lib/posisi";
import type { GrupSistem, IdWilayah } from "@/lib/data";
import { tanggalWib } from "@/lib/hari";
import { waktu } from "@/lib/jam";
import { PERUBAHAN, type Perubahan } from "@/lib/perubahan";
import { useData } from "@/lib/konteks";
import { gantiTema, langgananTema, temaEfektif, type Tema } from "@/lib/tema";
import type { KunciGaya } from "@/lib/gerbong";
import type { Rute } from "@/data/rute";
import Aksesibilitas from "./Aksesibilitas";
import Detail, { DetailRute, IkonRute } from "./Detail";
import DetailStasiun from "./DetailStasiun";
import CariPerjalanan from "./panel/CariPerjalanan";
import { useRencana } from "./panel/useRencana";
import { bagikanTautan } from "@/lib/bagikan";
import { ambil, taruh } from "@/lib/simpan";
import Link from "next/link";
import { hariIni, useTanggal } from "./PilihTanggal";
import DetailCctv from "./DetailCctv";
import Frekuensi from "./Frekuensi";
import ChipSistem from "./panel/ChipSistem";
import DaftarKereta from "./panel/DaftarKereta";
import Pemandangan, { Logo } from "./panel/Pemandangan";
import Stasiunku, { useStasiunku } from "./panel/Stasiunku";
import TabRute from "./panel/TabRute";
import TabStasiun from "./panel/TabStasiun";
import { useLembar, type Panel } from "./panel/useLembar";

const Peta = dynamic(() => import("./Peta"), { ssr: false });
const PamerKereta = dynamic(() => import("./PamerKereta"), { ssr: false });

const TAB = ["Kereta", "Rute", "Stasiun"] as const;
type Tab = (typeof TAB)[number];
const TAB_EN: Record<Tab, string> = { Kereta: "Trains", Rute: "Routes", Stasiun: "Stations" };
const IKON_TAB = { Kereta: TrainFront, Rute: Route, Stasiun: MapPin };
const TOMBOL_KEPALA =
  "grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-kartu focus-visible:outline-2 focus-visible:outline-teks md:h-8 md:w-8";
const TOMBOL_SISI =
  "flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-xl text-mini font-medium text-teks-redup transition-colors hover:bg-kartu hover:text-teks focus-visible:outline-2 focus-visible:outline-teks aria-pressed:bg-aksen aria-pressed:text-stone-950";
const BATAS_DAFTAR = 60;

const LETAK_PANEL: Record<Panel, string> = {
  mini: "translate-y-[calc(100dvh_-_7.25rem_-_env(safe-area-inset-bottom))]",
  separuh: "translate-y-[44dvh]",
  penuh: "translate-y-0",
};

export default function App({ onKembali, onSiap, wilayah }: { onKembali: () => void; onSiap: () => void; wilayah: IdWilayah }) {
  const {
    judul,
    atribusi,
    RUTE,
    TRIPS: trips,
    JADWAL,
    tripNo,
    SEMUA_STASIUN,
    stasiunRute,
    relRute,
    intervalRute,
    tripRute,
    layananDi,
    gayaRute,
    CCTV,
    cctvDekat,
    tarifRute,
  } = useData();
  const ruteDari = (id: string) => RUTE.find((r) => r.id === id)!;
  const bahasa = useBahasa();
  const [now, setNow] = useState<number | null>(null);
  const rencana = useRencana(wilayah, SEMUA_STASIUN);
  const [tab, setTab] = useState<Tab>(rencana.dariTautan ? "Rute" : "Kereta");
  const [q, setQ] = useState("");
  const [tujuanF, setTujuanF] = useState("semua");
  const [pengumuman, setPengumuman] = useState<Perubahan | null>(() => {
    const p = PERUBAHAN.find((x) => x.wilayah === wilayah);
    return p && ambil(`pengumuman-${p.id}`) !== "1" ? p : null;
  });
  const [salin, setSalin] = useState(false);
  const [batas, setBatas] = useState(BATAS_DAFTAR);
  const [sistem, setSistem] = useState<GrupSistem>("semua");
  const { stasiunku, setStasiunku, namaStasiunku, favorit, gantiFavorit } = useStasiunku();
  const cariBaru = (teks: string) => {
    setQ(teks);
    setBatas(BATAS_DAFTAR);
  };
  const [fokus, setFokus] = useState<{ lat: number; lng: number; kereta?: boolean } | null>(null);
  const [pilih, setPilih] = useState<string | null>(null);
  const [pilihStasiun, setPilihStasiun] = useState<string | null>(null);
  const [pilihRute, setPilihRute] = useState<string | null>(null);
  const [pilihKamera, setPilihKamera] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(rencana.dariTautan ? "penuh" : "mini");
  const { lembar, pegangan } = useLembar(setPanel);
  const [ringkas, setRingkas] = useState(() => ambil("sisi-ringkas") === "1");
  const aturRingkas = (x: boolean) => {
    taruh("sisi-ringkas", x ? "1" : "0");
    setRingkas(x);
    if (x) setPilihKamera(null);
  };
  const [model, setModel] = useState<KunciGaya | null>(null);
  const tipeWilayah = useMemo(() => [...new Set(RUTE.map((r) => gayaRute(r.id)))], [RUTE, gayaRute]);
  const [aksesBuka, setAksesBuka] = useState(false);
  const tema = useSyncExternalStore(langgananTema, temaEfektif, (): Tema => "terang");

  useEffect(() => {
    const tick = () => setNow(Math.floor(menitDari(waktu())));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const kereta = useMemo(() => (now === null ? [] : keretaAktif(trips, stasiunRute, now, relRute)), [now, trips, stasiunRute, relRute]);
  const ke = (lat: number, lng: number) => setFokus({ lat, lng });
  const tripPilih = pilih ? tripNo(pilih) : undefined;
  const tanggal = useTanggal();
  const [tanggalPilih, setTanggalPilih] = useState("");
  const besok = Boolean(tripPilih && tanggalPilih > tanggal);
  const bukaDetail = useCallback(
    (no: string, besok = false) => {
      const t = tripNo(no);
      if (!t) return;
      setPilih(no);
      setTanggalPilih(tanggalWib(new Date(waktu().getTime() + (besok || (!trips.includes(t) && JADWAL.besok.includes(t)) ? 86_400_000 : 0))));
      setPilihKamera(null);
      setPanel("separuh");
      setPilihStasiun(null);
      setPilihRute(null);
      const s = stasiunRute(t.rute);
      const k = posisi(t, s, menitDari(waktu()), relRute(t.rute));
      const asal = urutan(t, s)[0];
      setFokus({ lat: k?.lat ?? asal.lat, lng: k?.lng ?? asal.lng, kereta: true });
    },
    [tripNo, trips, JADWAL, stasiunRute, relRute],
  );
  const stasiunTerpilih = SEMUA_STASIUN.find((s) => s.kode === pilihStasiun);
  const bukaStasiun = useCallback(
    (kode: string) => {
      const s = SEMUA_STASIUN.find((x) => x.kode === kode);
      if (!s) return;
      setPilihStasiun(kode);
      setRingkas(false);
      setPilihKamera(null);
      setPanel("separuh");
      setPilih(null);
      setPilihRute(null);
      setFokus({ lat: s.lat, lng: s.lng });
    },
    [SEMUA_STASIUN],
  );
  const lepasPilihan = useCallback(() => {
    setPilih(null);
    setPilihStasiun(null);
    setPilihRute(null);
    setPilihKamera(null);
    setSistem("semua");
    setFokus(null);
    setPanel("mini");
  }, []);
  const bukaTab = (t: Tab) => {
    setTab(t);
    setPilih(null);
    setPilihStasiun(null);
    setPilihRute(null);
    setPilihKamera(null);
  };
  const kameraPilih = CCTV.find((k) => k.id === pilihKamera);
  const bukaKamera = useCallback(
    (id: string) => {
      const k = CCTV.find((x) => x.id === id);
      if (!k) return;
      setPilihKamera(id);
      setRingkas(false);
      setPilih(null);
      setPilihRute(null);
      setPanel("separuh");
      setFokus({ lat: k.lat, lng: k.lng });
    },
    [CCTV],
  );
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const kereta = p.get("kereta");
    const stasiun = p.get("stasiun");
    if (kereta && tripNo(kereta)) bukaDetail(kereta);
    else if (stasiun) bukaStasiun(stasiun);
  }, []);
  useEffect(() => {
    const p = new URLSearchParams({ wilayah });
    if (tripPilih) p.set("kereta", tripPilih.no);
    else if (stasiunTerpilih) p.set("stasiun", stasiunTerpilih.kode);
    if (tanggal !== hariIni()) p.set("tanggal", tanggal);
    window.history.replaceState(null, "", `?${p}`);
  }, [wilayah, tripPilih, stasiunTerpilih, tanggal]);
  const bagikan = async () => {
    const judulTautan = tripPilih ? tx("Kereta {0}", { 0: tripPilih.no }) : (stasiunTerpilih?.nama ?? judul);
    const tautan = new URL(window.location.href);
    if (besok) tautan.searchParams.set("tanggal", tanggalPilih);
    if (!(await bagikanTautan(tautan.href, judulTautan))) return;
    setSalin(true);
    setTimeout(() => setSalin(false), 2000);
  };

  const rutePilih = RUTE.find((r) => r.id === pilihRute);
  const infoRute = (r: Rute) => {
    const iv = intervalRute(r.id);
    if (!tripRute(r.id).length) return tx("Tidak beroperasi pada tanggal ini · {0} stasiun", { 0: stasiunRute(r.id).length });
    return tx("{0} perjalanan · {1} stasiun{2}", {
      0: tripRute(r.id).length,
      1: stasiunRute(r.id).length,
      2: iv ? ` ${tx("· tiap ±{0} mnt", { 0: iv })}` : "",
    });
  };
  const ringkasRute = (r: Rute): [string, string][] => {
    const t = tarifRute(r);
    const tarif = t ? [t] : [];
    const ts = tripRute(r.id).map(menitTrip);
    if (!ts.length) return tarif;
    const awal = ts.map((m) => m[0]).sort((a, b) => a - b);
    const durasi = ts.map((m) => m[m.length - 1] - m[0]).sort((a, b) => a - b);
    const iv = intervalRute(r.id);
    return [
      ["Kereta pertama", jamDari(awal[0])],
      ["Kereta terakhir", jamDari(awal[awal.length - 1])],
      ["Lama perjalanan", tx("±{0} mnt", { 0: durasi[Math.floor(durasi.length / 2)] })],
      ...(iv ? [["Tiap", tx("±{0} mnt", { 0: iv })] as [string, string]] : []),
      ...tarif,
    ];
  };
  const adaDetail = Boolean(tripPilih || stasiunTerpilih || rutePilih || kameraPilih);
  const berikut = useMemo(() => (now === null ? null : keberangkatan(JADWAL, stasiunRute, stasiunku, now, 1)[0]), [now, JADWAL, stasiunRute, stasiunku]);
  const kunciKonten = `${tab}-${pilih ?? ""}-${pilihStasiun ?? ""}-${pilihRute ?? ""}-${pilihKamera ?? ""}`;

  const namaTab = (t: Tab) => (bahasa === "en" ? TAB_EN[t] : t);

  return (
    <div className="group/app relative h-dvh overflow-hidden md:flex" data-lembar={panel}>
      <aside
        ref={lembar}
        className={`group/lembar absolute inset-x-0 top-0 z-30 flex h-dvh flex-col overflow-hidden rounded-t-[1.75rem] bg-latar shadow-[0_-8px_30px_-6px_rgb(0_0_0/0.28)] transition-[translate] duration-300 ease-out will-change-[translate] motion-reduce:transition-none data-[seret]:transition-none md:static md:h-full md:w-[340px] md:shrink-0 md:translate-none md:rounded-none md:border-r md:border-garis md:shadow-none md:will-change-auto ${LETAK_PANEL[panel]} ${ringkas ? "md:hidden" : ""}`}
      >
        <button
          type="button"
          {...pegangan}
          aria-label={panel === "mini" ? undefined : panel === "penuh" ? tx("Ciutkan panel") : tx("Naikkan panel")}
          aria-expanded={panel !== "mini"}
          className={`flex w-full shrink-0 touch-none flex-col items-center px-5 pt-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teks md:hidden ${panel === "mini" ? "h-[3.75rem]" : panel === "separuh" ? "h-7" : "h-[calc(1.75rem_+_env(safe-area-inset-top))] justify-end pb-3"}`}
        >
          <span className="h-1.5 w-11 shrink-0 rounded-full bg-[#5a5a5a]" aria-hidden="true" />
          {panel === "mini" && (
            <span className="flex w-full flex-1 items-center gap-3 text-left">
              <span className="shrink-0 text-sub font-semibold tabular-nums text-aksen">{now !== null ? jamDari(now) : "--:--"}</span>
              <span className="min-w-0 flex-1 truncate text-isi text-teks">
                {kameraPilih
                  ? `CCTV ${tx(kameraPilih.nama)}`
                  : tripPilih
                    ? tx("Kereta {0} → {1}", { 0: tripPilih.no, 1: tripPilih.tujuan })
                    : stasiunTerpilih
                      ? stasiunTerpilih.nama
                      : berikut
                        ? tx("{0} · {1} ke {2}", { 0: namaStasiunku, 1: berikut.jam, 2: berikut.trip.tujuan })
                        : tx("{0} kereta berjalan", { 0: kereta.length })}
              </span>
              <ChevronUp className="h-5 w-5 shrink-0 text-teks-redup" aria-hidden="true" />
            </span>
          )}
        </button>

        <div className={`flex min-h-0 flex-1 flex-col ${panel === "mini" ? "max-md:invisible max-md:group-data-[seret]/lembar:visible" : ""}`}>
          <div className={`shrink-0 ${adaDetail ? "max-md:hidden" : ""}`}>
            <header className="flex items-center gap-0.5 px-2 pb-1.5 md:pt-2">
              <button
                type="button"
                onClick={() => {
                  if (kameraPilih) setPilihKamera(null);
                  else if (adaDetail) bukaTab(tab);
                  else onKembali();
                }}
                aria-label={adaDetail ? tx("Tutup detail") : tx("Kembali ke pilihan wilayah")}
                className={TOMBOL_KEPALA}
              >
                <ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
              <div className="min-w-0 flex-1 px-1">
                <h1 className="truncate text-judul font-semibold leading-tight tracking-tight">{judul}</h1>
                <p className="truncate text-kecil tabular-nums text-teks-redup">
                  {now !== null ? (
                    <>
                      <span className="font-semibold text-aksen">{jamDari(now)} WIB</span> · {tx("{0} kereta berjalan", { 0: kereta.length })}
                    </>
                  ) : (
                    tx("Memuat jam…")
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAksesBuka((x) => !x);
                  setPanel((x) => (x === "mini" ? "separuh" : x));
                }}
                aria-label={tx("Aksesibilitas")}
                aria-expanded={aksesBuka}
                title={tx("Aksesibilitas")}
                className={TOMBOL_KEPALA}
              >
                <Accessibility className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={gantiTema}
                aria-label={tema === "gelap" ? tx("Pakai peta terang") : tx("Pakai peta gelap")}
                aria-pressed={tema === "gelap"}
                title={tema === "gelap" ? tx("Peta terang") : tx("Peta gelap")}
                className={TOMBOL_KEPALA}
              >
                {tema === "gelap" ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />}
              </button>
              <button
                type="button"
                onClick={() => aturRingkas(true)}
                aria-label={tx("Ciutkan panel")}
                title={tx("Ciutkan panel")}
                className={`${TOMBOL_KEPALA} max-md:hidden`}
              >
                <PanelLeftClose className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            </header>
            {aksesBuka && <Aksesibilitas className="mx-3 mb-2" />}
            <Pemandangan wilayah={wilayah} className="aspect-[60/13] max-md:group-data-[lembar=separuh]/app:hidden" />
          </div>

          <div role="group" aria-label={tx("Tampilan")} className="mx-3 mt-2.5 grid h-9 shrink-0 grid-cols-3 gap-1 max-md:hidden">
            {TAB.map((t) => {
              const Ikon = IKON_TAB[t];
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tab === t}
                  onClick={() => bukaTab(t)}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-kartu text-isi font-medium text-teks-redup transition-colors hover:text-teks focus-visible:outline-2 focus-visible:outline-teks aria-pressed:bg-aksen aria-pressed:font-semibold aria-pressed:text-stone-950"
                >
                  <Ikon className="h-4 w-4" aria-hidden="true" />
                  {namaTab(t)}
                </button>
              );
            })}
          </div>

          <div className={`${adaDetail ? "hidden" : "relative"} mx-3 mt-2 max-md:mt-2.5`}>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-teks-redup" aria-hidden="true" />
            <input
              type="search"
              value={q}
              onChange={(e) => cariBaru(e.target.value)}
              onFocus={() => setPanel("penuh")}
              placeholder={tx("Cari kereta atau stasiun")}
              aria-label={tx("Cari kereta atau stasiun")}
              className="h-11 w-full min-w-0 rounded-lg bg-kartu pl-9 pr-3 text-base text-teks outline-none placeholder:text-teks-redup focus-visible:ring-2 focus-visible:ring-aksen md:h-9 md:text-isi"
            />
          </div>

          {pengumuman && !adaDetail && (
            <div role="status" className="mx-3 mt-2 flex items-start gap-1.5 rounded-xl bg-kartu py-1.5 pl-3 pr-1 text-kecil leading-snug text-teks">
              <p className="min-w-0 flex-1 py-1">{tx(pengumuman.teks)}</p>
              <button
                type="button"
                onClick={() => {
                  taruh(`pengumuman-${pengumuman.id}`, "1");
                  setPengumuman(null);
                }}
                aria-label={tx("Tutup pengumuman")}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-teks-redup transition-colors hover:bg-hover hover:text-teks md:h-7 md:w-7 focus-visible:outline-2 focus-visible:outline-teks"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <div
            key={kunciKonten}
            className={`masuk panel-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-3 md:pb-4 ${panel === "penuh" ? "max-md:pb-[calc(5rem_+_env(safe-area-inset-bottom))]" : "max-md:pb-[calc(44dvh_+_5rem_+_env(safe-area-inset-bottom))]"}`}
          >
            {tripPilih && (
              <Detail
                key={tripPilih.no}
                trip={tripPilih}
                rute={ruteDari(tripPilih.rute)}
                stasiun={stasiunRute(tripPilih.rute)}
                now={besok ? null : now}
                besok={besok}
                aktif={besok ? undefined : kereta.find((k) => k.no === tripPilih.no)}
                tarif={tarifRute(ruteDari(tripPilih.rute))}
                stasiunku={stasiunku}
                salin={salin}
                onBagikan={bagikan}
                onModel={() => setModel(gayaRute(tripPilih.rute))}
                onTutup={() => setPilih(null)}
                onStasiun={(s) => {
                  ke(s.lat, s.lng);
                  setPanel("separuh");
                }}
              />
            )}
            {kameraPilih && panel !== "mini" && <DetailCctv key={kameraPilih.id} kamera={kameraPilih} onTutup={() => setPilihKamera(null)} />}
            {stasiunTerpilih && !kameraPilih && (
              <DetailStasiun
                stasiun={stasiunTerpilih}
                layanan={layananDi(stasiunTerpilih.kode).join(" · ")}
                berangkat={
                  now === null ? [] : keberangkatan(JADWAL, stasiunRute, stasiunTerpilih.kode, now).map((b) => ({ ...b, rute: ruteDari(b.trip.rute) }))
                }
                kamera={cctvDekat(stasiunTerpilih)}
                favorit={favorit.includes(stasiunTerpilih.kode)}
                salin={salin}
                onBagikan={bagikan}
                onFavorit={() => gantiFavorit(stasiunTerpilih.kode)}
                onStasiun={bukaStasiun}
                onKereta={bukaDetail}
                onKamera={bukaKamera}
                onTutup={() => setPilihStasiun(null)}
              />
            )}
            {rutePilih && !tripPilih && !stasiunTerpilih && (
              <DetailRute
                rute={rutePilih}
                info={infoRute(rutePilih)}
                ringkas={ringkasRute(rutePilih)}
                onModel={() => setModel(gayaRute(rutePilih.id))}
                onTutup={() => setPilihRute(null)}
                onJadwal={() => {
                  setPilihRute(null);
                  setTab("Kereta");
                  cariBaru(rutePilih.id);
                }}
              />
            )}
            {!adaDetail && tab === "Kereta" && (
              <>
                {!q.trim() && (
                  <>
                    <Stasiunku
                      stasiunku={stasiunku}
                      setStasiunku={setStasiunku}
                      namaStasiunku={namaStasiunku}
                      favorit={favorit}
                      now={now}
                      onKereta={bukaDetail}
                    />
                    <Frekuensi now={now} />
                  </>
                )}
                <ChipSistem sistem={sistem} setSistem={setSistem} />
                <DaftarKereta
                  now={now}
                  kereta={kereta}
                  q={q}
                  sistem={sistem}
                  tujuan={tujuanF}
                  setTujuan={setTujuanF}
                  batas={batas}
                  onTambah={() => setBatas((b) => b + BATAS_DAFTAR)}
                  onKereta={bukaDetail}
                />
              </>
            )}
            {!adaDetail && tab === "Rute" && (
              <TabRute
                q={q}
                sistem={sistem}
                setSistem={setSistem}
                infoRute={infoRute}
                onRute={setPilihRute}
                perencana={<CariPerjalanan now={now} asalBawaan={stasiunku} rencana={rencana} onKereta={bukaDetail} />}
              />
            )}
            {!adaDetail && tab === "Stasiun" && <TabStasiun q={q} onStasiun={bukaStasiun} />}
            <p className="mt-5 text-mini leading-relaxed text-teks-redup">
              {tx("Posisi kereta adalah perkiraan menurut jadwal, bukan lokasi GPS. Jadwal berlaku sejak {berlaku}")}
              {tx(". Data peta © kontributor OpenStreetMap ·")} {tx(atribusi)} {tx("· Tidak berafiliasi dengan KAI Commuter ·")}{" "}
              <Link href="/tentang" className="underline underline-offset-2 hover:text-teks">
                {tx("Tentang")}
              </Link>{" "}
              · <TombolBahasa />
            </p>
          </div>
        </div>
      </aside>

      {ringkas && (
        <div
          role="group"
          aria-label={tx("Panel ringkas")}
          className="hidden w-16 shrink-0 flex-col items-center gap-1 border-r border-garis bg-latar py-2.5 md:flex"
        >
          <button
            type="button"
            onClick={() => aturRingkas(false)}
            aria-label={tx("Buka panel")}
            title={tx("Buka panel")}
            className="rounded-[0.85rem] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teks motion-reduce:transition-none"
          >
            <Logo className="h-11 w-11" />
          </button>
          <span className="mb-1.5 mt-1 text-kecil font-semibold tabular-nums text-teks">{now !== null ? jamDari(now) : "--:--"}</span>
          {TAB.map((t) => {
            const Ikon = IKON_TAB[t];
            return (
              <button
                key={t}
                type="button"
                onClick={() => {
                  bukaTab(t);
                  aturRingkas(false);
                }}
                className={TOMBOL_SISI}
              >
                <Ikon className="h-5 w-5" aria-hidden="true" />
                {namaTab(t)}
              </button>
            );
          })}
          {tripPilih && (
            <button
              type="button"
              onClick={() => aturRingkas(false)}
              aria-label={tx("Detail {0}", { 0: tripPilih.no })}
              title={tx("Detail {0}", { 0: tripPilih.no })}
              className={TOMBOL_SISI}
              aria-pressed
            >
              <IkonRute rute={ruteDari(tripPilih.rute)} />
            </button>
          )}
          <button
            type="button"
            onClick={gantiTema}
            aria-label={tema === "gelap" ? tx("Pakai peta terang") : tx("Pakai peta gelap")}
            title={tema === "gelap" ? tx("Peta terang") : tx("Peta gelap")}
            className={`${TOMBOL_SISI} mt-auto`}
          >
            {tema === "gelap" ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={onKembali}
            aria-label={tx("Kembali ke pilihan wilayah")}
            title={tx("Kembali ke pilihan wilayah")}
            className={TOMBOL_SISI}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}

      <nav
        aria-label={tx("Tampilan")}
        className="absolute inset-x-0 bottom-0 z-40 grid h-[calc(3.5rem_+_env(safe-area-inset-bottom))] grid-cols-4 border-t border-garis bg-latar pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {[
          { kunci: "Peta", nama: tx("Peta"), Ikon: IkonPeta, aktif: panel === "mini", buka: () => setPanel("mini") },
          ...TAB.map((t) => ({
            kunci: t,
            nama: namaTab(t),
            Ikon: IKON_TAB[t],
            aktif: panel !== "mini" && tab === t,
            buka: () => {
              bukaTab(t);
              setPanel((x) => (x === "mini" ? "separuh" : x));
            },
          })),
        ].map(({ kunci, nama, Ikon, aktif, buka }) => (
          <button
            key={kunci}
            type="button"
            aria-pressed={aktif}
            onClick={buka}
            className="group/nav flex flex-col items-center justify-center gap-0.5 text-kecil font-medium text-teks-redup focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teks aria-pressed:font-semibold aria-pressed:text-teks"
          >
            <span className="grid h-7 w-14 place-items-center rounded-full transition-colors group-aria-pressed/nav:bg-aksen group-aria-pressed/nav:text-stone-950">
              <Ikon className="h-5 w-5" aria-hidden="true" />
            </span>
            {nama}
          </button>
        ))}
      </nav>

      <main className="absolute inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] top-0 isolate md:static md:min-h-0 md:flex-1">
        <Peta
          gelap={tema === "gelap"}
          fokus={fokus}
          pilihan={tripPilih ?? null}
          onPilih={bukaDetail}
          onPilihStasiun={bukaStasiun}
          onPilihKamera={bukaKamera}
          onModel={setModel}
          onLepas={lepasPilihan}
          sistem={sistem}
          stasiun={pilihStasiun}
          onSiap={onSiap}
          tertutup={panel !== "mini"}
          tersembunyi={panel === "penuh"}
          berhenti={model !== null}
        />
      </main>
      {model && <PamerKereta awal={model} daftar={tipeWilayah} onTutup={() => setModel(null)} />}
    </div>
  );
}
