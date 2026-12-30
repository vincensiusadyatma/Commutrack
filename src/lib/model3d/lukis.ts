export const LEBAR_ATLAS = 1024;
export const TINGGI_ATLAS = 1536;
export type Petak = [number, number, number, number];
export const keUv = ([x, y, l, t]: number[]) => [(x + 1) / LEBAR_ATLAS, 1 - (y + t - 1) / TINGGI_ATLAS, (x + l - 1) / LEBAR_ATLAS, 1 - (y + 1) / TINGGI_ATLAS];

export function alatLukis(g: CanvasRenderingContext2D) {
  const isi = (w: string | CanvasGradient, x: number, y: number, l: number, t: number, r = 0) => {
    g.fillStyle = w;
    g.beginPath();
    g.roundRect(x, y, l, t, r);
    g.fill();
  };
  const bulat = (w: string, x: number, y: number, r: number) => {
    g.fillStyle = w;
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fill();
  };
  const garis = (w: string, tebal: number, titik: number[]) => {
    g.strokeStyle = w;
    g.lineWidth = tebal;
    g.lineCap = g.lineJoin = "round";
    g.beginPath();
    for (let i = 0; i < titik.length; i += 2) g.lineTo(titik[i], titik[i + 1]);
    g.stroke();
  };
  const poligon = (w: string, titik: number[]) => {
    g.fillStyle = w;
    g.beginPath();
    for (let i = 0; i < titik.length; i += 2) g.lineTo(titik[i], titik[i + 1]);
    g.fill();
  };
  const teks = (s: string, x: number, y: number, ukuran: number, w: string, rata: CanvasTextAlign = "center", tebal = 700, maks = LEBAR_ATLAS) => {
    g.font = `${tebal} ${ukuran}px Arial, sans-serif`;
    g.textAlign = rata;
    g.textBaseline = "middle";
    g.fillStyle = w;
    g.fillText(s, x, y, maks);
  };
  const di = ([x, y, l, t]: number[], lukis: (l: number, t: number) => void) => {
    g.save();
    g.beginPath();
    g.rect(x, y, l, t);
    g.clip();
    g.translate(x, y);
    lukis(l, t);
    g.restore();
  };
  const turun = (atas: string, bawah: string, t: number) => {
    const w = g.createLinearGradient(0, 0, 0, t);
    w.addColorStop(0, atas);
    w.addColorStop(1, bawah);
    return w;
  };
  return { g, isi, bulat, garis, poligon, teks, di, turun };
}
export type Alat = ReturnType<typeof alatLukis>;

export const sudutJarum = (bagian: number) => Math.PI * (0.75 + 1.5 * Math.min(1, bagian));

const RUAS = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];
export function angkaLed(g: CanvasRenderingContext2D, s: string, kanan: number, atas: number, t: number, warna: string) {
  const [l, b] = [0.52 * t, 0.115 * t];
  const setengah = t / 2;
  const petak: Record<string, Petak> = {
    a: [b, 0, l - 2 * b, b],
    b: [l - b, b * 0.7, b, setengah - b],
    c: [l - b, setengah + b * 0.3, b, setengah - b],
    d: [b, t - b, l - 2 * b, b],
    e: [0, setengah + b * 0.3, b, setengah - b],
    f: [0, b * 0.7, b, setengah - b],
    g: [b, setengah - b / 2, l - 2 * b, b],
  };
  g.save();
  g.translate(kanan, atas);
  g.transform(1, 0, -0.09, 1, 0, 0);
  g.fillStyle = warna;
  for (const c of [...s].reverse()) {
    if (c === ".") {
      g.translate(-1.7 * b, 0);
      g.fillRect(0, t - 1.1 * b, 1.1 * b, 1.1 * b);
      continue;
    }
    g.translate(-l - 0.1 * t, 0);
    for (const k of RUAS[Number(c)] ?? "") g.fillRect(...petak[k]);
  }
  g.restore();
}
