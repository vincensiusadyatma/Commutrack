import assert from "node:assert/strict";
import test from "node:test";
import { gerak, jamDari, keberangkatan, keretaAktif, menitTrip, posisi } from "@/lib/posisi";
import { kode, menit, susunJabodetabek, wib } from "./bantuan";

const jumat = susunJabodetabek(wib("2027-01-08T12:00"));

test("jamDari menerima menit di luar satu hari", () => {
  assert.equal(jamDari(0), "00:00");
  assert.equal(jamDari(1450), "00:10");
  assert.equal(jamDari(-30), "23:30");
});

test("gerak mulai dari 0, berakhir di 1, dan tidak pernah mundur", () => {
  assert.equal(gerak(0), 0);
  assert.ok(Math.abs(gerak(1) - 1) < 1e-9);
  for (let t = 0.01; t <= 1; t += 0.01) assert.ok(gerak(t) >= gerak(t - 0.01));
});

test("kereta berhenti di stasiun asal, berjalan, lalu selesai", () => {
  const t = jumat.TRIPS.find((x) => menitTrip(x).at(-1)! < 1440 && menitTrip(x)[1] - menitTrip(x)[0] >= 3)!;
  const s = jumat.stasiunRute(t.rute);
  const m = menitTrip(t);
  assert.equal(posisi(t, s, m[0] - 0.5)?.berhenti, true);
  assert.equal(posisi(t, s, m[0] + 1)?.berhenti, false);
  assert.equal(posisi(t, s, m.at(-1)! + 0.5)?.akhir, true);
  assert.ok(posisi(t, s, m.at(-1)! + 0.5)!.pintu > 0.9);
  assert.equal(posisi(t, s, m.at(-1)! + 1.3), null);
  assert.equal(posisi(t, s, m[0] - 5), null);
});

test("jumlah kereta aktif masuk akal pada jam sibuk dan dini hari", () => {
  assert.ok(keretaAktif(jumat.TRIPS, jumat.stasiunRute, menit("07:56")).length > 80);
  assert.equal(keretaAktif(jumat.TRIPS, jumat.stasiunRute, menit("02:30")).length, 0);
});

test("papan Jumat malam memakai jadwal Sabtu untuk kereta besok", () => {
  const blokM = kode(jumat, "Blok M", "MRT");
  const papan = keberangkatan(jumat.JADWAL, jumat.stasiunRute, blokM, menit("23:50"), 40);
  const besok = papan.filter((b) => b.lagi > 120);
  assert.ok(besok.length > 0);
  assert.ok(besok.every((b) => b.trip.hari === "akhir-pekan"));
});

test("papan terurut dan tiap kereta tampil sekali", () => {
  for (const now of [0, 15, 600, 1430]) {
    const papan = keberangkatan(jumat.JADWAL, jumat.stasiunRute, kode(jumat, "Manggarai", "Commuter"), now, Infinity);
    assert.equal(new Set(papan.map((b) => b.trip.no)).size, papan.length);
    papan.forEach((b, i) => {
      assert.ok(b.lagi >= 0 && b.lagi < 1440 && (!i || b.lagi >= papan[i - 1].lagi));
      assert.equal(jamDari(now + b.lagi), b.jam);
    });
  }
});

test("KRL berangkat 10 detik sesudah jadwal, MRT tepat jadwal", () => {
  const detik = 1 / 60;
  for (const [layanan, telat] of [
    ["Commuter Line Bogor", 10],
    ["MRT Lin Utara-Selatan", 0],
  ] as const) {
    const t = jumat.TRIPS.find((x) => jumat.RUTE.find((r) => r.id === x.rute)!.layanan === layanan)!;
    const s = jumat.stasiunRute(t.rute);
    const berangkat = menitTrip(t)[0] + telat * detik;
    assert.equal(posisi(t, s, berangkat - detik)?.berhenti, true, layanan);
    assert.equal(posisi(t, s, berangkat + detik)?.berhenti, false, layanan);
  }
});

test("papan malam menandai kereta besok", () => {
  const papan = keberangkatan(jumat.JADWAL, jumat.stasiunRute, kode(jumat, "Bogor"), menit("23:50"), 20);
  for (const b of papan) assert.equal(b.besok, menit("23:50") + b.lagi >= 1440 && menitTrip(b.trip)[0] < 1440 && b.lagi > 180, b.jam);
  assert.ok(papan.some((b) => b.besok));
});
