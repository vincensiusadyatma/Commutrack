import { MINI } from "@/lib/peta/konstanta";
import { memo, type RefObject } from "react";

// Peta kecil seluruh jalur; isinya diperbarui oleh loop animasi.
type Props = {
  miniRef: RefObject<HTMLDivElement | null>;
  miniPandangRef: RefObject<SVGPolygonElement | null>;
  miniKeretaRef: RefObject<SVGPathElement | null>;
  miniPilihRef: RefObject<SVGCircleElement | null>;
  jalur: { warna: string; d: string }[];
  warnaPilih: string;
};

export default memo(function PetaMini({ miniRef, miniPandangRef, miniKeretaRef, miniPilihRef, jalur, warnaPilih }: Props) {
  return (
    <div
      ref={miniRef}
      aria-hidden="true"
      className="pointer-events-none absolute bottom-10 right-3 overflow-hidden rounded-2xl bg-latar shadow-[0_4px_16px_-4px_rgb(60_36_8/0.35)] max-md:hidden md:bottom-12 md:right-4"
      style={{ display: "none" }}
    >
      <svg width={MINI.w} height={MINI.h} viewBox={`0 0 ${MINI.w} ${MINI.h}`}>
        {jalur.map((j, i) => (
          <path key={i} d={j.d} fill="none" stroke={j.warna} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" opacity={0.85} />
        ))}
        <path ref={miniKeretaRef} fill="none" stroke="var(--teks)" strokeWidth={3} strokeLinecap="round" opacity={0.7} />
        <polygon ref={miniPandangRef} fill="var(--aksen)" fillOpacity={0.15} stroke="var(--aksen)" strokeWidth={1.2} />
        <circle ref={miniPilihRef} r={4} fill={warnaPilih || "var(--aksen)"} stroke="var(--latar)" strokeWidth={2} style={{ display: "none" }} />
      </svg>
    </div>
  );
});
