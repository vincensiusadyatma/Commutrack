import { tx } from "@/lib/bahasa";
import { useState } from "react";
import Image from "next/image";
import dataFoto from "@/data/foto.json";
import type { Rute } from "@/data/rute";
import { formatLagi, menitDari, menitTrip, sisaMenit, status, urutan, type Aktif, type Stasiun, type Trip } from "@/lib/posisi";
import { BellRing, Check, Cuboid, Share2, X } from "lucide-react";
import { teksDi } from "@/lib/langit";
import { msHariIni, unduhPengingat } from "@/lib/pengingat";
import { PAPAN } from "./panel/Umum";

type InfoFoto = { src: string; pembuat: string; lisensi: string; sumber: string };
export const FOTO: Record<string, InfoFoto | undefined> = dataFoto;

const DASAR_AKSI =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-isi md:min-h-8 md:px-3 md:text-kecil transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teks";
export const TOMBOL_AKSI = `${DASAR_AKSI} bg-kartu font-medium text-teks hover:bg-garis`;
const TOMBOL_UTAMA = `${DASAR_AKSI} bg-aksen font-semibold text-stone-950 hover:brightness-105`;

export function TombolModel({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={TOMBOL_UTAMA}>
      <Cuboid className="h-[18px] w-[18px]" aria-hidden="true" />
      {tx("Lihat model 3D")}
    </button>
  );
}

export function TombolBagikan({ salin, onClick }: { salin: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={TOMBOL_AKSI}>
      {salin ? <Check className="h-4 w-4" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />}
      {salin ? tx("Tautan disalin") : tx("Bagikan")}
    </button>
  );
}

// ringkasan dua kolom: [label, nilai]
export function Ringkas({ isi }: { isi: [string, string][] }) {
  return (
    <dl className="mt-3 grid grid-cols-2 gap-x-4 border-b border-garis">
      {isi.map(([label, nilai]) => (
        <div key={label} className="border-t border-garis py-2">
          <dt className="text-kecil text-teks-redup">{tx(label)}</dt>
          <dd className="text-sub font-semibold tabular-nums text-teks">{tx(nilai)}</dd>
        </div>
      ))}
    </dl>
  );
}

// Foto Wikimedia Commons; lisensi CC BY/BY-SA mewajibkan nama pembuat dan lisensi ditampilkan
export function Foto({ info, alt, judul }: { info: InfoFoto | undefined; alt: string; judul?: string }) {
  if (!info) return null;
  return (
    <figure className="overflow-hidden rounded-2xl bg-kartu">
      <div className="relative aspect-[16/9]">
        <Image src={info.src} alt={alt} fill sizes="400px" className="object-cover" />
        {judul && (
          <span className="absolute left-2 top-2 rounded-full bg-black/65 px-2.5 py-1 text-kecil font-semibold text-white">
            {judul}
          </span>
        )}
      </div>
      <figcaption className="px-3 py-1.5 text-kecil leading-snug text-teks-redup">
        {tx("Foto:")}{" "}
        <a href={info.sumber} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-teks">
          {info.pembuat}
        </a>{" "}
        · {info.lisensi} · Wikimedia Commons
      </figcaption>
    </figure>
  );
}

// thumbnail kecil foto rute (dekoratif; teks tombol di sampingnya sudah menjelaskan)
export function FotoThumb({ kunci }: { kunci: string }) {
  const info = FOTO[kunci];
  if (!info) return null;
  return (
    <span className="relative h-9 w-13 shrink-0 overflow-hidden rounded-lg bg-garis">
      <Image src={info.src} alt="" fill sizes="64px" className="object-cover" />
    </span>
  );
}

