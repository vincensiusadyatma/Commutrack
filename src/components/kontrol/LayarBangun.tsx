import { tx } from "@/lib/bahasa";
import { useId, type ReactNode } from "react";

// Layar persiapan 3D, dipakai peta dan penampil model: rancangan kereta yang terurai lalu dirakit menurut kemajuan yang
// sebenarnya.
// Seperti LayarMuat, semua gerak hanya transform dan opacity: thread utama sedang sibuk merakit model aslinya.
const [P, L, T] = [260, 54, 50]; // panjang, lebar, dan tinggi badan kereta; semua ukuran dikalikan --u
const u = (n: number) => `calc(${n} * var(--u))`;
const geser = (x: number, y: number, z: number) => `translate3d(${u(x)}, ${u(y)}, ${u(z)})`;

// Bidang w × h yang diputar dan digeser ke tempatnya. Tanpa isi: hanya garis tepinya.
function Muka({ w, h, letak, children }: { w: number; h: number; letak: string; children?: ReactNode }) {
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinejoin="round"
      className="absolute left-0 top-0 overflow-visible"
      style={{ width: u(w), height: u(h), marginLeft: u(-w / 2), marginTop: u(-h / 2), transform: letak }}
    >
      {children ?? <rect width={w} height={h} fill="currentColor" fillOpacity="0.1" />}
    </svg>
  );
}

// Kotak berpusat di (x, y, z) tanpa alas: w searah rel, h tinggi, d melintang.
function Balok({ w, h, d, di: [x, y, z] }: { w: number; h: number; d: number; di: [number, number, number] }) {
  const o = geser(x, y, z);
  return (
    <>
      {[1, -1].map((s) => (
        <Muka key={s} w={w} h={h} letak={`${o} translateZ(${u((s * d) / 2)})`} />
      ))}
      {[1, -1].map((s) => (
        <Muka key={s} w={d} h={h} letak={`${o} rotateY(90deg) translateZ(${u((s * w) / 2)})`} />
      ))}
      <Muka w={w} h={d} letak={`${o} rotateX(90deg) translateZ(${u(h / 2)})`} />
    </>
  );
}

const SAMPING = [`translateZ(${u(L / 2)})`, `rotateY(180deg) translateZ(${u(L / 2)})`];
const UJUNG = [`rotateY(90deg) translateZ(${u(P / 2)})`, `rotateY(-90deg) translateZ(${u(P / 2)})`];
const ATAP = `rotateX(90deg) translateZ(${u(T / 2)})`;

const PINTU = [32.5, 97.5, 162.5, 227.5].map((x) => `M${x - 11} ${T - 3}V9h22v${T - 12}zM${x} 9V${T - 3}M${x - 8} 14h5v13h-5zM${x + 3} 14h5v13h-5z`).join("");
const JENDELA = [65, 130, 195].map((x) => `M${x - 15} 13h30v14h-30zM${x} 13v14`).join("");
const KACA_DEPAN = "M5 13h16v14H5zM33 13h16v14H33z";
const LANTAI = 494;
const KISI = Array.from({ length: 20 }, (_, i) => `M${i * 26} 0V${LANTAI}M0 ${i * 26}H${LANTAI}`).join("");
const BANTALAN = Array.from({ length: 31 }, (_, i) => `M${22 + i * 15} ${LANTAI / 2 - 21}v42`).join("");

type Props = {
  tampil: boolean;
  maju: number; // 0..1; negatif: unduhan gagal dan sedang dicoba lagi
  judul: string;
  peron?: boolean; // stasiun ikut dibangun
  onBatal?: () => void;
  className: string; // ukuran gambar (--u) dan ruang di tepinya
};

