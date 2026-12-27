import { tx } from "@/lib/bahasa";
import type { InfoKereta } from "./keretaPilihan";

// Garis jalur di atas peta: posisi kereta terpilih di antara stasiun awal dan akhir.
export default function JalurAtas({ info }: { info: InfoKereta }) {
  const { kepala, urutKepala, sisaStasiun, warnaKepala, mulaiBerikut, progres } = info;
  if (!kepala || urutKepala.length < 2) return null;
  return (
      <div
        role="img"
        aria-label={tx("Posisi kereta: {0} {1}, {2} stasiun lagi ke {3}", { 0: kepala.berhenti ? tx("berhenti di") : tx("menuju"), 1: kepala.berikutnya, 2: sisaStasiun, 3: urutKepala[urutKepala.length - 1].nama })}
        className="pointer-events-none absolute left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] w-[min(30rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-2xl bg-latar px-4 pb-2 pt-3 shadow-[0_8px_28px_-8px_rgb(60_36_8/0.45)] md:top-4 md:w-[min(30rem,calc(100%-12rem))]"
      >
        <div className="relative mx-1 h-4">
          <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-garis" />
          <div className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full" style={{ width: `${progres * 100}%`, background: warnaKepala }} />
          {urutKepala.map((s, i) => (
            <span
              key={s.kode}
              className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
              style={{ left: `${(i / (urutKepala.length - 1)) * 100}%`, borderColor: warnaKepala, background: i < mulaiBerikut ? warnaKepala : "var(--latar)" }}
            />
          ))}
          <span
            className="absolute top-1/2 h-3.5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-md shadow-md ring-2 ring-latar motion-safe:transition-[left] motion-safe:duration-1000 motion-safe:ease-linear"
            style={{ left: `${progres * 100}%`, background: warnaKepala }}
          />
        </div>
        <div className="mt-1 grid grid-cols-3 gap-2 text-[12px] text-teks-redup">
          <span className="truncate">{urutKepala[0].nama}</span>
          <span className="truncate text-center font-medium text-teks">{kepala.berikutnya}</span>
          <span className="truncate text-right">{urutKepala[urutKepala.length - 1].nama}</span>
        </div>
      </div>
  );
}
