import type { ReactNode } from "react";
import type { IdWilayah } from "@/lib/data";

// Gambar kepala panel: kota menurut wilayahnya dan kereta yang sekali melaju masuk. Warna rata saja, tanpa gradasi.
const [LEBAR, TINGGI, TANAH] = [360, 78, 72]; // TANAH: permukaan rel
const [JAUH, TENGAH, HITAM, PUTIH, KRIM, ORANYE] = ["#ee7d00", "#cf6500", "#121212", "#ffffff", "#ffdcae", "#ff8a00"];

const kotak = (daftar: [number, number, number][]) => daftar.map(([x, lebar, tinggi]) => `M${x} ${TANAH}v${-tinggi}h${lebar}v${tinggi}z`).join("");
const jendela = (daftar: [number, number, number, number][]) =>
  daftar.flatMap(([x, y, kolom, baris]) => Array.from({ length: kolom * baris }, (_, i) => `M${x + (i % kolom) * 4} ${y + Math.floor(i / kolom) * 5}h2v2.6h-2z`)).join("");

const Awan = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M4 10a5 5 0 0 1 1-9.9a7 7 0 0 1 13-1.6a5.5 5.5 0 0 1 8 5.5a3.1 3.1 0 0 1-1 6z" fill={PUTIH} />
);
const Pohon = ({ x, r = 5 }: { x: number; r?: number }) => (
  <>
    <path d={`M${x} ${TANAH}v${-r * 1.6}`} stroke={HITAM} strokeWidth="1.4" />
    <circle cx={x} cy={TANAH - r * 2} r={r} fill={TENGAH} />
  </>
);

const JAKARTA = (
  <>
    <path d={kotak([[0, 16, 30], [18, 12, 44], [32, 20, 24], [96, 14, 36], [112, 18, 52], [133, 12, 30], [148, 22, 42], [174, 11, 58], [188, 20, 34], [212, 14, 48], [229, 24, 28], [256, 13, 54], [272, 18, 38], [294, 12, 46], [309, 22, 30], [334, 26, 50]])} fill={JAUH} />
    <path d={jendela([[21, 32, 2, 7], [116, 24, 3, 8], [152, 34, 4, 6], [215, 28, 2, 8], [276, 38, 3, 6], [339, 26, 4, 8]])} fill={ORANYE} />
    <Awan x={296} y={6} s={0.62} />
    <Awan x={122} y={9} s={0.5} />
    {/* Monas */}
    <path d={`M260.2 17h3.6l1.9 33h-7.4zM246 50h32l-6 8h-20zM256 58h12v${TANAH - 58}h-12z`} fill={HITAM} />
    <path d="M262 5c3.6 4 4.4 8 2.4 12h-4.8c-2-4-.6-7.5 2.4-12z" fill={PUTIH} />
    <Pohon x={236} r={5.5} />
    <Pohon x={290} r={4.5} />
    <Pohon x={304} r={5.5} />
  </>
);

const candi = (x: number, s: number) =>
  `M${x - 13 * s} ${TANAH}v${-7 * s}h${2 * s}v${-7 * s}h${3 * s}v${-7 * s}h${3 * s}v${-7 * s}h${2.5 * s}v${-6 * s}l${2.5 * s} ${-7 * s}l${2.5 * s} ${7 * s}v${6 * s}h${2.5 * s}v${7 * s}h${3 * s}v${7 * s}h${3 * s}v${7 * s}h${2 * s}v${7 * s}z`;
const JOGJA = (
  <>
    {/* Merbabu dan Merapi */}
    <path d={`M4 ${TANAH}L70 32q6-5 12 0L148 ${TANAH}zM66 ${TANAH}L152 15q7-5 13 1L268 ${TANAH}z`} fill={JAUH} />
    <Awan x={170} y={5} s={0.62} />
    <Awan x={286} y={4} s={0.5} />
    <path d={candi(312, 1.05) + candi(337, 0.76) + candi(289, 0.7)} fill={TENGAH} />
    {/* Tugu */}
    <g transform="translate(174 0)">
      <path d={`M60 ${TANAH}v-5h24v5zM63 ${TANAH - 5}v-7h18v7zM66 ${TANAH - 12}v-11h12v11zM68 ${TANAH - 23}l1.8-24h4.4l1.8 24zM69.6 ${TANAH - 47}h4.8l-1.3-5h-2.2zM70.8 ${TANAH - 52}h2.4l-1.2-8z`} fill={PUTIH} />
      <path d={`M63 ${TANAH - 12}h18M66 ${TANAH - 23}h12M68.6 ${TANAH - 31}h6.8M69.2 ${TANAH - 39}h5.6`} stroke={HITAM} strokeWidth="1.3" />
      <path d={`M70 ${TANAH - 13}v-5a2 2 0 0 1 4 0v5z`} fill={HITAM} />
    </g>
    <Pohon x={224} r={4.5} />
    <Pohon x={271} r={5.5} />
  </>
);

