import { useSyncExternalStore } from "react";
import { CalendarDays, RotateCcw } from "lucide-react";
import { tx, useBahasa, type Bahasa } from "@/lib/bahasa";
import { TANGGAL_AKHIR, tanggalWib } from "@/lib/hari";
import { langgananJam, setelTanggal, waktu } from "@/lib/jam";

const tanggalKini = () => tanggalWib(waktu());
export const hariIni = () => tanggalWib(new Date());
export const useTanggal = () => useSyncExternalStore(langgananJam, tanggalKini, tanggalKini);

export function tulisTanggal(tanggal: string, bahasa: Bahasa) {
  const selisih = (Date.parse(tanggal) - Date.parse(hariIni())) / 86_400_000;
  if (selisih === 0) return tx("hari ini");
  if (selisih === 1) return tx("besok");
  return new Intl.DateTimeFormat(bahasa === "en" ? "en-GB" : "id-ID", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" }).format(
    Date.parse(tanggal),
  );
}

export default function PilihTanggal({ className = "bg-kartu" }: { className?: string }) {
  const bahasa = useBahasa();
  const tanggal = useTanggal();
  const kini = hariIni();
  return (
    <div className="flex items-center gap-1.5">
      <label
        className={`relative inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-full px-3 text-kecil font-medium text-teks transition-colors hover:bg-hover has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-teks md:min-h-7 ${className}`}
      >
        <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="inline-block truncate first-letter:uppercase">{tulisTanggal(tanggal, bahasa)}</span>
        <input
          key={tanggal}
          type="date"
          aria-label={tx("Tanggal jadwal")}
          defaultValue={tanggal}
          min={kini}
          max={TANGGAL_AKHIR}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker();
            } catch {
              e.currentTarget.focus();
            }
          }}
          onChange={(e) => {
            const { value, validity } = e.currentTarget;
            if (value && validity.valid) setelTanggal(value);
          }}
          className="absolute inset-0 h-full w-full cursor-pointer text-base opacity-0"
        />
      </label>
      {tanggal !== kini && (
        <button
          type="button"
          onClick={() => setelTanggal(kini)}
          aria-label={tx("Kembali ke hari ini")}
          title={tx("Kembali ke hari ini")}
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-teks transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks md:h-7 md:w-7 ${className}`}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
