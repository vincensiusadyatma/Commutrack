import assert from "node:assert/strict";
import test from "node:test";
import type { Data } from "@/lib/data";
import { cariPerjalanan, jumlahNaik, type Perjalanan, type Pilihan } from "@/lib/perjalanan";
import { urutan, type Jadwal } from "@/lib/posisi";
import { kode, menit, susunJabodetabek, susunJateng, wib } from "./bantuan";

const selasa = susunJabodetabek(wib("2027-01-12T12:00"));
const jogja = susunJateng(wib("2027-01-12T12:00"));

const cari = (d: Data, asal: string, tujuan: string, jam: string, pilihan?: Pilihan, jadwal: Jadwal = d.JADWAL) =>
  cariPerjalanan(jadwal, d.stasiunRute, d.pindah, asal, tujuan, menit(jam), pilihan);

function periksa(d: Data, p: Perjalanan, asal: string, tujuan: string) {
  assert.equal(p.langkah[0].dari, asal);
  assert.equal(p.langkah.at(-1)!.ke, tujuan);
  let saat = p.pergi;
  let turun = false;
  p.langkah.forEach((l, i) => {
    if (i) assert.equal(l.dari, p.langkah[i - 1].ke);
    if (l.jenis === "jalan") {
      saat += l.menit;
      return;
    }
    assert.ok(l.pergi >= saat + (turun ? 3 : 0), "waktu ganti kereta kurang");
    assert.ok(l.tiba >= l.pergi && l.henti > 0);
    const s = urutan(l.trip, d.stasiunRute(l.trip.rute)).map((x) => x.kode);
    assert.equal(s.indexOf(l.ke) - s.indexOf(l.dari), l.henti);
    saat = l.tiba;
    turun = true;
  });
  assert.equal(saat, p.tiba);
}

const bogor = kode(selasa, "Bogor");
const bundaran = kode(selasa, "Bundaran HI");
const bekasi = kode(selasa, "Bekasi", "Commuter");
const blokM = kode(selasa, "Blok M", "MRT");
const PASANGAN = [
  [bogor, bundaran],
  [bekasi, blokM],
  [kode(selasa, "Tangerang"), kode(selasa, "Rangkasbitung")],
  [kode(selasa, "Jakarta Kota"), kode(selasa, "Dukuh Atas", "LRT")],
];

test("berangkat setelah jam yang diminta", () => {
  for (const [a, b] of PASANGAN)
    for (const jam of ["00:05", "05:00", "08:00", "17:30", "23:40"]) {
      const hasil = cari(selasa, a, b, jam);
      assert.equal(hasil.length, 3);
      hasil.forEach((p, i) => {
        periksa(selasa, p, a, b);
        assert.ok(p.pergi >= menit(jam));
        if (i) assert.ok(p.pergi > hasil[i - 1].pergi && p.tiba > hasil[i - 1].tiba);
      });
    }
});

test("tiba sebelum jam yang diminta", () => {
  for (const [a, b] of PASANGAN)
    for (const jam of ["08:00", "12:00", "21:00"]) {
      const hasil = cari(selasa, a, b, jam, { tiba: true });
      assert.equal(hasil.length, 3);
      hasil.forEach((p, i) => {
        periksa(selasa, p, a, b);
        assert.ok(p.tiba <= menit(jam));
        if (i) assert.ok(p.pergi < hasil[i - 1].pergi);
      });
    }
});

test("tiba sebelum tidak kalah dari pencarian maju", () => {
  for (const [a, b] of PASANGAN) {
    const [maju] = cari(selasa, a, b, "09:00");
    const [mundur] = cariPerjalanan(selasa.JADWAL, selasa.stasiunRute, selasa.pindah, a, b, maju.tiba, { tiba: true });
    assert.ok(mundur.pergi >= maju.pergi && mundur.tiba <= maju.tiba);
  }
});

test("tiba dini hari tidak menawarkan kereta kemarin yang terlalu awal", () => {
  assert.deepEqual(cari(selasa, bogor, bundaran, "04:00", { tiba: true }), []);
});

test("paling sedikit ganti tidak menambah ganti dan tidak terlambat lebih dari sejam", () => {
  for (const [a, b] of PASANGAN)
    for (const jam of ["06:00", "10:00", "18:00"]) {
      const [cepat] = cari(selasa, a, b, jam);
      const sedikit = cari(selasa, a, b, jam, { sedikit: true });
      sedikit.forEach((p) => periksa(selasa, p, a, b));
      assert.ok(jumlahNaik(sedikit[0]) <= jumlahNaik(cepat));
      assert.ok(sedikit[0].tiba >= cepat.tiba && sedikit[0].tiba <= cepat.tiba + 60);
    }
});

test("Jumat malam menyambung ke jadwal Sabtu", () => {
  const jumat = susunJabodetabek(wib("2027-01-08T12:00"));
  const lebakBulus = kode(jumat, "Lebak Bulus");
  const hasil = cari(jumat, lebakBulus, bundaran, "23:58").filter((p) => p.pergi > 1440 + 180);
  assert.ok(hasil.length > 0);
  for (const p of hasil) for (const l of p.langkah) if (l.jenis === "naik") assert.deepEqual([l.trip.hari, l.hari], ["akhir-pekan", 1]);
});

test("asal sama dengan tujuan tidak menghasilkan rute", () => {
  assert.deepEqual(cari(selasa, bogor, bogor, "08:00"), []);
});

test("Yogyakarta ke Palur langsung", () => {
  const [p] = cari(jogja, kode(jogja, "Yogyakarta"), kode(jogja, "Palur"), "08:00");
  periksa(jogja, p, kode(jogja, "Yogyakarta"), kode(jogja, "Palur"));
  assert.equal(jumlahNaik(p), 1);
  assert.deepEqual(jogja.tarifPerjalanan(p.langkah), [8000, 8000]);
});

test("Bandara YIA ke Solo Balapan dengan ganti kereta", () => {
  const [asal, tujuan] = [kode(jogja, "Bandara YIA"), kode(jogja, "Solo Balapan")];
  const [p] = cari(jogja, asal, tujuan, "09:00");
  periksa(jogja, p, asal, tujuan);
  assert.equal(p.langkah[0].jenis === "naik" && p.langkah[0].trip.no, "YIA-X 16");
});
