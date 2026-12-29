"use client";
import { tx } from "@/lib/bahasa";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DoorClosed, DoorOpen, Image as IkonFoto, Moon, Rotate3d, X } from "lucide-react";
import { TIPE } from "@/data/tipe";
import type { KunciGaya } from "@/lib/gerbong";
import { kirimGalat } from "@/lib/galat";
import type { Pamer, SudutKamera } from "@/lib/model3d/pamer";
import { Foto, FOTO } from "./Detail";
import LayarBangun from "./kontrol/LayarBangun";

const SUDUT: [SudutKamera, string][] = [
  ["luar", "Keseluruhan"],
  ["muka", "Muka"],
  ["samping", "Samping"],
  ["jendela", "Isi gerbong"],
  ["kabin", "Kabin masinis"],
  ["atap", "Atap"],
  ["roda", "Roda"],
];

function Sakelar({ nyala, onUbah, ikon, children }: { nyala: boolean; onUbah: (x: boolean) => void; ikon: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={nyala}
      onClick={() => onUbah(!nyala)}
      className="flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-latar px-4 text-isi font-medium text-teks shadow-md transition-colors hover:bg-kartu focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-pressed:bg-aksen aria-pressed:text-stone-950"
    >
      {ikon}
      {children}
    </button>
  );
}

