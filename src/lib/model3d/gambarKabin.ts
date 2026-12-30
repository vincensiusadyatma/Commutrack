import { type Alat, angkaLed, keUv, type Petak, sudutJarum } from "./lukis";

const ATAS = 806;
const NYALA = { hijau: "#3dff74", merah: "#ff3a2c", kuning: "#ffc22e", putih: "#fff6dc", biru: "#4fa8ff", padam: "#3a1113" };
const LETAK = {
  kfw: {
    tcms: [0, 0, 440, 330],
    av: [444, 0, 330, 186],
    lampu: [444, 190, 330, 140],
    jadwal: [778, 0, 246, 330],
    laju: [0, 334, 212, 212],
    tekan: [216, 334, 212, 212],
    kunci: [432, 334, 204, 212],
    volt: [640, 334, 330, 118],
    radio: [640, 456, 330, 90],
    pelat: [0, 550, 330, 170],
    catatan: [334, 550, 220, 170],
    label: [558, 550, 200, 170],
  },
  jr205: {
    tegangan: [0, 0, 212, 212],
    laju: [216, 0, 252, 252],
    tekan: [472, 0, 212, 212],
    lampuKiri: [688, 0, 336, 84],
    lampuKanan: [688, 88, 300, 84],
    gps: [688, 176, 280, 112],
    pelatMaskon: [0, 256, 110, 300],
    cincinRem: [114, 256, 200, 200],
    ht: [318, 256, 260, 170],
    kotakLima: [582, 292, 300, 84],
    labelSakelar: [582, 380, 300, 40],
    kuning: [582, 424, 130, 120],
    pengeras: [716, 424, 150, 120],
    bordes: [318, 430, 260, 200],
    arloji: [114, 460, 130, 130],
  },
  tm7000: {
    laju: [0, 0, 300, 300],
    tekan: [304, 0, 200, 200],
    arus: [508, 0, 200, 200],
    kiri: [712, 0, 130, 250],
    kanan: [846, 0, 130, 250],
    gps: [304, 204, 320, 200],
    jadwal: [0, 304, 246, 330],
    radio: [628, 254, 180, 240],
    ht: [250, 408, 260, 170],
    kuning: [514, 498, 130, 120],
    bordes: [648, 498, 260, 200],
    cincinRem: [812, 254, 200, 200],
  },
  cli125: {
    hmi: [0, 0, 460, 346],
    cctv: [464, 0, 360, 262],
    tablet: [828, 0, 196, 290],
    volt: [464, 266, 176, 176],
    baterai: [644, 266, 176, 176],
    tangki: [824, 294, 176, 176],
    silinder: [0, 350, 176, 176],
    kunci: [180, 350, 200, 210],
    radio: [384, 446, 260, 120],
    pelat: [648, 474, 330, 200],
    label: [180, 564, 200, 120],
  },
} satisfies Record<string, Record<string, Petak>>;
export type GayaMeja = keyof typeof LETAK;
type Letak = typeof LETAK;
const LETAK_NYALA = Object.fromEntries(Object.keys(NYALA).map((k, i): [string, Petak] => [k, [900 + 20 * i, 702, 18, 18]])) as Record<
  keyof typeof NYALA,
  Petak
>;

const geserKe = ([x, y, l, t]: Petak): Petak => [x, y + ATAS, l, t];
const semuaUv = <T extends Record<string, Petak>>(letak: T) =>
  Object.fromEntries(Object.entries(letak).map(([k, v]) => [k, keUv(geserKe(v))])) as Record<keyof T, number[]>;
export const UV_KABIN = Object.fromEntries(Object.entries(LETAK).map(([k, v]) => [k, semuaUv(v)])) as { [G in GayaMeja]: Record<keyof Letak[G], number[]> };
export const UV_NYALA = semuaUv(LETAK_NYALA);

type Meter = {
  muka: string;
  tinta: string;
  bingkai?: string;
  maks: number;
  langkah: number;
  halus: number;
  satuan: string;
  judul?: string;
  nilai: number | null;
  warnaJarum?: string;
  kedua?: [number, string];
  batas?: [number, number, string];
  pusat?: string;
  bagi?: number;
  ukuran?: number;
};
const meter = ({ isi, bulat, garis, teks, g }: Alat, l: number, m: Meter) => {
  const [c, r] = [l / 2, l / 2 - 2];
  const s = l / 212;
  isi(m.bingkai ?? "#0b0c0e", 0, 0, l, l);
  bulat(m.muka, c, c, r);
  const titik = (a: number, d: number) => [c + Math.cos(a) * d, c + Math.sin(a) * d];
  if (m.batas) {
    g.strokeStyle = m.batas[2];
    g.lineWidth = 9 * s;
    g.lineCap = "butt";
    g.beginPath();
    g.arc(c, c, r - 14 * s, sudutJarum(m.batas[0] / m.maks), sudutJarum(m.batas[1] / m.maks));
    g.stroke();
  }
  const n = Math.round(m.maks / m.halus);
  const besar = Math.round(m.langkah / m.halus);
  for (let i = 0; i <= n; i++) {
    const a = sudutJarum(i / n);
    const utama = i % besar === 0;
    garis(m.tinta, (utama ? 3.6 : 1.8) * s, [...titik(a, r - 8 * s), ...titik(a, r - (utama ? 25 : 17) * s)]);
    if (!utama) continue;
    const [x, y] = titik(a, r - 43 * s);
    teks(String(Math.round((m.maks * i * 100) / n) / 100).replace(".", ","), x, y, (m.ukuran ?? 22) * s, m.tinta);
  }
  if (m.judul) teks(m.judul, c, c + 34 * s, 13 * s, m.tinta);
  teks(m.satuan, c, c + 56 * s, 17 * s, m.tinta, "center", 700, 54 * s);
  const jarum = (nilai: number, warna: string, tebal: number) => {
    const a = sudutJarum(nilai / m.maks);
    garis(warna, tebal * s, [...titik(a, -20 * s), ...titik(a, r - 26 * s)]);
  };
  if (m.kedua) jarum(m.kedua[0], m.kedua[1], 4.5);
  if (m.nilai !== null) jarum(m.nilai, m.warnaJarum ?? "#c4262b", 5);
  bulat(m.pusat ?? "#15181b", c, c, 11 * s);
};

