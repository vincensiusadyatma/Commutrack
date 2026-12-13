"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { jamDari, keberangkatan, keretaAktif, menitDari, menitTrip, posisi, status, urutan } from "@/lib/posisi";
import { SEMUA_STASIUN, TRIPS as trips, intervalRute, layananDi, relRute, stasiunRute } from "@/lib/data";
import Detail, { BadgeRute, DetailRute, DetailStasiun, FotoThumb, IkonRute, formatLagi } from "./Detail";
import Frekuensi from "./Frekuensi";
import Terdekat from "./Terdekat";
import { ChevronDown, ChevronUp, Maximize2, Minimize2, Moon, Search, Sun } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { RUTE, type Rute } from "@/data/rute";
import { gantiTema, langgananTema, temaEfektif, type Tema } from "@/lib/tema";

// MapLibre butuh window, jadi peta tidak dirender di server
const Peta = dynamic(() => import("./Peta"), { ssr: false });

const ruteDari = (id: string) => RUTE.find((r) => r.id === id)!;
const TAB = ["Kereta", "Rute", "Stasiun"] as const;

// panel bawah di HP: satu baris info, setengah layar, atau satu layar penuh (di atas peta)
type Panel = "mini" | "setengah" | "penuh";
const ALTURA: Record<Panel, string> = {
  mini: "h-[4.25rem]",
  setengah: "h-[58dvh]",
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

export default function App() {
  const [now, setNow] = useState<number | null>(null);
  const [tab, setTab] = useState<(typeof TAB)[number]>("Kereta");
  const [q, setQ] = useState("");
  const [fokus, setFokus] = useState<{ lat: number; lng: number } | null>(null);
  const [pilih, setPilih] = useState<string | null>(null);
  const [pilihStasiun, setPilihStasiun] = useState<string | null>(null);
  const [pilihRute, setPilihRute] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>("setengah");
  // tema dibaca dari penyimpanan/sistem; saat render server dianggap terang
  const tema = useSyncExternalStore(langgananTema, temaEfektif, (): Tema => "terang");

  useEffect(() => {
    const tick = () => setNow(menitDari(new Date()));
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
    setPanel((p) => (p === "mini" ? "setengah" : p));
    setPilihStasiun(null);
    setPilihRute(null);
    const s = stasiunRute(t.rute);
    const k = posisi(t, s, menitDari(new Date()), relRute(t.rute));
    const asal = urutan(t, s)[0];
    setFokus({ lat: k?.lat ?? asal.lat, lng: k?.lng ?? asal.lng });
  }, []);
  const stasiunTerpilih = SEMUA_STASIUN.find((s) => s.kode === pilihStasiun);
  const bukaStasiun = useCallback((kode: string) => {
    const s = SEMUA_STASIUN.find((x) => x.kode === kode);
    if (!s) return;
    setPilihStasiun(kode);
    setPanel((p) => (p === "mini" ? "setengah" : p));
    setPilih(null);
    setPilihRute(null);
    setFokus({ lat: s.lat, lng: s.lng });
  }, []);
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

  // daftar yang sudah disaring pencarian
  const daftarKereta = trips.filter(
    (t) => cocok(t.no) || cocok(t.rute) || cocok(t.tujuan) || cocok(ruteDari(t.rute).layanan) || t.jam.some(cocok),
  );
  const daftarRute = RUTE.filter((r) => cocok(r.ke) || cocok(r.layanan));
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
          onClick={() => setPanel("setengah")}
          aria-label="Buka panel jadwal"
          className={`${panel === "mini" ? "flex" : "hidden"} min-h-0 flex-1 items-center justify-between gap-3 px-5 text-left md:hidden`}
        >
          <span className="shrink-0 text-[16px] font-semibold tabular-nums text-teks">
            {now !== null ? `${jamDari(now)} WIB` : "Memuat jam…"}
          </span>
          <span className="truncate text-[14px] text-teks-redup">{kereta.length} kereta berjalan</span>
          <ChevronUp className="h-5 w-5 shrink-0 text-teks-redup" aria-hidden="true" />
        </button>
        {/* pegangan (HP): ciutkan ke satu baris atau turunkan dari layar penuh */}
        <button
          type="button"
          onClick={() => setPanel((p) => (p === "penuh" ? "setengah" : "mini"))}
          aria-label={panel === "penuh" ? "Turunkan dari layar penuh" : "Ciutkan panel"}
          className={`${panel === "mini" ? "hidden" : "flex"} w-full shrink-0 flex-col items-center gap-0.5 pb-1 pt-2 focus-visible:outline-2 focus-visible:outline-teks md:hidden`}
        >
          <span className="h-1.5 w-10 rounded-full bg-garis" aria-hidden="true" />
          <ChevronDown className="h-4 w-4 text-teks-redup" aria-hidden="true" />
        </button>
        <div className={`${panel === "mini" ? "hidden md:flex" : "flex"} min-h-0 flex-1 flex-col`}>
        <header className="flex items-center gap-3 px-5 pt-5">
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] font-semibold tracking-tight text-teks">Commuter Jogja Live</h1>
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
            onClick={() => setPanel((p) => (p === "penuh" ? "setengah" : "penuh"))}
            aria-label={panel === "penuh" ? "Keluar layar penuh" : "Layar penuh"}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-garis bg-kartu text-teks md:hidden"
          >
            {panel === "penuh" ? <Minimize2 className="h-[18px] w-[18px]" /> : <Maximize2 className="h-[18px] w-[18px]" />}
          </button>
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

        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as (typeof TAB)[number]);
            setQ(""); // pencarian (mis. hasil "Lihat jadwal") tidak terbawa ke tab lain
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
                  : daftarKereta.map((t, i) => {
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
              {now !== null && daftarKereta.length === 0 && <KosongCari teks={q} />}
            </>
          )}

          {!adaDetail && tab === "Rute" && (
            <>
              <div className="mb-2 flex items-baseline justify-between">
                <h2 className="text-[17px] font-semibold text-teks">Commuter Line</h2>
                <span className="text-[13px] text-teks-redup">{RUTE.length} rute</span>
              </div>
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
        </div>

        <footer className="hidden border-t border-garis px-5 py-3 text-[12px] leading-snug text-teks-redup md:block">
          Posisi kereta adalah perkiraan menurut jadwal, bukan lokasi GPS. Data peta © kontributor OpenStreetMap · Jadwal: tiptip.id, Kompas, Tribun Jogja, Metro TV · Tidak berafiliasi dengan KAI Commuter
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
        />
      </main>
    </div>
  );
}
