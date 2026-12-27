import { tx } from "@/lib/bahasa";
import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useData } from "@/lib/konteks";
import { keberangkatan } from "@/lib/posisi";

// Jadwal sehari penuh dari satu stasiun, per tujuan. Isinya baru dibuat saat dibuka.
export default function JadwalStasiun({ kode, onKereta }: { kode: string; onKereta: (no: string) => void }) {
  const { TRIPS, stasiunRute, warnaRute } = useData();
  const [buka, setBuka] = useState(false);
  const [tujuan, setTujuan] = useState("");
  // dihitung dari menit 0, jadi urut menurut jam dalam sehari
  const semua = useMemo(() => (buka ? keberangkatan(TRIPS, stasiunRute, kode, 0, Infinity) : []), [buka, TRIPS, stasiunRute, kode]);
  const arah = useMemo(() => [...new Set(semua.map((b) => b.trip.tujuan))].sort((a, b) => a.localeCompare(b)), [semua]);
  const aktif = arah.includes(tujuan) ? tujuan : arah[0];

  return (
    <details onToggle={(e) => setBuka(e.currentTarget.open)} className="group mt-3 rounded-2xl bg-kartu px-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-[15px] font-semibold text-teks focus-visible:outline-2 focus-visible:outline-teks [&::-webkit-details-marker]:hidden">
        {tx("Jadwal lengkap hari ini")}
        <ChevronDown className="h-4 w-4 text-teks-redup group-open:rotate-180" aria-hidden="true" />
      </summary>
      {buka && !aktif && <p className="pb-3 text-[14px] text-teks-redup">{tx("Tidak ada keberangkatan dari stasiun ini.")}</p>}
      {aktif && (
        <div className="pb-3">
          <select
            aria-label={tx("Arah")}
            value={aktif}
            onChange={(e) => setTujuan(e.target.value)}
            className="min-h-11 w-full rounded-lg bg-latar px-2.5 py-2 text-base text-teks ring-1 ring-garis focus-visible:outline-2 focus-visible:outline-aksen-teks md:min-h-9 md:text-[14px]"
          >
            {arah.map((t) => (
              <option key={t} value={t}>
                {tx("Ke")} {t}
              </option>
            ))}
          </select>
          <ul className="mt-2 grid grid-cols-4 gap-1.5">
            {semua
              .filter((b) => b.trip.tujuan === aktif)
              .map((b) => (
                <li key={b.trip.no}>
                  <button
                    type="button"
                    onClick={() => onKereta(b.trip.no)}
                    aria-label={tx("{0}, kereta {1}", { 0: b.jam, 1: b.trip.no })}
                    title={b.trip.no}
                    className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-latar text-[14px] font-medium tabular-nums text-teks hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks md:min-h-9"
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: warnaRute(b.trip.rute) }} aria-hidden="true" />
                    {b.jam}
                  </button>
                </li>
              ))}
          </ul>
        </div>
      )}
    </details>
  );
}
