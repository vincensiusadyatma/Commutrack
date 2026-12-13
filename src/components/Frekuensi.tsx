import { useData } from "@/lib/konteks";

// batang jumlah keberangkatan per jam dari titik awal; jam sekarang disorot
export default function Frekuensi({ now }: { now: number | null }) {
  const { FREKUENSI } = useData();
  const awal = FREKUENSI.findIndex((n) => n > 0);
  const akhir = FREKUENSI.length - 1 - [...FREKUENSI].reverse().findIndex((n) => n > 0);
  const jam = Array.from({ length: akhir - awal + 1 }, (_, i) => awal + i);
  const maks = Math.max(...FREKUENSI);
  const total = FREKUENSI.reduce((a, b) => a + b, 0);
  const jamNow = now === null ? -1 : Math.floor(now / 60) % 24;
  const ringkasan = jam.map((h) => `${String(h).padStart(2, "0")}:00 ${FREKUENSI[h]} kereta`).join(", ");

  return (
    <section aria-label="Keberangkatan per jam" className="mb-4 rounded-2xl bg-kartu p-3 md:mb-5 md:p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-[15px] font-semibold text-teks">Keberangkatan per jam</h2>
        <span className="text-[13px] text-teks-redup">{total} kereta</span>
      </div>
      <div className="flex h-16 items-end gap-1 md:h-24" role="img" aria-label={ringkasan}>
        {jam.map((h) => (
          <div key={h} className="flex h-full flex-1 flex-col justify-end" aria-hidden="true" title={`${String(h).padStart(2, "0")}:00 — ${FREKUENSI[h]} kereta`}>
            <div
              className={`w-full rounded-t-md transition-[height] duration-700 ${h === jamNow ? "bg-aksen" : "bg-teks-redup/30"}`}
              style={{ height: `${(FREKUENSI[h] / maks) * 100}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1 text-[11px] tabular-nums text-teks-redup" aria-hidden="true">
        {jam.map((h) => (
          <span key={h} className={`flex-1 text-center ${h % 3 === 0 ? "" : "invisible"}`}>
            {String(h).padStart(2, "0")}
          </span>
        ))}
      </div>
    </section>
  );
}
