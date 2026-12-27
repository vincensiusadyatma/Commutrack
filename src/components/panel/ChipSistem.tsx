import { tx } from "@/lib/bahasa";
import { useMemo } from "react";
import type { GrupSistem } from "@/lib/data";
import { useData } from "@/lib/konteks";

// tombol filter sistem (KRL / MRT / LRT); hanya tampil bila ada MRT atau LRT
export default function ChipSistem({ sistem, setSistem }: { sistem: GrupSistem; setSistem: (g: GrupSistem) => void }) {
  const { TRIPS: trips, grupRute } = useData();
  // jumlah kereta per kelompok sistem
  const jumlahGrup = useMemo(() => {
    const j = { semua: trips.length, krl: 0, mrt: 0, lrt: 0 };
    for (const t of trips) j[grupRute(t.rute)]++;
    return j;
  }, [trips, grupRute]);
  if (jumlahGrup.mrt + jumlahGrup.lrt === 0) return null;
  return (
    <div role="group" aria-label={tx("Filter sistem")} className="mb-2.5 flex gap-1.5">
      {(["semua", "krl", "mrt", "lrt"] as const)
        .filter((g) => g === "semua" || jumlahGrup[g] > 0)
        .map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={sistem === g}
            onClick={() => setSistem(g)}
            className="min-h-11 rounded-full bg-kartu px-3 text-kecil font-medium text-teks transition-colors hover:bg-garis focus-visible:outline-2 focus-visible:outline-teks aria-pressed:bg-aksen aria-pressed:text-stone-950 md:min-h-7 md:px-2.5"
          >
            {g === "semua" ? tx("Semua") : g.toUpperCase()} <span className="tabular-nums opacity-70">{jumlahGrup[g]}</span>
          </button>
        ))}
    </div>
  );
}
