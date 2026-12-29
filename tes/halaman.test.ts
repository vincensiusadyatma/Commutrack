import assert from "node:assert/strict";
import test from "node:test";
import { HALAMAN_STASIUN, halamanStasiun } from "@/lib/halamanStasiun";

test("alamat halaman stasiun unik dan aman untuk URL", () => {
  assert.equal(new Set(HALAMAN_STASIUN.map((h) => h.alamat)).size, HALAMAN_STASIUN.length);
  for (const h of HALAMAN_STASIUN) assert.match(h.alamat, /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test("nama yang sama di moda berbeda dipisahkan", () => {
  assert.equal(halamanStasiun("manggarai")?.kode, "MRI");
  assert.equal(halamanStasiun("manggarai-lrt")?.nama, "Manggarai LRT");
  assert.equal(halamanStasiun("dukuh-atas-mrt")?.layanan[0], "MRT Lin Utara-Selatan");
});

test("setiap stasiun punya jadwal keberangkatan", () => {
  for (const h of HALAMAN_STASIUN)
    assert.ok(
      h.arah.some((a) => a.kerja.length && a.libur.length),
      h.nama,
    );
});

test("jadwal MRT berbeda di akhir pekan", () => {
  const a = halamanStasiun("blok-m")!.arah.find((x) => x.tujuan === "Bundaran HI")!;
  assert.ok(a.kerja.length > a.libur.length);
});
