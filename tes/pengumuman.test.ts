import assert from "node:assert/strict";
import test from "node:test";
import { buatPengumum, type KeadaanKereta, type KeadaanPeron } from "@/lib/pengumuman";
import { geoWilayah } from "@/lib/peta/geo";
import { jalurKereta } from "@/lib/peta/jalan";
import type { Aktif } from "@/lib/posisi";
import { susunJateng, wib } from "./bantuan";

const k = (x: Partial<Aktif>): Aktif => ({
  no: "KRL 1",
  rute: "palur",
  tujuan: "Palur",
  lat: 0,
  lng: 0,
  berhenti: false,
  berikutnya: "Klaten",
  ke: 5,
  tiba: "09:00",
  maju: 0.1,
  kmj: 60,
  sisaM: 5000,
  berangkat: 0,
  pintu: 0,
  ...x,
});
const umum = { layanan: "Commuter Line Yogyakarta", tujuan: "Palur", jalur: 3 };
const peron = (x: Partial<KeadaanPeron>): KeadaanPeron => ({ stasiun: { kode: "KT", nama: "Klaten" }, berikut: null, dekat: [], ...x });
const kereta = (x: Partial<Aktif>, lain: Partial<KeadaanKereta> = {}): KeadaanKereta => ({ ...umum, k: k(x), menit: 6.2, akhir: false, ...lain });

test("menit kedatangan disebut sekali di awal, lalu di menit 5 dan 3, lalu saat hampir tiba", () => {
  const p = buatPengumum();
  const teks: string[] = [];
  for (let lagi = 9; lagi > 1; lagi -= 0.1) {
    const x = p.diPeron(peron({ berikut: { ...umum, no: "KRL 1", lagi } }));
    if (x) teks.push(x.teks);
  }
  assert.equal(teks.length, 4);
  assert.match(teks[0], /di jalur 3 dalam waktu 8 menit/);
  assert.match(teks[1], /5 menit/);
  assert.match(teks[2], /3 menit/);
  assert.match(teks[3], /Sesaat lagi di jalur 3/);
});

test("tiba dan berangkat diumumkan masing-masing sekali", () => {
  const p = buatPengumum();
  const dekat = (x: Partial<Aktif>) => peron({ dekat: [{ ...umum, k: k({ berhenti: true, ...x }), jarak: 4, singgah: true }] });
  assert.match(p.diPeron(dekat({ pintu: 0.5, berangkat: 0.8 }))!.teks, /telah tiba di jalur 3, Stasiun Klaten/);
  assert.equal(p.diPeron(dekat({ pintu: 1, berangkat: 0.6 })), null);
  assert.match(p.diPeron(dekat({ pintu: 1, berangkat: 0.2 }))!.teks, /segera diberangkatkan/);
  assert.equal(p.diPeron(dekat({ pintu: 0.5, berangkat: 0.1 })), null);
});

test("kereta yang tidak singgah diumumkan melintas langsung", () => {
  const p = buatPengumum();
  const x = p.diPeron(peron({ dekat: [{ ...umum, layanan: "Commuter Line YIA", k: k({ no: "YIA 1" }), jarak: 200, singgah: false }] }));
  assert.match(x!.teks, /melintas langsung/);
});

test("urutan pengumuman di dalam kereta", () => {
  const p = buatPengumum();
  assert.match(p.diKereta(kereta({ maju: 0.1 }))!.teks, /Selamat datang.*Stasiun berikutnya, Klaten, sekitar 6 menit lagi/);
  assert.equal(p.diKereta(kereta({ maju: 0.3 })), null);
  assert.match(p.diKereta(kereta({ maju: 0.9, sisaM: 800 }))!.teks, /akan tiba di Stasiun Klaten.*Pintu sebelah kanan/);
  assert.match(p.diKereta(kereta({ berhenti: true, pintu: 1, berangkat: 0.2 }))!.teks, /pintu akan segera ditutup/);
  assert.match(p.diKereta(kereta({ ke: 6, maju: 0.1, berikutnya: "Ceper" }))!.teks, /^Stasiun berikutnya, Ceper/);
  assert.match(p.diKereta(kereta({ ke: 12, maju: 0.9, sisaM: 500, berikutnya: "Palur" }, { akhir: true }))!.teks, /stasiun akhir, Palur/);
});

test("nomor jalur mengikuti arah kereta dan sepur belok", () => {
  const d = susunJateng(wib("2027-01-08T12:00"));
  const { PERON } = geoWilayah(d);
  const jalur = (rute: string, i: number, arah: 1 | -1) => {
    const s = d.stasiunRute(rute);
    return jalurKereta(
      PERON.find((p) => p.nama === s[i].nama)!,
      rute,
      s[i - arah],
      s[i + arah],
    );
  };
  assert.deepEqual([jalur("palur", 1, 1), jalur("palur", 1, -1)].sort(), [2, 3]);
  assert.deepEqual([jalur("kutoarjo", 1, 1), jalur("kutoarjo", 1, -1)].sort(), [1, 4]);
  assert.deepEqual([jalur("palur", 2, 1), jalur("palur", 2, -1)].sort(), [1, 2]);
});