const labelKuning =
  ({ isi, teks }: Alat, daftar: string[]) =>
  (l: number, t: number) => {
    const h = t / daftar.length;
    daftar.forEach((s, i) => {
      isi("#f4d020", 0, i * h + 1, l, h - 2, 2);
      teks(s, l / 2, (i + 0.5) * h, h * 0.52, "#1a1a16", "center", 700, l - 6);
    });
  };
const jadwalDinasan =
  ({ isi, teks, garis }: Alat, judul: string, stasiun: string[]) =>
  (l: number, t: number) => {
    isi("#f4f4f0", 0, 0, l, t);
    teks("KARTU DINASAN MASINIS", l / 2, 18, 15, "#23272b", "center", 700, l - 20);
    teks(judul, l / 2, 36, 12, "#4a5056", "center", 400, l - 20);
    const [atas, baris] = [52, (t - 74) / stasiun.length];
    isi("#7bbf62", l * 0.56, atas, l * 0.09, baris * stasiun.length);
    isi("#d9503f", l * 0.66, atas, l * 0.09, baris * stasiun.length);
    stasiun.forEach((s, i) => {
      const y = atas + (i + 0.5) * baris;
      teks(s, 12, y, Math.min(13, baris * 0.62), "#2a2f33", "left", 400, l * 0.5);
      teks(
        `${String(6 + Math.floor((i * 7) / 60)).padStart(2, "0")}.${String((12 + i * 7) % 60).padStart(2, "0")}`,
        l - 12,
        y,
        Math.min(13, baris * 0.62),
        "#2a2f33",
        "right",
        400,
      );
      garis("#b9bcba", 1, [8, atas + (i + 1) * baris, l - 8, atas + (i + 1) * baris]);
    });
    garis("#6b7176", 1.6, [8, atas, l - 8, atas]);
  };
const papanAngka = ({ isi, teks }: Alat, x: number, y: number, l: number, t: number, warna: string, tinta: string) => {
  const [a, b] = [l / 3, t / 4];
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].forEach((s, i) => {
    const [u, v] = [x + (i % 3) * a, y + Math.floor(i / 3) * b];
    isi("rgba(0,0,0,0.45)", u + 3, v + 4, a - 5, b - 5, 4);
    isi(warna, u + 2, v + 2, a - 5, b - 6, 4);
    teks(s, u + a / 2 - 0.5, v + b / 2 - 1, b * 0.52, tinta);
  });
};
const radioTangan = (k: Alat, l: number, t: number) => {
  const { isi, teks, bulat } = k;
  isi("#15171a", 0, 0, l, t, 8);
  isi("#0b0d0f", 14, 14, l * 0.52, t * 0.44, 4);
  isi("#c9d7a4", 20, 20, l * 0.52 - 12, t * 0.44 - 12, 2);
  teks("KANAL 07", 28, 36, 17, "#1c2416", "left");
  teks("PUSAT KENDALI", 28, 58, 12, "#1c2416", "left", 400);
  papanAngka(k, l * 0.6, 12, l * 0.37, t - 24, "#33383d", "#e6e8e8");
  for (let i = 0; i < 4; i++) isi("#2b3035", 16 + i * (l * 0.13), t * 0.6, l * 0.11, 16, 3);
  bulat("#2a2e33", 34, t - 28, 18);
  bulat("#e08a1e", l * 0.36, t - 28, 9);
};
const petakBordes = ({ isi, garis }: Alat, l: number, t: number) => {
  isi("#80868a", 0, 0, l, t);
  for (let y = -10, j = 0; y < t + 10; y += 13, j++)
    for (let x = j % 2 ? 0 : 13; x < l + 10; x += 26) {
      const d = j % 2 ? 1 : -1;
      garis("rgba(30,34,38,0.55)", 4.6, [x - 6, y + 5 * d + 1.5, x + 6, y - 5 * d + 1.5]);
      garis("#b9bfc3", 3.4, [x - 6, y + 5 * d, x + 6, y - 5 * d]);
    }
};
const cincinAngka = ({ isi, teks, garis, g }: Alat, l: number, angka: string[]) => {
  isi("#a9aeb1", 0, 0, l, l);
  const c = l / 2;
  angka.forEach((s, i) => {
    const a = Math.PI * (0.9 + (1.25 * i) / (angka.length - 1));
    const [k, d] = [Math.cos(a), Math.sin(a)];
    garis("#1b1e21", 3, [c + k * (c - 4), c + d * (c - 4), c + k * (c - 14), c + d * (c - 14)]);
    g.save();
    g.translate(c + k * (c - 27), c + d * (c - 27));
    g.rotate(a + Math.PI / 2);
    teks(s, 0, 0, 21, "#1b1e21");
    g.restore();
  });
};
export const kameraKabin = ({ isi, garis, poligon, teks, turun }: Alat, warna: string, l: number, t: number) => {
  for (let k = 0; k < 4; k++) {
    const [x, y] = [(k % 2) * (l / 2), Math.floor(k / 2) * (t / 2)];
    const [sx, sy] = [l / 292, t / 212];
    const di = (p: number[]) => p.map((v, i) => (i % 2 ? y + v * sy : x + v * sx));
    isi(turun("#5c6b73", "#2c3438", t / 2), x + 2, y + 2, l / 2 - 4, t / 2 - 4);
    poligon("#77756e", di([2, 104, 2, 60, 66, 36, 110, 104]));
    garis("#e2b01e", 4, di([98, 102, 64, 38]));
    poligon("#8b9298", di([116, 104, 70, 36, 82, 12, 143, 2, 143, 104]));
    garis(warna, 5, di([74, 30, 142, 62]));
    teks(`P${k + 1}`, x + 18 * sx, y + 16 * sy, 14 * sy, "#ffffff");
  }
};

