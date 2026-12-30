"use client";
import { tx, useBahasa } from "@/lib/bahasa";
import Aksesibilitas from "./Aksesibilitas";
import TombolBahasa from "./TombolBahasa";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const LAPOR = process.env.NEXT_PUBLIC_LAPOR;
const tautanLapor = (tujuan: string) =>
  /^https?:\/\//.test(tujuan)
    ? tujuan
    : `mailto:${tujuan}?subject=${encodeURIComponent("Jadwal salah - Commutrack")}&body=${encodeURIComponent("Wilayah:\nNomor kereta / stasiun:\nYang tertulis di aplikasi:\nYang seharusnya:")}`;

const BAGIAN: [string, string[]][] = [
  [
    "Sumber data",
    [
      "Jadwal Jawa Tengah & DIY: Tribun Jogja, Harian Jogja, detikJateng, dan 168Railway. Berlaku sejak {berlaku}.",
      "Jadwal Jabodetabek: GAPEKA 2026 (KP-DJKA 116/2026); stasiun dari Open-KRL (CC-BY 4.0). Berlaku sejak {berlaku}.",
      "Peta dan posisi rel: OpenFreeMap dan kontributor OpenStreetMap (ODbL).",
      "Foto: Wikimedia Commons; pembuat dan lisensi tertulis di bawah tiap foto.",
      "CCTV: Pemerintah Kota Yogyakarta, JITV Pemda DIY, dan situs CCTV stasiun DJKA Kemenhub.",
      "Cuaca: ramalan Open-Meteo.com (CC-BY 4.0).",
      "Karakter dan gerak orang di mode 3D: Microsoft Rocketbox (MIT).",
      "Suara kereta dan stasiun: rekaman Freesound oleh hizaro, dannyah, TRP, dan waweee (CC0), serta Bokir26 dan adhihargo (CC BY 3.0), dipotong dan dibersihkan.",
      "Hari libur: SKB 3 Menteri.",
    ],
  ],
  [
    "Yang perlu diketahui",
    [
      "Posisi kereta adalah perkiraan menurut jadwal, bukan lokasi GPS.",
      "Cuaca di peta adalah ramalan per jam untuk area sekitar 11 km, bukan pengukuran di stasiun.",
      "Tarif KRL, tarif LRT Jabodebek, dan lama jalan kaki adalah perkiraan.",
      "Aplikasi ini tidak berafiliasi dengan KAI Commuter, MRT Jakarta, atau LRT.",
    ],
  ],
  [
    "Privasi",
    [
      "Stasiun dan rute favorit hanya disimpan di perangkatmu.",
      "Bila aplikasi gagal, pesan kesalahan teknis dikirim ke server aplikasi ini, tanpa nama atau lokasimu.",
    ],
  ],
];

export default function Tentang() {
  useBahasa();
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-6">
      <Link href="/" className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-[14px] font-medium text-teks hover:bg-kartu">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {tx("Kembali")}
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-teks">{tx("Tentang Commutrack")}</h1>
      {BAGIAN.map(([judul, isi]) => (
        <section key={judul} className="mt-6">
          <h2 className="text-[17px] font-semibold text-teks">{tx(judul)}</h2>
          <ul className="mt-2 space-y-2 text-[14px] leading-relaxed text-teks-redup">
            {isi.map((baris) => (
              <li key={baris}>{tx(baris)}</li>
            ))}
          </ul>
        </section>
      ))}
      <section className="mt-6">
        <h2 className="mb-2 text-[17px] font-semibold text-teks">{tx("Aksesibilitas")}</h2>
        <Aksesibilitas />
      </section>
      {LAPOR && (
        <a
          href={tautanLapor(LAPOR)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 inline-flex min-h-11 items-center rounded-full bg-aksen px-5 text-[15px] font-semibold text-stone-950"
        >
          {tx("Lapor jadwal salah")}
        </a>
      )}
      <p className="mt-8 text-[14px] text-teks-redup">
        <TombolBahasa className="min-h-11" />
      </p>
    </main>
  );
}
