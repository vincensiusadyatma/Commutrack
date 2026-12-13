import { useState } from "react";
import Image from "next/image";
import dataFoto from "@/data/foto.json";
import type { Rute } from "@/data/rute";
import { menitTrip, sisaMenit, status, urutan, type Aktif, type Keberangkatan, type Stasiun, type Trip } from "@/lib/posisi";
import { X } from "lucide-react";

type InfoFoto = { src: string; pembuat: string; lisensi: string; sumber: string };
const FOTO: Record<string, InfoFoto | undefined> = dataFoto;

// hitung mundur: "Sekarang", "12 mnt", "2 j 5 mnt"
export const formatLagi = (m: number) => {
  if (m < 1) return "Sekarang";
  if (m < 60) return `${Math.floor(m)} mnt`;
  const sisa = Math.floor(m % 60);
  return `${Math.floor(m / 60)} j${sisa ? ` ${sisa} mnt` : ""}`;
};

// kotak-kotak ringkasan: [label, nilai]
export function Ringkas({ isi }: { isi: [string, string][] }) {
  return (
    <dl className="mt-3 grid grid-cols-2 gap-2">
      {isi.map(([label, nilai]) => (
        <div key={label} className="rounded-xl bg-kartu px-3 py-2">
          <dt className="text-[12px] text-teks-redup">{label}</dt>
          <dd className="text-[15px] font-semibold tabular-nums text-teks">{nilai}</dd>
        </div>
      ))}
    </dl>
  );
}

// Foto Wikimedia Commons; lisensi CC BY/BY-SA mewajibkan nama pembuat dan lisensi ditampilkan
function Foto({ info, alt, judul }: { info: InfoFoto | undefined; alt: string; judul?: string }) {
  if (!info) return null;
  return (
    <figure className="overflow-hidden rounded-2xl bg-kartu">
      <div className="relative aspect-[16/9]">
        <Image src={info.src} alt={alt} fill sizes="400px" className="object-cover" />
        {judul && (
          <span className="absolute left-2 top-2 rounded-full bg-black/65 px-2.5 py-1 text-[12px] font-semibold text-white">
            {judul}
          </span>
        )}
      </div>
      <figcaption className="px-3 py-1.5 text-[11.5px] leading-snug text-teks-redup">
        Foto:{" "}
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
    <span className="relative h-11 w-16 shrink-0 overflow-hidden rounded-xl bg-garis">
      <Image src={info.src} alt="" fill sizes="64px" className="object-cover" />
    </span>
  );
}

function TombolTutup({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Tutup detail"
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-latar/70 text-teks shadow-sm ring-1 ring-garis backdrop-blur transition-all hover:scale-105 hover:bg-garis focus-visible:outline-2 focus-visible:outline-teks"
    >
      <X className="h-4 w-4" />
    </button>
  );
}