type Isi = { warna: string; stasiun: string[]; laju: number | null };
const PELUKIS: { [G in GayaMeja]: (k: Alat, d: { [N in keyof Letak[G]]: (lukis: (l: number, t: number) => void) => void }, isi: Isi, baru: boolean) => void } =
  {
    kfw(k, d, { stasiun, laju }, baru) {
      const { g, isi, bulat, garis, poligon, teks, turun } = k;
      d.tcms((l, t) => {
        isi("#8c9cb4", 0, 0, l, t);
        isi("#0d3a52", 0, 0, l, 32);
        teks("TCMS  EA202", 12, 17, 17, "#dff3ff", "left");
        teks("08:15:20", l - 10, 17, 17, "#dff3ff", "right");
        ["TC1", "M1", "M2", "TC2"].forEach((s, i) => {
          isi("#1f4f9a", 100 + i * 60, 42, 56, 22, 4);
          teks(s, 128 + i * 60, 54, 13, "#ffffff");
        });
        poligon("#2f63b0", [92, 53, 80, 45, 80, 61]);
        ["PINTU", "TRAKSI", "REM"].forEach((s, i) => {
          isi("#b9c4d4", 10, 82 + i * 48, 82, 38, 5);
          isi("#34486b", 12, 84 + i * 48, 78, 34, 4);
          teks(s, 51, 102 + i * 48, 14, "#ffffff");
        });
        isi("#22355a", 102, 80, 214, 146, 4);
        for (const [x, h, w] of [
          [118, 62, "#58d68d"],
          [276, 40, "#f0b429"],
        ] as const) {
          isi("#24324c", x, 92, 22, 120, 2);
          isi(w, x + 3, 209 - h, 16, h);
          for (let i = 0; i <= 6; i++) garis("#dbe4f0", 1.4, [x + 24, 94 + i * 19, x + (i % 3 ? 29 : 34), 94 + i * 19]);
        }
        isi("#dbe4f0", 160, 110, 100, 50, 4);
        isi("#050607", 163, 113, 94, 44, 3);
        if (laju !== null) angkaLed(g, String(laju), 246, 120, 30, "#ff4a30");
        teks("km/jam", 210, 174, 13, "#dbe4f0", "center", 400);
        isi("#f0b429", 174, 186, 72, 24, 4);
        teks("SIAP", 210, 199, 14, "#23272b");
        isi("#aab6c8", 326, 80, 104, 146, 4);
        poligon("#3f5376", [340, 214, 340, 92, 372, 92]);
        poligon("#58d68d", [340, 214, 340, 150, 357, 150]);
        for (const [i, s] of ["Traksi", "Rem", "Parkir"].entries()) {
          bulat(i === 2 ? "#f0b429" : "#35b56a", 386, 108 + i * 36, 6);
          teks(s, 396, 109 + i * 36, 11, "#23272b", "left", 400, 32);
        }
        isi("#c9a21c", 10, 236, l - 20, 26, 3);
        teks("Semua pintu tertutup. Siap berangkat.", 20, 250, 14, "#23272b", "left", 400);
        ["Utama", "Rem", "Pintu", "AC", "Riwayat", "Info"].forEach((s, i) => {
          isi(i ? "#4a5d7d" : "#1f57ad", 10 + i * 71, 274, 66, 46, 5);
          teks(s, 43 + i * 71, 298, 13, "#ffffff");
        });
      });
      d.av((l, t) => {
        isi("#0c0d10", 0, 0, l, t);
        if (baru) {
          const w = g.createLinearGradient(0, 0, l, t);
          for (const [s, c] of [
            [0, "#1a1d57"],
            [0.45, "#7a2a7c"],
            [1, "#e2574c"],
          ] as const)
            w.addColorStop(s, c);
          isi(w, 26, 6, l - 34, t - 12, 3);
          teks("PENGUMUMAN", l / 2 + 10, 40, 15, "#f3dfe8", "center", 400);
          teks(`Tujuan ${stasiun.at(-1)}`, l / 2 + 10, 68, 27, "#ffffff");
          isi("rgba(255,255,255,0.35)", 64, 96, l - 108, 5, 2);
          isi("#ffffff", 64, 96, (l - 108) * 0.4, 5, 2);
          ["#35c26b", "#3f8cff", "#ffb02e", "#ff5a4f", "#8e6bff"].forEach((c, i) => {
            isi(c, 58 + i * 50, 122, 36, 36, 9);
            bulat("rgba(255,255,255,0.85)", 76 + i * 50, 140, 8);
          });
        } else {
          isi("#eef0ea", 26, 6, l - 34, t - 12, 3);
          g.save();
          g.beginPath();
          g.rect(26, 6, l - 34, t - 12);
          g.clip();
          poligon("#bfe0b4", [40, 100, 110, 80, 120, 150, 50, 170]);
          poligon("#a9d4ef", [260, 0, 330, 0, 330, 90, 290, 60]);
          for (const p of [
            [26, 60, 330, 40],
            [90, 0, 130, 186],
            [200, 0, 180, 186],
            [26, 130, 330, 150],
          ])
            garis("#ffffff", 9, p);
          garis("#c2379c", 5, [26, 150, 110, 128, 180, 96, 330, 74]);
          g.restore();
          bulat("#2f7de0", 180, 96, 8);
          teks("Tanjung Priok", 214, 116, 13, "#23272b", "left");
          isi("#23272b", 26, t - 32, l - 34, 26);
          teks("Kampung Bandan  1,2 km", 38, t - 18, 13, "#ffffff", "left", 400);
        }
        for (let i = 0; i < 4; i++) bulat("#59616a", 13, 34 + i * 38, 4);
      });
      d.lampu((l, t) => {
        isi("#0f1113", 0, 0, l, t);
        ["PINTU BUKA", "PINTU TUTUP", "REM KERJA", "VVVF", "SIV", "PANTO NAIK", "HSCB", "REM PARKIR", "AC", "DARURAT"].forEach((s, i) => {
          const [x, y] = [(i % 5) * (l / 5), Math.floor(i / 5) * (t / 2)];
          const hidup = i === 1;
          isi(hidup ? "#3dff74" : turun("#c9c6b8", "#aeab9c", t), x + 3, y + 4, l / 5 - 6, t / 2 - 8, 4);
          s.split(" ").forEach((kata, j, a) =>
            teks(kata, x + l / 10, y + t / 4 + (j - (a.length - 1) / 2) * 14, 11.5, hidup ? "#06380f" : "#33352f", "center", 700, l / 5 - 12),
          );
        });
      });
      d.jadwal(jadwalDinasan(k, `KA ${baru ? "6021" : "2034"}  ${stasiun[0]} - ${stasiun.at(-1)}`, stasiun));
      d.laju((l) => meter(k, l, { muka: "#111316", tinta: "#f1f2ef", maks: 120, langkah: 20, halus: 5, satuan: "km/jam", nilai: laju, warnaJarum: "#ff5a36" }));
      d.tekan((l) =>
        meter(k, l, {
          muka: "#111316",
          tinta: "#f1f2ef",
          maks: 12,
          langkah: 2,
          halus: 0.5,
          satuan: "bar",
          nilai: 8.6,
          warnaJarum: "#ff4632",
          kedua: [2.4, "#f4f4f0"],
        }),
      );
      d.kunci((l, t) => {
        isi("#e3e1d6", 0, 0, l, t, 8);
        teks("INTERKOM", 14, 18, 15, "#d9622b", "left");
        isi("#8fc23f", 108, 10, 82, 14, 3);
        isi("#22281a", 12, 32, l - 24, 32, 3);
        isi("#cdd85e", 15, 35, l - 30, 26, 2);
        teks("SIAP PANGGIL", 24, 49, 14, "#2a3010", "left");
        papanAngka(k, 40, 72, l - 80, t - 82, "#f1e3b2", "#4a3f1c");
        for (const [x, c] of [
          [8, "#3f8f4f"],
          [l - 32, "#3a6fb5"],
        ] as const)
          for (let i = 0; i < 3; i++) isi(c, x, 80 + i * 40, 24, 26, 4);
      });
      d.volt((l, t) => {
        isi("#a8a69d", 0, 0, l, t);
        for (const [x, s] of [
          [88, "LAMPU PANEL"],
          [242, "LAMPU KABIN"],
        ] as const) {
          for (let i = 0; i <= 10; i++) {
            const a = sudutJarum(i / 10);
            garis("#2a2d2f", i % 5 ? 1.6 : 3, [
              x + Math.cos(a) * 34,
              56 + Math.sin(a) * 34,
              x + Math.cos(a) * (i % 5 ? 39 : 43),
              56 + Math.sin(a) * (i % 5 ? 39 : 43),
            ]);
          }
          teks(s, x, 106, 13, "#2a2d2f");
        }
      });
      d.radio((l, t) => {
        isi("#a3c4b6", 0, 0, l, t);
        teks("RADIO LOKOMOTIF", 12, 14, 13, "#1d2f28", "left");
        isi("#140506", l - 86, 8, 74, 34, 3);
        angkaLed(g, "33", l - 26, 13, 24, "#ff3b2a");
        for (let i = 0; i < 6; i++) isi("#5d7c70", 176 + i * 9, 10, 4, 30, 2);
      });
      d.pelat((l, t) => {
        isi("#202326", 0, 0, l, t);
        const tulis = (s: string, x: number, y: number) => teks(s, x, y, 11, "#e4e6e4", "center", 400);
        tulis("KUNCI", 52, 20);
        for (const [s, a] of [
          ["MUNDUR", -0.95],
          ["0", 0],
          ["MAJU", 0.95],
        ] as const) {
          const [x, y] = [118 + Math.sin(a) * 40, 74 - Math.cos(a) * 40];
          garis("#e4e6e4", 2, [118 + Math.sin(a) * 27, 74 - Math.cos(a) * 27, x, y]);
          tulis(s, 118 + Math.sin(a) * 54, 74 - Math.cos(a) * 51);
        }
        tulis("BUKA PINTU", 92, 160);
        isi("#0a0b0c", 219, 14, 26, 142, 6);
        ["T4", "T3", "T2", "T1", "0", "R1", "R3", "R5", "R7", "D"].forEach((s, i) => {
          garis("#e4e6e4", 1.6, [250, 22 + i * 14, 258, 22 + i * 14]);
          teks(s, 264, 23 + i * 14, 11, i === 9 ? "#ff5a4a" : "#e4e6e4", "left");
        });
      });
      d.catatan((l, t) => {
        isi("#f6f6f2", 0, 0, l, t);
        teks("CATATAN PERJALANAN", l / 2, 18, 13, "#3a4046");
        for (let i = 0; i < 8; i++) garis("#c4c8ca", 1.2, [14, 40 + i * 16, l - 14, 40 + i * 16]);
        garis("#2c4d9c", 1.6, [18, 36, 60, 32, 90, 37, 130, 33]);
        garis("#2c4d9c", 1.6, [18, 52, 48, 48, 104, 53]);
      });
      d.label((l, t) => {
        ["LAMPU INDIKATOR", "PEMUTAR AV", "KECEPATAN", "TEKANAN UDARA", "MONITOR KERETA"].forEach((s, i) => {
          isi("#a8a69d", 0, i * (t / 5), l, t / 5);
          teks(s, l / 2, (i + 0.5) * (t / 5) + 1, 20, "#26292b", "center", 700, l - 8);
        });
      });
    },
    jr205(k, d, { laju }) {
      const { g, isi, bulat, garis, teks, turun } = k;
      const putih = { muka: "#eef0e4", tinta: "#1c1f1e", pusat: "#8f9594" };
      d.tegangan((l) => meter(k, l, { ...putih, maks: 2, langkah: 0.5, halus: 0.1, satuan: "kV", nilai: 1.5, warnaJarum: "#17191b", ukuran: 24 }));
      d.laju((l) => meter(k, l, { ...putih, maks: 120, langkah: 20, halus: 5, satuan: "km/h", nilai: laju, warnaJarum: "#17191b" }));
      d.tekan((l) =>
        meter(k, l, {
          ...putih,
          maks: 15,
          langkah: 5,
          halus: 1,
          satuan: "x100 kPa",
          nilai: 8.4,
          warnaJarum: "#17191b",
          kedua: [2.6, "#c4262b"],
          batas: [7.4, 8.2, "#e0402f"],
          ukuran: 24,
        }),
      );
      const jendela = (warna: string[], tulisan: string[]) => (l: number, t: number) => {
        isi("#23473d", 0, 0, l, t);
        const n = warna.length;
        warna.forEach((w, i) => {
          const x = 18 + (i * (l - 36)) / n;
          isi("#0c1512", x + 4, 24, (l - 36) / n - 8, t - 34, 2);
          isi(w, x + 8, 28, (l - 36) / n - 16, t - 42, 1);
          isi("#f4d020", x + 1, 5, (l - 36) / n - 2, 14, 1);
          teks(tulisan[i], x + (l - 36) / n / 2, 12.5, 10, "#1a1a16", "center", 700, (l - 36) / n - 6);
        });
      };
      d.lampuKiri(jendela(["#6b1f22", "#e9e6d6", "#cfccbd", "#6b1f22", "#6b1f22"], ["DARURAT", "PINTU", "SIAGA", "GANGGUAN", "BEBAN LEBIH"]));
      d.lampuKanan(jendela(["#cfccbd", "#cfccbd", "#8a8578", "#cfccbd"], ["ATS", "DAYA", "REM", "EB"]));
      d.gps((l, t) => {
        isi("#0a0607", 0, 0, l, t);
        if (laju !== null) angkaLed(g, laju.toFixed(1), l - 26, 20, t - 40, "#ff2f22");
      });
      d.pelatMaskon((l, t) => {
        isi("#b7bcbf", 0, 0, l, t);
        isi("#101214", l / 2 - 13, 10, 26, t - 20, 10);
        ["0", "1", "2", "3", "4", "5"].forEach((s, i) => {
          garis("#1b1e21", 2.4, [l / 2 + 16, 30 + i * 44, l / 2 + 26, 30 + i * 44]);
          teks(s, l / 2 + 38, 31 + i * 44, 20, i ? "#1b1e21" : "#b3261f");
        });
        for (const y of [12, t - 12]) for (const x of [10, l - 10]) bulat("#7f8589", x, y, 5);
      });
      d.cincinRem((l) => cincinAngka(k, l, ["0", "1", "2", "3", "4", "5", "6", "7", "8", "D"]));
      d.ht((l, t) => radioTangan(k, l, t));
      d.kotakLima((l, t) => {
        isi("#e2ddcc", 0, 0, l, t);
        for (let i = 0; i < 5; i++) {
          isi("#1b1416", 12 + i * 57, 14, 48, t - 28, 4);
          isi(i === 1 || i === 2 ? "#5a1d18" : "#33211f", 17 + i * 57, 19, 38, t - 38, 3);
        }
      });
      d.labelSakelar((l, t) => {
        ["LAMPU DEPAN", "REDUP", "LAMPU PANEL", "KABIN"].forEach((s, i) => {
          isi("#d9ddd6", i * (l / 4) + 1, 1, l / 4 - 2, t - 2, 2);
          teks(s, (i + 0.5) * (l / 4), t / 2 + 1, 12, "#23272b", "center", 700, l / 4 - 8);
        });
      });
      d.kuning(labelKuning(k, ["KECEPATAN", "TEKANAN UDARA", "PANTO TURUN", "ATS", "RESET EB"]));
      d.pengeras((l, t) => {
        isi("#8c9294", 0, 0, l, t);
        for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if (Math.hypot(x - 4, y - 4) < 4.6) bulat("#24282a", 35 + x * 10, 20 + y * 10, 3.1);
      });
      d.bordes((l, t) => petakBordes(k, l, t));
      d.arloji((l, t) => {
        isi("#0d0f0f", 0, 0, l, l);
        bulat("#1a1d1c", l / 2, l / 2, l / 2 - 5);
        g.save();
        g.beginPath();
        g.arc(l / 2, l / 2, l / 2 - 9, 0, 2 * Math.PI);
        g.clip();
        isi(turun("#241c12", "#6b5636", t), 0, 0, l, t);
        g.restore();
      });
    },
    tm7000(k, d, { stasiun, laju }) {
      const { g, isi, bulat, garis, teks, turun } = k;
      d.laju((l) => {
        meter(k, l, {
          muka: "#f1f1ea",
          tinta: "#1c1f1e",
          bingkai: "#111315",
          maks: 120,
          langkah: 20,
          halus: 5,
          satuan: "km/h",
          nilai: laju,
          warnaJarum: "#d8392c",
          pusat: "#b9bdbd",
        });
        const c = l / 2;
        g.strokeStyle = "#15171a";
        g.lineWidth = 34;
        g.beginPath();
        g.arc(c, c, c - 15, 0, 2 * Math.PI);
        g.stroke();
        for (let i = 0; i <= 12; i++) {
          const a = sudutJarum(i / 12);
          bulat(i < 8 ? "#2c5a3a" : "#5a2020", c + Math.cos(a) * (c - 15), c + Math.sin(a) * (c - 15), 5);
        }
        for (let i = 0; i <= 24; i++) {
          const a = sudutJarum(i / 24);
          const [x, y] = [Math.cos(a), Math.sin(a)];
          garis("#1c1f1e", i % 4 ? 2 : 4, [c + x * (c - 34), c + y * (c - 34), c + x * (c - (i % 4 ? 43 : 50)), c + y * (c - (i % 4 ? 43 : 50))]);
        }
      });
      d.tekan((l) =>
        meter(k, l, {
          muka: "#131517",
          tinta: "#eceee9",
          maks: 10,
          langkah: 2,
          halus: 0.5,
          satuan: "x100 kPa",
          nilai: 7.6,
          warnaJarum: "#ff4632",
          kedua: [2.2, "#f2f2ec"],
          batas: [6.8, 8, "#d8392c"],
          ukuran: 24,
        }),
      );
      d.arus((l) =>
        meter(k, l, {
          muka: "#eef0e8",
          tinta: "#1c1f1e",
          maks: 2,
          langkah: 0.5,
          halus: 0.1,
          satuan: "kV",
          nilai: 1.5,
          warnaJarum: "#17191b",
          pusat: "#8f9594",
          ukuran: 24,
        }),
      );
      d.kiri((l, t) => {
        isi(turun("#878d90", "#5d6366", t), 0, 0, l, t);
        isi("#f1f1ec", 14, 20, l - 28, 40, 2);
        teks("SF 8  7123F", l / 2, 34, 13, "#23272b", "center", 700, l - 34);
        teks("CEK REM", l / 2, 50, 11, "#b3261f", "center", 700, l - 34);
        isi("#0e1011", 16, 74, l - 32, 34, 3);
        ["#ff4a30", "#ff4a30", "#5a1a14"].forEach((w, i) => isi(w, 22 + i * 30, 80, 24, 22, 2));
        isi("#f4d020", 24, t - 34, l - 48, 18, 2);
        teks("PINTU", l / 2, t - 25, 12, "#1a1a16");
        for (const y of [9, t - 9]) for (const x of [9, l - 9]) bulat("#33383a", x, y, 4);
      });
      d.kanan((l, t) => {
        isi("#08090a", 0, 0, l, t);
        isi("#ffae1f", 14, 84, 38, 20, 2);
        teks("P", 33, 95, 16, "#1a1206");
        isi("#ffae1f", l - 46, 84, 32, 20, 2);
        teks("08", l - 30, 95, 15, "#1a1206");
        teks("ATS", 33, 126, 15, "#ffae1f");
        teks("SIAP", l - 32, 126, 15, "#7fdc5a");
        teks("REM", l / 2, 154, 13, "#d9dcd9");
        g.strokeStyle = "#6e7476";
        g.lineWidth = 2;
        g.strokeRect(22, 166, l - 44, t - 182);
        garis("#6e7476", 2, [l / 2, 166, l / 2, t - 16]);
      });
      d.gps((l, t) => {
        isi("#070b14", 0, 0, l, t);
        isi("#123a5e", 0, 0, l, 24);
        teks("GPS", 10, 13, 14, "#bfe2ff", "left");
        isi("#0f2f7a", 12, 38, 88, 24, 3);
        isi("#0f2f7a", 12, 68, 88, 24, 3);
        teks("SAT 11", 56, 51, 13, "#cfe0ff");
        teks("AKTIF", 56, 81, 13, "#7fdc5a");
        const [x, y, r] = [214, 146, 98];
        g.lineWidth = 9;
        g.lineCap = "butt";
        for (const [a, b, w] of [
          [1, 1.62, "#3a7bd5"],
          [1.62, 2, "#d8392c"],
        ] as const) {
          g.strokeStyle = w;
          g.beginPath();
          g.arc(x, y, r, Math.PI * a, Math.PI * b);
          g.stroke();
        }
        for (let i = 0; i <= 12; i++) {
          const a = Math.PI * (1 + i / 12);
          garis("#e8eef5", i % 2 ? 1.5 : 3, [
            x + Math.cos(a) * 88,
            y + Math.sin(a) * 88,
            x + Math.cos(a) * (i % 2 ? 82 : 76),
            y + Math.sin(a) * (i % 2 ? 82 : 76),
          ]);
        }
        if (laju !== null) angkaLed(g, laju.toFixed(1), l - 48, 124, 44, "#ff3b2a");
        teks("km/jam", 60, 150, 15, "#e8eef5");
        isi("#f0b429", 0, t - 18, l, 18);
        teks(`Tujuan ${stasiun.at(-1)}`, 10, t - 8, 12, "#1a1206", "left");
      });
      d.jadwal(jadwalDinasan(k, `KA 1956  ${stasiun[0]} - ${stasiun.at(-1)}`, stasiun));
      d.radio((l, t) => {
        isi("#4c545a", 0, 0, l, t, 6);
        isi("#c2261f", 14, 16, l - 28, l - 28, 4);
        const c = l / 2;
        const y = 16 + (l - 28) / 2;
        bulat("#23272b", c, y, 58);
        for (let i = 0; i < 6; i++) garis("#8f969b", 5, [c, y, c + Math.cos((i * Math.PI) / 3) * 54, y + Math.sin((i * Math.PI) / 3) * 54]);
        bulat("#e0483c", c, y, 20);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) bulat("#15181a", 50 + j * 16, l + 10 + i * 13, 4);
        bulat("#3dff74", 22, t - 14, 6);
      });
      d.ht((l, t) => radioTangan(k, l, t));
      d.kuning(labelKuning(k, ["MASKON", "TEKANAN UDARA", "PANTO TURUN", "REM", "LAMPU"]));
      d.bordes((l, t) => petakBordes(k, l, t));
      d.cincinRem((l) => cincinAngka(k, l, ["0", "1", "2", "3", "4", "5", "6", "7", "D"]));
    },
    cli125(k, d, { warna, stasiun, laju }) {
      const { g, isi, bulat, garis, poligon, teks } = k;
      d.hmi((l, t) => {
        isi("#04070a", 0, 0, l, t);
        isi("#0d3a52", 0, 0, l, 32);
        teks("CLI-125", 12, 17, 17, "#dff3ff", "left");
        teks(`Ke ${stasiun.at(-1)}`, 98, 17, 15, "#ffd23c", "left", 700, 150);
        teks("08:15:20", l - 10, 17, 17, "#dff3ff", "right");
        const kotak = (x: number, lebar: number, judul: string, nilai: string, w: string) => {
          g.strokeStyle = "#2f6f8e";
          g.lineWidth = 1.5;
          g.strokeRect(x, 40, lebar, 54);
          teks(judul, x + lebar / 2, 51, 11, "#9fc6d8", "center", 400);
          if (nilai) teks(nilai, x + lebar / 2, 77, 20, w);
        };
        kotak(10, 92, "Stasiun lalu", "", "");
        teks(stasiun[1] ?? "", 56, 77, 13, "#ffffff", "center", 700, 84);
        kotak(108, 92, "Berikutnya", "", "");
        teks(stasiun[2] ?? "", 154, 77, 13, "#7fdc5a", "center", 700, 84);
        kotak(206, 100, "km/jam", "", "");
        if (laju !== null) angkaLed(g, String(laju), 288, 60, 29, "#ffffff");
        kotak(312, 66, "Jaringan", "1500", "#7fdc5a");
        kotak(384, 66, "Baterai", "110", "#7fdc5a");
        for (let i = 0; i < 12; i++) {
          const x = 14 + i * 36.4;
          const motor = i % 3 !== 0;
          if (!i || i === 11) poligon("#e8eef0", i ? [x, 108, x + 20, 108, x + 31, 128, x, 128] : [x, 128, x + 11, 108, x + 31, 108, x + 31, 128]);
          else isi("#e8eef0", x, 108, 31, 20, 2);
          teks(String(i + 1), x + 15.5, 119, 12, "#16303c");
          for (const [j, w] of [motor ? "#35d06a" : "#5a666c", "#35d06a", "#f2c230"].entries()) {
            isi(w, x + 3, 136 + j * 27, 25, 22, 3);
            teks(["M", "P", "R"][j], x + 15.5, 148 + j * 27, 13, "#06170c");
          }
          isi("#16303c", x + 9, 220, 13, 34);
          isi("#4fc3f7", x + 9, 254 - (14 + ((i * 7) % 14)), 13, 14 + ((i * 7) % 14));
        }
        isi("#f2c230", 8, 264, l - 16, 26, 3);
        teks("Semua pintu tertutup dan terkunci", 18, 278, 14, "#1a1206", "left");
        ["Operasi", "Pintu", "Traksi", "Rem", "AC", "Riwayat"].forEach((s, i) => {
          isi(i ? "#1d4d78" : "#2f8cd6", 8 + i * 75, 298, 69, 40, 4);
          teks(s, 42 + i * 75, 319, 13, "#ffffff");
        });
      });
      d.cctv((l, t) => {
        kameraKabin(k, warna, l, t - 26);
        isi("#0f2636", 0, t - 26, l, 26);
        bulat("#ff3a2c", 16, t - 13, 5);
        teks("REKAM", 28, t - 12, 12, "#cfe6f2", "left");
        for (let i = 0; i < 4; i++) bulat("#4fc3f7", l - 100 + i * 26, t - 13, 7);
      });
      d.tablet((l, t) => {
        isi("#a3acb1", 0, 0, l, t);
        isi("#1d4d78", 0, 0, l, 34);
        teks("Dinasan", 12, 18, 16, "#ffffff", "left");
        stasiun.slice(0, 9).forEach((s, i) => {
          const y = 52 + i * 25;
          bulat(i < 2 ? "#6f7a80" : "#0a4f8a", 16, y, 5);
          if (i) garis("#6f7a80", 2, [16, y - 19, 16, y - 6]);
          teks(s, 30, y + 1, 13, i === 2 ? "#04121c" : "#1d282e", "left", i === 2 ? 700 : 400, 112);
          teks(`08.${String(4 + i * 5).padStart(2, "0")}`, l - 10, y + 1, 12.5, "#1d282e", "right", 400);
        });
      });
      const krem = { muka: "#f3ead2", tinta: "#1d1b17", pusat: "#2a2723", bingkai: "#141618", warnaJarum: "#17191b" };
      d.volt((l) => meter(k, l, { ...krem, maks: 2, langkah: 0.5, halus: 0.1, satuan: "kV", nilai: 1.5, ukuran: 24 }));
      d.baterai((l) => meter(k, l, { ...krem, maks: 150, langkah: 50, halus: 10, satuan: "V", nilai: 110, ukuran: 24 }));
      d.tangki((l) =>
        meter(k, l, { ...krem, maks: 12, langkah: 3, halus: 1, satuan: "bar", judul: "TANGKI", nilai: 8.8, batas: [7.5, 9, "#4fa35e"], ukuran: 24 }),
      );
      d.silinder((l) =>
        meter(k, l, { ...krem, maks: 6, langkah: 2, halus: 0.5, satuan: "bar", judul: "SILINDER", nilai: 2.2, kedua: [2.6, "#c4262b"], ukuran: 24 }),
      );
      d.kunci((l, t) => {
        isi("#22262a", 0, 0, l, t, 8);
        isi("#8fb7c8", 14, 12, l - 28, 34, 3);
        teks("PENGUMUMAN", 24, 30, 15, "#10262f", "left");
        papanAngka(k, 14, 54, l - 28, t - 62, "#c9cfd2", "#1d2226");
      });
      d.radio((l, t) => {
        isi("#131518", 0, 0, l, t, 6);
        isi("#9fd36a", 52, 16, 108, 50, 3);
        teks("CH 12", 64, 33, 18, "#16210c", "left");
        teks("PUSAT KENDALI", 64, 54, 11, "#16210c", "left", 400);
        for (let i = 0; i < 6; i++) isi("#30363b", 54 + i * 18, 78, 14, 14, 3);
        bulat("#2b3035", 28, 42, 17);
        bulat("#2b3035", 28, 90, 13);
        for (let y = 0; y < 6; y++) for (let x = 0; x < 7; x++) bulat("#050607", 178 + x * 11, 24 + y * 13, 3.4);
      });
      d.pelat((l, t) => {
        isi("#2b3034", 0, 0, l, t);
        for (let y = 5; y < t; y += 9) for (let x = 5 + (y % 2) * 4; x < l; x += 9) bulat("rgba(255,255,255,0.045)", x, y, 2.6);
        const tulis = (s: string, x: number, y: number) => teks(s, x, y, 12, "#dfe3e4", "center", 400);
        tulis("MUNDUR", 52, 34);
        tulis("0", 92, 26);
        tulis("MAJU", 132, 34);
        isi("#0a0b0c", 216, 16, 30, 168, 8);
        ["T4", "T3", "T2", "T1", "0", "R1", "R3", "R5", "R7", "D"].forEach((s, i) => {
          garis("#dfe3e4", 1.6, [252, 26 + i * 16.5, 260, 26 + i * 16.5]);
          teks(s, 267, 27 + i * 16.5, 12, i === 9 ? "#ff5a4a" : "#dfe3e4", "left");
        });
      });
      d.label((l, t) => {
        ["DARURAT", "PINTU KIRI", "PINTU KANAN", "KLAKSON"].forEach((s, i) => {
          isi(i ? "#d7dbdc" : "#c4262b", 0, i * (t / 4) + 1, l, t / 4 - 2, 3);
          teks(s, l / 2, (i + 0.5) * (t / 4) + 1, 17, i ? "#23272b" : "#ffffff", "center", 700, l - 10);
        });
      });
    },
  };

export function lukisKabin(k: Alat, gaya: GayaMeja, isi: Isi, baru: boolean) {
  k.isi("#101214", 0, ATAS, 1024, 730);
  for (const [nama, letak] of Object.entries(LETAK_NYALA))
    k.di(geserKe(letak), (l) => {
      k.isi(NYALA[nama as keyof typeof NYALA], 0, 0, l, l);
      if (nama !== "padam") k.bulat("rgba(255,255,255,0.45)", l / 2, l / 2, l / 4);
    });
  const di = Object.fromEntries(
    Object.entries(LETAK[gaya]).map(([nama, letak]) => [nama, (lukis: (l: number, t: number) => void) => k.di(geserKe(letak), lukis)]),
  );
  (PELUKIS[gaya] as (k: Alat, d: typeof di, isi: Isi, baru: boolean) => void)(k, di, isi, baru);
}
