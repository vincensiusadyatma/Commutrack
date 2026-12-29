import * as THREE from "three";
import type { KunciGaya } from "@/lib/gerbong";
import { ANISOTROPI } from "./rakit";

const L = 1024;
const LETAK = {
  rute: [0, 0, 510, 200],
  info: [514, 0, 510, 200],
  petaRute: [0, 204, 1024, 142],
  berjalan: [0, 350, 640, 64],
  prioritas: [644, 350, 380, 88],
  darurat: [0, 670, 108, 96],
  sandar: [112, 670, 128, 128],
  jari: [244, 670, 128, 128],
  pemadam: [376, 670, 128, 128],
  listrik: [508, 670, 128, 128],
  laju: [0, 806, 212, 212],
  tekanan: [216, 806, 212, 212],
  tims: [432, 806, 292, 212],
  kamera: [728, 806, 292, 212],
} satisfies Record<string, [number, number, number, number]>;
const POSTER = Array.from({ length: 6 }, (_, i): [number, number, number, number] => [(i % 3) * 342, 442 + Math.floor(i / 3) * 114, 338, 110]);
const keUv = ([x, y, l, t]: number[]) => [(x + 1) / L, 1 - (y + t - 1) / L, (x + l - 1) / L, 1 - (y + 1) / L];
export const UV = Object.fromEntries(Object.entries(LETAK).map(([k, v]) => [k, keUv(v)])) as Record<keyof typeof LETAK, number[]>;
export const UV_POSTER = POSTER.map(keUv);

const LIN: Record<KunciGaya, [string, string]> = {
  krl: ["#d5202d", "Yogyakarta,Lempuyangan,Maguwo,Brambanan,Klaten,Delanggu,Purwosari,Solo Balapan,Palur"],
  kfw: ["#e2801c", "Jakarta Kota,Kampung Bandan,Ancol,Tanjung Priok"],
  jr205: ["#c91f2e", "Jakarta Kota,Juanda,Gondangdia,Manggarai,Tebet,Pasar Minggu,Depok,Citayam,Bogor"],
  tm7000: ["#a5672a", "Duri,Grogol,Pesing,Taman Kota,Rawa Buaya,Kalideres,Poris,Batu Ceper,Tangerang"],
  cli125: ["#0a78bf", "Kampung Bandan,Pasar Senen,Jatinegara,Klender,Cakung,Bekasi,Tambun,Cibitung,Cikarang"],
  prameks: ["#d63a29", "Yogyakarta,Wates,Jenar,Kutoarjo"],
  yia: ["#2f8f3a", "Yogyakarta,Wates,Bandara YIA"],
  mrt: ["#1c59ad", "Lebak Bulus,Fatmawati,Blok A,Blok M,Senayan,Bendungan Hilir,Setiabudi,Dukuh Atas,Bundaran HI"],
  jbdb: ["#d21f2c", "Dukuh Atas,Setiabudi,Kuningan,Pancoran,Cikoko,Cawang,TMII,Ciracas,Harjamukti"],
  lrtj: ["#d7263d", "Pegangsaan Dua,Boulevard Utara,Boulevard Selatan,Pulomas,Equestrian,Velodrome"],
};

