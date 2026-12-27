"use client";
import { tx, useBahasa } from "@/lib/bahasa";
import { useId } from "react";

// Layar muat: kereta melaju melewati Tugu Jogja dan Monas. Semua gerak hanya transform/opacity, jadi tetap mulus
// di compositor walau thread utama sedang sibuk mengurai jadwal.
const KOTA =
  "M0 80V58h18V46h14v34M40 80V52h10V38h12v42M70 80V60h22v20M100 80V62h6V50h3V34l3-10 3 10v16h3v12h6v18M132 80V48h16v32M154 80V56h20v24M182 80V40h12V30h10v50M212 80V60h16v20M236 80V64h28v-6h-10l3-6h3V22h2l2-10 2 10h2v30h3l3 6h-8v6h28v16M304 80V50h12v30";

// Selalu selayar penuh dan paling depan. tampil=false: memudar lalu display:none, jadi animasinya ikut berhenti.
export default function LayarMuat({ teks = "Memuat halaman…", tampil = true, className = "" }: { teks?: string; tampil?: boolean; className?: string }) {
  useBahasa();
  const idWarna = useId();
  return (
    <div role="status" className={`layar-muat fixed inset-0 z-[100] flex-col items-center justify-center gap-6 bg-latar px-5 transition-[opacity,display] transition-discrete duration-500 motion-reduce:transition-none ${tampil ? "flex" : "pointer-events-none hidden opacity-0"} ${className}`}>
      <div aria-hidden="true" className="relative h-36 w-full max-w-sm overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_18%,#000_82%,transparent)]">
        <div className="absolute left-1/2 top-2 h-24 w-24 -translate-x-1/2 rounded-full bg-gradient-to-b from-amber-400/50 to-rose-500/10" />
        <div className="muat-geser absolute bottom-9 left-0 flex w-max text-garis">
          {[0, 1, 2, 3].map((i) => (
            <svg key={i} width="320" height="80" viewBox="0 0 320 80" fill="currentColor">
              <path d={KOTA} />
            </svg>
          ))}
        </div>
        {/* tiang listrik lewat lebih cepat daripada kota di belakangnya */}
        <div className="muat-geser absolute bottom-8 left-0 flex w-max text-teks-redup/50" style={{ animationDuration: "2.6s" }}>
          {[0, 1, 2, 3].map((i) => (
            <svg key={i} width="320" height="84" viewBox="0 0 320 84" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M0 14H320M80 84V6M80 10H98M240 84V6M240 10H258" />
            </svg>
          ))}
        </div>
        <svg className="muat-goyang absolute bottom-7 left-1/2 -ml-[130px]" width="260" height="52" viewBox="0 0 260 52">
          <defs>
            <linearGradient id={idWarna} x1="0" x2="1">
              <stop offset="0" stopColor="#f59e0b" />
              <stop offset="0.6" stopColor="#fb923c" />
              <stop offset="1" stopColor="#f43f5e" />
            </linearGradient>
          </defs>
          <path d="M80 34h8M166 34h8" stroke="#3f3f46" strokeWidth="14" strokeDasharray="2 1" />
          <g fill={`url(#${idWarna})`}>
            <rect x="2" y="8" width="80" height="34" rx="6" />
            <rect x="88" y="8" width="80" height="34" rx="6" />
            <path d="M180 8h46c14 0 26 14 30 26 1 5-2 8-7 8h-69a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6Z" />
          </g>
          <g fill="#fff7e6">
            {[10, 28, 46, 64, 96, 114, 132, 150, 182, 200].map((x) => (
              <rect key={x} x={x} y="15" width="12" height="11" rx="2" />
            ))}
            <path d="M220 15h7c8 0 14 6 18 13h-25Z" />
            <circle cx="249" cy="35" r="2.5" />
          </g>
          <path d="M2 32h166M174 32h72" stroke="#fff" strokeOpacity="0.55" strokeWidth="2" />
          <g fill="#27272a">
            {[16, 28, 58, 70, 102, 114, 144, 156, 190, 202, 226, 238].map((x) => (
              <circle key={x} cx={x} cy="44" r="5" />
            ))}
          </g>
        </svg>
        <div className="absolute inset-x-0 bottom-6 h-1 rounded-full bg-teks-redup" />
        <div className="muat-bantalan absolute -right-6 bottom-4 left-0 h-2 bg-[repeating-linear-gradient(90deg,var(--garis)_0_12px,transparent_12px_24px)]" />
      </div>
      <p className="flex items-baseline gap-1.5 text-[15px] font-medium text-teks">
        {tx(teks).replace("…", "")}
        <span aria-hidden="true" className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="muat-titik h-1.5 w-1.5 rounded-full bg-aksen" style={{ animationDelay: `${i * 0.18}s` }} />
          ))}
        </span>
      </p>
    </div>
  );
}
