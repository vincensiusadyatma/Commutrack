import jabodetabek from "@/data/jadwal-jabodetabek.json";
import jateng from "@/data/jadwal.json";
import { RUTE, type Rute } from "@/data/rute";
import { jamDari, menitTrip, urutan, type Stasiun, type Trip } from "./posisi";

export type Arah = { layanan: string; tujuan: string; warna: string; kerja: string[]; libur: string[] };
export type HalamanStasiun = { kode: string; nama: string; alamat: string; wilayah: "jateng" | "jabodetabek"; layanan: string[]; arah: Arah[] };

type Sumber = { stasiun: Record<string, Stasiun[]>; trip: Trip[] };

const alamatDari = (nama: string) =>
  nama
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const moda = (r: Rute) => (r.sistem === "mrt" ? "mrt" : r.sistem === "jbdb" || r.sistem === "lrtj" ? "lrt" : "krl");

function susun(wilayah: HalamanStasiun["wilayah"], { stasiun, trip }: Sumber, rute: Rute[]) {
  const halaman = new Map<string, HalamanStasiun & { moda: string }>();
  for (const r of rute)
    for (const s of stasiun[r.id] ?? []) {
      const h = halaman.get(s.kode) ?? { kode: s.kode, nama: s.nama, alamat: "", wilayah, layanan: [], arah: [], moda: moda(r) };
      if (!h.layanan.includes(r.layanan)) h.layanan.push(r.layanan);
      halaman.set(s.kode, h);
    }

  const ruteDi = new Map(rute.map((r) => [r.id, r]));
  const menitDi = new Map<Arah, { kerja: number[]; libur: number[] }>();
  for (const t of trip) {
    const r = ruteDi.get(t.rute)!;
    const m = menitTrip(t);
    urutan(t, stasiun[t.rute])
      .slice(0, -1)
      .forEach((s, i) => {
        const h = halaman.get(s.kode)!;
        let a = h.arah.find((x) => x.layanan === r.layanan && x.tujuan === t.tujuan);
        if (!a) {
          h.arah.push((a = { layanan: r.layanan, tujuan: t.tujuan, warna: r.warna, kerja: [], libur: [] }));
          menitDi.set(a, { kerja: [], libur: [] });
        }
        const x = menitDi.get(a)!;
        if (t.hari !== "akhir-pekan") x.kerja.push(m[i]);
        if (t.hari !== "kerja") x.libur.push(m[i]);
      });
  }
  const tulis = (x: number[]) => x.sort((a, b) => a - b).map(jamDari);
  for (const [a, x] of menitDi) [a.kerja, a.libur] = [tulis(x.kerja), tulis(x.libur)];

  const semua = [...halaman.values()];
  return semua.map(({ moda, ...h }): HalamanStasiun => {
    const kembar = moda !== "krl" && semua.some((x) => x.nama === h.nama && x.kode !== h.kode);
    h.arah.sort((a, b) => a.layanan.localeCompare(b.layanan) || a.tujuan.localeCompare(b.tujuan));
    return { ...h, nama: kembar ? `${h.nama} ${moda.toUpperCase()}` : h.nama, alamat: alamatDari(kembar ? `${h.nama} ${moda}` : h.nama) };
  });
}

export const HALAMAN_STASIUN: HalamanStasiun[] = [
  ...susun("jateng", jateng as Sumber, RUTE),
  ...susun("jabodetabek", jabodetabek as unknown as Sumber, jabodetabek.rute as Rute[]),
].sort((a, b) => a.nama.localeCompare(b.nama));

export const halamanStasiun = (alamat: string) => HALAMAN_STASIUN.find((h) => h.alamat === alamat);
