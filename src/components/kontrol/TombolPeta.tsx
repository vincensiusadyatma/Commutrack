import { tx } from "@/lib/bahasa";
import type { MapRef } from "react-map-gl/maplibre";
import type { RefObject, Dispatch, SetStateAction } from "react";
import type { ModeKamera } from "@/lib/peta/animasi";
import { Clapperboard, Clock, Navigation2 } from "lucide-react";
import { IkonKabin, IkonKurang, IkonLokasi, IkonTambah } from "@/components/Ikon";

// Tombol di kanan atas peta.
const tombol =
  "grid h-11 w-11 place-items-center text-[15px] font-semibold text-teks hover:bg-kartu focus-visible:outline-2 focus-visible:outline-teks";

type Props = {
  petaRef: RefObject<MapRef | null>;
  kompasRef: RefObject<HTMLButtonElement | null>;
  tiga: boolean;
  toggle3d: () => void;
  lokasiku: () => void;
  adaPilihan: boolean;
  mode: ModeKamera;
  masukMode: (m: "kabin" | "sinema") => void;
  keluarMode: () => void;
  geserBuka: boolean;
  setGeserBuka: Dispatch<SetStateAction<boolean>>;
  digeser: boolean;
};

export default function TombolPeta({ petaRef, kompasRef, tiga, toggle3d, lokasiku, adaPilihan, mode, masukMode, keluarMode, geserBuka, setGeserBuka, digeser }: Props) {
  return (
    <div className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] flex flex-col gap-1.5 md:right-4 md:top-4 md:gap-2">
      <div className="flex flex-col overflow-hidden rounded-2xl bg-latar/95 shadow-md">
        <button type="button" className={tombol} onClick={toggle3d} aria-pressed={tiga} aria-label={tx("Tampilan 3D")}>
          {tiga ? "2D" : "3D"}
        </button>
        <button type="button" className={tombol} onClick={lokasiku} aria-label={tx("Lokasiku")}>
          <IkonLokasi />
        </button>
        {adaPilihan && (
          <button
            type="button"
            className={`${tombol} ${mode === "kabin" ? "bg-teks text-latar hover:bg-teks" : ""}`}
            onClick={() => (mode === "kabin" ? keluarMode() : masukMode("kabin"))}
            aria-pressed={mode === "kabin"}
            aria-label={tx("Pandangan kabin masinis")}
          >
            <IkonKabin />
          </button>
        )}
        {adaPilihan && (
          <button
            type="button"
            className={`${tombol} ${mode === "sinema" ? "bg-teks text-latar hover:bg-teks" : ""}`}
            onClick={() => (mode === "sinema" ? keluarMode() : masukMode("sinema"))}
            aria-pressed={mode === "sinema"}
            aria-label={tx("Kamera sinematik")}
            title={tx("Kamera sinematik")}
          >
            <Clapperboard className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className={`${tombol} relative ${geserBuka ? "bg-teks text-latar hover:bg-teks" : ""}`}
          onClick={() => setGeserBuka((x) => !x)}
          aria-pressed={geserBuka}
          aria-label={tx("Geser waktu")}
        >
          <Clock className="h-5 w-5" aria-hidden="true" />
          {digeser && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-aksen ring-2 ring-latar" aria-hidden="true" />}
        </button>
      </div>
      {/* HP memakai cubit untuk zoom */}
      <div className="flex flex-col overflow-hidden rounded-2xl bg-latar/95 shadow-md max-md:hidden">
        <button type="button" className={tombol} onClick={() => petaRef.current?.zoomIn()} aria-label={tx("Perbesar peta")}><IkonTambah /></button>
        <button type="button" className={tombol} onClick={() => petaRef.current?.zoomOut()} aria-label={tx("Perkecil peta")}><IkonKurang /></button>
      </div>
      <button
        ref={kompasRef}
        type="button"
        className={`${tombol} overflow-hidden rounded-2xl bg-latar/95 shadow-md`}
        style={{ display: "none" }}
        onClick={() => petaRef.current?.easeTo({ bearing: 0 })}
        aria-label={tx("Hadapkan peta ke utara")}
      >
        <Navigation2 className="h-5 w-5 fill-current" aria-hidden="true" />
      </button>
    </div>
  );
}
