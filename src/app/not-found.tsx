"use client";
import { tx, useBahasa } from "@/lib/bahasa";
import Link from "next/link";

export default function TidakDitemukan() {
  useBahasa();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-latar px-5 text-center">
      <h1 className="text-2xl font-semibold text-teks">{tx("Halaman tidak ditemukan")}</h1>
      <p className="text-[15px] text-teks-redup">{tx("Alamatnya mungkin salah ketik atau sudah dipindahkan.")}</p>
      <Link href="/" className="mt-2 rounded-xl bg-aksen px-4 py-3 text-[15px] font-semibold text-stone-900">
        {tx("Ke halaman utama")}
      </Link>
    </main>
  );
}
