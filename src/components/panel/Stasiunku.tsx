import { tx } from "@/lib/bahasa";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, LocateFixed } from "lucide-react";
import { useData } from "@/lib/konteks";
import { formatLagi, jamDari, keberangkatan, type Keberangkatan, type Stasiun } from "@/lib/posisi";
import { ambil, taruh } from "@/lib/simpan";
import { IkonRute } from "../Detail";
import { BARIS_PAPAN, PAPAN } from "./Umum";

const ARAH_RINGKAS = 3;
const TERLALU_JAUH_KM = 50;

// stasiun pilihan disimpan di perangkat per wilayah
export function useStasiunku() {
  const { judul, SEMUA_STASIUN } = useData();
  const KUNCI_STASIUNKU = `stasiunku-${judul}`;
  const [stasiunku, setStasiunku] = useState<string>(() => {
    const simpan = ambil(KUNCI_STASIUNKU);
    if (simpan && SEMUA_STASIUN.some((x) => x.kode === simpan)) return simpan;
    return (SEMUA_STASIUN.find((x) => x.nama === "Tanah Abang") ?? SEMUA_STASIUN[0]).kode;
  });
  useEffect(() => {
    taruh(KUNCI_STASIUNKU, stasiunku);
  }, [KUNCI_STASIUNKU, stasiunku]);
  const namaStasiunku = SEMUA_STASIUN.find((x) => x.kode === stasiunku)?.nama ?? "";
  const KUNCI_FAVORIT = `favorit-${judul}`;
  const [favorit, setFavorit] = useState<string[]>(() => {
    try {
      const simpan = JSON.parse(ambil(KUNCI_FAVORIT) ?? "[]") as string[];
      return simpan.filter((kode) => SEMUA_STASIUN.some((x) => x.kode === kode));
    } catch {
      return [];
    }
  });
  useEffect(() => {
    taruh(KUNCI_FAVORIT, JSON.stringify(favorit));
  }, [KUNCI_FAVORIT, favorit]);
  const gantiFavorit = (kode: string) => setFavorit((f) => (f.includes(kode) ? f.filter((x) => x !== kode) : [...f, kode]));
  return { stasiunku, setStasiunku, namaStasiunku, favorit, gantiFavorit };
}

