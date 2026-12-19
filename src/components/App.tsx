"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { jamDari, keberangkatan, keretaAktif, menitDari, menitTrip, posisi, status, urutan, type Keberangkatan } from "@/lib/posisi";
import type { GrupSistem, IdWilayah } from "@/lib/data";
import { waktu } from "@/lib/jam";
import { PERUBAHAN, type Perubahan } from "@/lib/perubahan";
import { useData } from "@/lib/konteks";
import Detail, { BadgeRute, DetailRute, DetailStasiun, FotoThumb, IkonRute, formatLagi } from "./Detail";
import Frekuensi from "./Frekuensi";
import Terdekat from "./Terdekat";
import { ArrowLeft, Check, ChevronDown, ChevronUp, Maximize2, Minimize2, Moon, Search, Share2, Sun, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Rute } from "@/data/rute";
import { gantiTema, langgananTema, temaEfektif, type Tema } from "@/lib/tema";

// MapLibre butuh window, jadi peta tidak dirender di server
const Peta = dynamic(() => import("./Peta"), { ssr: false });

const TAB = ["Kereta", "Rute", "Stasiun"] as const;
// jadwal dirender per bagian: ribuan baris sekaligus membuat DOM besar dan animasi tersendat
const BATAS_DAFTAR = 60;

// panel bawah di HP: hanya satu baris info (peta terlihat penuh) atau satu layar penuh; tidak ada setengah layar
type Panel = "mini" | "penuh";
const ALTURA: Record<Panel, string> = {
  mini: "h-[4.25rem]",
  penuh: "fixed inset-0 z-40 h-dvh md:static md:z-auto",
};

// pesan saat pencarian tidak menemukan apa pun
function KosongCari({ teks }: { teks: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-kartu px-4 py-8 text-center">
      <span className="mb-3 grid h-11 w-11 place-items-center rounded-full bg-latar text-teks-redup ring-1 ring-garis">
        <Search className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="text-[15px] font-medium text-teks">Tidak ada hasil untuk “{teks}”</p>
      <p className="mt-1 text-[13px] text-teks-redup">Coba nama stasiun, nomor kereta, atau jam.</p>
    </div>
  );
}

