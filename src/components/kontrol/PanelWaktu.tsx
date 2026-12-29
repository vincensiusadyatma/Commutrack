import { tx } from "@/lib/bahasa";
import { kembaliSekarang, lajuJam, setelLaju, setelWaktu, waktu } from "@/lib/jam";
import { jamDari, menitDari } from "@/lib/posisi";
import PilihTanggal from "../PilihTanggal";

export default function PanelWaktu({ kini, digeser }: { kini: number; digeser: boolean }) {
  const setelKeMenit = (m: number) => {
    const w = waktu();
    setelWaktu(w.getTime() + (m - menitDari(w)) * 60_000);
  };
  return (
    <div className="absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] z-10 w-[calc(100%-5rem)] md:bottom-4 md:left-1/2 md:top-auto md:w-[min(26rem,calc(100%-1.5rem))] md:-translate-x-1/2 rounded-2xl bg-latar px-4 py-3 shadow-[0_8px_28px_-8px_rgb(0_0_0/0.45)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-judul font-semibold tabular-nums text-teks">{jamDari(kini)}</span>
        {digeser ? (
          <span className="truncate rounded-full bg-aksen px-2 py-0.5 text-kecil font-medium text-stone-950">{tx("Bukan jam sekarang")}</span>
        ) : (
          <span className="text-kecil text-teks-redup">{tx("Jam sekarang")}</span>
        )}
        <button
          type="button"
          onClick={kembaliSekarang}
          disabled={!digeser}
          className="rounded-full bg-kartu px-3 py-2.5 text-kecil md:py-1 font-medium text-teks hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks disabled:opacity-40"
        >
          {tx("Sekarang")}
        </button>
      </div>
      <input
        type="range"
        min={0}
        max={1439}
        step={1}
        value={Math.floor(kini)}
        onChange={(e) => setelKeMenit(Number(e.target.value))}
        aria-label={tx("Geser jam")}
        aria-valuetext={jamDari(kini)}
        className="mt-2 h-8 w-full accent-[var(--aksen)] md:h-auto"
      />
      <div className="mt-0.5 flex justify-between text-mini tabular-nums text-teks-redup" aria-hidden="true">
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>23:59</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <PilihTanggal />
        <div role="group" aria-label={tx("Kecepatan jam")} className="flex items-center gap-1.5">
          <span className="mr-1 text-kecil text-teks-redup">{tx("Kecepatan")}</span>
          {[1, 10, 60].map((x) => (
            <button
              key={x}
              type="button"
              onClick={() => setelLaju(x)}
              aria-pressed={lajuJam() === x}
              className={`rounded-full px-3 py-2 text-kecil md:px-2.5 md:py-0.5 font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-teks ${lajuJam() === x ? "bg-aksen text-stone-950" : "bg-kartu text-teks hover:bg-hover"}`}
            >
              {x}×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
