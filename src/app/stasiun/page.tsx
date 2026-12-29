import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Teks from "@/components/Teks";
import TombolBahasa from "@/components/TombolBahasa";
import { HALAMAN_STASIUN } from "@/lib/halamanStasiun";

export const metadata: Metadata = {
  title: "Jadwal kereta per stasiun",
  description: `Jadwal KRL, MRT, LRT, Prameks, dan KA Bandara YIA di ${HALAMAN_STASIUN.length} stasiun Jabodetabek, Jawa Tengah, dan DIY.`,
  alternates: { canonical: "/stasiun" },
};

const WILAYAH = [
  ["jabodetabek", "Jabodetabek"],
  ["jateng", "Jawa Tengah & DIY"],
] as const;

export default function DaftarStasiun() {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-6">
      <Link href="/" className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-[14px] font-medium text-teks hover:bg-kartu">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <Teks isi="Kembali" />
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-teks">
        <Teks isi="Jadwal kereta per stasiun" />
      </h1>
      {WILAYAH.map(([id, nama]) => (
        <section key={id} className="mt-6">
          <h2 className="text-[17px] font-semibold text-teks">
            <Teks isi={nama} />
          </h2>
          <ul className="mt-2 grid grid-cols-2 gap-x-4 sm:grid-cols-3">
            {HALAMAN_STASIUN.filter((h) => h.wilayah === id).map((h) => (
              <li key={h.kode}>
                <Link
                  href={`/stasiun/${h.alamat}`}
                  prefetch={false}
                  className="flex min-h-11 items-center text-[15px] text-teks-redup underline-offset-4 hover:text-teks hover:underline"
                >
                  {h.nama}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-8 text-[14px] text-teks-redup">
        <TombolBahasa className="min-h-11" />
      </p>
    </main>
  );
}
