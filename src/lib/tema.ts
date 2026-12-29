import { ambil, taruh } from "./simpan";

export type Tema = "terang" | "gelap";
export const KUNCI_TEMA = "tema";

const mediaGelap = () => window.matchMedia("(prefers-color-scheme: dark)");

export const temaEfektif = (): Tema => {
  const s = ambil(KUNCI_TEMA);
  if (s === "terang" || s === "gelap") return s;
  return mediaGelap().matches ? "gelap" : "terang";
};

export const langgananTema = (cb: () => void) => {
  const mq = mediaGelap();
  const dariTabLain = () => {
    const s = ambil(KUNCI_TEMA);
    if (s) document.documentElement.dataset.tema = s;
    cb();
  };
  window.addEventListener("storage", dariTabLain);
  window.addEventListener(KUNCI_TEMA, cb);
  mq.addEventListener("change", cb);
  return () => {
    window.removeEventListener("storage", dariTabLain);
    window.removeEventListener(KUNCI_TEMA, cb);
    mq.removeEventListener("change", cb);
  };
};

export const gantiTema = () => {
  const baru: Tema = temaEfektif() === "gelap" ? "terang" : "gelap";
  taruh(KUNCI_TEMA, baru);
  document.documentElement.dataset.tema = baru;
  window.dispatchEvent(new Event(KUNCI_TEMA));
};
