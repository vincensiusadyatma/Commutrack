import assert from "node:assert/strict";
import test from "node:test";
import { denahGerbong } from "@/lib/model3d/denah";
import { instrumenMasinis, kabinMasinis, mataMasinis } from "@/lib/model3d/kabin";
import { PROFIL } from "@/lib/model3d/profil";
import type { KunciGaya } from "@/lib/gerbong";
import { geoWilayah } from "@/lib/peta/geo";
import {
  type Dunia,
  gantiDuduk,
  gantiSudut,
  kameraJalan,
  kameraMasinis,
  keDunia,
  keLokal,
  type KeretaDekat,
  lantai,
  majukan,
  mulaiNaik,
  mulaiTurun,
  pejalanDi,
  type Pejalan,
} from "@/lib/peta/jalan";
import { poseKereta } from "@/lib/peta/kereta2d";
import { menitTrip, posisi, urutan } from "@/lib/posisi";
import { susunJateng, wib } from "./bantuan";

const d = susunJateng(wib("2027-01-08T12:00"));
const { PERON } = geoWilayah(d);
const trip = d.TRIPS.find((t) => t.rute === "palur" && menitTrip(t).at(-1)! < 1440)!;
const rute = urutan(trip, d.stasiunRute(trip.rute));
const peronDi = (i: number) => PERON.find((p) => p.nama === rute[i].nama)!;
const saatHenti = (i: number) => menitTrip(trip)[i] - 0.2 + (trip.telat ?? 0);
const keretaPada = (menit: number): KeretaDekat[] => {
  const k = posisi(trip, d.stasiunRute(trip.rute), menit, d.relRute(trip.rute))!;
  return poseKereta([k], { panjang: 1, lebar: 1 }, d, 300);
};
const dunia = (kereta: KeretaDekat[] = [], penumpang: Dunia["penumpang"] = () => []): Dunia => ({
  peron: PERON,
  kereta,
  denah: (p) => denahGerbong(p.gaya, p.jenis),
  penumpang,
  warga: () => [],
});
const jalankan = (j: Pejalan, w: Dunia, detik: number, sampai: () => boolean = () => false) => {
  for (let i = 0; i < detik * 60 && !sampai(); i++) {
    majukan(j, 1 / 60, w);
    kameraJalan(j, 1 / 60, w);
  }
};
const letakkan = (j: Pejalan, r: Parameters<typeof keDunia>[0], x: number, y: number, arah = 0) => {
  [j.lng, j.lat] = keDunia(r, x, y);
  j.hadap = j.pandang = r.arah + arah;
};
const diDepanPintu = (jarak: number, samping = 0) => {
  const kereta = keretaPada(saatHenti(1));
  const g = kereta[0].gerbong[1];
  const { hw, pintu } = denahGerbong(g.gaya, g.jenis);
  const j = pejalanDi(PERON, rute[1], rute[2]);
  letakkan(j, g, pintu[1] + samping, -(hw + jarak), Math.PI / 2);
  return { j, w: dunia(kereta), denah: denahGerbong(g.gaya, g.jenis) };
};
const penumpangNaik = () => {
  const { j, w, denah } = diDepanPintu(1.5);
  mulaiNaik(j, w);
  jalankan(j, w, 8, () => Boolean(j.naik) && !j.tuju);
  assert.ok(j.naik && j.gerbong);
  return { j, w, denah };
};

test("koordinat lokal dan dunia saling membalik", () => {
  const [lng, lat] = keDunia(PERON[0], 12, -4);
  const [x, y] = keLokal(PERON[0], { lng, lat });
  assert.ok(Math.abs(x - 12) < 1e-3 && Math.abs(y + 4) < 1e-3);
});

test("tinggi lantai mengikuti peron, landaian, dan ruang tunggu", () => {
  const p = { ...PERON[0], besar: true, modern: false, jawa: undefined };
  assert.equal(lantai(p, 0, 4), 0.9);
  assert.equal(lantai(p, 90, 4), 0);
  assert.ok(lantai(p, 82, 4) > 0.3 && lantai(p, 82, 4) < 0.6);
  assert.equal(lantai(p, 0, -10), 0.6);
  assert.equal(lantai({ ...p, modern: true }, 0, -10), 0);
  const jawa = PERON.find((x) => x.jawa?.sepur === 4)!;
  for (const y of [-12, -5.7, 5.7]) assert.equal(lantai(jawa, 0, y), 0.9);
  for (const y of [-9.2, 0, 9.2]) assert.equal(lantai(jawa, 0, y), 0);
});

