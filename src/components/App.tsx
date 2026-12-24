"use client";
import { tx, useBahasa } from "@/lib/bahasa";
import TombolBahasa from "./TombolBahasa";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Check, ChevronUp, Moon, Search, Share2, Sun, X } from "lucide-react";
import { jamDari, keberangkatan, keretaAktif, menitDari, menitTrip, posisi, urutan } from "@/lib/posisi";
import type { GrupSistem, IdWilayah } from "@/lib/data";
import { waktu } from "@/lib/jam";
import { PERUBAHAN, type Perubahan } from "@/lib/perubahan";
import { useData } from "@/lib/konteks";
import { gantiTema, langgananTema, temaEfektif, type Tema } from "@/lib/tema";
import type { Rute } from "@/data/rute";
import Detail, { DetailRute } from "./Detail";
import DetailStasiun from "./DetailStasiun";
import CariPerjalanan from "./panel/CariPerjalanan";
import { useRencana } from "./panel/useRencana";
import { bagikanTautan } from "@/lib/bagikan";
import { ambil, taruh } from "@/lib/simpan";
import Link from "next/link";
import DetailCctv from "./DetailCctv";
import Frekuensi from "./Frekuensi";
import Terdekat from "./Terdekat";
import ChipSistem from "./panel/ChipSistem";
import DaftarKereta from "./panel/DaftarKereta";
import Stasiunku, { useStasiunku } from "./panel/Stasiunku";
import TabRute from "./panel/TabRute";
import TabStasiun from "./panel/TabStasiun";
import { useLembar, type Panel } from "./panel/useLembar";

// MapLibre butuh window, jadi peta tidak dirender di server
const Peta = dynamic(() => import("./Peta"), { ssr: false });

const TAB = ["Kereta", "Rute", "Stasiun"] as const;
const TAB_EN = { Kereta: "Trains", Rute: "Routes", Stasiun: "Stations" };
// jadwal dirender per bagian: ribuan baris sekaligus membuat DOM besar dan animasi tersendat
const BATAS_DAFTAR = 60;

// panel bawah di HP menumpang di atas peta: satu baris info, setengah layar (peta + detail), atau penuh
const TINGGI_PANEL: Record<Panel, string> = {
  mini: "h-[calc(4.75rem+env(safe-area-inset-bottom))]",
  separuh: "h-[50dvh]",
  penuh: "h-dvh pt-[env(safe-area-inset-top)]",
};