// terang: dipakai di atas papan gelap
export function TombolTutup({ onClick, terang = false }: { onClick: () => void; terang?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={tx("Tutup detail")}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors focus-visible:outline-2 md:h-7 md:w-7 ${terang ? "bg-white/15 text-white hover:bg-white/25 focus-visible:outline-white" : "bg-kartu text-teks hover:bg-garis focus-visible:outline-teks"}`}
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export function IkonRute({ rute }: { rute: Rute }) {
  return (
    <span
      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-mini font-bold"
      style={{ background: rute.warna, color: teksDi(rute.warna) }}
      aria-hidden="true"
    >
      {rute.singkat}
    </span>
  );
}

export function DetailRute({
  rute,
  info,
  ringkas,
  onModel,
  onTutup,
  onJadwal,
}: {
  rute: Rute;
  info: string;
  ringkas: [string, string][];
  onModel: () => void;
  onTutup: () => void;
  onJadwal: () => void;
}) {
  return (
    <section aria-label={tx("Rute {0} – {1}", { 0: rute.dari, 1: rute.ke })}>
      <header className={`flex items-start gap-2.5 p-3 ${PAPAN}`}>
        <IkonRute rute={rute} />
        <div className="min-w-0 flex-1">
          <h2 className="text-balance text-judul font-semibold leading-tight">
            {rute.dari} → {rute.ke}
          </h2>
          <p className="mt-1 text-isi text-papan-redup">{rute.layanan}</p>
          <p className="mt-3 text-isi tabular-nums text-papan-lampu">{info}</p>
        </div>
        <TombolTutup onClick={onTutup} terang />
      </header>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onJadwal} className={TOMBOL_AKSI}>
          {tx("Lihat jadwal & posisi kereta")}
        </button>
        <TombolModel onClick={onModel} />
      </div>
      {ringkas.length > 0 && <Ringkas isi={ringkas} />}
      <div className="mt-4">
        <Foto info={FOTO[rute.foto]} alt={tx("Kereta {0}", { 0: rute.layanan })} />
      </div>
    </section>
  );
}

type Props = {
  trip: Trip;
  stasiun: Stasiun[];
  now: number | null;
  aktif: Aktif | undefined;
  onTutup: () => void;
  onStasiun: (s: Stasiun) => void;
  rute: Rute;
  tarif: [string, string] | null; // [label, nilai]
  stasiunku: string;
  salin: boolean;
  onBagikan: () => void;
  onModel: () => void;
};

export default function Detail({ trip, rute, stasiun, now, aktif, tarif, stasiunku, salin, onBagikan, onModel, onTutup, onStasiun }: Props) {
  const s = urutan(trip, stasiun);
  const st = now === null ? "belum" : status(trip, stasiun, now);
  const [lihat, setLihat] = useState<Stasiun | null>(null); // stasiun yang diklik di timeline
  const warna = rute.warna;
  const akhirJam = trip.jam[trip.jam.length - 1];

  // indeks stasiun berikutnya; semua < idx sudah dilewati (ditampilkan lengkap, yang dilewati abu-abu)
  const idx = aktif ? aktif.ke : st === "belum" ? 0 : s.length;

  const keterangan =
    st === "berjalan" && aktif
      ? aktif.berhenti
        ? tx("Berhenti di {0} · berangkat {1}", { 0: aktif.berikutnya, 1: aktif.tiba })
        : tx("Menuju {0} · tiba {1}", { 0: aktif.berikutnya, 1: aktif.tiba })
      : st === "belum"
        ? tx("Berangkat {0} dari {1}", { 0: trip.jam[0], 1: s[0].nama })
        : tx("Sudah tiba di {0} {1}", { 0: trip.tujuan, 1: akhirJam });

  const m = menitTrip(trip);
  const sisa = now === null ? null : sisaMenit(trip, now);
  const total = m[m.length - 1] - m[0];
  // progres perjalanan 0–1: selesai = 1, belum berangkat / tidak diketahui = 0
  const progres = st === "selesai" ? 1 : sisa !== null && total > 0 ? Math.min(1, Math.max(0, 1 - sisa / total)) : 0;
  const ringkas: [string, string][] = [
    [tx("Tiba di {0}", { 0: trip.tujuan }), akhirJam],
    ...(sisa !== null
      ? [["Tiba dalam", formatLagi(sisa)] as [string, string]]
      : st === "belum" && now !== null
        ? [["Berangkat dalam", formatLagi(m[0] - now)] as [string, string]]
        : []),
    ["Lama perjalanan", tx("{0} mnt", { 0: total })],
    ...(tarif ? [tarif] : []),
  ];
  // pengingat dipasang di Stasiunku bila kereta ini berangkat dari sana, selain itu di stasiun awal
  const iKu = s.findIndex((x) => x.kode === stasiunku);
  const iIngat = iKu >= 0 && iKu < s.length - 1 ? iKu : 0;
  // kalender memakai jam asli, bukan jam simulasi dari penggeser waktu
  const nyata = menitDari(new Date());
  // dini hari (sebelum 03.00), jam lewat tengah malam berarti hari ini, bukan besok
  const menitIngat = m[iIngat] >= 1440 && nyata < 180 ? m[iIngat] - 1440 : m[iIngat];
  const bisaIngat = now !== null && menitIngat - nyata > 10;

  return (
    <section aria-label={tx("Detail {0}", { 0: trip.no })}>
      <header className={`p-3 ${PAPAN}`}>
        <div className="flex items-start gap-2.5">
          <IkonRute rute={rute} />
          <div className="min-w-0 flex-1">
            <h2 className="text-balance text-judul font-semibold leading-tight">
              {trip.no} {tx("ke")} {trip.tujuan}
            </h2>
            <p className="mt-1 text-isi text-papan-redup">{rute.layanan}</p>
          </div>
          <TombolTutup onClick={onTutup} terang />
        </div>
        <p className="mt-3 text-isi font-medium leading-snug text-papan-lampu">{keterangan}</p>
        {now !== null && (
          <div role="progressbar" aria-label={tx("Progres perjalanan")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progres * 100)} className="mt-3">
            <div className="h-2 overflow-hidden rounded-full bg-papan-garis">
              <div className="h-full rounded-full bg-papan-lampu transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${progres * 100}%` }} />
            </div>
            <div className="mt-1.5 flex justify-between text-kecil tabular-nums text-papan-redup">
              <span>
                {trip.jam[0]} {s[0].nama}
              </span>
              <span>{akhirJam}</span>
            </div>
          </div>
        )}
      </header>

      <div className="mt-3 flex flex-wrap gap-2">
        <TombolModel onClick={onModel} />
        {bisaIngat && (
          <button
            type="button"
            onClick={() =>
              unduhPengingat(tx("Kereta {0}", { 0: trip.no }), tx("Kereta {0} ke {1} berangkat {2} dari {3}", { 0: trip.no, 1: trip.tujuan, 2: trip.jam[iIngat], 3: s[iIngat].nama }), msHariIni(menitIngat))
            }
            title={`${tx("Ingatkan 10 mnt sebelum")} ${trip.jam[iIngat]} ${tx("di")} ${s[iIngat].nama}`}
            className={TOMBOL_AKSI}
          >
            <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
            {tx("Ingatkan 10 mnt sebelum")} {trip.jam[iIngat]}
          </button>
        )}
        <TombolBagikan salin={salin} onClick={onBagikan} />
      </div>

      <Ringkas isi={ringkas} />

      {/* foto stasiun hanya setelah stasiun di timeline diklik */}
      {lihat && (
        <div className="mt-3">
          <Foto info={FOTO[lihat.kode]} alt={tx("Stasiun {0}", { 0: lihat.nama })} judul={lihat.nama} />
        </div>
      )}

      <h3 className="mt-5 text-sub font-semibold text-teks">
        {s.length} {tx("stasiun")}
      </h3>
      <ol className="mt-1">
        {s.map((x, i) => {
          const lewat = i < idx;
          const berikut = i === idx && st === "berjalan";
          return (
            <li key={x.kode}>
              <button
                type="button"
                onClick={() => {
                  setLihat(x);
                  onStasiun(x);
                }}
                className="relative flex min-h-11 w-full items-center gap-2.5 rounded-lg px-1 md:min-h-8 text-left hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks"
              >
                {/* garis jalur di belakang titik */}
                {i < s.length - 1 && <span className="absolute left-[14px] top-1/2 h-full w-1" style={{ background: lewat ? "var(--garis)" : warna }} aria-hidden="true" />}
                <span className="relative grid w-6 shrink-0 place-items-center" aria-hidden="true">
                  <span
                    className={`rounded-full border-[3px] ${berikut ? "h-6 w-6" : "h-4 w-4"}`}
                    style={{ borderColor: lewat ? "var(--garis)" : warna, background: berikut ? warna : "var(--latar)" }}
                  />
                </span>
                <span className={`flex-1 text-isi ${lewat ? "text-teks-redup" : "text-teks"} ${berikut ? "font-semibold" : ""}`}>
                  {x.nama}
                  {berikut && <span className="sr-only"> {tx("(stasiun berikutnya)")}</span>}
                </span>
                <span className={`text-isi tabular-nums ${lewat ? "text-teks-redup" : "text-teks"} ${berikut ? "font-semibold" : ""}`}>{trip.jam[i]}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-4">
        <Foto info={FOTO[rute.foto]} alt={tx("Kereta {0}", { 0: rute.layanan })} />
      </div>
      <p className="mt-3 text-kecil leading-snug text-teks-redup">
        {tx("Posisi diperkirakan dari jadwal, bukan GPS. Kereta dianggap berhenti 1 menit sebelum jam berangkat.")}
      </p>
    </section>
  );
}