export function DetailStasiun({
  stasiun,
  layanan,
  berangkat,
  onKereta,
  onTutup,
}: {
  stasiun: Stasiun;
  layanan: string;
  berangkat: (Keberangkatan & { rute: Rute })[];
  onKereta: (no: string) => void;
  onTutup: () => void;
}) {
  return (
    <section aria-label={`Stasiun ${stasiun.nama}`}>
      <header className="flex items-start gap-3">
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[3px] border-teks bg-latar text-[12px] font-bold text-teks"
          aria-hidden="true"
        >
          {stasiun.kode}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] font-semibold leading-tight text-teks">Stasiun {stasiun.nama}</h2>
          <p className="text-[14px] text-teks-redup">{layanan}</p>
        </div>
        <TombolTutup onClick={onTutup} />
      </header>

      <h3 className="mb-2 mt-4 text-[15px] font-semibold text-teks">Keberangkatan berikutnya</h3>
      {berangkat.length === 0 ? (
        <p className="rounded-2xl bg-kartu px-4 py-4 text-[14px] text-teks-redup">Tidak ada keberangkatan dari stasiun ini.</p>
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

      <div className="mt-4">
        <Foto info={FOTO[stasiun.kode]} alt={`Stasiun ${stasiun.nama}`} />
      </div>
    </section>
  );
}

export function BadgeRute({ rute }: { rute: Rute }) {
  return (
    <span className="inline-block rounded-full px-2 py-0.5 text-[12px] font-semibold text-white" style={{ background: rute.warna }}>
      {rute.layanan}
    </span>
  );
}

export function IkonRute({ rute }: { rute: Rute }) {
  return (
    <span
      className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[12px] font-bold text-white"
      style={{ background: rute.warna }}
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
  onTutup,
  onJadwal,
}: {
  rute: Rute;
  info: string;
  ringkas: [string, string][];
  onTutup: () => void;
  onJadwal: () => void;
}) {
  return (
    <section aria-label={`Rute ${rute.dari} – ${rute.ke}`}>
      <header className="flex items-start gap-3 rounded-2xl p-3" style={{ background: `${rute.warna}1f` }}>
        <IkonRute rute={rute} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[19px] font-semibold leading-tight text-teks">
            {rute.dari} → {rute.ke}
          </h2>
          <div className="mt-1">
            <BadgeRute rute={rute} />
          </div>
        </div>
        <TombolTutup onClick={onTutup} />
      </header>
      <div className="mt-4">
        <Foto info={FOTO[rute.foto]} alt={`Kereta ${rute.layanan}`} />
      </div>
      <p className="mt-3 rounded-xl bg-kartu px-3 py-2.5 text-[14px] text-teks">{info}</p>
      {ringkas.length > 0 && <Ringkas isi={ringkas} />}
      <button
        type="button"
        onClick={onJadwal}
        className="mt-3 w-full rounded-xl py-2.5 text-[15px] font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teks"
        style={{ background: rute.warna }}
      >
        Lihat jadwal & posisi kereta
      </button>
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
};

export default function Detail({ trip, rute, stasiun, now, aktif, onTutup, onStasiun }: Props) {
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
        ? `Berhenti di ${aktif.berikutnya} · berangkat ${aktif.tiba}`
        : `Menuju ${aktif.berikutnya} · tiba ${aktif.tiba}`
      : st === "belum"
        ? `Berangkat ${trip.jam[0]} dari ${s[0].nama}`
        : `Sudah tiba di ${trip.tujuan} ${akhirJam}`;

  const m = menitTrip(trip);
  const sisa = now === null ? null : sisaMenit(trip, now);
  const total = m[m.length - 1] - m[0];
  // progres perjalanan 0–1: selesai = 1, belum berangkat / tidak diketahui = 0
  const progres = st === "selesai" ? 1 : sisa !== null && total > 0 ? Math.min(1, Math.max(0, 1 - sisa / total)) : 0;
  const ringkas: [string, string][] = [
    [`Tiba di ${trip.tujuan}`, akhirJam],
    ...(sisa !== null
      ? [["Tiba dalam", formatLagi(sisa)] as [string, string]]
      : st === "belum" && now !== null
        ? [["Berangkat dalam", formatLagi(m[0] - now)] as [string, string]]
        : []),
    ["Lama perjalanan", `${total} mnt`],
    ...(rute.tarif ? [["Tarif", rute.tarif] as [string, string]] : []),
  ];

  return (
    <section aria-label={`Detail ${trip.no}`}>
      <header className="flex items-start gap-3 rounded-2xl p-3" style={{ background: `${warna}1f` }}>
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[3px] bg-latar text-[15px] font-bold"
          style={{ borderColor: warna, color: warna }}
          aria-hidden="true"
        >
          {trip.no.slice(-2)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] font-semibold leading-tight text-teks">{trip.no}</h2>
          <p className="text-[14px] text-teks-redup">{rute.layanan} · ke {trip.tujuan}</p>
        </div>
        <TombolTutup onClick={onTutup} />
      </header>

      <div className="mt-4">
        <Foto info={FOTO[rute.foto]} alt={`Kereta ${rute.layanan}`} />
      </div>

      <p className="mt-3 flex items-center gap-2 rounded-xl bg-kartu px-3 py-2.5 text-[14px] text-teks">
        <span
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${st === "berjalan" ? "animate-pulse" : ""}`}
          style={{ background: st === "selesai" ? "var(--teks-redup)" : warna }}
          aria-hidden="true"
        />
        <span>
          <b className="font-semibold">{keterangan}</b>
          <span className="text-teks-redup"> · menurut jadwal</span>
        </span>
      </p>

      {now !== null && (
        <div
          className="mt-3"
          role="progressbar"
          aria-label="Progres perjalanan"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progres * 100)}
        >
          <div className="h-1.5 overflow-hidden rounded-full bg-garis">
            <div
              className="h-full rounded-full transition-[width] duration-700"
              style={{ width: `${progres * 100}%`, background: warna, boxShadow: `0 0 10px ${warna}99` }}
            />
          </div>
          <div className="mt-1 flex justify-between text-[12px] tabular-nums text-teks-redup">
            <span>{trip.jam[0]}</span>
            <span>{Math.round(progres * 100)}%</span>
            <span>{akhirJam}</span>
          </div>
        </div>
      )}

      <Ringkas isi={ringkas} />

      {/* foto stasiun hanya setelah stasiun di timeline diklik */}
      {lihat && (
        <div className="mt-3">
          <Foto info={FOTO[lihat.kode]} alt={`Stasiun ${lihat.nama}`} judul={lihat.nama} />
        </div>
      )}

      <div className="mt-3 rounded-2xl bg-kartu px-4 py-3">
        <p className="mb-2 text-[13px] text-teks-redup">
          Dari {s[0].nama} {trip.jam[0]} · {s.length} stasiun
        </p>
        <ol>
          {s.map((_, i) => {
            const lewat = i < idx;
            const berikut = i === idx && st === "berjalan";
            return (
              <li key={s[i].kode}>
                <button
                  type="button"
                  onClick={() => {
                    setLihat(s[i]);
                    onStasiun(s[i]);
                  }}
                  className="relative flex w-full items-center gap-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-teks"
                >
                  {/* garis jalur di belakang titik */}
                  {i < s.length - 1 && (
                    <span
                      className="absolute left-[11px] top-1/2 h-full w-0.5"
                      style={{ background: lewat ? "var(--garis)" : warna }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative grid w-6 shrink-0 place-items-center" aria-hidden="true">
                    <span
                      className={`rounded-full border-[3px] bg-latar ${berikut ? "h-6 w-6" : "h-3.5 w-3.5"}`}
                      style={{ borderColor: lewat ? "var(--garis)" : warna, background: berikut ? warna : "var(--latar)" }}
                    />
                  </span>
                  <span
                    className={`flex-1 text-[15px] ${lewat ? "text-teks-redup" : "text-teks"} ${berikut ? "font-semibold" : "font-medium"}`}
                  >
                    {s[i].nama}
                    {berikut && <span className="sr-only"> (stasiun berikutnya)</span>}
                  </span>
                  <span className={`text-[14px] tabular-nums ${lewat ? "text-teks-redup" : "text-teks"} ${berikut ? "font-semibold" : ""}`}>
                    {trip.jam[i]}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <p className="mt-3 text-[12px] leading-snug text-teks-redup">
        Posisi diperkirakan dari jadwal, bukan GPS. Kereta dianggap berhenti 1 menit sebelum jam berangkat.
      </p>
    </section>
  );
}
