import { tx } from "@/lib/bahasa";
import { Cctv, ExternalLink, Footprints, Star } from "lucide-react";
import type { Kamera } from "@/data/cctv";
import type { Rute } from "@/data/rute";
import { useData } from "@/lib/konteks";
import { formatLagi, type Keberangkatan, type Stasiun } from "@/lib/posisi";
import { Foto, FOTO, IkonRute, TombolTutup } from "./Detail";
import JadwalStasiun from "./JadwalStasiun";

type Props = {
  stasiun: Stasiun;
  layanan: string;
  berangkat: (Keberangkatan & { rute: Rute })[];
  kamera: Kamera[];
  favorit: boolean;
  onFavorit: () => void;
  onKereta: (no: string) => void;
  onKamera: (id: string) => void;
  onStasiun: (kode: string) => void;
  onTutup: () => void;
};

const PIL =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-kartu px-3.5 text-[13px] font-medium text-teks transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks md:min-h-9";

export default function DetailStasiun({ stasiun, layanan, berangkat, kamera, favorit, onFavorit, onKereta, onKamera, onStasiun, onTutup }: Props) {
  const { pindah, layananDi, halamanDjka } = useData();
  const djka = halamanDjka(stasiun.kode);
  const antarModa = pindah(stasiun.kode);

  return (
    <section aria-label={tx("Stasiun {0}", { 0: stasiun.nama })}>
      <header className="flex items-start gap-3">
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[3px] border-teks bg-latar text-[12px] font-bold text-teks"
          aria-hidden="true"
        >
          {stasiun.kode}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] font-semibold leading-tight text-teks">{tx("Stasiun")} {stasiun.nama}</h2>
          <p className="text-[14px] text-teks-redup">{layanan}</p>
        </div>
        <button
          type="button"
          onClick={onFavorit}
          aria-pressed={favorit}
          aria-label={favorit ? tx("Hapus dari favorit") : tx("Jadikan favorit")}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-latar text-teks ring-1 ring-garis hover:bg-garis focus-visible:outline-2 focus-visible:outline-teks md:h-9 md:w-9"
        >
          <Star className={`h-4 w-4 ${favorit ? "fill-current text-aksen" : ""}`} aria-hidden="true" />
        </button>
        <TombolTutup onClick={onTutup} />
      </header>

      {(kamera.length > 0 || antarModa.length > 0 || djka) && (
        <div role="group" aria-label={tx("CCTV dan pindah moda")} className="mt-3 flex flex-wrap gap-2">
          {kamera.map((k) => (
            <button key={k.id} type="button" onClick={() => onKamera(k.id)} className={PIL}>
              <Cctv className="h-4 w-4" aria-hidden="true" />
              {tx(k.nama)}
            </button>
          ))}
          {djka && (
            <a href={djka} target="_blank" rel="noopener noreferrer" className={PIL}>
              <Cctv className="h-4 w-4" aria-hidden="true" />
              {tx("CCTV stasiun di situs DJKA")}
              <ExternalLink className="h-3.5 w-3.5 text-teks-redup" aria-hidden="true" />
            </a>
          )}
          {antarModa.map((p) => (
            <button key={p.stasiun.kode} type="button" onClick={() => onStasiun(p.stasiun.kode)} className={PIL}>
              <Footprints className="h-4 w-4" aria-hidden="true" />
              {p.stasiun.nama} · {layananDi(p.stasiun.kode)[0]} · ±{p.meter} m
            </button>
          ))}
        </div>
      )}

      <h3 className="mb-2 mt-4 text-[15px] font-semibold text-teks">{tx("Keberangkatan berikutnya")}</h3>
      {berangkat.length === 0 ? (
        <p className="rounded-2xl bg-kartu px-4 py-4 text-[14px] text-teks-redup">{tx("Tidak ada keberangkatan dari stasiun ini.")}</p>
      ) : (
        <ul className="divide-y divide-garis overflow-hidden rounded-2xl bg-kartu">
          {berangkat.map((b) => (
            <li key={b.trip.no}>
              <button
                type="button"
                onClick={() => onKereta(b.trip.no)}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teks"
              >
                <IkonRute rute={b.rute} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium text-teks">
                    <span className="tabular-nums">{b.jam}</span> → {b.trip.tujuan}
                  </span>
                  <span className="block truncate text-[13px] text-teks-redup">
                    {b.trip.no} · {b.rute.layanan}
                  </span>
                </span>
                <span className={`shrink-0 text-[14px] font-semibold tabular-nums ${b.lagi < 10 ? "text-aksen-teks" : "text-teks"}`}>
                  {formatLagi(b.lagi)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <JadwalStasiun kode={stasiun.kode} onKereta={onKereta} />

      <div className="mt-4">
        <Foto info={FOTO[stasiun.kode]} alt={tx("Stasiun {0}", { 0: stasiun.nama })} />
      </div>
    </section>
  );
}
