import { tx } from "@/lib/bahasa";
import { ChevronDown } from "lucide-react";
import { useData } from "@/lib/konteks";

// Terlipat secara default supaya jadwal tidak terdorong ke bawah.
// batang jumlah keberangkatan per jam dari titik awal; jam sekarang disorot
export default function Frekuensi({ now }: { now: number | null }) {
  const { FREKUENSI } = useData();
  const awal = FREKUENSI.findIndex((n) => n > 0);
  const akhir = FREKUENSI.length - 1 - [...FREKUENSI].reverse().findIndex((n) => n > 0);
  const jam = Array.from({ length: akhir - awal + 1 }, (_, i) => awal + i);
  const maks = Math.max(...FREKUENSI);
  const total = FREKUENSI.reduce((a, b) => a + b, 0);
  const jamNow = now === null ? -1 : Math.floor(now / 60) % 24;
  const ringkasan = jam.map((h) => tx("{0}:00 {1} kereta", { 0: String(h).padStart(2, "0"), 1: FREKUENSI[h] })).join(", ");

  return (
    <details className="group mb-4 rounded-2xl bg-kartu px-3 md:px-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 focus-visible:outline-2 focus-visible:outline-teks [&::-webkit-details-marker]:hidden">
        <h2 className="flex-1 text-[15px] font-semibold text-teks">{tx("Keberangkatan per jam")}</h2>
        <span className="text-[13px] text-teks-redup">{total} {tx("kereta")}</span>
        <ChevronDown className="h-4 w-4 text-teks-redup group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="flex h-16 items-end gap-1 md:h-24" role="img" aria-label={ringkasan}>
        {jam.map((h) => (
          <div key={h} className="flex h-full flex-1 flex-col justify-end" aria-hidden="true" title={tx("{0}:00 — {1} kereta", { 0: String(h).padStart(2, "0"), 1: FREKUENSI[h] })}>
            <div
              className={`w-full rounded-t-md transition-[height] duration-700 ${h === jamNow ? "bg-aksen" : "bg-teks-redup/30"}`}
              style={{ height: `${(FREKUENSI[h] / maks) * 100}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1 pb-3 text-[12px] tabular-nums text-teks-redup" aria-hidden="true">
        {jam.map((h) => (
          <span key={h} className={`flex-1 text-center ${h % 3 === 0 ? "" : "invisible"}`}>
            {String(h).padStart(2, "0")}
          </span>
        ))}
      </div>
    </details>
  );
}
