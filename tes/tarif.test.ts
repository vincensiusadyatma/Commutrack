import assert from "node:assert/strict";
import test from "node:test";
import { tarifJarak, tarifMrt, tulisTarif } from "@/lib/tarif";
import { kode, susunJabodetabek, wib } from "./bantuan";

test("KRL: Rp3.000 untuk 25 km pertama, lalu Rp1.000 tiap 10 km", () => {
  assert.deepEqual(tarifJarak("krl", 0), [3000, 3000]);
  assert.deepEqual(tarifJarak("krl", 25), [3000, 3000]);
  assert.deepEqual(tarifJarak("krl", 25.1), [4000, 4000]);
  assert.deepEqual(tarifJarak("krl", 45), [5000, 5000]);
});

test("LRT berhenti di tarif tertinggi", () => {
  assert.deepEqual(tarifJarak("jbdb", 100), [10000, 20000]);
  assert.deepEqual(tarifJarak("jbdb", 1), [5000, 5000]);
  assert.deepEqual(tarifJarak("lrtj", 5), [5000, 5000]);
});

test("MRT memakai tabel tarif antarstasiun", () => {
  const d = susunJabodetabek(wib("2027-01-12T12:00"));
  const mrt = [...new Set(d.JALUR.filter((j) => j.rute.sistem === "mrt").flatMap((j) => j.stasiun.map((s) => s.kode)))];
  assert.equal(mrt.length, 13);
  for (const a of mrt) for (const b of mrt) if (a !== b) assert.ok(tarifMrt(a, b), `${a} ${b}`);
  const [lebakBulus, blokM, bundaran] = ["Lebak Bulus", "Blok M", "Bundaran HI"].map((x) => kode(d, x, "MRT"));
  assert.deepEqual(tarifMrt(lebakBulus, bundaran), [14000, 14000]);
  assert.deepEqual(tarifMrt(bundaran, blokM), [8000, 8000]);
  assert.equal(tarifMrt(blokM, "BOO"), null);
});

test("penulisan tarif", () => {
  assert.equal(tulisTarif([8000, 8000]), "Rp8.000");
  assert.equal(tulisTarif([10000, 20000]), "Rp10.000–Rp20.000");
});