test("pejalan berhenti di tepi peron dan di pagar", () => {
  const p = PERON.find((x) => x.jawa?.sepur === 2)!;
  const j = pejalanDi(PERON, p);
  letakkan(j, p, 18, -4.8, Math.PI / 2);
  j.maju = 1;
  jalankan(j, dunia(), 3);
  assert.ok(Math.abs(keLokal(p, j)[1] + 4.15) < 0.01);
  letakkan(j, p, 20, 4.8, Math.PI / 2);
  jalankan(j, dunia(), 4);
  assert.ok(Math.abs(keLokal(p, j)[1] - 7.06) < 0.01);
});

test("lari lebih cepat daripada jalan", () => {
  const tempuh = (lari: boolean) => {
    const j = pejalanDi(PERON, PERON[0]);
    letakkan(j, PERON[0], -30, 4.8);
    Object.assign(j, { maju: 1, lari });
    jalankan(j, dunia(), 5);
    return keLokal(PERON[0], j)[0] + 30;
  };
  const [jalan, lari] = [tempuh(false), tempuh(true)];
  assert.ok(jalan > 8 && jalan < 10);
  assert.ok(lari > 2 * jalan);
});

test("pintu gedung membawa masuk dan keluar dengan layar gelap sebentar", () => {
  const p = PERON.find((x) => x.jawa?.gedung === "limasan")!;
  const j = pejalanDi(PERON, p);
  letakkan(j, p, 0, -30, Math.PI / 2);
  j.maju = 1;
  let gelap = 0;
  jalankan(j, dunia(), 6, () => {
    gelap = Math.max(gelap, j.gelap);
    return keLokal(p, j)[1] > -15.5;
  });
  assert.ok(gelap > 0.9);
  assert.ok(keLokal(p, j)[1] > -16.2);
  letakkan(j, p, 12, -31, Math.PI / 2);
  jalankan(j, dunia(), 6);
  assert.ok(keLokal(p, j)[1] < -26);
});

test("masuk kereta dengan berjalan lewat pintu yang terbuka", () => {
  const { j, w } = diDepanPintu(1.2);
  j.maju = 1;
  jalankan(j, w, 3, () => Boolean(j.naik));
  assert.equal(j.naik?.no, trip.no);
  assert.equal(j.gerbong?.urut, 1);
});

test("tidak jatuh ke celah peron saat naik, turun, atau berdiri di ambang pintu", () => {
  const { j, w, denah } = diDepanPintu(1.2);
  let rendah = Infinity;
  const catat = () => {
    rendah = Math.min(rendah, j.z);
    return false;
  };
  j.maju = 1;
  jalankan(j, w, 3, () => catat() || Math.abs(keLokal(w.kereta[0].gerbong[1], j)[1]) < denah.hw + 0.25);
  j.maju = 0;
  jalankan(j, w, 1, catat);
  assert.equal(j.naik, null);
  j.maju = 1;
  jalankan(j, w, 3, () => catat() || Boolean(j.naik));
  assert.ok(j.naik);
  j.maju = 0;
  jalankan(j, w, 1, catat);
  mulaiTurun(j, w);
  jalankan(j, w, 4, catat);
  assert.equal(j.naik, null);
  assert.ok(rendah > 0.85, `${rendah}`);
});

test("pintu tertutup dan dinding kereta menahan pejalan", () => {
  const { j, w, denah } = diDepanPintu(1.2);
  const tutup = dunia(w.kereta.map(({ k, gerbong }) => ({ k: { ...k, pintu: 0 }, gerbong })));
  j.maju = 1;
  jalankan(j, tutup, 3);
  assert.equal(j.naik, null);
  assert.ok(Math.abs(keLokal(w.kereta[0].gerbong[1], j)[1]) > denah.hw + 0.2);

  const dinding = diDepanPintu(1.2, 2.4);
  dinding.j.maju = 1;
  jalankan(dinding.j, dinding.w, 3);
  assert.equal(dinding.j.naik, null);
});

test("tombol naik menuntun masuk sampai berdiri di lorong", () => {
  const { j, denah } = penumpangNaik();
  assert.ok(Math.abs(j.y) < 0.2);
  assert.ok(Math.abs(j.x - denah.pintu[1]) > 1);
  assert.ok(Math.abs(j.z - denah.zl) < 0.05);
});

test("tidak bisa naik saat kereta sudah jalan", () => {
  const { j } = diDepanPintu(1.2);
  const jalan = dunia(keretaPada(saatHenti(1) + 1));
  mulaiNaik(j, jalan);
  assert.equal(j.tuju, null);
  assert.equal(majukan(j, 1 / 60, jalan).pintu, null);
});

