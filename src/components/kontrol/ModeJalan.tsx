import { tx } from "@/lib/bahasa";
import { ambil, taruh } from "@/lib/simpan";
import { mesinSuara } from "@/lib/suara";
import { dekatkan, type Dunia, gantiDuduk, gantiSudut, mulaiNaik, mulaiTurun, type Pejalan, type StatusJalan, tengok } from "@/lib/peta/jalan";
import type { Aktif, Keberangkatan, Stasiun } from "@/lib/posisi";
import { Armchair, Clock, DoorOpen, Eye, PersonStanding, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from "react";

const RADIAN_PER_PX = { mouse: 0.0042, touch: 0.0062, kunci: 0.0026 };
const JARI_TUAS = 46;
const MATI_TUAS = 0.12;
const TIBA_SEBELUM = 1.5;
const TUNGGU_LAMA = 3;
const KLIK_PX = 4;
const JEDA_ESC_MS = 500;
const JEDA_SUARA_MS = 100;
const UMUMKAN_MENIT = 1.5;
const BULAT =
  "pointer-events-auto grid h-11 w-11 place-items-center rounded-full bg-latar text-teks shadow-[0_4px_16px_-4px_rgb(0_0_0/0.45)] transition-colors hover:bg-kartu focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teks aria-pressed:bg-aksen aria-pressed:text-stone-950";

type Props = {
  jalanRef: RefObject<Pejalan | null>;
  duniaRef: RefObject<Dunia | null>;
  gelapRef: RefObject<HTMLDivElement | null>;
  status: StatusJalan;
  kepala: Aktif | null;
  stasiun: Stasiun | null;
  berikut: Keberangkatan | undefined;
  waktuBuka: boolean;
  onWaktu: () => void;
  onLewati: (menit: number) => void;
  onKeluar: () => void;
};
type Seret = { peran: "tuas" | "pandang"; x: number; y: number; jauh: number };

function Aksi({ kunci, utama, ikon, onClick, children }: { kunci: string; utama?: boolean; ikon: ReactNode; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`masuk pointer-events-auto flex min-h-12 items-center gap-2 rounded-full pl-4 pr-5 text-left text-isi font-semibold shadow-[0_10px_28px_-8px_rgb(0_0_0/0.6)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teks ${utama ? "bg-aksen text-stone-950 hover:brightness-105" : "bg-latar text-teks hover:bg-kartu"}`}
    >
      {ikon}
      {children}
      <kbd className={`rounded px-1.5 py-0.5 text-kecil font-medium pointer-coarse:hidden ${utama ? "bg-stone-950/15" : "bg-hover"}`}>{kunci}</kbd>
    </button>
  );
}