export default function App({ onKembali, onSiap, wilayah }: { onKembali: () => void; onSiap: () => void; wilayah: IdWilayah }) {
  const { judul, atribusi, RUTE, TRIPS: trips, SEMUA_STASIUN, stasiunRute, relRute, intervalRute, tripRute, layananDi, CCTV, cctvDekat, tarifRute, berlaku } = useData();
  const ruteDari = (id: string) => RUTE.find((r) => r.id === id)!;
  const bahasa = useBahasa();
  const [now, setNow] = useState<number | null>(null);
  // pencarian perjalanan disimpan di sini, supaya tidak hilang saat melihat detail kereta
  const rencana = useRencana(wilayah, SEMUA_STASIUN);
  // tautan hasil cari rute langsung membuka tab Rute
  const [tab, setTab] = useState<(typeof TAB)[number]>(rencana.dariTautan ? "Rute" : "Kereta");
  const [q, setQ] = useState("");
  // filter arah: tujuan akhir kereta ("semua" = tanpa filter)
  const [tujuanF, setTujuanF] = useState("semua");
  // pengumuman perubahan jadwal; ditutup sekali, tidak muncul lagi di perangkat ini
  const [pengumuman, setPengumuman] = useState<Perubahan | null>(() => {
    const p = PERUBAHAN.find((x) => x.wilayah === wilayah);
    return p && ambil(`pengumuman-${p.id}`) !== "1" ? p : null;
  });
  const [salin, setSalin] = useState(false);
  const [batas, setBatas] = useState(BATAS_DAFTAR);
  const [sistem, setSistem] = useState<GrupSistem>("semua");
  const { stasiunku, setStasiunku, namaStasiunku, favorit, gantiFavorit } = useStasiunku();
  // pencarian atau rute baru = daftar kembali ke bagian pertama
  const cariBaru = (teks: string) => {
    setQ(teks);
    setBatas(BATAS_DAFTAR);
  };
  // kereta: true = terbang ke kereta terpilih lalu diikuti; selain itu kamera diam di tujuan
  const [fokus, setFokus] = useState<{ lat: number; lng: number; kereta?: boolean } | null>(null);
  const [pilih, setPilih] = useState<string | null>(null);
  const [pilihStasiun, setPilihStasiun] = useState<string | null>(null);
  const [pilihRute, setPilihRute] = useState<string | null>(null);
  const [pilihKamera, setPilihKamera] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(rencana.dariTautan ? "penuh" : "mini");
  const { lembar, pegangan } = useLembar(setPanel);
  // tema dibaca dari penyimpanan/sistem; saat render server dianggap terang
  const tema = useSyncExternalStore(langgananTema, temaEfektif, (): Tema => "terang");

  // menit bulat: panel cukup dirender ulang saat jam yang tampil berganti, bukan tiap detik
  useEffect(() => {
    const tick = () => setNow(Math.floor(menitDari(waktu())));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const kereta = useMemo(() => (now === null ? [] : keretaAktif(trips, stasiunRute, now, relRute)), [now, trips, stasiunRute, relRute]);
  const ke = (lat: number, lng: number) => setFokus({ lat, lng });
  const tripPilih = trips.find((t) => t.no === pilih);
  // Callback stabil (tanpa dependensi yang berubah tiap detik) supaya Peta yang di-memo tidak ikut render ulang
  // setiap jam berdetak; posisi kereta dihitung saat diklik.
  const bukaDetail = useCallback((no: string) => {
    const t = trips.find((x) => x.no === no);
    if (!t) return;
    setPilih(no);
    setPilihKamera(null);
    setPanel("separuh");
    setPilihStasiun(null);
    setPilihRute(null);
    const s = stasiunRute(t.rute);
    const k = posisi(t, s, menitDari(waktu()), relRute(t.rute));
    const asal = urutan(t, s)[0];
    setFokus({ lat: k?.lat ?? asal.lat, lng: k?.lng ?? asal.lng, kereta: true });
  }, [trips, stasiunRute, relRute]);
  const stasiunTerpilih = SEMUA_STASIUN.find((s) => s.kode === pilihStasiun);
  const bukaStasiun = useCallback((kode: string) => {
    const s = SEMUA_STASIUN.find((x) => x.kode === kode);
    if (!s) return;
    setPilihStasiun(kode);
    setPilihKamera(null);
    setPanel("separuh");
    setPilih(null);
    setPilihRute(null);
    setFokus({ lat: s.lat, lng: s.lng });
  }, [SEMUA_STASIUN]);
  const kameraPilih = CCTV.find((k) => k.id === pilihKamera);
  // stasiun yang sedang dibuka tetap diingat, jadi menutup kamera kembali ke stasiun itu
  const bukaKamera = useCallback((id: string) => {
    const k = CCTV.find((x) => x.id === id);
    if (!k) return;
    setPilihKamera(id);
    setPilih(null); // kalau tidak, peta kembali mengikuti kereta setelah terbang ke kamera
    setPilihRute(null);
    setPanel("separuh");
    setFokus({ lat: k.lat, lng: k.lng });
  }, [CCTV]);
  // buka dari tautan: ?kereta= atau ?stasiun= langsung membuka detailnya (wilayah sudah dipilih di Gerbang)
  // harus dideklarasikan sebelum efek penulis URL di bawah, supaya membaca URL sebelum ditulis ulang
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const kereta = p.get("kereta");
    const stasiun = p.get("stasiun");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sekali saat tautan dibuka
    if (kereta && trips.some((t) => t.no === kereta)) bukaDetail(kereta);
    else if (stasiun) bukaStasiun(stasiun);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // kereta atau stasiun yang sedang dibuka ditulis ke URL, jadi alamat di bar bisa langsung dibagikan
  useEffect(() => {
    const p = new URLSearchParams({ wilayah });
    if (tripPilih) p.set("kereta", tripPilih.no);
    else if (stasiunTerpilih) p.set("stasiun", stasiunTerpilih.kode);
    window.history.replaceState(null, "", `?${p}`);
  }, [wilayah, tripPilih, stasiunTerpilih]);
  const bagikan = async () => {
    const judulTautan = tripPilih ? tx("Kereta {0}", { 0: tripPilih.no }) : (stasiunTerpilih?.nama ?? judul);
    if (!(await bagikanTautan(window.location.href, judulTautan))) return;
    setSalin(true);
    setTimeout(() => setSalin(false), 2000);
  };

  const rutePilih = RUTE.find((r) => r.id === pilihRute);
  const infoRute = (r: Rute) => {
    const iv = intervalRute(r.id);
    return tx("{0} perjalanan · {1} stasiun{2}", { 0: tripRute(r.id).length, 1: stasiunRute(r.id).length, 2: iv ? ` ${tx("· tiap ±{0} mnt", { 0: iv })}` : "" });
  };
  // kereta pertama/terakhir (kedua arah), lama perjalanan tipikal (median), tarif bila diketahui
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
  // keberangkatan berikutnya dari Stasiunku, untuk baris ringkas di panel mini (HP)
  const berikut = useMemo(() => (now === null ? null : keberangkatan(trips, stasiunRute, stasiunku, now, 1)[0]), [now, trips, stasiunRute, stasiunku]);
  // ganti tab atau buka detail = konten masuk ulang dengan animasi
  const kunciKonten = `${tab}-${pilih ?? ""}-${pilihStasiun ?? ""}-${pilihRute ?? ""}-${pilihKamera ?? ""}`;

  return (
    <div className="group/app relative h-dvh overflow-hidden md:flex" data-lembar={panel}>
      <aside
        ref={lembar}
        className={`group/lembar absolute inset-x-0 bottom-0 z-30 flex flex-col overflow-hidden rounded-t-3xl bg-latar pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_24px_rgb(0_0_0/0.18)] transition-[height] duration-300 ease-out motion-reduce:transition-none data-[seret]:transition-none md:static md:h-full md:w-[400px] md:shrink-0 md:overflow-visible md:rounded-none md:p-0 md:shadow-none ${TINGGI_PANEL[panel]}`}
      >
        <div className="h-1 shrink-0 bg-gradient-to-r from-amber-500 via-orange-400 to-rose-500 max-md:hidden" aria-hidden="true" />
        {/* pegangan (HP): seret atau ketuk untuk mengubah tinggi; saat ringkas sekaligus menampilkan satu baris info */}
        <button
          type="button"
          {...pegangan}
          aria-label={panel === "mini" ? undefined : panel === "penuh" ? tx("Ciutkan panel") : tx("Naikkan panel")}
          aria-expanded={panel !== "mini"}
          className={`flex w-full shrink-0 touch-none flex-col items-center px-5 pt-2.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teks md:hidden ${panel === "mini" ? "h-[4.75rem]" : "h-9"}`}
        >
          <span className="h-1.5 w-10 shrink-0 rounded-full bg-garis" aria-hidden="true" />
          {panel === "mini" && (
            <span className="flex w-full flex-1 items-center justify-between gap-3 text-left">
              <span className="shrink-0 text-[16px] font-semibold tabular-nums text-teks">
                {now !== null ? `${jamDari(now)} WIB` : tx("Memuat jam…")}
              </span>
              <span className="truncate text-[14px] text-teks-redup">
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
        <header className="flex items-center gap-2 px-5 md:gap-3 md:pt-5">
          <button
            type="button"
            onClick={() => {
              // detail terbuka: panah menutup detail dulu, baru kembali ke pilihan wilayah
              if (kameraPilih) setPilihKamera(null);
              else if (adaDetail) {
                setPilih(null);
                setPilihStasiun(null);
                setPilihRute(null);
              } else onKembali();
            }}
            aria-label={adaDetail ? tx("Tutup detail") : tx("Kembali ke pilihan wilayah")}
            className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-teks transition-colors hover:bg-kartu focus-visible:outline-2 focus-visible:outline-teks"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-[18px] font-semibold tracking-tight text-teks max-md:truncate md:text-[22px]">{judul}</h1>
            <p className="mt-0.5 flex items-center gap-2 text-[14px] text-teks-redup">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-aksen opacity-75 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-aksen" />
              </span>
              {now !== null ? (
                <time className="font-semibold tabular-nums text-teks" aria-label={tx("Jam sekarang")}>
                  {jamDari(now)} WIB
                </time>
              ) : (
                tx("Memuat jam…")
              )}
            </p>
          </div>
          {(tripPilih || stasiunTerpilih) && (
            <button
              type="button"
              onClick={bagikan}
              aria-label={salin ? tx("Tautan disalin") : tx("Bagikan tautan")}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border md:h-10 md:w-10 border-garis bg-kartu text-teks transition-all hover:scale-105 hover:bg-garis focus-visible:outline-2 focus-visible:outline-teks"
            >
              {salin ? <Check className="h-[18px] w-[18px]" /> : <Share2 className="h-[18px] w-[18px]" />}
            </button>
          )}
            <button
              type="button"
              onClick={gantiTema}
              aria-label={tema === "gelap" ? tx("Pakai tema terang") : tx("Pakai tema gelap")}
              aria-pressed={tema === "gelap"}
              title={tema === "gelap" ? tx("Tema terang") : tx("Tema gelap")}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border md:h-10 md:w-10 border-garis bg-kartu text-teks transition-all hover:scale-105 hover:bg-garis focus-visible:outline-2 focus-visible:outline-teks"
            >
              {tema === "gelap" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </button>
        </header>

        {pengumuman && (
          <div role="status" className="mx-5 mt-3 flex items-start gap-3 rounded-2xl bg-kartu md:mt-4 px-4 py-3 text-[14px] leading-snug text-teks">
            <p className="min-w-0 flex-1">{tx(pengumuman.teks)}</p>
            <button
              type="button"
              onClick={() => {
                taruh(`pengumuman-${pengumuman.id}`, "1");
                setPengumuman(null);
              }}
              aria-label={tx("Tutup pengumuman")}
              className="-mr-2 -mt-1.5 grid h-11 w-11 shrink-0 md:-mr-1 md:-mt-0.5 md:h-7 md:w-7 place-items-center rounded-full text-teks-redup transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div role="group" aria-label={tx("Tampilan")} className={`mx-5 mt-3 grid h-11 shrink-0 grid-cols-3 rounded-xl bg-kartu p-1 md:mt-4 ${adaDetail ? "max-md:hidden" : ""}`}>
          {TAB.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => {
                setTab(t);
                setPilih(null);
                setPilihStasiun(null);
                setPilihRute(null);
                setPilihKamera(null);
              }}
              className={`rounded-lg text-[15px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-teks ${tab === t ? "bg-latar text-teks shadow-md" : "text-teks-redup hover:text-teks"}`}
            >
              {bahasa === "en" ? TAB_EN[t] : t}
            </button>
          ))}
        </div>

        <div className={`${adaDetail ? "hidden" : "relative"} mx-5 mt-3 md:mt-4`}>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teks-redup" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => cariBaru(e.target.value)}
            onFocus={() => setPanel("penuh")}
            placeholder={tx("Cari kereta atau stasiun")}
            aria-label={tx("Cari kereta atau stasiun")}
            className="h-11 w-full min-w-0 rounded-xl border border-garis bg-kartu py-1 pl-10 pr-3 text-base text-teks md:text-[15px] outline-none placeholder:text-teks-redup focus-visible:ring-[3px] focus-visible:ring-aksen/40"
          />
        </div>

        <div key={kunciKonten} className="masuk panel-scroll mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 md:mt-4">
          {tripPilih && (
            <Detail
              key={tripPilih.no}
              trip={tripPilih}
              rute={ruteDari(tripPilih.rute)}
              stasiun={stasiunRute(tripPilih.rute)}
              now={now}
              aktif={kereta.find((k) => k.no === tripPilih.no)}
              tarif={tarifRute(ruteDari(tripPilih.rute))}
              stasiunku={stasiunku}
              onTutup={() => setPilih(null)}
              onStasiun={(s) => {
                ke(s.lat, s.lng);
                setPanel("separuh");
              }}
            />
          )}
          {/* di HP panel ringkas menyembunyikan isi: pemutar dilepas supaya siaran tidak terus diunduh */}
          {kameraPilih && panel !== "mini" && <DetailCctv key={kameraPilih.id} kamera={kameraPilih} onTutup={() => setPilihKamera(null)} />}
          {stasiunTerpilih && !kameraPilih && (
            <DetailStasiun
              stasiun={stasiunTerpilih}
              layanan={layananDi(stasiunTerpilih.kode).join(" · ")}
              berangkat={
                now === null
                  ? []
                  : keberangkatan(trips, stasiunRute, stasiunTerpilih.kode, now).map((b) => ({ ...b, rute: ruteDari(b.trip.rute) }))
              }
              kamera={cctvDekat(stasiunTerpilih)}
              favorit={favorit.includes(stasiunTerpilih.kode)}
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
              onTutup={() => setPilihRute(null)}
              onJadwal={() => {
                setPilihRute(null);
                setTab("Kereta");
                cariBaru(rutePilih.id); // daftar kereta langsung tersaring ke rute ini (Kutoarjo & Kebumen sama-sama "PMK")
              }}
            />
          )}
          {!adaDetail && tab === "Kereta" && (
            <>
              {!q.trim() && (
                <>
                  <Terdekat now={now} onKereta={bukaDetail} onStasiun={bukaStasiun} />
                </>
              )}
              <Stasiunku stasiunku={stasiunku} setStasiunku={setStasiunku} namaStasiunku={namaStasiunku} favorit={favorit} now={now} onKereta={bukaDetail} />
              {!q.trim() && <Frekuensi now={now} />}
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
          {!adaDetail && tab === "Rute" && <TabRute q={q} sistem={sistem} setSistem={setSistem} infoRute={infoRute} onRute={setPilihRute} perencana={<CariPerjalanan now={now} asalBawaan={stasiunku} rencana={rencana} onKereta={bukaDetail} />} />}
          {!adaDetail && tab === "Stasiun" && <TabStasiun q={q} onStasiun={bukaStasiun} />}
          {/* di HP footer disembunyikan; disclaimer tetap terlihat di bagian bawah daftar */}
          <p className="mt-4 text-[12px] leading-snug text-teks-redup md:hidden">
            {tx("Posisi kereta adalah perkiraan menurut jadwal, bukan lokasi GPS. Jadwal berlaku sejak")} {tx(berlaku)}{tx(". Data peta © kontributor OpenStreetMap ·")} {tx(atribusi)} ·{" "}
            <Link href="/tentang" className="underline underline-offset-2">
              {tx("Tentang")}
            </Link>{" "}
            · <TombolBahasa />
          </p>
        </div>

        <footer className="hidden border-t border-garis px-5 py-3 text-[12px] leading-snug text-teks-redup md:block">
          {tx("Posisi kereta adalah perkiraan menurut jadwal, bukan lokasi GPS. Jadwal berlaku sejak")} {tx(berlaku)}{tx(". Data peta © kontributor OpenStreetMap ·")} {tx(atribusi)} {tx("· Tidak berafiliasi dengan KAI Commuter ·")}{" "}
          <Link href="/tentang" className="underline underline-offset-2 hover:text-teks">
            {tx("Tentang")}
          </Link>{" "}
          · <TombolBahasa />
        </footer>
        </div>
      </aside>

      <main className="absolute inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] top-0 isolate md:static md:min-h-0 md:flex-1">
        <Peta
          gelap={tema === "gelap"}
          fokus={fokus}
          pilihan={tripPilih ?? null}
          onPilih={bukaDetail}
          onPilihStasiun={bukaStasiun}
          onPilihKamera={bukaKamera}
          sistem={sistem}
          stasiun={pilihStasiun}
          onSiap={onSiap}
          tertutup={panel !== "mini"}
          tersembunyi={panel === "penuh"}
        />
      </main>
    </div>
  );
}