test("duduk di kursi kosong terdekat, lalu berdiri lagi", () => {
  const { j, w, denah } = penumpangNaik();
  const dekat = denah.kursi.map((k, i) => ({ i, jarak: Math.hypot(k.x - j.x, k.y - j.y) })).sort((a, b) => a.jarak - b.jarak);
  const kosong = dekat[3].i;
  const penuh: Dunia = {
    ...w,
    penumpang: () => denah.kursi.map((k, i) => ({ x: k.x, y: k.y, kursi: i === kosong ? undefined : i })).filter((o) => o.kursi !== undefined),
  };
  assert.equal(majukan(j, 1 / 60, penuh).kursi, "duduk");
  gantiDuduk(j, penuh);
  jalankan(j, penuh, 7, () => j.duduk?.t === 1);
  assert.equal(j.duduk?.kursi, kosong);
  assert.ok(Math.hypot(j.x - denah.kursi[kosong].x, j.y - denah.kursi[kosong].y) < 0.01);
  assert.equal(majukan(j, 1 / 60, penuh).kursi, "berdiri");
  gantiDuduk(j, penuh);
  jalankan(j, penuh, 2);
  assert.equal(j.duduk, null);
  assert.ok(Math.abs(j.y) < denah.yw - 0.52);
});

test("semua kursi terisi berarti tidak ada tawaran duduk", () => {
  const { j, w, denah } = penumpangNaik();
  const penuh: Dunia = { ...w, penumpang: () => denah.kursi.map((k, i) => ({ x: k.x, y: k.y, kursi: i })) };
  assert.equal(majukan(j, 1 / 60, penuh).kursi, null);
  gantiDuduk(j, penuh);
  assert.equal(j.tuju, null);
});

test("berjalan di lorong sampai ke gerbong sebelah tanpa menembus bangku", () => {
  const { j, w, denah } = penumpangNaik();
  j.pandang = Math.PI;
  j.maju = 1;
  let menembus = false;
  jalankan(j, w, 25, () => {
    menembus ||= denah.padat.some(([x0, x1, y0, y1]) => j.x > x0 && j.x < x1 && j.y > y0 && j.y < y1);
    return j.naik?.urut === 2;
  });
  assert.equal(j.naik?.urut, 2);
  assert.equal(j.gerbong?.urut, 2);
  assert.equal(menembus, false);
});

test("ikut kereta ke stasiun berikutnya, lalu turun ke peron", () => {
  const { j } = penumpangNaik();
  const jalan = dunia(keretaPada(saatHenti(1) + 1));
  assert.equal(majukan(j, 1 / 60, jalan).pintu, null);
  mulaiTurun(j, jalan);
  jalankan(j, jalan, 1);
  assert.ok(j.naik);

  const tiba = dunia(keretaPada(saatHenti(2)));
  majukan(j, 1 / 60, tiba);
  assert.ok(Math.hypot(...keLokal(peronDi(2), j)) < 200, "posisi di peta ikut kereta");
  assert.equal(majukan(j, 1 / 60, tiba).pintu?.no, trip.no);
  mulaiTurun(j, tiba);
  jalankan(j, tiba, 8, () => !j.naik);
  jalankan(j, tiba, 1);
  const [x, y] = keLokal(peronDi(2), j);
  assert.equal(j.naik, null);
  assert.ok(Math.abs(x) < 80 && lantai(peronDi(2), x, y) === 0.9, `${x}, ${y}`);
});

test("kereta yang selesai bertugas menurunkan penumpangnya", () => {
  const { j } = penumpangNaik();
  majukan(j, 1 / 60, dunia());
  assert.equal(j.naik, null);
  assert.equal(j.gelap, 1);
  assert.ok(Math.abs(keLokal(peronDi(1), j)[1]) > 1.9);
});

test("arah awal menghadap badan kereta yang akan berhenti", () => {
  const j = pejalanDi(PERON, rute[1], rute[2]);
  const ekor = keretaPada(saatHenti(1))[0].gerbong[4];
  assert.ok(keLokal({ ...j, arah: j.pandang }, ekor)[0] > 0);
});

test("kamera luar di belakang pejalan dan tidak masuk badan kereta", () => {
  const j = pejalanDi(PERON, PERON[0]);
  jalankan(j, dunia(), 1);
  const mata = kameraJalan(j, 1 / 60, dunia());
  assert.ok(keLokal({ ...j, arah: j.pandang }, mata)[0] < -2.5);
  assert.ok(mata.tinggi > j.z + 1.4);

  const { j: k, w, denah } = diDepanPintu(0.9, 2.4);
  k.pandang += Math.PI;
  jalankan(k, w, 2);
  assert.ok(Math.abs(keLokal(w.kereta[0].gerbong[1], kameraJalan(k, 1 / 60, w))[1]) > denah.hw);
});