export default function ModeJalan({ jalanRef, duniaRef, gelapRef, status, kepala, stasiun, berikut, waktuBuka, onWaktu, onLewati, onKeluar }: Props) {
  const { naik, pintu, kursi } = status;
  const permukaan = useRef<HTMLDivElement>(null);
  const alasTuas = useRef<HTMLDivElement>(null);
  const kepalaTuas = useRef<HTMLSpanElement>(null);
  const tekan = useRef(new Set<string>());
  const seret = useRef(new Map<number, Seret>());
  const kunciLepas = useRef(-Infinity);
  const [bisu, setBisu] = useState(() => ambil("suara-mati") === "1");

  const mesinRef = useRef<ReturnType<typeof mesinSuara> | null>(null);
  const diumumkan = useRef("");

  const bunyi = () => {
    const j = jalanRef.current;
    const w = duniaRef.current;
    if (!j || !w) return { dalam: false, kereta: null };
    let kereta: { no: string; jarak: number; laju: number; pintu: number } | null = null;
    for (const { k, gerbong } of w.kereta) {
      if (j.naik && k.no !== j.naik.no) continue;
      const jarak = j.naik ? 0 : Math.min(...gerbong.map((g) => Math.hypot((g.lng - j.lng) * Math.cos((j.lat * Math.PI) / 180), g.lat - j.lat) * 111_320));
      if (!kereta || jarak < kereta.jarak) kereta = { no: k.no, jarak, laju: k.kmj, pintu: k.pintu };
    }
    return { dalam: Boolean(j.naik), kereta };
  };
  const bunyikan = useEffectEvent((mesin: ReturnType<typeof mesinSuara>) => mesin.atur(bunyi(), bisu));
  useEffect(() => {
    const mesin = (mesinRef.current = mesinSuara());
    const id = setInterval(() => bunyikan(mesin), JEDA_SUARA_MS);
    return () => {
      clearInterval(id);
      mesin.buang();
    };
  }, []);
  const segera = !naik && berikut && berikut.lagi > 1 && berikut.lagi <= UMUMKAN_MENIT ? berikut.trip : null;
  const umumkan = useEffectEvent(() => {
    if (bisu) return mesinRef.current?.diam();
    if (!segera || !stasiun) return;
    const kunci = `${stasiun.kode} ${segera.no}`;
    if (diumumkan.current === kunci) return;
    diumumkan.current = kunci;
    mesinRef.current?.umumkan(
      `Perhatian. Kereta tujuan ${segera.tujuan} akan segera tiba di stasiun ${stasiun.nama}. Penumpang harap berdiri di belakang garis aman, dan dahulukan penumpang yang turun.`,
    );
  });
  useEffect(() => umumkan(), [segera?.no, stasiun?.kode, bisu]);

  const dengan = (f: (j: Pejalan, w: Dunia) => void) => {
    if (jalanRef.current && duniaRef.current) f(jalanRef.current, duniaRef.current);
  };
  const lewatPintu = () => dengan(naik ? mulaiTurun : mulaiNaik);
  const gerakkan = (maju: number, samping: number, lari: boolean, putar = 0) => {
    if (jalanRef.current) Object.assign(jalanRef.current, { maju, samping, lari, putar });
  };
  const dariTombol = () => {
    const ada = (...kode: string[]) => +kode.some((k) => tekan.current.has(k));
    gerakkan(
      ada("KeyW", "ArrowUp") - ada("KeyS", "ArrowDown"),
      ada("KeyD") - ada("KeyA"),
      Boolean(ada("ShiftLeft", "ShiftRight")),
      ada("ArrowLeft") - ada("ArrowRight"),
    );
  };

  const saatTekan = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest?.("input, select, textarea, dialog")) return;
    if (!e.repeat) {
      if (e.code === "Escape") {
        if (!document.pointerLockElement && e.timeStamp - kunciLepas.current > JEDA_ESC_MS) onKeluar();
        return;
      }
      if (e.code === "KeyE" && pintu) return lewatPintu();
      if (e.code === "KeyF" && kursi) return dengan(gantiDuduk);
      if (e.code === "KeyV") return dengan(gantiSudut);
    }
    if (e.code.startsWith("Arrow")) e.preventDefault();
    tekan.current.add(e.code);
    dariTombol();
  });
  const saatLepas = useEffectEvent((e: KeyboardEvent) => {
    tekan.current.delete(e.code);
    dariTombol();
  });
  const saatPergi = useEffectEvent(() => {
    tekan.current.clear();
    dariTombol();
  });
  const saatTerkunci = useEffectEvent((e: MouseEvent) => {
    if (document.pointerLockElement === permukaan.current && jalanRef.current)
      tengok(jalanRef.current, e.movementX * RADIAN_PER_PX.kunci, e.movementY * RADIAN_PER_PX.kunci);
  });
  const saatGulir = useEffectEvent((e: WheelEvent) => {
    e.preventDefault();
    if (jalanRef.current) dekatkan(jalanRef.current, Math.exp(Math.min(120, Math.max(-120, e.deltaY)) * 0.0024));
  });
  useEffect(() => {
    const el = permukaan.current!;
    el.focus();
    const tekanTombol = (e: KeyboardEvent) => saatTekan(e);
    const lepasTombol = (e: KeyboardEvent) => saatLepas(e);
    const pergi = () => saatPergi();
    const terkunci = (e: MouseEvent) => saatTerkunci(e);
    const gulir = (e: WheelEvent) => saatGulir(e);
    const kunci = (e: Event) => {
      if (!document.pointerLockElement) kunciLepas.current = e.timeStamp;
    };
    window.addEventListener("keydown", tekanTombol);
    window.addEventListener("keyup", lepasTombol);
    window.addEventListener("blur", pergi);
    document.addEventListener("mousemove", terkunci);
    document.addEventListener("pointerlockchange", kunci);
    el.addEventListener("wheel", gulir, { passive: false });
    return () => {
      window.removeEventListener("keydown", tekanTombol);
      window.removeEventListener("keyup", lepasTombol);
      window.removeEventListener("blur", pergi);
      document.removeEventListener("mousemove", terkunci);
      document.removeEventListener("pointerlockchange", kunci);
      el.removeEventListener("wheel", gulir);
      if (document.pointerLockElement === el) document.exitPointerLock();
    };
  }, []);

  const mulaiSeret = (e: PointerEvent<HTMLDivElement>) => {
    if (document.pointerLockElement === e.currentTarget) {
      if (pintu && !naik) lewatPintu();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const kotak = e.currentTarget.getBoundingClientRect();
    const adaTuas = [...seret.current.values()].some((s) => s.peran === "tuas");
    const tuas = e.pointerType !== "mouse" && !adaTuas && e.clientX - kotak.left < kotak.width * 0.45;
    seret.current.set(e.pointerId, { peran: tuas ? "tuas" : "pandang", x: e.clientX, y: e.clientY, jauh: 0 });
    if (tuas) alasTuas.current?.setAttribute("style", `display:grid;left:${e.clientX - kotak.left}px;top:${e.clientY - kotak.top}px;opacity:1`);
  };
  const geser = (e: PointerEvent<HTMLDivElement>) => {
    const s = seret.current.get(e.pointerId);
    const j = jalanRef.current;
    if (!s || !j) return;
    if (s.peran === "tuas") {
      const [dx, dy] = [e.clientX - s.x, e.clientY - s.y];
      const jarak = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, JARI_TUAS / jarak);
      kepalaTuas.current?.style.setProperty("transform", `translate(${dx * k}px, ${dy * k}px)`);
      const kuat = Math.min(1, jarak / JARI_TUAS);
      if (kuat < MATI_TUAS) gerakkan(0, 0, false);
      else gerakkan((-dy / jarak) * kuat, (dx / jarak) * kuat, jarak > JARI_TUAS * 1.35);
      return;
    }
    const lain = [...seret.current.entries()].find(([id, x]) => id !== e.pointerId && x.peran === "pandang")?.[1];
    if (lain) {
      const [lama, baru] = [Math.hypot(s.x - lain.x, s.y - lain.y), Math.hypot(e.clientX - lain.x, e.clientY - lain.y)];
      if (lama && baru) dekatkan(j, lama / baru);
    } else {
      const k = e.pointerType === "mouse" ? RADIAN_PER_PX.mouse : RADIAN_PER_PX.touch;
      tengok(j, (e.clientX - s.x) * k, (e.clientY - s.y) * k);
    }
    s.jauh += Math.hypot(e.clientX - s.x, e.clientY - s.y);
    [s.x, s.y] = [e.clientX, e.clientY];
  };
  const akhiriSeret = (e: PointerEvent<HTMLDivElement>) => {
    const s = seret.current.get(e.pointerId);
    seret.current.delete(e.pointerId);
    if (s?.peran === "tuas") {
      gerakkan(0, 0, false);
      kepalaTuas.current?.style.removeProperty("transform");
      alasTuas.current?.removeAttribute("style");
    } else if (s && e.type === "pointerup" && e.pointerType === "mouse" && e.button === 0 && s.jauh < KLIK_PX)
      void Promise.resolve(e.currentTarget.requestPointerLock?.()).catch(() => {});
  };

  const lagi = berikut ? Math.max(0, berikut.lagi) : 0;
  const ikon = "h-5 w-5 shrink-0";
  return (
    <>
      <div
        ref={permukaan}
        role="application"
        tabIndex={-1}
        aria-label={tx("Jalan kaki dan naik kereta")}
        className="absolute inset-0 cursor-default touch-none select-none outline-none"
        onPointerDown={mulaiSeret}
        onPointerMove={geser}
        onPointerUp={akhiriSeret}
        onPointerCancel={akhiriSeret}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div ref={gelapRef} aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black opacity-0" />
      {!naik && stasiun && (
        <div className="absolute left-3 right-16 top-[max(0.75rem,env(safe-area-inset-top))] flex items-center gap-3 rounded-2xl bg-latar px-4 py-3 text-teks shadow-[0_8px_28px_-8px_rgb(0_0_0/0.45)] md:left-1/2 md:right-auto md:top-4 md:w-[min(26rem,calc(100%-10rem))] md:-translate-x-1/2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-isi font-semibold">{stasiun.nama}</p>
            {berikut && (
              <p className="text-kecil leading-snug tabular-nums text-teks-redup">
                {lagi <= 1
                  ? tx("Kereta ke {0} sedang berhenti. Masuk lewat pintunya.", { 0: berikut.trip.tujuan })
                  : tx("Kereta ke {0} pukul {1}, {2} mnt lagi", { 0: berikut.trip.tujuan, 1: berikut.jam, 2: Math.round(lagi) })}
              </p>
            )}
          </div>
          {lagi > TUNGGU_LAMA && (
            <button
              type="button"
              onClick={() => onLewati(lagi - TIBA_SEBELUM)}
              className="min-h-11 shrink-0 rounded-full bg-kartu px-4 text-kecil font-medium hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks md:min-h-9"
            >
              {tx("Lewati menunggu")}
            </button>
          )}
        </div>
      )}
      <div
        className={`pointer-events-none absolute right-3 flex flex-col gap-2 md:right-4 md:top-4 ${naik ? "top-[calc(5.5rem+env(safe-area-inset-top))]" : "top-[max(0.75rem,env(safe-area-inset-top))]"}`}
      >
        <button type="button" className={BULAT} onClick={onKeluar} aria-label={tx("Keluar dari mode jalan")} title={tx("Keluar dari mode jalan")}>
          <X className={ikon} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={BULAT}
          onClick={() => {
            taruh("suara-mati", bisu ? "0" : "1");
            setBisu(!bisu);
          }}
          aria-label={bisu ? tx("Nyalakan suara") : tx("Matikan suara")}
          title={bisu ? tx("Nyalakan suara") : tx("Matikan suara")}
        >
          {bisu ? <VolumeX className={ikon} aria-hidden="true" /> : <Volume2 className={ikon} aria-hidden="true" />}
        </button>
        <button type="button" className={BULAT} onClick={() => dengan(gantiSudut)} aria-label={tx("Ganti sudut pandang")} title={tx("Ganti sudut pandang")}>
          <Eye className={ikon} aria-hidden="true" />
        </button>
        <button type="button" className={BULAT} onClick={onWaktu} aria-pressed={waktuBuka} aria-label={tx("Geser waktu")} title={tx("Geser waktu")}>
          <Clock className={ikon} aria-hidden="true" />
        </button>
      </div>
      <div
        ref={alasTuas}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 left-[5.5rem] hidden h-28 w-28 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/30 opacity-60 ring-2 ring-white/50 pointer-coarse:grid"
      >
        <span ref={kepalaTuas} className="h-12 w-12 rounded-full bg-white/85 shadow-lg" />
      </div>
      <div
        className={`pointer-events-none absolute inset-x-3 bottom-4 flex flex-col items-center gap-2 pointer-coarse:items-end pointer-coarse:pl-40 ${waktuBuka ? "md:bottom-48" : ""}`}
      >
        <div className="flex flex-wrap justify-center gap-2 pointer-coarse:flex-col pointer-coarse:items-end">
          {pintu && (
            <Aksi key={naik ? "turun" : "naik"} kunci="E" utama ikon={<DoorOpen className={ikon} aria-hidden="true" />} onClick={lewatPintu}>
              {naik ? tx("Turun di {0}", { 0: kepala?.berikutnya ?? "" }) : tx("Naik kereta ke {0}", { 0: pintu.tujuan })}
            </Aksi>
          )}
          {kursi && (
            <Aksi
              key={kursi}
              kunci="F"
              utama={!pintu}
              ikon={kursi === "duduk" ? <Armchair className={ikon} aria-hidden="true" /> : <PersonStanding className={ikon} aria-hidden="true" />}
              onClick={() => dengan(gantiDuduk)}
            >
              {kursi === "duduk" ? tx("Duduk") : tx("Berdiri")}
            </Aksi>
          )}
        </div>
        <p
          key={naik ? "dalam" : "luar"}
          className="petunjuk rounded-full bg-latar px-4 py-2 text-center text-kecil text-teks shadow-[0_4px_16px_-4px_rgb(0_0_0/0.35)] pointer-coarse:hidden"
        >
          {naik
            ? tx("W A S D untuk jalan di dalam gerbong. Gulir untuk mendekat, V untuk ganti sudut pandang.")
            : tx("W A S D untuk jalan, Shift untuk lari, seret untuk melihat sekitar. Klik untuk mengunci tetikus.")}
        </p>
        <p
          key={naik ? "sentuh-dalam" : "sentuh-luar"}
          className="petunjuk hidden rounded-2xl bg-latar px-4 py-2 text-kecil text-teks shadow-[0_4px_16px_-4px_rgb(0_0_0/0.35)] pointer-coarse:block"
        >
          {tx("Geser di kiri untuk jalan, di kanan untuk melihat sekitar.")}
        </p>
      </div>
    </>
  );
}