export const LAJU_PENUH = 120;
export const sudutJarum = (bagian: number) => Math.PI * (0.75 + 1.5 * Math.min(1, bagian));
export function teksturDalam(tipe: KunciGaya, laju: number | null = 0) {
  const c = document.createElement("canvas");
  c.width = c.height = L;
  const g = c.getContext("2d")!;
  const [warna, daftar] = LIN[tipe];
  const stasiun = daftar.split(",");
  const kini = Math.min(2, stasiun.length - 2);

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
  const teks = (s: string, x: number, y: number, ukuran: number, w: string, rata: CanvasTextAlign = "center", tebal = 700, maks = L) => {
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

  di(LETAK.rute, (l, t) => {
    isi("#f5f7f9", 0, 0, l, t);
    isi(warna, 0, 0, l, 52);
    teks("Stasiun berikutnya", 16, 27, 24, "#ffffff", "left", 400);
    teks("08.15", l - 16, 27, 26, "#ffffff", "right");
    teks(stasiun[kini], l / 2, 92, 46, "#14181c", "center", 700, l - 30);
    const x = (i: number) => 34 + ((l - 68) * i) / (stasiun.length - 1);
    garis("#c3c9ce", 9, [x(0), 146, x(stasiun.length - 1), 146]);
    garis(warna, 9, [x(kini - 1), 146, x(stasiun.length - 1), 146]);
    stasiun.forEach((s, i) => {
      bulat(i < kini ? "#c3c9ce" : warna, x(i), 146, 10);
      bulat(i === kini ? "#ffd23c" : "#ffffff", x(i), 146, 6);
      if (i === 0 || i === kini || i === stasiun.length - 1) teks(s, x(i), 178, 17, "#30363b", i === 0 ? "left" : i === kini ? "center" : "right", 700, 150);
    });
  });
  di(LETAK.info, (l, t) => {
    isi(turun("#0d2f5c", "#081a33", t), 0, 0, l, t);
    isi("#ffd23c", 26, 40, 116, 116, 14);
    garis("#10161c", 9, [84, 66, 84, 106]);
    bulat("#10161c", 84, 130, 7);
    teks("Jaga jarak aman", 166, 66, 34, "#ffffff", "left", 700, l - 180);
    teks("Mundur dari pintu saat", 166, 108, 24, "#c8d6e8", "left", 400, l - 180);
    teks("pintu akan ditutup", 166, 138, 24, "#c8d6e8", "left", 400, l - 180);
  });
  di(LETAK.petaRute, (l, t) => {
    isi("#f7f7f3", 0, 0, l, t);
    isi(warna, 0, 0, 14, t);
    const x = (i: number) => 60 + ((l - 160) * i) / (stasiun.length - 1);
    garis(warna, 11, [x(0), 104, x(stasiun.length - 1), 104]);
    stasiun.forEach((s, i) => {
      bulat("#ffffff", x(i), 104, 12);
      g.strokeStyle = "#23282c";
      g.lineWidth = 4;
      g.stroke();
      g.save();
      g.translate(x(i) - 4, 82);
      g.rotate(-0.42);
      teks(s, 0, 0, 21, "#23282c", "left");
      g.restore();
    });
  });
  di(LETAK.berjalan, (l, t) => {
    isi("#060607", 0, 0, l, t);
    teks(`Tujuan akhir ${stasiun.at(-1)}`, l / 2, t / 2 + 2, 40, "#ff8a1c", "center", 700, l - 24);
    g.fillStyle = "rgba(0,0,0,0.55)";
    for (let x = 0; x < l; x += 4) g.fillRect(x, 0, 1.3, t);
    for (let y = 0; y < t; y += 4) g.fillRect(0, y, l, 1.3);
  });
  const orang = (x: number, y: number, s: number, w: string) => {
    bulat(w, x, y - 17 * s, 6.5 * s);
    isi(w, x - 7 * s, y - 9 * s, 14 * s, 18 * s, 5 * s);
    isi(w, x - 6 * s, y + 4 * s, 5 * s, 18 * s, 2 * s);
    isi(w, x + 1 * s, y + 4 * s, 5 * s, 18 * s, 2 * s);
  };
  di(LETAK.prioritas, (l, t) => {
    isi("#1565c0", 0, 0, l, t, 8);
    for (let i = 0; i < 4; i++) {
      isi("#ffffff", 10 + i * 46, 22, 40, 46, 5);
      orang(30 + i * 46, 46, 0.86, "#1565c0");
      if (i === 1) bulat("#1565c0", 37, 46, 0);
    }
    bulat("#1565c0", 82, 48, 7);
    garis("#1565c0", 3, [112, 34, 110, 64]);
    bulat("#e05050", 178, 44, 4);
    teks("Kursi prioritas", 200, 32, 24, "#ffffff", "left", 700, 172);
    teks("Priority seat", 200, 60, 18, "#d5e4f7", "left", 400, 172);
  });
  di(LETAK.darurat, (l, t) => {
    isi("#c4262b", 0, 0, l, t, 6);
    teks("DARURAT", l / 2, 24, 19, "#ffffff", "center", 700, l - 10);
    garis("#ffffff", 6, [32, 60, 76, 60, 62, 48, 76, 60, 62, 72]);
  });
  const larangan = (l: number, t: number, w: string) => {
    g.strokeStyle = w;
    g.lineWidth = 9;
    g.beginPath();
    g.arc(l / 2, t / 2 - 10, 42, 0, 2 * Math.PI);
    g.stroke();
    garis(w, 9, [l / 2 - 29, t / 2 - 39, l / 2 + 29, t / 2 + 19]);
  };
  di(LETAK.sandar, (l, t) => {
    isi("#f6f7f7", 0, 0, l, t, 12);
    isi("#4a5056", l / 2 + 16, 22, 7, 66);
    orang(l / 2 + 2, 56, 1.15, "#4a5056");
    larangan(l, t, "#cf2229");
    teks("Jangan bersandar", l / 2, 112, 14, "#30363b", "center", 700, l - 8);
  });
  di(LETAK.jari, (l, t) => {
    isi("#ffd23c", 0, 0, l, t, 12);
    g.fillStyle = "#17191b";
    g.beginPath();
    g.moveTo(l / 2, 12);
    g.lineTo(l / 2 + 50, 92);
    g.lineTo(l / 2 - 50, 92);
    g.fill();
    isi("#ffd23c", l / 2 - 5, 38, 10, 30, 4);
    bulat("#ffd23c", l / 2, 79, 6);
    teks("Awas terjepit", l / 2, 112, 16, "#17191b", "center", 700, l - 8);
  });
  di(LETAK.pemadam, (l, t) => {
    isi("#c4262b", 0, 0, l, t, 8);
    isi("#ffffff", 50, 40, 28, 58, 9);
    isi("#ffffff", 58, 26, 12, 16, 3);
    garis("#ffffff", 6, [70, 30, 90, 34, 92, 58]);
    teks("APAR", l / 2, 114, 18, "#ffffff");
  });
  di(LETAK.listrik, (l, t) => {
    isi("#ffd23c", 0, 0, l, t, 8);
    g.fillStyle = "#17191b";
    g.beginPath();
    for (const [x, y] of [
      [72, 12],
      [36, 66],
      [60, 66],
      [48, 104],
      [92, 48],
      [66, 48],
    ])
      g.lineTo(x, y);
    g.fill();
    teks("Tegangan tinggi", l / 2, 116, 14, "#17191b", "center", 700, l - 8);
  });

  const lukisPoster: ((l: number, t: number) => void)[] = [
    (l, t) => {
      isi(turun("#f7b45a", "#e8683a", t), 0, 0, l, t);
      bulat("#ffe7b0", 250, 46, 26);
      g.fillStyle = "#5b2a2f";
      for (const [x, s] of [
        [196, 0.7],
        [236, 1],
        [280, 0.76],
      ]) {
        g.beginPath();
        for (const [u, v] of [
          [-26, 0],
          [-26, -14],
          [-20, -18],
          [-19, -34],
          [-12, -40],
          [-10, -56],
          [-4, -64],
          [0, -84],
          [4, -64],
          [10, -56],
          [12, -40],
          [19, -34],
          [20, -18],
          [26, -14],
          [26, 0],
        ])
          g.lineTo(x + u * s, 98 + v * s);
        g.fill();
      }
      isi("#3f1d24", 0, 96, l, 14);
      teks("Prambanan", 16, 38, 30, "#ffffff", "left", 700, 150);
      teks("naik kereta saja", 16, 66, 18, "#fff1dc", "left", 400, 150);
    },
    (l, t) => {
      isi("#0f5f8f", 0, 0, l, t);
      isi("#ffffff", 18, 30, 54, 50, 8);
      g.strokeStyle = "#ffffff";
      g.lineWidth = 6;
      g.beginPath();
      g.arc(45, 32, 15, Math.PI, 0);
      g.stroke();
      teks("Jaga barang bawaan", 92, 42, 27, "#ffffff", "left", 700, l - 104);
      teks("Peluk tas di depan saat kereta padat", 92, 74, 17, "#cfe6f4", "left", 400, l - 104);
    },
    (l, t) => {
      isi(turun("#bfe3f2", "#e9f6ef", t), 0, 0, l, t);
      g.fillStyle = "#4f8a5b";
      g.beginPath();
      g.moveTo(0, t);
      for (let x = 0; x <= l; x += 8) g.lineTo(x, 66 - 16 * Math.sin(x / 46) - 8 * Math.sin(x / 17));
      g.lineTo(l, t);
      g.fill();
      for (let i = 0; i < 9; i++) {
        bulat(i % 2 ? "#2f6b3f" : "#3b7c49", 186 + i * 18, 84 - 9 * Math.sin(i * 1.9), 15);
        isi("#4a3525", 184 + i * 18, 92, 4, 18);
      }
      teks("Kebun Raya Bogor", 14, 30, 27, "#1d4a2b", "left", 700, 260);
      teks("Turun di Stasiun Bogor", 14, 56, 17, "#2c5a3a", "left", 400, 260);
    },
    (l, t) => {
      isi("#f2f0ea", 0, 0, l, t);
      isi("#e2801c", 0, 0, 10, t);
      isi("#3a4046", 214, 18, 52, 78, 4);
      isi("#f2f0ea", 238, 18, 4, 78);
      orang(188, 60, 1.2, "#e2801c");
      orang(292, 60, 1.2, "#3a4046");
      garis("#e2801c", 5, [262, 88, 316, 88, 306, 80, 316, 88, 306, 96]);
      teks("Dahulukan", 24, 40, 28, "#23282c", "left", 700, 150);
      teks("yang turun", 24, 70, 28, "#23282c", "left", 700, 150);
    },
    (l, t) => {
      isi(turun("#5bc0de", "#f6e3b0", t), 0, 0, l, t);
      isi("#1f8fb5", 0, 48, l, 26);
      for (let k = 0; k < 3; k++)
        garis("rgba(255,255,255,0.8)", 3, Array.from({ length: 22 }, (_, i) => [i * 17, 54 + k * 9 + 2.4 * Math.sin(i * 1.4 + k)]).flat());
      isi("#f0d59a", 0, 78, l, 40);
      garis("#7a5a36", 6, [276, 96, 284, 60, 280, 34]);
      for (let i = 0; i < 6; i++) garis("#2f7a3d", 7, [280, 34, 280 + 34 * Math.cos(i * 1.05), 30 + 15 * Math.sin(i * 1.05) + 8]);
      teks("Akhir pekan ke pantai", 14, 26, 26, "#0d3f52", "left", 700, 240);
    },
    (l, t) => {
      isi("#23563c", 0, 0, l, t);
      for (const [x, s] of [
        [38, 0.95],
        [72, 1.15],
        [106, 0.8],
      ])
        orang(x, 60, s, "#dff0e4");
      teks("Beri tempat duduk", 142, 42, 25, "#ffffff", "left", 700, l - 152);
      teks("lansia, ibu hamil, dan difabel", 142, 72, 17, "#cfe5d7", "left", 400, l - 152);
    },
  ];
  POSTER.forEach((w, i) => di(w, lukisPoster[i]));

  const jarum = (l: number, judul: string, maks: number, nilai: number | null, satuan: string) => {
    isi("#0b0d0f", 0, 0, l, l);
    const [m, r] = [l / 2, l / 2 - 8];
    bulat("#1a1e22", m, m, r);
    bulat("#f3f2ea", m, m, r - 6);
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI * (0.75 + (1.5 * i) / 24);
      const besar = i % 4 === 0;
      const [k, s] = [Math.cos(a), Math.sin(a)];
      garis("#15181b", besar ? 4 : 2, [m + k * (r - 14), m + s * (r - 14), m + k * (r - (besar ? 32 : 24)), m + s * (r - (besar ? 32 : 24))]);
      if (besar) teks(String((maks * i) / 24), m + k * (r - 48), m + s * (r - 48), 18, "#15181b");
    }
    if (nilai !== null) {
      const a = sudutJarum(nilai / maks);
      garis("#c4262b", 6, [m - Math.cos(a) * 18, m - Math.sin(a) * 18, m + Math.cos(a) * (r - 30), m + Math.sin(a) * (r - 30)]);
    }
    bulat("#15181b", m, m, 10);
    teks(judul, m, m + 40, 15, "#15181b");
    teks(satuan, m, m + 62, 14, "#4a5056", "center", 400);
  };
  di(LETAK.laju, (l) => jarum(l, "KECEPATAN", LAJU_PENUH, laju, "km/jam"));
  di(LETAK.tekanan, (l) => jarum(l, "PIPA REM", 12, 5, "bar"));
  di(LETAK.tims, (l, t) => {
    isi("#06131c", 0, 0, l, t);
    isi("#0d3a52", 0, 0, l, 30);
    teks("TIMS", 10, 16, 17, "#dff3ff", "left");
    teks("08:15:20", l - 10, 16, 17, "#dff3ff", "right");
    for (let i = 0; i < 8; i++) {
      isi(i ? "#1c7f5a" : "#2aa9d8", 10 + i * 34, 44, 30, 24, 3);
      teks(String(i + 1), 25 + i * 34, 57, 15, "#ffffff");
      isi("#19405a", 10 + i * 34, 74, 30, 60, 2);
      isi("#3fd08a", 13 + i * 34, 131 - (22 + ((i * 13) % 26)), 24, 22 + ((i * 13) % 26));
    }
    for (const [i, s] of ["Pintu tertutup", "Rem parkir aktif", "AC 24 °C"].entries()) {
      bulat(i === 1 ? "#ffb52e" : "#3fd08a", 18, 152 + i * 21, 5);
      teks(s, 32, 153 + i * 21, 16, "#cfe6f2", "left", 400);
    }
  });
  di(LETAK.kamera, (l, t) => {
    for (let k = 0; k < 4; k++) {
      const [x, y] = [(k % 2) * (l / 2), Math.floor(k / 2) * (t / 2)];
      isi(turun("#5c6b73", "#2c3438", t / 2), x + 2, y + 2, l / 2 - 4, t / 2 - 4);
      g.fillStyle = "#77756e";
      g.beginPath();
      for (const [u, v] of [
        [2, 104],
        [2, 60],
        [66, 36],
        [110, 104],
      ])
        g.lineTo(x + u, y + v);
      g.fill();
      garis("#e2b01e", 4, [x + 98, y + 102, x + 64, y + 38]);
      g.fillStyle = "#8b9298";
      g.beginPath();
      for (const [u, v] of [
        [116, 104],
        [70, 36],
        [82, 12],
        [143, 2],
        [143, 104],
      ])
        g.lineTo(x + u, y + v);
      g.fill();
      garis(warna, 5, [x + 74, y + 30, x + 142, y + 62]);
      teks(`P${k + 1}`, x + 18, y + 16, 14, "#ffffff");
    }
  });

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISOTROPI;
  return t;
}
