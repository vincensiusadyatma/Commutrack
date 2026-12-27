import { tx } from "@/lib/bahasa";
import type { InfoKereta } from "./keretaPilihan";
import type { Pilihan } from "@/components/Peta";
import type { RefObject } from "react";

// Kartu yang menempel di atas kereta terpilih. Titik (0, 0) wadahnya digeser ke kereta oleh loop animasi lewat transform,
// jadi mengikuti kereta tidak memicu tata letak ulang.
const formatJarak = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`);
const hitungMundur = (menit: number) => {
  const s = Math.max(0, Math.round(menit * 60));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

type Props = { kartuRef: RefObject<HTMLDivElement | null>; pilihan: Pilihan; info: InfoKereta };

export default function KartuKereta({ kartuRef, pilihan, info }: Props) {
  const { kepala, asal, sisaKepala, warnaKepala, layananKepala, stasiunBerikut, sisaStasiun, tigaStasiun, tibaAkhir, susulan, progres } = info;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden max-md:group-data-[lembar=penuh]/app:hidden max-md:group-data-[lembar=separuh]/app:hidden">
      <div ref={kartuRef} className="absolute left-0 top-0 will-change-transform" style={{ display: "none" }}>
        <div className="absolute bottom-4 left-0 h-14 w-0.5 -translate-x-1/2 rounded-full bg-aksen" />
        <div
          role="status"
          className="absolute bottom-[4.5rem] left-0 w-64 -translate-x-1/2 rounded-2xl bg-latar px-3.5 py-2.5 text-[12px] shadow-[0_10px_30px_-10px_rgb(60_36_8/0.5)] max-md:w-52 max-md:px-3 max-md:py-2"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[12px] font-medium text-teks-redup">
              {tx("Kereta")} {pilihan.no}
              {layananKepala && <span className="max-md:hidden"> · {layananKepala}</span>}
            </span>
            {kepala && <span className="shrink-0 text-[12px] tabular-nums text-teks-redup">{kepala.tiba}</span>}
          </div>
          <p className="mt-0.5 truncate text-[15px] font-semibold text-teks">{pilihan.tujuan}</p>
          {kepala && (
            <>
              <ol className="mt-1.5 space-y-0.5">
                {tigaStasiun.map((s) => (
                  <li
                    key={s.nama}
                    className={`flex items-center gap-2 ${s.posisi === 0 ? "text-teks" : "text-teks-redup max-md:hidden"}`}
                  >
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full border-2 ${s.posisi === 0 && !kepala.berhenti ? "denyut-kecil" : ""}`}
                      style={{ borderColor: warnaKepala, background: s.posisi < 0 || (s.posisi === 0 && kepala.berhenti) ? warnaKepala : "transparent" }}
                      aria-hidden="true"
                    />
                    <span className={`min-w-0 flex-1 truncate ${s.posisi === 0 ? "font-medium" : ""}`}>
                      {s.posisi === 0 && (kepala.berhenti ? `${tx("Berhenti di")} ` : `${tx("Menuju")} `)}
                      {s.nama}
                    </span>
                    <span className="shrink-0 text-[12px] tabular-nums">{s.jam}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-1.5 flex justify-between gap-2 text-[12px] tabular-nums text-teks-redup max-md:hidden">
                {kepala.berhenti ? (
                  <span>
                    {tx("Berangkat dalam")} <span className="font-medium text-teks">{hitungMundur(kepala.berangkat)}</span>
                  </span>
                ) : (
                  <>
                    <span>±{Math.round(kepala.kmj)} {tx("km/j")}</span>
                    <span>{formatJarak(kepala.sisaM)} {tx("lagi")}</span>
                  </>
                )}
                {sisaStasiun > 0 && <span>{sisaStasiun} {tx("stasiun lagi")}</span>}
              </p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-garis" aria-hidden="true">
                <div className="h-full rounded-full bg-aksen" style={{ width: `${progres * 100}%` }} />
              </div>
              <div className="mt-1.5 flex justify-between gap-2 text-[12px] tabular-nums text-teks-redup">
                <span className="truncate max-md:hidden">{asal}</span>
                <span className="shrink-0">
                  {sisaKepala !== null ? tx("±{0} mnt lagi", { 0: Math.round(sisaKepala) }) : ""}
                  {tibaAkhir && ` ${tx("· tiba {0}", { 0: tibaAkhir })}`}
                </span>
              </div>
              {susulan && (
                <p className="mt-1.5 truncate border-t border-garis pt-1.5 text-[12px] text-teks-redup max-md:hidden">
                  {tx("Kereta berikutnya di")} {stasiunBerikut[0].nama}:{" "}
                  <span className="font-medium tabular-nums text-teks">{susulan.jam}</span> ({Math.round(susulan.lagi)} {tx("mnt)")}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
