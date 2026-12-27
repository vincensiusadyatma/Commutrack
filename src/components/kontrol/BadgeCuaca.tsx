import { tx } from "@/lib/bahasa";
import { jamBerikut, jenisCuaca, type Cuaca, type DataCuaca } from "@/lib/cuaca";
import { faktorSiang } from "@/lib/langit";
import { jamDari, menitDari, type Stasiun } from "@/lib/posisi";
import { ChevronUp, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSun, Moon, Sun } from "lucide-react";

const PELUANG_HUJAN = 40; // %, mulai layak diperingatkan
const jamCuaca = (c: Cuaca) => jamDari(menitDari(new Date(c.ms)));

function IkonCuaca({ cuaca: { kode, ms }, ukuran }: { cuaca: Cuaca; ukuran: string }) {
  const malam = faktorSiang(menitDari(new Date(ms))) < 0.3;
  const basah = `${ukuran} shrink-0 text-aksen-teks`;
  const abu = `${ukuran} shrink-0 text-teks-redup`;
  const kuning = `${ukuran} shrink-0 text-amber-500`;
  if (kode >= 95) return <CloudLightning className={kuning} aria-hidden="true" />;
  if (kode >= 61) return <CloudRain className={basah} aria-hidden="true" />;
  if (kode >= 51) return <CloudDrizzle className={basah} aria-hidden="true" />;
  if (kode >= 45) return <CloudFog className={abu} aria-hidden="true" />;
  if (kode === 3) return <Cloud className={abu} aria-hidden="true" />;
  if (kode === 2) return malam ? <CloudMoon className={abu} aria-hidden="true" /> : <CloudSun className={kuning} aria-hidden="true" />;
  return malam ? <Moon className={abu} aria-hidden="true" /> : <Sun className={kuning} aria-hidden="true" />;
}

// Cuaca di stasiun yang sedang dilihat, mengikuti jam di peta; ketuk untuk ramalan beberapa jam ke depan.
type Props = {
  data: DataCuaca;
  cuaca: Cuaca;
  stasiun: Stasiun;
  efek: boolean;
  onEfek: (nyala: boolean) => void;
  turun: boolean; // HP: panel geser waktu sedang memakai tempat di atas
};

export default function BadgeCuaca({ data, cuaca, stasiun, efek, onEfek, turun }: Props) {
  const nanti = jamBerikut(data, stasiun, cuaca.ms, 5);
  const jenis = jenisCuaca(cuaca.kode);
  const hujan = jenis.hujan ? undefined : nanti.find((c) => jenisCuaca(c.kode).hujan > 0 && c.peluang >= PELUANG_HUJAN);
  return (
    <details
      className={`group absolute left-3 max-w-[calc(100%-5rem)] rounded-2xl bg-latar text-[12px] leading-snug text-teks shadow-[0_4px_16px_-4px_rgb(60_36_8/0.35)] md:left-4 md:top-4 ${turun ? "top-[calc(max(0.75rem,env(safe-area-inset-top))+12rem)]" : "top-[max(0.75rem,env(safe-area-inset-top))]"}`}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 rounded-2xl px-3 py-1.5 focus-visible:outline-2 focus-visible:outline-teks [&::-webkit-details-marker]:hidden">
        <IkonCuaca cuaca={cuaca} ukuran="h-6 w-6" />
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-semibold tabular-nums">
            {Math.round(cuaca.suhu)}° <span className="font-medium">{tx(jenis.teks)}</span>
          </span>
          <span className={`block max-w-40 truncate ${hujan ? "font-medium text-aksen-teks" : "text-teks-redup"}`}>
            {hujan ? tx("Hujan sekitar {0}", { 0: jamCuaca(hujan) }) : stasiun.nama}
          </span>
        </span>
        <ChevronUp className="h-4 w-4 shrink-0 rotate-180 text-teks-redup group-open:rotate-0" aria-hidden="true" />
      </summary>
      <div className="w-64 max-w-full px-3 pb-2.5">
        <p className="truncate font-medium">{tx("Cuaca sekitar {0}", { 0: stasiun.nama })}</p>
        <dl className="mt-1.5 grid grid-cols-3 gap-2 tabular-nums">
          {[
            ["Terasa", `${Math.round(cuaca.terasa)}°`],
            ["Peluang hujan", `${cuaca.peluang}%`],
            ["Angin", `${Math.round(cuaca.angin)} ${tx("km/j")}`],
          ].map(([nama, nilai]) => (
            <div key={nama} className="flex flex-col-reverse justify-end">
              <dt className="text-[11px] text-teks-redup">{tx(nama)}</dt>
              <dd className="text-[14px] font-semibold">{nilai}</dd>
            </div>
          ))}
        </dl>
        {nanti.length > 0 && (
          <ol className="mt-2.5 grid grid-cols-5 border-t border-garis pt-2.5 text-center tabular-nums">
            {nanti.map((c) => (
              <li key={c.ms} className="flex flex-col items-center gap-1">
                <span className="text-[11px] text-teks-redup">{jamCuaca(c)}</span>
                <IkonCuaca cuaca={c} ukuran="h-5 w-5" />
                <span className="sr-only">{tx(jenisCuaca(c.kode).teks)}</span>
                <span className="font-medium">{Math.round(c.suhu)}°</span>
                <span className="text-[11px] text-teks-redup">{c.peluang}%</span>
              </li>
            ))}
          </ol>
        )}
        <label className="mt-2 flex min-h-11 cursor-pointer items-center justify-between gap-2 border-t border-garis md:min-h-9">
          {tx("Efek cuaca di peta")}
          <input type="checkbox" checked={efek} onChange={(e) => onEfek(e.target.checked)} className="h-4 w-4 accent-[var(--aksen)]" />
        </label>
        <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="text-[11px] text-teks-redup underline underline-offset-2">
          {tx("Ramalan: Open-Meteo (CC-BY 4.0)")}
        </a>
      </div>
    </details>
  );
}