// jarak lurus dua titik (km), rumus haversine
const jarakKm = (s: Stasiun, lat: number, lng: number) => {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(s.lat - lat);
  const dLng = rad(s.lng - lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(s.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

type Props = Omit<ReturnType<typeof useStasiunku>, "gantiFavorit"> & { now: number | null; onKereta: (no: string) => void };

// Papan keberangkatan stasiun pilihan: satu baris per tujuan, dengan hitung mundur kereta terdekat dan jam sesudahnya.
export default function Stasiunku({ stasiunku, setStasiunku, namaStasiunku, favorit, now, onKereta }: Props) {
  const { RUTE, TRIPS: trips, SEMUA_STASIUN, stasiunRute } = useData();
  const [semuaArah, setSemuaArah] = useState(false);
  const [mencari, setMencari] = useState(false);
  const [pesan, setPesan] = useState("");
  const pilihanStasiun = useMemo(() => [...SEMUA_STASIUN].sort((a, b) => a.nama.localeCompare(b.nama)), [SEMUA_STASIUN]);
  const arahStasiunku = useMemo(() => {
    const arah = new Map<string, Keberangkatan[]>();
    if (now === null) return arah;
    for (const b of keberangkatan(trips, stasiunRute, stasiunku, now, 24)) {
      const a = arah.get(b.trip.tujuan) ?? [];
      if (a.length < 2) a.push(b);
      arah.set(b.trip.tujuan, a);
    }
    return arah;
  }, [now, stasiunku, trips, stasiunRute]);
  const pilih = (kode: string) => {
    setPesan("");
    setStasiunku(kode);
  };

  // lokasi perangkat hanya dibaca saat tombol ditekan
  const terdekat = () => {
    if (!navigator.geolocation) return setPesan(tx("Browser tidak mendukung lokasi."));
    setPesan("");
    setMencari(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude } }) => {
        setMencari(false);
        const urut = SEMUA_STASIUN.map((s) => ({ s, km: jarakKm(s, latitude, longitude) })).sort((a, b) => a.km - b.km);
        const { s, km } = urut[0];
        if (km > TERLALU_JAUH_KM) return setPesan(tx("Lokasi Anda jauh dari jalur Commuter Line."));
        setStasiunku(s.kode);
        setPesan(tx("Stasiun terdekat, {0} dari lokasi Anda", { 0: km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1).replace(".", ",")} km` }));
      },
      () => {
        setMencari(false);
        setPesan(tx("Lokasi tidak diizinkan atau tidak tersedia."));
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  };

  return (
    <section aria-label={tx("Stasiunku")} className={`mb-3 ${PAPAN}`}>
      <div className="flex items-center gap-1.5 pl-3 pr-1.5 pt-1.5">
        {/* pilihan bawaan peramban diletakkan transparan di atas nama stasiun, jadi seluruh nama bisa diketuk */}
        <label className="relative flex min-h-11 min-w-0 flex-1 items-center gap-1 rounded-lg md:min-h-9 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-papan-lampu">
          <span className="truncate text-judul font-semibold leading-tight">{namaStasiunku}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-papan-redup" aria-hidden="true" />
          <select
            aria-label={tx("Pilih stasiun")}
            value={stasiunku}
            onChange={(e) => pilih(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer bg-latar text-base text-teks opacity-0"
          >
            {pilihanStasiun.map((x) => (
              <option key={x.kode} value={x.kode}>
                {x.nama}
              </option>
            ))}
          </select>
        </label>
        {now !== null && (
          <time className="text-judul font-semibold tabular-nums text-papan-lampu" aria-label={tx("Jam sekarang")}>
            {jamDari(now)}
          </time>
        )}
        <button
          type="button"
          onClick={terdekat}
          disabled={mencari}
          aria-label={tx("Pakai stasiun terdekat")}
          title={tx("Pakai stasiun terdekat")}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-papan-redup md:h-8 md:w-8 transition-colors hover:bg-papan-garis hover:text-white focus-visible:outline-2 focus-visible:outline-papan-lampu disabled:animate-pulse"
        >
          <LocateFixed className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
      {pesan && (
        <p role="status" className="px-3 pb-1 text-kecil text-papan-redup">
          {pesan}
        </p>
      )}
      {favorit.length > 0 && (
        <div role="group" aria-label={tx("Stasiun favorit")} className="tanpa-gulir flex gap-1.5 overflow-x-auto px-3 pb-1 pt-1">
          {favorit.map((kode) => (
            <button
              key={kode}
              type="button"
              onClick={() => pilih(kode)}
              aria-pressed={kode === stasiunku}
              className="min-h-10 shrink-0 rounded-full px-3 text-kecil font-medium text-papan-redup ring-1 ring-papan-garis hover:text-white focus-visible:outline-2 focus-visible:outline-papan-lampu aria-pressed:bg-papan-lampu aria-pressed:text-stone-950 aria-pressed:ring-0 md:min-h-6"
            >
              {SEMUA_STASIUN.find((x) => x.kode === kode)?.nama}
            </button>
          ))}
        </div>
      )}
      {now === null ? (
        <p className="px-3 pb-3 pt-1.5 text-isi text-papan-redup">{tx("Memuat jadwal…")}</p>
      ) : arahStasiunku.size === 0 ? (
        <p className="px-3 pb-3 pt-1.5 text-isi text-papan-redup">{tx("Tidak ada keberangkatan lagi hari ini.")}</p>
      ) : (
        <ul className="mt-1 divide-y divide-papan-garis border-t border-papan-garis">
          {[...arahStasiunku.entries()].slice(0, semuaArah ? undefined : ARAH_RINGKAS).map(([tujuan, [b, lalu]]) => {
            const r = RUTE.find((x) => x.id === b.trip.rute)!;
            return (
              <li key={tujuan}>
                <button type="button" onClick={() => onKereta(b.trip.no)} className={BARIS_PAPAN}>
                  <IkonRute rute={r} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sub font-semibold">{tujuan}</span>
                    <span className="block truncate text-kecil tabular-nums text-papan-redup">
                      {b.jam}
                      {lalu && ` · ${tx("lalu {0}", { 0: lalu.jam })}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-judul font-semibold tabular-nums text-papan-lampu">{formatLagi(b.lagi)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {arahStasiunku.size > ARAH_RINGKAS && (
        <button
          type="button"
          onClick={() => setSemuaArah((x) => !x)}
          aria-expanded={semuaArah}
          className="min-h-11 w-full border-t border-papan-garis text-kecil md:min-h-8 font-medium text-papan-redup hover:bg-papan-garis/60 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-papan-lampu"
        >
          {semuaArah ? tx("Ringkas") : tx("Lihat {0} arah lagi", { 0: arahStasiunku.size - ARAH_RINGKAS })}
        </button>
      )}
    </section>
  );
}