export default function PamerKereta({ awal, daftar, onTutup }: { awal: KunciGaya; daftar: KunciGaya[]; onTutup: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const wadah = useRef<HTMLDivElement>(null);
  const [pamer, setPamer] = useState<Pamer | null>(null);
  const [gagal, setGagal] = useState(false);
  const [tipe, setTipe] = useState(awal);
  const [maju, setMaju] = useState(0);
  const siap = maju === 1;
  const memuat = !siap && !gagal;
  const kendali = memuat ? "invisible opacity-0" : "transition-opacity duration-500 motion-reduce:transition-none";
  const [sudut, setSudut] = useState<SudutKamera | null>("luar");
  const [pintu, setPintu] = useState(false);
  const [malam, setMalam] = useState(false);
  const [putar, setPutar] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [foto, setFoto] = useState(() => window.matchMedia("(min-width: 768px)").matches);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    let batal = false;
    let mesin: Pamer | undefined;
    import("@/lib/model3d/pamer")
      .then(({ buatPamer }) => {
        if (batal || !wadah.current) return;
        mesin = buatPamer(wadah.current, () => {
          setPutar(false);
          setSudut(null);
        });
        setMaju(0.15);
        setPamer(mesin);
      })
      .catch((e) => {
        setGagal(true);
        kirimGalat(e);
      });
    return () => {
      batal = true;
      mesin?.lepas();
      setPamer(null);
    };
  }, []);

  useEffect(() => {
    pamer
      ?.tampilkan(tipe, (m) => setMaju(1 - 0.85 * (1 - m)))
      .catch((e) => {
        setGagal(true);
        kirimGalat(e);
      });
  }, [pamer, tipe]);
  useEffect(() => {
    if (sudut && siap) pamer?.sudut(sudut);
  }, [pamer, sudut, siap]);
  useEffect(() => pamer?.aturPintu(pintu), [pamer, pintu]);
  useEffect(() => pamer?.aturMalam(malam), [pamer, malam]);
  useEffect(() => pamer?.aturPutar(putar), [pamer, putar]);

  const { nama, asal, tahun, susunan, foto: kunciFoto } = TIPE[tipe];
  const info = FOTO[kunciFoto];
  return (
    <dialog
      ref={dialog}
      aria-label={tx("Model 3D {0}", { 0: nama })}
      onClose={onTutup}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-latar p-0 text-teks backdrop:bg-black"
    >
      <div ref={wadah} className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing" />
      <LayarBangun
        tampil={memuat}
        maju={maju}
        judul="Menyiapkan model 3D"
        onBatal={() => dialog.current?.close()}
        teksBatal="Batal"
        className="gap-5 [--u:min(1px,0.14dvh)] md:gap-8 md:[--u:min(1.5px,0.16dvh)]"
      />
      {gagal && (
        <p
          role="alert"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-latar px-5 py-3 text-center text-isi font-medium shadow-lg"
        >
          {tx("Model 3D tidak bisa ditampilkan di perangkat ini.")}
        </p>
      )}

      <div
        className={`pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:p-5 ${kendali}`}
      >
        <div className="pointer-events-auto max-w-[21rem] rounded-2xl bg-latar px-4 py-3 shadow-lg">
          <h2 className="text-judul font-semibold leading-tight">{nama}</h2>
          <p className="mt-1 text-isi leading-snug text-teks-redup">
            {[asal, tahun, susunan]
              .filter(Boolean)
              .map((x) => tx(x!))
              .join(" · ")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label={tx("Tutup model 3D")}
          className="pointer-events-auto grid h-12 w-12 shrink-0 place-items-center rounded-full bg-latar shadow-lg hover:bg-kartu focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2.5 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:gap-3 md:p-5 ${kendali}`}
      >
        {foto && info && (
          <div className="pointer-events-auto w-44 overflow-hidden rounded-2xl shadow-lg md:w-72">
            <Foto info={info} alt={tx("Foto asli {0}", { 0: nama })} judul={tx("Foto asli")} />
          </div>
        )}
        <div className="tanpa-gulir pointer-events-auto -mx-3 flex gap-2 overflow-x-auto px-3 md:mx-0 md:flex-wrap md:px-0">
          <Sakelar nyala={malam} onUbah={setMalam} ikon={<Moon className="h-4 w-4" aria-hidden="true" />}>
            {tx("Malam hari")}
          </Sakelar>
          <Sakelar
            nyala={pintu}
            onUbah={setPintu}
            ikon={pintu ? <DoorOpen className="h-4 w-4" aria-hidden="true" /> : <DoorClosed className="h-4 w-4" aria-hidden="true" />}
          >
            {tx("Buka pintu")}
          </Sakelar>
          <Sakelar nyala={putar} onUbah={setPutar} ikon={<Rotate3d className="h-4 w-4" aria-hidden="true" />}>
            {tx("Putar otomatis")}
          </Sakelar>
          <Sakelar nyala={foto} onUbah={setFoto} ikon={<IkonFoto className="h-4 w-4" aria-hidden="true" />}>
            {tx("Foto asli")}
          </Sakelar>
        </div>
        <div role="group" aria-label={tx("Sudut pandang")} className="tanpa-gulir pointer-events-auto -mx-3 flex gap-2 overflow-x-auto px-3 md:mx-0 md:px-0">
          <div className="flex rounded-full bg-latar p-1 shadow-lg">
            {SUDUT.map(([kunci, label]) => (
              <button
                key={kunci}
                type="button"
                aria-pressed={sudut === kunci}
                onClick={() => {
                  setSudut(kunci);
                  if (kunci !== "luar") setPutar(false);
                }}
                className="min-h-10 shrink-0 rounded-full px-3.5 text-isi font-medium text-teks-redup hover:text-teks focus-visible:outline-2 focus-visible:outline-teks aria-pressed:bg-aksen aria-pressed:text-stone-950"
              >
                {tx(label)}
              </button>
            ))}
          </div>
        </div>
        {daftar.length > 1 && (
          <div role="group" aria-label={tx("Tipe kereta")} className="tanpa-gulir pointer-events-auto -mx-3 flex gap-2 overflow-x-auto px-3 md:mx-0 md:px-0">
            {daftar.map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={tipe === g}
                onClick={() => {
                  if (g === tipe) return;
                  setMaju(0.15);
                  setTipe(g);
                }}
                className="min-h-11 shrink-0 rounded-2xl bg-latar px-4 text-isi font-medium text-teks shadow-md hover:bg-kartu focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-pressed:bg-aksen aria-pressed:text-stone-950"
              >
                {TIPE[g].nama.replace("KRL ", "")}
              </button>
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}
