// Tema terang/gelap. Pilihan pengguna disimpan di localStorage; tanpa pilihan, ikut pengaturan sistem.
// Atribut data-tema di <html> diset oleh skrip di layout sebelum halaman tampil (tanpa kedip).
export type Tema = "terang" | "gelap";
export const KUNCI_TEMA = "tema";

const mediaGelap = () => window.matchMedia("(prefers-color-scheme: dark)");

export const temaEfektif = (): Tema => {
  const s = localStorage.getItem(KUNCI_TEMA);
  if (s === "terang" || s === "gelap") return s;
  return mediaGelap().matches ? "gelap" : "terang";
};

export const langgananTema = (cb: () => void) => {
  const mq = mediaGelap();
  window.addEventListener("storage", cb);
  window.addEventListener(KUNCI_TEMA, cb);
  mq.addEventListener("change", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(KUNCI_TEMA, cb);
    mq.removeEventListener("change", cb);
  };
};

export const gantiTema = () => {
  const baru: Tema = temaEfektif() === "gelap" ? "terang" : "gelap";
  localStorage.setItem(KUNCI_TEMA, baru);
  document.documentElement.dataset.tema = baru;
  window.dispatchEvent(new Event(KUNCI_TEMA)); // beri tahu komponen di tab ini
};