// Satu gerbong selebar 70 yang sisi kirinya di x; muka: gerbong terdepan dengan masinis.
function Gerbong({ x, muka = false }: { x: number; muka?: boolean }) {
  const [a, b] = [TANAH - 31, TANAH - 5]; // atap dan lantai
  const penumpang = (dari: number, baju: string) => (
    <>
      <circle cx={dari} cy={a + 11} r="2.3" fill={KRIM} />
      <path d={`M${dari - 3.6} ${a + 16.5}a3.6 3.4 0 0 1 7.2 0z`} fill={baju} />
    </>
  );
  return (
    <g transform={`translate(${x} 0)`}>
      <path d={muka ? `M4 ${a}H58q13 1 16 15l1.5 8q.3 3-3 3H4a3 3 0 0 1-3-3V${a + 3}a3 3 0 0 1 3-3z` : `M4 ${a}h64a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V${a + 3}a3 3 0 0 1 3-3z`} fill={PUTIH} />
      <path d={`M10 ${a - 3.5}h15v3.5H10zM40 ${a - 3.5}h15v3.5H40z`} fill={HITAM} />
      {/* kaca, lalu penumpangnya */}
      <path d={`M5 ${a + 7}h13v9.5H5zM31 ${a + 7}h12v9.5H31z${muka ? "" : `M56 ${a + 7}h12v9.5H56z`}`} fill={HITAM} />
      {penumpang(9.5, ORANYE)}
      {penumpang(14.5, PUTIH)}
      {penumpang(37, muka ? PUTIH : ORANYE)}
      {!muka && penumpang(62, PUTIH)}
      {/* pintu */}
      <path d={`M20 ${a + 5}h9v19h-9zM45 ${a + 5}h9v19h-9z`} fill="#e4e4e4" />
      <path d={`M24.5 ${a + 5}v19M49.5 ${a + 5}v19`} stroke="#9b9b9b" strokeWidth="0.7" />
      <path d={`M21.5 ${a + 7.5}h2v6h-2zM25.5 ${a + 7.5}h2v6h-2zM46.5 ${a + 7.5}h2v6h-2zM50.5 ${a + 7.5}h2v6h-2z`} fill={HITAM} />
      <path d={`M1 ${a + 19.5}h18v3H1zM30 ${a + 19.5}h14v3H30zM55 ${a + 19.5}h${muka ? 19.8 : 16}v3H55z`} fill={ORANYE} />
      {muka && (
        <>
          <path d={`M58 ${a + 4.5}q9 1 12 11.5H58z`} fill={HITAM} />
          <circle cx="62.5" cy={a + 11.2} r="2.5" fill={KRIM} />
          <path d={`M59.7 ${a + 10}q.4-3.3 3-3.3t3 3.3z`} fill={ORANYE} />
          <path d={`M58.5 ${a + 16}q.8-2.6 4-2.6t4 2.6z`} fill={PUTIH} />
          <circle cx="72.3" cy={a + 21} r="1.7" fill={KRIM} stroke={HITAM} strokeWidth="0.7" />
        </>
      )}
      {[11, 19, 52, 60].map((r) => (
        <circle key={r} cx={r} cy={b + 1.3} r="3.3" fill="#5c5c5c" stroke={HITAM} strokeWidth="1.5" />
      ))}
      {!muka && <path d={`M71 ${b - 6}h4`} stroke={HITAM} strokeWidth="2.5" />}
    </g>
  );
}

const Bidang = ({ className = "", children }: { className?: string; children: ReactNode }) => (
  <svg viewBox={`0 0 ${LEBAR} ${TINGGI}`} preserveAspectRatio="xMidYMax slice" className={`absolute inset-0 h-full w-full ${className}`}>
    {children}
  </svg>
);

