import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Teks from "@/components/Teks";
import TombolBahasa from "@/components/TombolBahasa";
import { HALAMAN_STASIUN, halamanStasiun } from "@/lib/halamanStasiun";

export const dynamicParams = false;

export function generateStaticParams() {
  return HALAMAN_STASIUN.map((h) => ({ nama: h.alamat }));
}

const gabung = new Intl.ListFormat("id-ID");

export async function generateMetadata({ params }: PageProps<"/stasiun/[nama]">): Promise<Metadata> {
  const h = halamanStasiun((await params).nama);
  if (!h) notFound();
  return {
    title: `Jadwal kereta Stasiun ${h.nama}`,
    description: `Jam berangkat ${gabung.format(h.layanan)} dari Stasiun ${h.nama} pada hari kerja, akhir pekan, dan hari libur.`,
    alternates: { canonical: `/stasiun/${h.alamat}` },
  };
}

function DaftarJam({ judul, jam }: { judul: string; jam: string[] }) {
  return (
    <div className="mt-3">
      <h3 className="text-[14px] font-medium text-teks">
        <Teks isi={judul} />{" "}
        <span className="font-normal text-teks-redup">
          · {jam.length ? <Teks isi="{0} kereta, {1} sampai {2}" nilai={[jam.length, jam[0], jam[jam.length - 1]]} /> : <Teks isi="tidak ada kereta" />}
        </span>
      </h3>
      <ul className="mt-1.5 grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-y-1 text-[14px] tabular-nums text-teks-redup">
        {jam.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </div>
  );
}

export default async function JadwalPerStasiun({ params }: PageProps<"/stasiun/[nama]">) {
  const h = halamanStasiun((await params).nama);
  if (!h) notFound();
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-6">
      <Link href="/stasiun" className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-[14px] font-medium text-teks hover:bg-kartu">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <Teks isi="Semua stasiun" />
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-teks">
        <Teks isi="Jadwal kereta Stasiun {0}" nilai={[h.nama]} />
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-teks-redup">
        <Teks isi="Dilayani {0}. Jadwal berlaku sejak {berlaku}." nilai={[h.layanan.join(", ")]} />
      </p>
      <a
        href={`/?wilayah=${h.wilayah}&stasiun=${h.kode}`}
        className="mt-4 inline-flex min-h-11 items-center rounded-full bg-aksen px-5 text-[15px] font-semibold text-stone-950"
      >
        <Teks isi="Lihat keretanya di peta" />
      </a>
      {h.arah.map((a) => {
        const sama = a.kerja.join() === a.libur.join();
        return (
          <section key={`${a.layanan}-${a.tujuan}`} className="mt-7 border-t border-garis pt-5">
            <h2 className="flex items-center gap-2.5 text-[17px] font-semibold text-teks">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: a.warna }} aria-hidden="true" />
              <Teks isi="Ke {0}" nilai={[a.tujuan]} />
            </h2>
            <p className="mt-0.5 text-[14px] text-teks-redup">{a.layanan}</p>
            {sama ? (
              <DaftarJam judul="Setiap hari" jam={a.kerja} />
            ) : (
              <>
                <DaftarJam judul="Hari kerja" jam={a.kerja} />
                <DaftarJam judul="Akhir pekan dan hari libur" jam={a.libur} />
              </>
            )}
          </section>
        );
      })}
      <p className="mt-8 text-[13px] leading-relaxed text-teks-redup">
        <Teks isi="Keterlambatan dan pembatalan tidak tercantum di sini." />{" "}
        <Teks isi="Aplikasi ini tidak berafiliasi dengan KAI Commuter, MRT Jakarta, atau LRT." />
      </p>
      <p className="mt-4 text-[14px] text-teks-redup">
        <TombolBahasa className="min-h-11" />
      </p>
    </main>
  );
}
