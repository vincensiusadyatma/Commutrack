import { tx } from "@/lib/bahasa";
import { useEffect, useMemo, useState } from "react";

const ARAH_RINGKAS = 2;
import { useData } from "@/lib/konteks";
import { formatLagi, keberangkatan, type Keberangkatan } from "@/lib/posisi";
import { ambil, taruh } from "@/lib/simpan";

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

type Props = Omit<ReturnType<typeof useStasiunku>, "gantiFavorit"> & { now: number | null; onKereta: (no: string) => void };

// kartu Stasiunku: keberangkatan berikutnya dari stasiun pilihan, dikelompokkan per tujuan
export default function Stasiunku({ stasiunku, setStasiunku, namaStasiunku, favorit, now, onKereta }: Props) {
  const { RUTE, TRIPS: trips, SEMUA_STASIUN, stasiunRute } = useData();
  const [semuaArah, setSemuaArah] = useState(false);
  const pilihanStasiun = useMemo(() => [...SEMUA_STASIUN].sort((a, b) => a.nama.localeCompare(b.nama)), [SEMUA_STASIUN]);
  const arahStasiunku = useMemo(() => {
    const arah = new Map<string, Keberangkatan[]>();
    if (now === null) return arah;
    for (const b of keberangkatan(trips, stasiunRute, stasiunku, now, 16)) {
      const a = arah.get(b.trip.tujuan) ?? [];
      if (a.length < 2) a.push(b);
      arah.set(b.trip.tujuan, a);
    }
    return arah;
  }, [now, stasiunku, trips, stasiunRute]);

  return (
    <section aria-label={tx("Stasiunku")} className="mb-4 rounded-2xl bg-kartu p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-medium uppercase tracking-wide text-teks-redup">{tx("Stasiunku")}</p>
          <p className="truncate text-[18px] font-semibold text-teks">{namaStasiunku}</p>
        </div>
        <label className="shrink-0 text-[13px] font-medium text-aksen-teks">
          <span className="sr-only">{tx("Pilih stasiun")}</span>
          <select
            value={stasiunku}
            onChange={(e) => setStasiunku(e.target.value)}
            className="max-w-[11rem] rounded-lg bg-latar px-2 py-2.5 text-base text-teks ring-1 md:py-1.5 md:text-[13px] ring-garis focus-visible:outline-2 focus-visible:outline-aksen"
          >
            {pilihanStasiun.map((x) => (
                <option key={x.kode} value={x.kode}>
                  {x.nama}
                </option>
              ))}
          </select>
        </label>
      </div>
      {favorit.length > 0 && (
        <div role="group" aria-label={tx("Stasiun favorit")} className="mt-2 flex flex-wrap gap-2">
          {favorit.map((kode) => (
            <button
              key={kode}
              type="button"
              onClick={() => setStasiunku(kode)}
              aria-pressed={kode === stasiunku}
              className={`min-h-11 rounded-full px-3.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-teks md:min-h-8 ${
                kode === stasiunku ? "bg-teks text-latar" : "bg-latar text-teks ring-1 ring-garis hover:bg-hover"
              }`}
            >
              {SEMUA_STASIUN.find((x) => x.kode === kode)?.nama}
            </button>
          ))}
        </div>
      )}
      {now === null ? (
        <p className="mt-3 text-[14px] text-teks-redup">{tx("Memuat jadwal…")}</p>
      ) : arahStasiunku.size === 0 ? (
        <p className="mt-3 text-[14px] text-teks-redup">{tx("Tidak ada keberangkatan lagi hari ini.")}</p>
      ) : (
        [...arahStasiunku.entries()].slice(0, semuaArah ? undefined : ARAH_RINGKAS).map(([tujuan, daftar]) => (
          <div key={tujuan} className="mt-3 border-t border-garis pt-3 first:mt-2 first:border-0 first:pt-0">
            <p className="mb-1 text-[13px] text-teks-redup">{tx("Ke")} {tujuan}</p>
            <ul className="space-y-1">
              {daftar.map((b) => {
                const r = RUTE.find((x) => x.id === b.trip.rute)!;
                return (
                  <li key={b.trip.no}>
                    <button
                      type="button"
                      onClick={() => onKereta(b.trip.no)}
                      className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks"
                    >
                      <span
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-bold text-white"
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
      {arahStasiunku.size > ARAH_RINGKAS && (
        <button
          type="button"
          onClick={() => setSemuaArah((x) => !x)}
          aria-expanded={semuaArah}
          className="mt-2 min-h-11 w-full rounded-xl text-[13px] font-medium text-aksen-teks hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks md:min-h-9"
        >
          {semuaArah ? tx("Ringkas") : tx("Lihat {0} arah lagi", { 0: arahStasiunku.size - ARAH_RINGKAS })}
        </button>
      )}
    </section>
  );
}
