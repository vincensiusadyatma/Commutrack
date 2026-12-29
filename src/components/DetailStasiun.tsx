import { formatLagi, tx } from "@/lib/bahasa";
import { Cctv, ExternalLink, Footprints, Star } from "lucide-react";
import type { Kamera } from "@/data/cctv";
import type { Rute } from "@/data/rute";
import { useData } from "@/lib/konteks";
import type { Keberangkatan, Stasiun } from "@/lib/posisi";
import { Foto, FOTO, IkonRute, TOMBOL_AKSI, TombolBagikan, TombolTutup } from "./Detail";
import { BARIS_PAPAN, PAPAN } from "./panel/Umum";
import JadwalStasiun from "./JadwalStasiun";

type Props = {
  stasiun: Stasiun;
  layanan: string;
  berangkat: (Keberangkatan & { rute: Rute })[];
  kamera: Kamera[];
  favorit: boolean;
  salin: boolean;
  onBagikan: () => void;
  onFavorit: () => void;
  onKereta: (no: string, besok?: boolean) => void;
  onKamera: (id: string) => void;
  onStasiun: (kode: string) => void;
  onTutup: () => void;
};

export default function DetailStasiun({
  stasiun,
  layanan,
  berangkat,
  kamera,
  favorit,
  salin,
  onBagikan,
  onFavorit,
  onKereta,
  onKamera,
  onStasiun,
  onTutup,
}: Props) {
  const { pindah, layananDi, halamanDjka } = useData();
  const djka = halamanDjka(stasiun.kode);
  const antarModa = pindah(stasiun.kode);

  return (
    <section aria-label={tx("Stasiun {0}", { 0: stasiun.nama })}>
      <header className="flex items-start gap-2.5">
        <span className="grid h-10 min-w-10 shrink-0 place-items-center rounded-xl bg-papan px-2 text-isi font-bold text-papan-lampu" aria-hidden="true">
          {stasiun.kode}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-balance text-judul font-semibold leading-tight text-teks">
            {tx("Stasiun")} {stasiun.nama}
          </h2>
          <p className="mt-0.5 text-isi text-teks-redup">{layanan}</p>
        </div>
        <TombolTutup onClick={onTutup} />
      </header>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onFavorit} aria-pressed={favorit} className={TOMBOL_AKSI}>
          <Star className={`h-4 w-4 ${favorit ? "fill-current text-aksen" : ""}`} aria-hidden="true" />
          {favorit ? tx("Favorit") : tx("Jadikan favorit")}
        </button>
        <TombolBagikan salin={salin} onClick={onBagikan} />
        {kamera.map((k) => (
          <button key={k.id} type="button" onClick={() => onKamera(k.id)} className={TOMBOL_AKSI}>
            <Cctv className="h-4 w-4" aria-hidden="true" />
            {tx(k.nama)}
          </button>
        ))}
        {djka && (
          <a href={djka} target="_blank" rel="noopener noreferrer" className={TOMBOL_AKSI}>
            <Cctv className="h-4 w-4" aria-hidden="true" />
            {tx("CCTV stasiun di situs DJKA")}
            <ExternalLink className="h-3.5 w-3.5 text-teks-redup" aria-hidden="true" />
          </a>
        )}
        {antarModa.map((p) => (
          <button key={p.stasiun.kode} type="button" onClick={() => onStasiun(p.stasiun.kode)} className={TOMBOL_AKSI}>
            <Footprints className="h-4 w-4" aria-hidden="true" />
            {p.stasiun.nama} · {layananDi(p.stasiun.kode)[0]} · ±{p.meter} m
          </button>
        ))}
      </div>

      <h3 className="mb-2 mt-5 text-sub font-semibold text-teks">{tx("Keberangkatan berikutnya")}</h3>
      {berangkat.length === 0 ? (
        <p className="text-isi text-teks-redup">{tx("Tidak ada keberangkatan dari stasiun ini.")}</p>
      ) : (
        <ul className={`divide-y divide-papan-garis ${PAPAN}`}>
          {berangkat.map((b) => (
            <li key={b.trip.no}>
              <button type="button" onClick={() => onKereta(b.trip.no, b.besok)} className={BARIS_PAPAN}>
                <IkonRute rute={b.rute} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sub font-semibold">{b.trip.tujuan}</span>
                  <span className="block truncate text-kecil tabular-nums text-papan-redup">
                    {b.jam} · {b.trip.no}
                  </span>
                </span>
                <span className="shrink-0 text-judul font-semibold tabular-nums text-papan-lampu">{formatLagi(b.lagi)}</span>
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