export default function App({ onKembali, wilayah }: { onKembali: () => void; wilayah: IdWilayah }) {
  const { judul, atribusi, RUTE, TRIPS: trips, SEMUA_STASIUN, stasiunRute, relRute, intervalRute, layananDi, grupRute } = useData();
  const ruteDari = (id: string) => RUTE.find((r) => r.id === id)!;
  const [now, setNow] = useState<number | null>(null);
  const [tab, setTab] = useState<(typeof TAB)[number]>("Kereta");
  const [q, setQ] = useState("");
  // filter arah: tujuan akhir kereta ("semua" = tanpa filter)
  const [tujuanF, setTujuanF] = useState("semua");
  // pengumuman perubahan jadwal; ditutup sekali, tidak muncul lagi di perangkat ini
  const [pengumuman, setPengumuman] = useState<Perubahan | null>(() => {
    const p = PERUBAHAN.find((x) => x.wilayah === wilayah);
    return p && window.localStorage.getItem(`pengumuman-${p.id}`) !== "1" ? p : null;
  });
  const [salin, setSalin] = useState(false);
  const [batas, setBatas] = useState(BATAS_DAFTAR);
  const [sistem, setSistem] = useState<GrupSistem>("semua");
  // kartu Stasiunku: stasiun pilihan disimpan di perangkat per wilayah
  const KUNCI_STASIUNKU = `stasiunku-${judul}`;
  const [stasiunku, setStasiunku] = useState<string>(() => {
    const simpan = typeof window !== "undefined" ? window.localStorage.getItem(KUNCI_STASIUNKU) : null;
    if (simpan && SEMUA_STASIUN.some((x) => x.kode === simpan)) return simpan;
    return (SEMUA_STASIUN.find((x) => x.nama === "Tanah Abang") ?? SEMUA_STASIUN[0]).kode;
  });
  useEffect(() => {
    window.localStorage.setItem(KUNCI_STASIUNKU, stasiunku);
  }, [KUNCI_STASIUNKU, stasiunku]);
  // pencarian atau rute baru = daftar kembali ke bagian pertama
  useEffect(() => setBatas(BATAS_DAFTAR), [q]);
  const [fokus, setFokus] = useState<{ lat: number; lng: number } | null>(null);
  const [pilih, setPilih] = useState<string | null>(null);
  const [pilihStasiun, setPilihStasiun] = useState<string | null>(null);
  const [pilihRute, setPilihRute] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>("mini");
  // tema dibaca dari penyimpanan/sistem; saat render server dianggap terang
  const tema = useSyncExternalStore(langgananTema, temaEfektif, (): Tema => "terang");

  useEffect(() => {
    const tick = () => setNow(menitDari(waktu()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const kereta = now === null ? [] : keretaAktif(trips, stasiunRute, now, relRute);
  const cari = q.trim().toLowerCase();
  const cocok = (s: string) => s.toLowerCase().includes(cari);
  const ke = (lat: number, lng: number) => setFokus({ lat, lng });
  const tripPilih = trips.find((t) => t.no === pilih);
  // Callback stabil (tanpa dependensi yang berubah tiap detik) supaya Peta yang di-memo tidak ikut render ulang
  // setiap jam berdetak; posisi kereta dihitung saat diklik.
  const bukaDetail = useCallback((no: string) => {
    const t = trips.find((x) => x.no === no);
    if (!t) return;
    setPilih(no);
    setPilihStasiun(null);
    setPilihRute(null);
    const s = stasiunRute(t.rute);
    const k = posisi(t, s, menitDari(waktu()), relRute(t.rute));
    const asal = urutan(t, s)[0];
    setFokus({ lat: k?.lat ?? asal.lat, lng: k?.lng ?? asal.lng });
  }, [trips, stasiunRute, relRute]);
  const stasiunTerpilih = SEMUA_STASIUN.find((s) => s.kode === pilihStasiun);
  const bukaStasiun = useCallback((kode: string) => {
    const s = SEMUA_STASIUN.find((x) => x.kode === kode);
    if (!s) return;
    setPilihStasiun(kode);
    setPilih(null);
    setPilihRute(null);
    setFokus({ lat: s.lat, lng: s.lng });
  }, [SEMUA_STASIUN]);
  // buka dari tautan: ?kereta= atau ?stasiun= langsung membuka detailnya (wilayah sudah dipilih di Gerbang)
  // harus dideklarasikan sebelum efek penulis URL di bawah, supaya membaca URL sebelum ditulis ulang
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const kereta = p.get("kereta");
    const stasiun = p.get("stasiun");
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
  // Web Share bila ada (ponsel), selain itu salin ke papan klip
  const bagikan = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) return await navigator.share({ title: tripPilih ? `Kereta ${tripPilih.no}` : (stasiunTerpilih?.nama ?? judul), url });
      await navigator.clipboard.writeText(url);
      setSalin(true);
      setTimeout(() => setSalin(false), 2000);
    } catch {
      // dibatalkan pengguna, atau akses papan klip ditolak
    }
  };

  const rutePilih = RUTE.find((r) => r.id === pilihRute);
  const infoRute = (r: Rute) => {
    const iv = intervalRute(r.id);
    return `${trips.filter((t) => t.rute === r.id).length} perjalanan · ${stasiunRute(r.id).length} stasiun${iv ? ` · tiap ±${iv} mnt` : ""}`;
  };
  // kereta pertama/terakhir (kedua arah), lama perjalanan tipikal (median), tarif bila diketahui
  const ringkasRute = (r: Rute): [string, string][] => {
    const tarif: [string, string][] = r.tarif ? [["Tarif", r.tarif]] : [];
    const ts = trips.filter((t) => t.rute === r.id).map(menitTrip);
    if (!ts.length) return tarif;
    const awal = ts.map((m) => m[0]).sort((a, b) => a - b);
    const durasi = ts.map((m) => m[m.length - 1] - m[0]).sort((a, b) => a - b);
    const iv = intervalRute(r.id);
    return [
      ["Kereta pertama", jamDari(awal[0])],
      ["Kereta terakhir", jamDari(awal[awal.length - 1])],
      ["Lama perjalanan", `±${durasi[Math.floor(durasi.length / 2)]} mnt`],
      ...(iv ? [["Tiap", `±${iv} mnt`] as [string, string]] : []),
      ...tarif,
    ];
  };
  const adaDetail = Boolean(tripPilih || stasiunTerpilih || rutePilih);

  // daftar yang sudah disaring pencarian; kereta yang sedang berjalan di atas, lalu yang paling dekat berangkat
  // dihitung ulang hanya saat menit berganti (urutan tidak perlu tiap detik)
  const menitBulat = now === null ? null : Math.floor(now);
  // pilihan arah mengikuti sistem yang dipilih; bila arah lama tidak ada lagi, kembali ke "semua"
  const tujuanList = useMemo(
    () => [...new Set(trips.filter((t) => sistem === "semua" || grupRute(t.rute) === sistem).map((t) => t.tujuan))].sort((a, b) => a.localeCompare(b)),
    [trips, sistem, grupRute],
  );
  const tujuanAktif = tujuanList.includes(tujuanF) ? tujuanF : "semua";
  const daftarKereta = useMemo(() => {
    const hasil = trips.filter(
      (t) =>
        (sistem === "semua" || grupRute(t.rute) === sistem) &&
        (tujuanAktif === "semua" || t.tujuan === tujuanAktif) &&
        (cocok(t.no) || cocok(t.rute) || cocok(t.tujuan) || cocok(ruteDari(t.rute).layanan) || t.jam.some(cocok)),
    );
    if (menitBulat === null) return hasil;
    return hasil
      .map((t) => ({
        t,
        k: posisi(t, stasiunRute(t.rute), menitBulat, relRute(t.rute)) ? -1 : (menitTrip(t)[0] - menitBulat + 1440) % 1440,
      }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trips, cari, RUTE, sistem, tujuanAktif, grupRute, menitBulat, stasiunRute, relRute]);
  // jumlah kereta per kelompok sistem (untuk chip); chip hanya tampil bila ada MRT atau LRT
  const jumlahGrup = useMemo(() => {
    const j = { semua: trips.length, krl: 0, mrt: 0, lrt: 0 };
    for (const t of trips) j[grupRute(t.rute)]++;
    return j;
  }, [trips, grupRute]);
  const adaCampuran = jumlahGrup.mrt + jumlahGrup.lrt > 0;
  // tombol filter sistem (KRL / MRT / LRT), dipakai bersama di tab Kereta dan Rute
  const chipSistem = adaCampuran ? (
              <div role="group" aria-label="Filter sistem" className="mb-3 flex flex-wrap gap-2">
                {(["semua", "krl", "mrt", "lrt"] as const)
                  .filter((g) => g === "semua" || jumlahGrup[g] > 0)
                  .map((g) => (
                    <button
                      key={g}
                      type="button"
                      aria-pressed={sistem === g}
                      onClick={() => setSistem(g)}
                      className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-teks ${
                        sistem === g ? "bg-teks text-latar" : "bg-kartu text-teks hover:bg-hover"
                      }`}
                    >
                      {g === "semua" ? "Semua" : g.toUpperCase()} <span className="tabular-nums opacity-70">{jumlahGrup[g]}</span>
                    </button>
                  ))}
              </div>
  ) : null;
  // papan Stasiunku: keberangkatan berikutnya dari stasiun pilihan, dikelompokkan per tujuan
  // dihitung ulang hanya saat menit berganti (tampilan hanya menit), bukan tiap detik
  const arahStasiunku = useMemo(() => {
    const arah = new Map<string, Keberangkatan[]>();
    if (menitBulat === null) return arah;
    for (const b of keberangkatan(trips, stasiunRute, stasiunku, menitBulat, 16)) {
      const a = arah.get(b.trip.tujuan) ?? [];
      if (a.length < 2) a.push(b);
      arah.set(b.trip.tujuan, a);
    }
    return arah;
  }, [menitBulat, stasiunku, trips, stasiunRute]);
  const namaStasiunku = SEMUA_STASIUN.find((x) => x.kode === stasiunku)?.nama ?? "";
  // keberangkatan berikutnya dari Stasiunku, untuk baris ringkas di panel mini (HP)
  const berikut = menitBulat === null ? null : keberangkatan(trips, stasiunRute, stasiunku, menitBulat, 1)[0];
  const daftarRute = RUTE.filter(
    (r) => (sistem === "semua" || grupRute(r.id) === sistem) && (cocok(r.ke) || cocok(r.layanan)),
  );
  const daftarStasiun = SEMUA_STASIUN.filter((s) => cocok(s.nama) || cocok(s.kode));
  // ganti tab atau buka detail = konten masuk ulang dengan animasi
  const kunciKonten = `${tab}-${pilih ?? ""}-${pilihStasiun ?? ""}-${pilihRute ?? ""}`;

  const baris =
    "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teks";

  return (
    <div className="flex h-dvh flex-col-reverse md:flex-row">
      <aside
        className={`flex w-full shrink-0 flex-col overflow-hidden bg-latar pb-[env(safe-area-inset-bottom)] transition-[height] duration-300 ease-out motion-reduce:transition-none md:h-full md:w-[400px] md:overflow-visible ${ALTURA[panel]}`}
      >
        <div className="h-1 shrink-0 bg-gradient-to-r from-amber-500 via-orange-400 to-rose-500" aria-hidden="true" />
        {/* mode mini (HP): hanya satu baris info; ketuk untuk membuka */}
        <button
          type="button"
          onClick={() => setPanel("penuh")}
          aria-label="Buka panel jadwal"
          className={`${panel === "mini" ? "flex" : "hidden"} min-h-0 flex-1 items-center justify-between gap-3 px-5 text-left md:hidden`}
        >
          <span className="shrink-0 text-[16px] font-semibold tabular-nums text-teks">
            {now !== null ? `${jamDari(now)} WIB` : "Memuat jam…"}
          </span>
          {/* kereta/stasiun yang dipilih dari peta tampil di baris ini, peta tetap terlihat */}
          <span className="truncate text-[14px] text-teks-redup">
            {tripPilih
              ? `Kereta ${tripPilih.no} → ${tripPilih.tujuan}`
              : stasiunTerpilih
                ? stasiunTerpilih.nama
                : berikut
                  ? `${namaStasiunku} · ${berikut.jam} ke ${berikut.trip.tujuan}`
                  : `${kereta.length} kereta berjalan`}
          </span>
          <ChevronUp className="h-5 w-5 shrink-0 text-teks-redup" aria-hidden="true" />
        </button>
        {/* pegangan (HP): ciutkan ke satu baris atau turunkan dari layar penuh */}
        <button
          type="button"
          onClick={() => setPanel("mini")}
          aria-label={panel === "penuh" ? "Turunkan dari layar penuh" : "Ciutkan panel"}
          className={`${panel === "mini" ? "hidden" : "flex"} w-full shrink-0 flex-col items-center gap-0.5 pb-1 pt-2 focus-visible:outline-2 focus-visible:outline-teks md:hidden`}
        >
          <span className="h-1.5 w-10 rounded-full bg-garis" aria-hidden="true" />
          <ChevronDown className="h-4 w-4 text-teks-redup" aria-hidden="true" />
        </button>
        <div className={`${panel === "mini" ? "hidden md:flex" : "flex"} min-h-0 flex-1 flex-col`}>
        <header className="flex items-center gap-3 px-5 pt-5">
          <button
            type="button"
            onClick={() => {
              // detail terbuka: panah menutup detail dulu, baru kembali ke pilihan wilayah
              if (adaDetail) {
                setPilih(null);
                setPilihStasiun(null);
                setPilihRute(null);
              } else onKembali();
            }}
            aria-label={adaDetail ? "Tutup detail" : "Kembali ke pilihan wilayah"}
            className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-teks transition-colors hover:bg-kartu focus-visible:outline-2 focus-visible:outline-teks"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] font-semibold tracking-tight text-teks">{judul}</h1>
            <p className="mt-0.5 flex items-center gap-2 text-[14px] text-teks-redup">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-aksen opacity-75 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-aksen" />
              </span>
              {now !== null ? (
                <time className="font-semibold tabular-nums text-teks" aria-label="Jam sekarang">
                  {jamDari(now)} WIB
                </time>
              ) : (
                "Memuat jam…"
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPanel((p) => (p === "penuh" ? "mini" : "penuh"))}
            aria-label={panel === "penuh" ? "Keluar layar penuh" : "Layar penuh"}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-garis bg-kartu text-teks md:hidden"
          >
            {panel === "penuh" ? <Minimize2 className="h-[18px] w-[18px]" /> : <Maximize2 className="h-[18px] w-[18px]" />}
          </button>
          {(tripPilih || stasiunTerpilih) && (
            <button
              type="button"
              onClick={bagikan}
              aria-label={salin ? "Tautan disalin" : "Bagikan tautan"}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-garis bg-kartu text-teks transition-all hover:scale-105 hover:bg-garis focus-visible:outline-2 focus-visible:outline-teks"
            >
              {salin ? <Check className="h-[18px] w-[18px]" /> : <Share2 className="h-[18px] w-[18px]" />}
            </button>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={gantiTema}
                aria-label={tema === "gelap" ? "Pakai tema terang" : "Pakai tema gelap"}
                aria-pressed={tema === "gelap"}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-garis bg-kartu text-teks transition-all hover:scale-105 hover:bg-garis focus-visible:outline-2 focus-visible:outline-teks"
              >
                {tema === "gelap" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
              </button>
            </TooltipTrigger>
            <TooltipContent>{tema === "gelap" ? "Tema terang" : "Tema gelap"}</TooltipContent>
          </Tooltip>
        </header>

        {pengumuman && (
          <div role="status" className="mx-5 mt-4 flex items-start gap-3 rounded-2xl bg-kartu px-4 py-3 text-[14px] leading-snug text-teks">
            <p className="min-w-0 flex-1">{pengumuman.teks}</p>
            <button
              type="button"
              onClick={() => {
                window.localStorage.setItem(`pengumuman-${pengumuman.id}`, "1");
                setPengumuman(null);
              }}
              aria-label="Tutup pengumuman"
              className="-mr-1 -mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-teks-redup transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as (typeof TAB)[number]);
            setPilih(null);
            setPilihStasiun(null);
            setPilihRute(null);
          }}
          className="mx-5 mt-4"
        >
          <TabsList aria-label="Tampilan" className="grid !h-11 w-full grid-cols-3 rounded-xl bg-kartu p-1">
            {TAB.map((t) => (
              <TabsTrigger
                key={t}
                value={t}
                className="rounded-lg text-[15px] font-medium text-teks-redup hover:text-teks data-[state=active]:bg-latar data-[state=active]:text-teks data-[state=active]:shadow-md"
              >
                {t}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className={`${adaDetail ? "hidden" : "relative"} mx-5 mt-4`}>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teks-redup" aria-hidden="true" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari kereta atau stasiun"
            aria-label="Cari kereta atau stasiun"
            className="h-11 rounded-xl border-garis bg-kartu pl-10 text-[15px] text-teks placeholder:text-teks-redup focus-visible:ring-aksen/40 md:text-[15px]"
          />
        </div>

        <div key={kunciKonten} className="masuk panel-scroll mt-4 min-h-0 flex-1 overflow-y-auto px-5 pb-4">
          {tripPilih && (
            <Detail
              key={tripPilih.no}
              trip={tripPilih}
              rute={ruteDari(tripPilih.rute)}
              stasiun={stasiunRute(tripPilih.rute)}
              now={now}
              aktif={kereta.find((k) => k.no === tripPilih.no)}
              onTutup={() => setPilih(null)}
              onStasiun={(s) => ke(s.lat, s.lng)}
            />
          )}
          {stasiunTerpilih && (
            <DetailStasiun
              stasiun={stasiunTerpilih}
              layanan={layananDi(stasiunTerpilih.kode).join(" · ")}
              berangkat={
                now === null
                  ? []
                  : keberangkatan(trips, stasiunRute, stasiunTerpilih.kode, now).map((b) => ({ ...b, rute: ruteDari(b.trip.rute) }))
              }
              onKereta={bukaDetail}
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
                setQ(rutePilih.id); // daftar kereta langsung tersaring ke rute ini (Kutoarjo & Kebumen sama-sama "PMK")
              }}
            />
          )}
          {!adaDetail && tab === "Kereta" && (
            <>
              {!cari && (
                <>
                  <Terdekat now={now} onKereta={bukaDetail} onStasiun={bukaStasiun} />
                  {/* di HP grafik disembunyikan supaya daftar kereta punya ruang */}
                  <div className="hidden md:block">
                    <Frekuensi now={now} />
                  </div>
                </>
              )}
              <section aria-label="Stasiunku" className="mb-4 rounded-2xl bg-kartu p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium uppercase tracking-wide text-teks-redup">Stasiunku</p>
                    <p className="truncate text-[18px] font-semibold text-teks">{namaStasiunku}</p>
                  </div>
                  <label className="shrink-0 text-[13px] font-medium text-aksen-teks">
                    <span className="sr-only">Pilih stasiun</span>
                    <select
                      value={stasiunku}
                      onChange={(e) => setStasiunku(e.target.value)}
                      className="max-w-[11rem] rounded-lg bg-latar px-2 py-1.5 text-[13px] text-teks ring-1 ring-garis focus-visible:outline-2 focus-visible:outline-aksen"
                    >
                      {[...SEMUA_STASIUN]
                        .sort((a, b) => a.nama.localeCompare(b.nama))
                        .map((x) => (
                          <option key={x.kode} value={x.kode}>
                            {x.nama}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
                {now === null ? (
                  <p className="mt-3 text-[14px] text-teks-redup">Memuat jadwal…</p>
                ) : arahStasiunku.size === 0 ? (
                  <p className="mt-3 text-[14px] text-teks-redup">Tidak ada keberangkatan lagi hari ini.</p>
                ) : (
                  [...arahStasiunku.entries()].slice(0, 4).map(([tujuan, daftar]) => (
                    <div key={tujuan} className="mt-3 border-t border-garis pt-3 first:mt-2 first:border-0 first:pt-0">
                      <p className="mb-1 text-[13px] text-teks-redup">Ke {tujuan}</p>
                      <ul className="space-y-1">
                        {daftar.map((b) => {
                          const r = ruteDari(b.trip.rute);
                          return (
                            <li key={b.trip.no}>
                              <button
                                type="button"
                                onClick={() => bukaDetail(b.trip.no)}
                                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks"
                              >
                                <span
                                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white"
                                  style={{ background: r.warna }}
                                  aria-hidden="true"
                                >
                                  {r.singkat}
                                </span>
                                <span className="min-w-0 flex-1 truncate text-[14px] text-teks">{b.trip.no}</span>
                                <span className="text-[15px] font-semibold tabular-nums text-teks">{b.jam}</span>
                                <span className="w-14 text-right text-[12px] tabular-nums text-teks-redup">{formatLagi(b.lagi)}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))
                )}
              </section>
              {chipSistem}
              {tujuanList.length > 1 && (
                <label className="mb-3 flex items-center gap-2 text-[14px] text-teks-redup">
                  <span className="shrink-0">Arah</span>
                  <select
                    value={tujuanAktif}
                    onChange={(e) => setTujuanF(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg bg-kartu px-2.5 py-2 text-[14px] text-teks ring-1 ring-garis focus-visible:outline-2 focus-visible:outline-aksen"
                  >
                    <option value="semua">Semua tujuan</option>
                    {tujuanList.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="mb-2 flex items-baseline justify-between">
                <h2 className="text-[17px] font-semibold text-teks">Jadwal hari ini</h2>
                <span className="text-[13px] text-teks-redup">
                  {trips.length} kereta · {kereta.length} berjalan
                </span>
              </div>
              <ul className="divide-y divide-garis overflow-hidden rounded-2xl bg-kartu">
                {now === null
                  ? // jadwal belum siap (sebelum jam pertama terbaca): kerangka kosong
                    Array.from({ length: 5 }, (_, i) => (
                      <li key={i} className="p-3" aria-hidden="true">
                        <Skeleton className="h-11 w-full rounded-xl" />
                      </li>
                    ))
                  : daftarKereta.slice(0, batas).map((t, i) => {
                    const r = ruteDari(t.rute);
                    const k = kereta.find((x) => x.no === t.no);
                    const st = status(t, stasiunRute(t.rute), now);
                    const asal = urutan(t, stasiunRute(t.rute))[0];
                    return (
                      <li key={t.no} className="masuk" style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}>
                        <button
                          type="button"
                          className={`${baris} ${st === "berjalan" ? "bg-gradient-to-r from-aksen/20 to-transparent shadow-[inset_3px_0_0_var(--aksen)]" : ""}`}
                          onClick={() => bukaDetail(t.no)}
                        >
                          <IkonRute rute={r} />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[16px] font-medium text-teks">
                              {t.jam[0]} → {t.jam[t.jam.length - 1]}
                            </span>
                            <span className="block truncate text-[14px] text-teks-redup">
                              {t.no} ·{" "}
                              {k
                                ? k.berhenti
                                  ? `Berhenti di ${k.berikutnya}, berangkat ${k.tiba}`
                                  : `Menuju ${k.berikutnya}, tiba ${k.tiba}`
                                : `${asal.nama} → ${t.tujuan}`}
                            </span>
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${
                              st === "berjalan"
                                ? "bg-aksen text-stone-900"
                                : st === "belum"
                                  ? "bg-latar text-teks ring-1 ring-garis"
                                  : "bg-garis text-teks-redup"
                            }`}
                          >
                            {st === "berjalan"
                              ? "Berjalan"
                              : st === "belum"
                                ? now !== null && menitTrip(t)[0] - now < 60
                                  ? `Berangkat ${formatLagi(menitTrip(t)[0] - now)}`
                                  : "Belum berangkat"
                                : "Selesai"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
              {daftarKereta.length > batas && (
                <button
                  type="button"
                  onClick={() => setBatas((b) => b + BATAS_DAFTAR)}
                  className="mt-3 w-full rounded-xl bg-kartu px-4 py-3 text-[14px] font-medium text-teks transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks"
                >
                  Tampilkan lebih banyak ({daftarKereta.length - batas} lagi)
                </button>
              )}
              {now !== null && daftarKereta.length === 0 && <KosongCari teks={q} />}
            </>
          )}

          {!adaDetail && tab === "Rute" && (
            <>
              <div className="mb-2 flex items-baseline justify-between">
                <h2 className="text-[17px] font-semibold text-teks">Commuter Line</h2>
                <span className="text-[13px] text-teks-redup">{daftarRute.length} rute</span>
              </div>
              {chipSistem && <div className="mb-3">{chipSistem}</div>}
              <ul className="divide-y divide-garis overflow-hidden rounded-2xl bg-kartu">
                {daftarRute.map((r) => (
                  <li key={r.id}>
                    <button type="button" className={baris} onClick={() => setPilihRute(r.id)}>
                      <IkonRute rute={r} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] font-medium text-teks">
                          {r.dari} → {r.ke}
                        </span>
                        <span className="mt-0.5 block">
                          <BadgeRute rute={r} />
                        </span>
                        <span className="mt-0.5 block text-[14px] text-teks-redup">{infoRute(r)}</span>
                      </span>
                      <FotoThumb kunci={r.foto} />
                    </button>
                  </li>
                ))}
              </ul>
              {daftarRute.length === 0 && <KosongCari teks={q} />}
            </>
          )}

          {!adaDetail && tab === "Stasiun" && (
            <>
              <ul className="divide-y divide-garis overflow-hidden rounded-2xl bg-kartu">
                {daftarStasiun.map((s) => (
                  <li key={s.kode}>
                    <button type="button" className={baris} onClick={() => bukaStasiun(s.kode)}>
                      <span className="w-10 shrink-0 text-[13px] font-semibold text-teks-redup">{s.kode}</span>
                      <span className="text-[16px] font-medium text-teks">{s.nama}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {daftarStasiun.length === 0 && <KosongCari teks={q} />}
            </>
          )}
          {/* di HP footer disembunyikan; disclaimer tetap terlihat di bagian bawah daftar */}
          <p className="mt-4 text-[12px] leading-snug text-teks-redup md:hidden">
            Posisi kereta adalah perkiraan menurut jadwal, bukan lokasi GPS.
          </p>
        </div>

        <footer className="hidden border-t border-garis px-5 py-3 text-[12px] leading-snug text-teks-redup md:block">
          Posisi kereta adalah perkiraan menurut jadwal, bukan lokasi GPS. Data peta © kontributor OpenStreetMap · {atribusi} · Tidak berafiliasi dengan KAI Commuter
        </footer>
        </div>
      </aside>

      <main className="min-h-0 flex-1">
        <Peta
          gelap={tema === "gelap"}
          fokus={fokus}
          pilihan={tripPilih ?? null}
          onPilih={bukaDetail}
          onPilihStasiun={bukaStasiun}
          sistem={sistem}
          stasiun={pilihStasiun}
        />
      </main>
    </div>
  );
}