export default function LayarBangun({ tampil, maju, judul, peron = false, onBatal, className }: Props) {
  const idPudar = useId();
  const gagal = maju < 0;
  const langkah = gagal ? "Unduhan gagal, mencoba lagi…" : maju < 0.1 ? "Mengunduh model 3D…" : maju < (peron ? 0.55 : 0.75) ? "Merakit kereta…" : maju < 0.75 ? "Membangun stasiun…" : "Mengecat dan memasang lampu…";
  const persen = Math.round(Math.max(0, maju) * 100);
  // batas: kemajuan saat bagian ini terpasang; dari: letaknya selagi masih terurai
  const bagian = (batas: number, dari: string, isi: ReactNode, samar = true) => (
    <div className="bangun-bagian" data-jadi={maju >= batas} data-samar={samar} style={{ transform: maju >= batas ? geser(0, 0, 0) : dari }}>
      {isi}
    </div>
  );
  return (
    <div
      className={`bangun-kertas absolute inset-0 flex-col items-center justify-center overflow-hidden bg-papan px-6 text-center text-white transition-[opacity,display] transition-discrete motion-reduce:transition-none ${tampil ? "flex duration-200 starting:opacity-0" : "pointer-events-none hidden opacity-0 duration-500"} ${className}`}
    >
      <div aria-hidden="true" className="relative h-[calc(230*var(--u))] w-full text-papan-lampu perspective-[1100px]">
        <div className="bangun-putar">
          <div className="bangun-bagian" data-jadi="true">
            <Muka w={LANTAI} h={LANTAI} letak={`rotateX(90deg) translateZ(${u(-45)})`}>
              <radialGradient id={idPudar} gradientUnits="userSpaceOnUse" cx={LANTAI / 2} cy={LANTAI / 2} r={LANTAI / 2}>
                <stop offset="0.4" stopColor="currentColor" />
                <stop offset="1" stopColor="currentColor" stopOpacity="0" />
              </radialGradient>
              <g stroke={`url(#${idPudar})`}>
                <path d={KISI} strokeOpacity="0.28" strokeWidth="0.8" />
                <path d={BANTALAN} strokeOpacity="0.5" strokeWidth="2.4" />
                <path d={`M0 ${LANTAI / 2 - 13}H${LANTAI}M0 ${LANTAI / 2 + 13}H${LANTAI}`} strokeWidth="1.8" />
              </g>
              {/* garis ukuran panjang gerbong */}
              <path d={`M117 318H222M272 318H377M117 311v14M377 311v14`} />
              <text x={LANTAI / 2} y="323" textAnchor="middle" fontSize="15" fontWeight="600" fill="currentColor" stroke="none">
                20 m
              </text>
            </Muka>
          </div>
          {bagian(
            0.1,
            geser(0, -34, 0),
            [-82, 82].flatMap((x) =>
              [-1, 1].map((s) => (
                <Muka key={`${x}${s}`} w={52} h={16} letak={`${geser(x, 37, s * 15)}`}>
                  <path d="M1 6h50M20 6v6h12V6" />
                  {[10, 42].map((c) => (
                    <g key={c}>
                      <circle cx={c} cy="8" r="7.5" fill="currentColor" fillOpacity="0.18" />
                      <circle cx={c} cy="8" r="2" />
                    </g>
                  ))}
                </Muka>
              )),
            ),
          )}
          {bagian(
            0.18,
            geser(0, 26, 0),
            <>
              <Muka w={P} h={L} letak={`rotateX(90deg) translateZ(${u(-T / 2)})`}>
                <path d={`M0 0H${P}V${L}H0zM0 14H${P}M0 40H${P}${Array.from({ length: 9 }, (_, i) => `M${26 * (i + 1)} 0V${L}`).join("")}`} />
              </Muka>
              <Balok w={78} h={10} d={36} di={[0, 31, 0]} />
            </>,
          )}
          {SAMPING.map((letak, i) => (
            <div key={i} className="bangun-bagian" data-jadi={maju >= 0.28} data-samar style={{ transform: maju >= 0.28 ? geser(0, 0, 0) : geser(0, 0, i ? -46 : 46) }}>
              <Muka w={P} h={T} letak={letak}>
                <rect width={P} height={T} rx="3" fill="currentColor" fillOpacity="0.07" />
                <path d={`${PINTU}${JENDELA}M0 33H${P}M0 38H${P}`} />
              </Muka>
            </div>
          ))}
          {UJUNG.map((letak, i) => (
            <div key={i} className="bangun-bagian" data-jadi={maju >= 0.38} data-samar style={{ transform: maju >= 0.38 ? geser(0, 0, 0) : geser(i ? -52 : 52, 0, 0) }}>
              <Muka w={L} h={T} letak={letak}>
                <rect width={L} height={T} rx="5" fill="currentColor" fillOpacity="0.1" />
                <path d={`${KACA_DEPAN}M23 9h8v37h-8zM12 3h30v5H12z`} />
                <circle cx="10" cy="39" r="3" />
                <circle cx="44" cy="39" r="3" />
              </Muka>
            </div>
          ))}
          {bagian(
            0.48,
            geser(0, -48, 0),
            <>
              <Muka w={P} h={L} letak={ATAP}>
                <rect width={P} height={L} rx="3" fill="currentColor" fillOpacity="0.1" />
                <path d={`M0 7H${P}M0 ${L - 7}H${P}`} />
              </Muka>
              <Balok w={54} h={8} d={32} di={[-78, -29, 0]} />
              <Balok w={54} h={8} d={32} di={[78, -29, 0]} />
              <Muka w={56} h={30} letak={geser(0, -40, 0)}>
                <path d="M6 30h44M14 30L42 16L18 2M4 2h30" strokeWidth="1.8" />
              </Muka>
            </>,
          )}
          {peron && bagian(0.58, geser(0, 40, 0), <Balok w={330} h={20} d={44} di={[0, 35, -62]} />, false)}
          {peron && bagian(
            0.64,
            geser(0, -50, 0),
            <>
              <Muka w={250} h={72} letak={geser(0, -11, -66)}>
                <path d="M20 0v72M90 0v72M160 0v72M230 0v72M100 58h50M106 58v14M144 58v14" />
              </Muka>
              <Balok w={280} h={5} d={46} di={[0, -49, -60]} />
            </>,
            false,
          )}
          {bagian(
            0.75,
            geser(0, 0, 0),
            <>
              {SAMPING.map((letak) => (
                <Muka key={letak} w={P} h={T} letak={`${letak} translateZ(0.6px)`}>
                  <g stroke="none">
                    <rect width={P} height={T} rx="3" fill="#f4f4f4" />
                    <rect y="30" width={P} height="4" fill="#121212" />
                    <rect y="34" width={P} height="8" fill="#ff8a00" />
                    <path d={JENDELA} fill="#121212" />
                  </g>
                  <path d={PINTU} stroke="#8a8a8a" />
                </Muka>
              ))}
              {UJUNG.map((letak) => (
                <Muka key={letak} w={L} h={T} letak={`${letak} translateZ(0.6px)`}>
                  <g stroke="none">
                    <rect width={L} height={T} rx="5" fill="#ff8a00" />
                    <path d={`${KACA_DEPAN}M23 11h8v17h-8zM12 3h30v6H12z`} fill="#121212" />
                    <circle cx="10" cy="39" r="4" fill="#ffffff" />
                    <circle cx="44" cy="39" r="4" fill="#ffffff" />
                  </g>
                </Muka>
              ))}
              <Muka w={P} h={L} letak={`${ATAP} translateZ(0.6px)`}>
                <rect width={P} height={L} rx="3" fill="#b9bcc0" stroke="none" />
              </Muka>
            </>,
            false,
          )}
          <div className="bangun-pindai" />
        </div>
      </div>

      <div className="flex w-full max-w-72 flex-col items-center">
        <p className="text-[19px] font-semibold leading-tight md:text-[22px]">{tx(judul)}</p>
        <p role="status" className="mt-1.5 text-[14px] text-papan-redup">
          {tx(langkah)}
        </p>
        <div role="progressbar" aria-label={tx(judul)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={persen} className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-papan-garis">
          <div className="h-full origin-left rounded-full bg-papan-lampu transition-transform duration-500 ease-out" style={{ transform: `scaleX(${persen / 100})` }} />
        </div>
        {onBatal && (
          <button
            type="button"
            onClick={onBatal}
            className="mt-4 min-h-11 rounded-full px-5 text-[14px] font-medium text-papan-redup ring-1 ring-papan-garis transition-colors hover:bg-papan-garis hover:text-white focus-visible:outline-2 focus-visible:outline-papan-lampu"
          >
            {tx("Batal, tetap 2D")}
          </button>
        )}
      </div>
    </div>
  );
}
