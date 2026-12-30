import assert from "node:assert/strict";
import test from "node:test";
import type { Pose } from "@/lib/gerbong";
import { geoWilayah } from "@/lib/peta/geo";
import { keLokal } from "@/lib/peta/jalan";
import { poseKereta } from "@/lib/peta/kereta2d";
import { keretaAktif } from "@/lib/posisi";
import { bagianBelok, BELOK, SEPUR, tataDi } from "@/lib/sepur";
import { susunJateng, wib } from "./bantuan";

const d = susunJateng(wib("2027-01-08T12:00"));
const ASLI = { panjang: 1, lebar: 1 };
const jarak = (a: Pose, b: Pose) => Math.hypot((a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180), a.lat - b.lat) * 111_320;
const [PANJANG, LEBAR] = [10, 1.5];
const celah = (a: Pose, b: Pose) =>
  Math.max(
    ...[
      [a, b],
      [b, a],
    ].flatMap(([p, q]) => {
      const [x, y] = keLokal(p, q);
      const [c, s] = [Math.abs(Math.cos(q.arah - p.arah)), Math.abs(Math.sin(q.arah - p.arah))];
      return [Math.abs(x) - PANJANG * (1 + c) - LEBAR * s, Math.abs(y) - LEBAR * (1 + c) - PANJANG * s];
    }),
  );

test("tidak ada dua kereta yang bertabrakan sepanjang hari", () => {
  for (let menit = 0; menit < 1440; menit += 0.05) {
    const kereta = poseKereta(keretaAktif(d.TRIPS, d.stasiunRute, menit, d.relRute), ASLI, d, 240);
    for (let i = 0; i < kereta.length; i++)
      for (let k = i + 1; k < kereta.length; k++) {
        if (jarak(kereta[i].gerbong[0], kereta[k].gerbong[0]) > 400) continue;
        for (const a of kereta[i].gerbong)
          for (const b of kereta[k].gerbong) assert.ok(celah(a, b) > 0.5, `${kereta[i].k.no} dan ${kereta[k].k.no} menit ${menit.toFixed(2)}`);
      }
  }
});

test("kereta berjalan di sepur kanan dan berhenti di samping peron", () => {
  const { PERON } = geoWilayah(d);
  for (let menit = 300; menit < 1300; menit += 1.3)
    for (const { k, gerbong } of poseKereta(
      keretaAktif(d.TRIPS, d.stasiunRute, menit, d.relRute).filter((x) => x.berhenti),
      ASLI,
      d,
      240,
    )) {
      const g = gerbong[Math.floor(gerbong.length / 2)];
      const p = PERON.reduce((a, b) => (Math.hypot(...keLokal(b, g)) < Math.hypot(...keLokal(a, g)) ? b : a));
      const y = keLokal(p, g)[1];
      const kanan = -Math.sign(Math.cos(g.arah - p.arah));
      assert.equal(Math.sign(y), kanan, `${k.no} di ${p.nama}`);
      assert.ok(
        tataDi(p).peron.some(([a, b]) => Math.abs(a - y - 1.75) < 0.4 || Math.abs(y - b - 1.75) < 0.4),
        `${k.no} di ${p.nama}: ${y}`,
      );
    }
});

test("wesel menyambung sepur belok ke sepur raya tanpa patah", () => {
  assert.equal(bagianBelok(0), 1);
  assert.equal(bagianBelok(200), 0);
  const letak = Array.from({ length: 200 }, (_, x) => SEPUR + BELOK * bagianBelok(x));
  letak.slice(1).forEach((y, i) => assert.ok(Math.abs(y - letak[i]) < 0.12));
});