export default function Pemandangan({ wilayah, className = "" }: { wilayah: IdWilayah; className?: string }) {
  return (
    <div aria-hidden="true" className={`relative overflow-hidden bg-aksen ${className}`}>
      <Bidang>
        {wilayah === "jateng" ? JOGJA : JAKARTA}
        {/* kawat listrik dan tanah; tanahnya menyatu dengan panel hitam di bawahnya */}
        <path d={`M0 30H${LEBAR}M60 ${TANAH}V26M225 ${TANAH}V26M344 ${TANAH}V26`} stroke={HITAM} strokeWidth="1" fill="none" />
        <path d={`M-200 ${TANAH}h760v20h-760z`} fill={HITAM} />
      </Bidang>
      <Bidang className="kereta-masuk">
        <path d={`M97 ${TANAH - 34.5}l6-5l-6-3h10`} stroke={HITAM} strokeWidth="1.2" fill="none" />
        <Gerbong x={-12} />
        <Gerbong x={63} />
        <Gerbong x={138} muka />
      </Bidang>
    </div>
  );
}

// Pita halaman depan: keretanya diam di tempat, Jogja dan Jakarta lewat di belakangnya berulang-ulang.
export function KotaLewat({ className = "" }: { className?: string }) {
  const tiang = [60, 225, 344].flatMap((x) => [x, x + LEBAR]).map((x) => `M${x} ${TANAH}V26`).join("");
  return (
    <div aria-hidden="true" className={`relative overflow-hidden ${className}`}>
      {/* oranye hanya setinggi langit, supaya sambungan gambar di bagian tanah tidak menampakkan garis oranye */}
      <div className="absolute inset-x-0 top-0 h-[90%] bg-aksen" />
      {/* digeser tepat selebar satu salinan, jadi ulangannya tidak terlihat; sisanya cukup untuk layar 4K */}
      <div className="kota-lewat relative flex h-full w-max">
        {[0, 1, 2, 3].map((i) => (
          <svg key={i} viewBox={`0 -16 ${2 * LEBAR} ${TANAH + 26}`} className="block h-full w-auto shrink-0">
            {JOGJA}
            <g transform={`translate(${LEBAR} 0)`}>{JAKARTA}</g>
            <path d={`M0 30H${2 * LEBAR}${tiang}`} stroke={HITAM} strokeWidth="1" fill="none" />
            <path d={`M0 ${TANAH}h${2 * LEBAR}v10H0z`} fill={HITAM} />
            <path d={`M0 ${TANAH + 4}H${2 * LEBAR}`} stroke="#454545" strokeWidth="2" strokeDasharray="5 7" />
          </svg>
        ))}
      </div>
      <svg viewBox={`-166 -16 384 ${TANAH + 26}`} className="muat-goyang absolute inset-y-0 right-[max(1.25rem,calc(50%_-_17.5rem))] h-full w-auto max-w-none">
        <path d={`M97 ${TANAH - 34.5}l6-5l-6-3h10`} stroke={HITAM} strokeWidth="1.2" fill="none" />
        {[-162, -87, -12, 63].map((x) => (
          <Gerbong key={x} x={x} />
        ))}
        <Gerbong x={138} muka />
      </svg>
    </div>
  );
}

// Muka kereta dalam kotak oranye: tanda aplikasi di halaman depan dan saat panel diciutkan.
export function Logo({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" className={className} aria-hidden="true">
      <rect width="44" height="44" rx="13" fill={ORANYE} />
      <path d="M12 38l-3 4M32 38l3 4M10 41h24" stroke={HITAM} strokeWidth="2" strokeLinecap="round" />
      <path d="M18 6h8M22 6v3" stroke={HITAM} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M11 17q0-8.5 8.5-8.5h5Q33 8.5 33 17v15q0 5-5 5H16q-5 0-5-5z" fill={PUTIH} />
      <path d="M14 17.5q0-5 5-5h6q5 0 5 5V23H14z" fill={HITAM} />
      <circle cx="18.5" cy="18.5" r="1.9" fill={PUTIH} />
      <circle cx="25.5" cy="18.5" r="1.9" fill={PUTIH} />
      <path d="M11 26h22v3H11z" fill={ORANYE} />
      <circle cx="15" cy="32.5" r="1.8" fill={HITAM} />
      <circle cx="29" cy="32.5" r="1.8" fill={HITAM} />
      <path d="M19 31.5q3 3.2 6 0" stroke={HITAM} strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}
