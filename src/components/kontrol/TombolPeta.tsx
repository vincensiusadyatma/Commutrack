import { tx } from "@/lib/bahasa";
import type { MapRef } from "react-map-gl/maplibre";
import type { ReactNode, RefObject, Dispatch, SetStateAction } from "react";
import type { ModeKamera } from "@/lib/peta/animasi";
import { Box, Clapperboard, Clock, Navigation2, PersonWalking, TrainFront } from "lucide-react";
import { IkonKabin, IkonKurang, IkonLokasi, IkonTambah } from "@/components/Ikon";

const TOMBOL =
  "relative flex h-[3.25rem] w-[3.75rem] flex-col items-center justify-center gap-1 text-mini md:h-11 md:w-12 font-medium leading-none text-teks transition-colors hover:bg-kartu focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teks aria-pressed:bg-aksen aria-pressed:text-stone-950";
const KOTAK = "flex flex-col overflow-hidden rounded-2xl bg-latar md:rounded-xl shadow-[0_4px_16px_-4px_rgb(0_0_0/0.35)]";
const SAAT_RINGKAS = "max-md:group-data-[lembar=separuh]/app:hidden";

type Props = {
  petaRef: RefObject<MapRef | null>;
  kompasRef: RefObject<HTMLButtonElement | null>;
  tiga: boolean;
  toggle3d: () => void;
  lokasiku: () => void;
  onModel: () => void;
  adaPilihan: boolean;
  mode: ModeKamera;
  masukMode: (m: "masinis" | "sinema") => void;
  mulaiJalan: () => void;
  keluarMode: () => void;
  geserBuka: boolean;
  setGeserBuka: Dispatch<SetStateAction<boolean>>;
  digeser: boolean;
};

export default function TombolPeta({
  petaRef,
  kompasRef,
  tiga,
  toggle3d,
  lokasiku,
  onModel,
  adaPilihan,
  mode,
  masukMode,
  mulaiJalan,
  keluarMode,
  geserBuka,
  setGeserBuka,
  digeser,
}: Props) {
  const kamera = (m: "masinis" | "sinema", nama: string, keterangan: string, ikon: ReactNode) => (
    <button
      type="button"
      className={TOMBOL}
      onClick={() => (mode === m ? keluarMode() : masukMode(m))}
      aria-pressed={mode === m}
      aria-label={keterangan}
      title={keterangan}
    >
      {ikon}
      {nama}
    </button>
  );
  return (
    <div className="absolute right-3 flex flex-col items-end gap-2 transition-[bottom] duration-300 motion-reduce:transition-none max-md:bottom-9 max-md:group-data-[lembar=separuh]/app:bottom-[calc(56dvh_-_5rem_-_env(safe-area-inset-bottom))] md:right-4 md:top-4">
      <button
        ref={kompasRef}
        type="button"
        className="grid h-11 w-11 place-items-center rounded-full bg-latar md:h-9 md:w-9 text-teks shadow-[0_4px_16px_-4px_rgb(0_0_0/0.35)] hover:bg-kartu focus-visible:outline-2 focus-visible:outline-teks md:order-last"
        style={{ display: "none" }}
        onClick={() => petaRef.current?.easeTo({ bearing: 0 })}
        aria-label={tx("Hadapkan peta ke utara")}
      >
        <Navigation2 className="h-5 w-5 fill-current" aria-hidden="true" />
      </button>
      {adaPilihan && (
        <div data-3d className={KOTAK}>
          {kamera("masinis", tx("Masinis"), tx("Pandangan dari kursi masinis"), <IkonKabin />)}
          {kamera("sinema", tx("Sinema"), tx("Kamera sinematik"), <Clapperboard className="h-5 w-5" aria-hidden="true" />)}
        </div>
      )}
      <div className={KOTAK}>
        <button type="button" data-3d className={TOMBOL} onClick={onModel} aria-label={tx("Lihat model 3D")} title={tx("Lihat model 3D")}>
          <TrainFront className="h-5 w-5" aria-hidden="true" />
          {tx("Model")}
        </button>
        <button type="button" data-3d className={`${TOMBOL} ${SAAT_RINGKAS}`} onClick={toggle3d} aria-pressed={tiga} aria-label={tx("Tampilan 3D")}>
          <Box className="h-5 w-5" aria-hidden="true" />
          3D
        </button>
        <button
          type="button"
          data-3d
          className={`${TOMBOL} ${SAAT_RINGKAS}`}
          onClick={mulaiJalan}
          aria-label={tx("Jalan kaki dan naik kereta")}
          title={tx("Jalan kaki dan naik kereta")}
        >
          <PersonWalking className="h-5 w-5" aria-hidden="true" />
          {tx("Jalan")}
        </button>
        <button
          type="button"
          className={`${TOMBOL} ${SAAT_RINGKAS}`}
          onClick={() => setGeserBuka((x) => !x)}
          aria-pressed={geserBuka}
          aria-label={tx("Geser waktu")}
        >
          <Clock className="h-5 w-5" aria-hidden="true" />
          {tx("Waktu")}
          {digeser && <span className="absolute right-3 top-1.5 h-2.5 w-2.5 rounded-full bg-aksen ring-2 ring-latar" aria-hidden="true" />}
        </button>
        <button type="button" className={`${TOMBOL} ${SAAT_RINGKAS}`} onClick={lokasiku} aria-label={tx("Lokasiku")}>
          <IkonLokasi />
          {tx("Lokasi")}
        </button>
      </div>
      <div className={`${KOTAK} max-md:hidden`}>
        <button type="button" className={`${TOMBOL} md:h-9`} onClick={() => petaRef.current?.zoomIn()} aria-label={tx("Perbesar peta")}>
          <IkonTambah />
        </button>
        <button type="button" className={`${TOMBOL} md:h-9`} onClick={() => petaRef.current?.zoomOut()} aria-label={tx("Perkecil peta")}>
          <IkonKurang />
        </button>
      </div>
    </div>
  );
}