test("kamera dalam tetap di antara dinding, lantai, dan langit-langit ke mana pun menoleh", () => {
  const { j, w, denah } = penumpangNaik();
  for (const tunduk of [-0.6, 0, 0.6])
    for (let i = 0; i < 12; i++) {
      Object.assign(j, { pandang: (i * Math.PI) / 6, tunduk, bebas: 5 });
      jalankan(j, w, 1.5);
      const mata = kameraJalan(j, 1 / 60, w);
      const [x, y] = keLokal(j.gerbong!, mata);
      assert.ok(Math.abs(y) < denah.yw && x > denah.xa - 1 && x < denah.xb + 1, `${i} ${tunduk}: ${x}, ${y}`);
      assert.ok(mata.tinggi > denah.zl + 0.2 && mata.tinggi < denah.zl + 2.3, `${i} ${tunduk}: ${mata.tinggi}`);
    }
});

test("sudut pandang orang pertama setinggi mata", () => {
  const j = pejalanDi(PERON, PERON[0]);
  gantiSudut(j);
  jalankan(j, dunia(), 2);
  const mata = kameraJalan(j, 1 / 60, dunia());
  assert.ok(Math.abs(mata.tinggi - j.z - 1.58) < 0.03);
  assert.ok(Math.hypot(...keLokal({ ...j, arah: 0 }, mata)) < 0.2);
});

test("mata masinis di dalam kabin, di antara tepi bawah dan atas kaca depan", () => {
  const [g] = keretaPada(saatHenti(1))[0].gerbong;
  for (const gaya of Object.keys(PROFIL) as KunciGaya[]) {
    const { xb, yw } = denahGerbong(gaya, "depan");
    const [, bawah, atas] = PROFIL[gaya].kacaMuka;
    const mata = kameraMasinis(g, mataMasinis(gaya));
    const [x, y] = keLokal(g, mata);
    assert.ok(x > xb && x < 10.5 && Math.abs(y) < yw, `${gaya}: ${x}, ${y}`);
    assert.ok(mata.tinggi > bawah + 0.2 && mata.tinggi < atas, `${gaya}: ${mata.tinggi}`);
  }
});

test("jarum, jam, dan angka laju menghadap masinis dan masuk bingkai kameranya", () => {
  for (const gaya of Object.keys(PROFIL) as KunciGaya[]) {
    kabinMasinis(PROFIL[gaya], 0.6);
    const { jarum, jam, angka } = instrumenMasinis(gaya)!;
    const { letak, tunduk } = mataMasinis(gaya);
    assert.ok(jarum || angka, `${gaya} tanpa penunjuk laju`);
    for (const m of [jarum?.m, jam, angka?.m]) {
      if (!m) continue;
      const e = m.elements;
      const [x, y, z] = [0, 1, 2].map((i) => e[12 + i] - letak[i]);
      const [turun, samping] = [Math.atan2(-z, x) - tunduk, Math.atan2(y, x)].map((a) => Math.abs((a * 180) / Math.PI));
      assert.ok(turun < 29 && samping < 44, `${gaya}: ${turun.toFixed(0)}° turun, ${samping.toFixed(0)}° samping`);
      assert.ok(e[8] * x + e[9] * y + e[10] * z < 0, `${gaya}: instrumen membelakangi masinis`);
    }
  }
});

test("tombol turun sampai ke peron dari mana pun di lorong, untuk semua jenis kereta", () => {
  const { w } = penumpangNaik();
  const [dasar] = w.kereta;
  for (const gaya of Object.keys(PROFIL) as KunciGaya[]) {
    const gerbong = dasar.gerbong.map((g) => ({ ...g, gaya }));
    const dunia: Dunia = { ...w, kereta: [{ k: dasar.k, gerbong }] };
    const g = gerbong[1];
    const denah = denahGerbong(gaya, g.jenis);
    for (let x = denah.xa + 0.5; x < denah.xb - 0.5; x += 1.3) {
      const j = pejalanDi(PERON, rute[1], rute[2]);
      Object.assign(j, { naik: { no: dasar.k.no, urut: 1 }, gerbong: g, x, y: 0, z: denah.zl });
      mulaiTurun(j, dunia);
      jalankan(j, dunia, 10.5, () => !j.naik);
      assert.equal(j.naik, null, `${gaya} dari ${x.toFixed(1)}: ${j.x}, ${j.y}`);
    }
  }
});

test("kereta yang berhenti berada di tengah peron, bukan hanya separuhnya", () => {
  for (const i of [1, 2, 3]) {
    const p = peronDi(i);
    const x = keretaPada(saatHenti(i))[0].gerbong.map((g) => keLokal(p, g)[0]);
    assert.ok(Math.max(...x.map(Math.abs)) < 80, `${p.nama}: ${x.map(Math.round)}`);
    assert.ok(Math.abs(x.reduce((a, b) => a + b, 0)) / x.length < 6);
  }
});
