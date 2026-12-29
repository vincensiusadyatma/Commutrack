import { readFileSync } from "node:fs";
import { LIBUR } from "../src/lib/hari.ts";

const baca = (nama) => JSON.parse(readFileSync(new URL(`../src/data/${nama}.json`, import.meta.url), "utf8"));
const meter = (a, b) => Math.hypot((a[0] - b[0]) * Math.cos((a[1] * Math.PI) / 180), a[1] - b[1]) * 111_320;
const menit = (j) => {
  const [h, m] = j.split(":").map(Number);
  return h * 60 + m;
};

const masalah = [];
for (const [namaJadwal, namaRel] of [
  ["jadwal", "rel"],
  ["jadwal-jabodetabek", "rel-jabodetabek"],
]) {
  const jadwal = baca(namaJadwal);
  const rel = baca(namaRel);
  const lapor = (teks) => masalah.push(`${namaJadwal}: ${teks}`);
  const nomor = new Set();

  for (const [id, stasiun] of Object.entries(jadwal.stasiun)) {
    const segmen = rel[id];
    if (!segmen || segmen.length !== stasiun.length - 1) {
      lapor(`rel ${id} harus ${stasiun.length - 1} segmen, ada ${segmen?.length ?? 0}`);
      continue;
    }
    segmen.forEach((g, i) => {
      const jauh = Math.max(meter(g[0], [stasiun[i].lng, stasiun[i].lat]), meter(g.at(-1), [stasiun[i + 1].lng, stasiun[i + 1].lat]));
      if (jauh > 400) lapor(`rel ${id} ${stasiun[i].nama}–${stasiun[i + 1].nama} meleset ${Math.round(jauh)} m`);
    });
  }

  for (const t of jadwal.trip) {
    const stasiun = jadwal.stasiun[t.rute];
    if (!stasiun) {
      lapor(`${t.no}: rute ${t.rute} tidak ada`);
      continue;
    }
    if (nomor.has(`${t.no}|${t.hari ?? ""}`)) lapor(`${t.no}: nomor dobel`);
    nomor.add(`${t.no}|${t.hari ?? ""}`);
    if (t.jam.length !== stasiun.length) lapor(`${t.no}: ${t.jam.length} jam untuk ${stasiun.length} stasiun`);
    if (t.tujuan !== stasiun[0].nama && t.tujuan !== stasiun.at(-1).nama) lapor(`${t.no}: tujuan ${t.tujuan} bukan ujung rute`);
    const urut = t.tujuan === stasiun[0].nama ? [...stasiun].reverse() : stasiun;
    let lalu = null;
    for (let i = 0; i < Math.min(t.jam.length, urut.length); i++) {
      let kini = menit(t.jam[i]);
      if (lalu !== null) {
        while (kini < lalu) kini += 1440;
        const jarak = meter([urut[i - 1].lng, urut[i - 1].lat], [urut[i].lng, urut[i].lat]);
        const lama = kini - lalu;
        const ruas = `${urut[i - 1].nama}–${urut[i].nama}`;
        if (lama === 0 && jarak > 500) lapor(`${t.no}: ${ruas} 0 menit`);
        else if (lama > 90) lapor(`${t.no}: ${ruas} ${lama} menit (jam mundur?)`);
        else if (lama > 0 && jarak / 1000 / (lama / 60) > 110) lapor(`${t.no}: ${ruas} terlalu cepat`);
      }
      lalu = kini;
    }
  }
}

const kini = new Date();
const [tahun, bulan] = [kini.getFullYear(), kini.getMonth() + 1];
const adaLibur = (t) => [...LIBUR].some((x) => x.startsWith(`${t}-`));
if (!adaLibur(tahun)) masalah.push(`libur nasional ${tahun} belum diisi di src/lib/hari.ts`);
if (bulan >= 10 && !adaLibur(tahun + 1)) {
  const pesan = `libur nasional ${tahun + 1} belum diisi di src/lib/hari.ts`;
  if (bulan === 12) masalah.push(pesan);
  else console.warn(`Peringatan: ${pesan}`);
}

if (masalah.length) {
  console.error(masalah.join("\n"));
  process.exit(1);
}
console.log("Data jadwal dan rel konsisten.");
