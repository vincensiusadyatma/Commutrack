import { useRef, type Dispatch, type MouseEvent, type PointerEvent, type SetStateAction } from "react";

export type Panel = "mini" | "separuh" | "penuh";

const URUTAN: Panel[] = ["mini", "separuh", "penuh"];
const berikutnya = (p: Panel) => URUTAN[(URUTAN.indexOf(p) + 1) % URUTAN.length];
const GESER_MIN_PX = 6; // di bawah ini dianggap ketukan, bukan seretan
const TINGGI_MINI = 116; // px; bersama TINGGI_SEPARUH sama dengan LETAK_PANEL di App
export const TINGGI_SEPARUH = 0.56; // bagian layar yang ditutup lembar separuh

// Panel bawah HP yang bisa ditarik. Selama diseret letaknya ditulis langsung ke DOM (tanpa render ulang React),
// lalu menempel ke posisi terdekat; sentakan cepat diteruskan ke posisi berikutnya.
export function useLembar(setPanel: Dispatch<SetStateAction<Panel>>) {
  const lembar = useRef<HTMLElement>(null);
  const mulai = useRef<{ y: number; atas: number; t: number } | null>(null);

  const lepas = () => {
    const el = lembar.current;
    mulai.current = null;
    if (!el) return;
    delete el.dataset.seret;
    el.style.translate = "";
  };
  // jarak tepi atas lembar dari atas layar setelah digeser sampai titik y
  const letak = (y: number) => Math.min(window.innerHeight - TINGGI_MINI, Math.max(0, mulai.current!.atas + y - mulai.current!.y));

  const pegangan = {
    onPointerDown(e: PointerEvent<HTMLButtonElement>) {
      if (!lembar.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      mulai.current = { y: e.clientY, atas: lembar.current.getBoundingClientRect().top, t: e.timeStamp };
    },
    onPointerMove(e: PointerEvent) {
      const m = mulai.current;
      const el = lembar.current;
      if (!m || !el) return;
      if (!el.dataset.seret && Math.abs(m.y - e.clientY) < GESER_MIN_PX) return;
      el.dataset.seret = "1";
      el.style.translate = `0 ${letak(e.clientY)}px`;
    },
    onPointerUp(e: PointerEvent) {
      const m = mulai.current;
      const el = lembar.current;
      if (!m || !el) return;
      if (!el.dataset.seret) {
        lepas();
        setPanel(berikutnya);
        return;
      }
      const sasaran = letak(e.clientY) + ((e.clientY - m.y) / Math.max(1, e.timeStamp - m.t)) * 150;
      const jarak = [window.innerHeight - TINGGI_MINI, window.innerHeight * (1 - TINGGI_SEPARUH), 0].map((x) => Math.abs(x - sasaran));
      lepas();
      setPanel(URUTAN[jarak.indexOf(Math.min(...jarak))]);
    },
    onPointerCancel: lepas,
    // Enter/Spasi dari keyboard (sentuhan dan mouse sudah ditangani onPointerUp)
    onClick(e: MouseEvent) {
      if (e.detail === 0) setPanel(berikutnya);
    },
  };

  return { lembar, pegangan };
}
