import assert from "node:assert/strict";
import test from "node:test";
import { awalHari, hariLayanan, tanggalWib } from "@/lib/hari";
import { wib } from "./bantuan";

test("tanggal mengikuti WIB, bukan UTC", () => {
  assert.equal(tanggalWib(new Date("2027-01-01T17:30:00Z")), "2027-01-02");
  assert.equal(awalHari(wib("2027-01-02T13:45")), wib("2027-01-02T00:00").getTime());
});

test("Jumat biasa: besoknya akhir pekan", () => {
  assert.deepEqual(hariLayanan(wib("2027-01-08T23:30")), { kemarin: false, kini: false, besok: true, lintas: false });
});

test("Senin dini hari: kereta lintas malam masih jadwal Minggu", () => {
  assert.deepEqual(hariLayanan(wib("2027-01-11T00:20")), { kemarin: true, kini: false, besok: false, lintas: true });
  assert.equal(hariLayanan(wib("2027-01-11T03:00")).lintas, false);
});

test("libur nasional di hari kerja memakai jadwal akhir pekan", () => {
  assert.equal(hariLayanan(wib("2027-05-06T09:00")).kini, true);
  assert.equal(hariLayanan(wib("2027-05-07T09:00")).kini, false);
});
