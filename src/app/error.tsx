"use client";
import { tx, useBahasa } from "@/lib/bahasa";
import { useEffect } from "react";
import { kirimGalat } from "@/lib/galat";

export default function Galat({ error, retry }: { error: unknown; retry: () => void }) {
  useBahasa();
  useEffect(() => {
    console.error(error);
    kirimGalat(error);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-latar px-5 text-center">
      <h1 className="text-2xl font-semibold text-teks">{tx("Ada yang gagal")}</h1>
      <p className="text-[15px] text-teks-redup">{tx("Coba lagi. Bila tetap gagal, muat ulang halaman.")}</p>
      <button type="button" onClick={() => retry()} className="mt-2 rounded-xl bg-aksen px-4 py-3 text-[15px] font-semibold text-stone-900">
        {tx("Coba lagi")}
      </button>
    </main>
  );
}
