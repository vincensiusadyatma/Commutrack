import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GPU_LEMAH } from "@/lib/peta/mutu";
import { perkaya, perkayaDaun, type PetaPermukaan } from "./bahanPamer";
import { DETIK, TIANG, TINGGI_KAWAT } from "./properti";
import { ANISOTROPI, Rakit, type V3 } from "./rakit";

// Lingkungan penampil model: rel di atas balas, rumput, pepohonan, tiang listrik, dan langit dengan perbukitan.
const URUT = 2; // digambar sesudah kereta, supaya bagian yang tertutup kereta tidak dihitung
const X0 = -90;
const X1 = 60;
const JARAK_BANTALAN = 0.6;
const JARAK_TIANG = 26;
const X_TIANG = -82;

const acakDari = (benih: number) => {
  let a = benih;
  return () => (a = (a * 16807) % 2147483647) / 2147483647;
};

const kanvas = (lebar: number, tinggi: number, lukis: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = lebar;
  c.height = tinggi;
  lukis(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISOTROPI;
  return t;
};
// Serumpun daun pada rantingnya. Latarnya hijau tembus, supaya tepi daun tidak menghitam saat diperkecil.
const teksturDaun = () =>
  kanvas(256, 256, (g) => {
    const acak = acakDari(5);
    g.fillStyle = "rgba(74,104,40,0.01)";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9; i++) {
      const arah = (i / 9) * 2 * Math.PI + acak();
      const panjang = 70 + 46 * acak();
      g.strokeStyle = "#4b3d25";
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(128, 128);
      g.lineTo(128 + Math.cos(arah) * panjang, 128 + Math.sin(arah) * panjang);
      g.stroke();
      for (let k = 1; k <= 7; k++) {
        const [x, y] = [128 + (Math.cos(arah) * panjang * k) / 7, 128 + (Math.sin(arah) * panjang * k) / 7];
        for (const s of [-1, 1]) {
          const a = arah + s * (0.75 + 0.4 * acak());
          const [p, l] = [21 + 9 * acak(), 6.5 + 3 * acak()];
          const hijau = 0.72 + 0.5 * acak();
          g.save();
          g.translate(x, y);
          g.rotate(a);
          g.fillStyle = `rgb(${Math.round(72 * hijau)},${Math.round(112 * hijau)},${Math.round(38 * hijau)})`;
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(p * 0.45, -l, p, 0);
          g.quadraticCurveTo(p * 0.45, l, 0, 0);
          g.fill();
          g.strokeStyle = "rgba(196,214,140,0.55)";
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(2, 0);
          g.lineTo(p * 0.9, 0);
          g.stroke();
          g.restore();
        }
      }
    }
  });
// Separuh pelepah kelapa: tulang di tepi bawah, anak daun miring ke atas.
const teksturPelepah = () =>
  kanvas(512, 128, (g) => {
    const acak = acakDari(9);
    g.fillStyle = "rgba(86,112,42,0.01)";
    g.fillRect(0, 0, 512, 128);
    for (let x = 14; x < 500; x += 7) {
      const u = x / 512;
      const tinggi = 118 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.94 * u)) ** 0.6 * (0.86 + 0.14 * acak());
      const hijau = 0.75 + 0.4 * acak();
      g.fillStyle = `rgb(${Math.round(94 * hijau)},${Math.round(122 * hijau)},${Math.round(44 * hijau)})`;
      g.beginPath();
      g.moveTo(x - 4, 124);
      g.quadraticCurveTo(x + 6, 124 - 0.5 * tinggi, x + 30, 124 - tinggi);
      g.quadraticCurveTo(x + 14, 124 - 0.45 * tinggi, x + 4, 124);
      g.fill();
    }
    g.fillStyle = "#8a8a46";
    g.fillRect(0, 121, 512, 7);
  });

// Pipa meruncing di sepanjang lengkung: batang dan dahan.
const dahan = (titik: V3[], r0: number, r1: number, ruas: number, segi: number) => {
  const lengkung = new THREE.CatmullRomCurve3(titik.map((t) => new THREE.Vector3(...t)));
  const g = new THREE.TubeGeometry(lengkung, ruas, 1, segi);
  const p = g.getAttribute("position");
  const v = new THREE.Vector3();
  for (let i = 0; i <= ruas; i++) {
    const pusat = lengkung.getPointAt(i / ruas);
    const r = r0 + (r1 - r0) * (i / ruas);
    for (let j = 0; j <= segi; j++) {
      const k = i * (segi + 1) + j;
      v.fromBufferAttribute(p, k).sub(pusat).multiplyScalar(r).add(pusat);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return g;
};

// Pohon rindang: dahan melengkung ke tiap gumpal tajuk, lalu lembar daun di kulit gumpalnya. Normal lembar mengarah keluar
// tajuk, jadi terang-gelapnya menggumpal seperti pohon sungguhan. jauh: sepertiga lembarnya, tetapi lebih lebar.
function rindang(benih: number, jauh: boolean) {
  const acak = acakDari(benih);
  const LEMBAR = jauh ? 11 : 34;
  const batang = [dahan([[0, 0, -0.2], [0.1, 0.05, 1.4], [0, 0.1, 3]], 0.3, 0.19, jauh ? 3 : 5, jauh ? 5 : 8)];
  const [pos, nor, uv, ix]: number[][] = [[], [], [], []];
  const [n, a, b, v] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const gumpal = 9;
  for (let i = 0; i < gumpal; i++) {
    const s = (i / gumpal) * 2 * Math.PI + 0.6 * acak();
    const keTepi = i === 0 ? 0.2 : 1.1 + 1.1 * acak();
    const c: V3 = [Math.cos(s) * keTepi, Math.sin(s) * keTepi, i === 0 ? 6.6 : 4.1 + 2 * acak()];
    const r = 1.05 + 0.5 * acak();
    if (!jauh) batang.push(dahan([[0, 0.05, 2.3 + 0.6 * acak()], [c[0] * 0.45, c[1] * 0.45, 0.45 * c[2] + 1.7], c], 0.12, 0.03, 3, 4));
    for (let k = 0; k < LEMBAR; k++) {
      // sebaran merata di bola, bagian bawahnya dikosongkan sedikit
      const z = 1 - (2 * (k + 0.5)) / LEMBAR;
      const g = k * 2.39996 + s;
      n.set(Math.cos(g) * Math.sqrt(1 - z * z), Math.sin(g) * Math.sqrt(1 - z * z), z);
      const pusat = v.set(...c).addScaledVector(n, r * (0.72 + 0.36 * acak()) * (z < -0.4 ? 0.7 : 1));
      a.set(acak() - 0.5, acak() - 0.5, acak() - 0.5).cross(n).normalize();
      b.crossVectors(n, a).addScaledVector(n, 0.5 * (acak() - 0.5)).normalize();
      const besar = (0.62 + 0.3 * acak()) * (jauh ? 1.45 : 1);
      const mulai = pos.length / 3;
      for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(pusat.x + besar * (u * a.x + w * b.x), pusat.y + besar * (u * a.y + w * b.y), pusat.z + besar * (u * a.z + w * b.z));
        uv.push((u + 1) / 2, (w + 1) / 2);
      }
      const keluar = pusat.sub(new THREE.Vector3(0, 0, 4.6)).normalize().multiplyScalar(0.9).add(n).normalize();
      for (let q = 0; q < 4; q++) nor.push(keluar.x, keluar.y, keluar.z);
      ix.push(mulai, mulai + 1, mulai + 2, mulai, mulai + 2, mulai + 3);
    }
  }
  return { batang: mergeGeometries(batang), daun: jadi(pos, nor, uv, ix) };
}
const jadi = (pos: number[], nor: number[], uv: number[], ix: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  return g;
};

function kelapa() {
  const acak = acakDari(23);
  const puncak: V3 = [1, 0.1, 8.2];
  const batang = dahan([[0, 0, -0.2], [0.12, 0, 2.6], [0.45, 0.05, 5.6], puncak], 0.21, 0.11, 12, 8);
  const [pos, nor, uv, ix]: number[][] = [[], [], [], []];
  for (let i = 0; i < 17; i++) {
    const a = i * 2.39996;
    const naik = 1.1 - 1.5 * (i / 17);
    const panjang = 2.9 + 0.6 * acak();
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (const sisi of [-1, 1]) {
      const mulai = pos.length / 3;
      for (let k = 0; k <= 7; k++) {
        const u = k / 7;
        // melengkung turun oleh beratnya sendiri
        const r = panjang * u * (1 - 0.16 * u * u);
        const z = puncak[2] + panjang * (naik * u - (0.75 + 0.25 * naik) * u * u) * 0.75;
        for (const w of [0, 1]) {
          const l = sisi * w * 0.62;
          pos.push(puncak[0] + c * r - s * l, puncak[1] + s * r + c * l, z - 0.22 * w * w);
          nor.push(0.35 * c - 0.3 * s * sisi, 0.35 * s + 0.3 * c * sisi, 0.85);
          uv.push(u, w);
        }
        if (k) ix.push(mulai + 2 * k - 2, mulai + 2 * k, mulai + 2 * k + 1, mulai + 2 * k - 2, mulai + 2 * k + 1, mulai + 2 * k - 1);
      }
    }
  }
  return { batang, daun: jadi(pos, nor, uv, ix) };
}

// Penambat rel di satu bantalan: pelat landas dan klip pegas di kedua sisi tiap rel.
function penambat() {
  const g: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    g.push(new THREE.BoxGeometry(0.17, 0.36, 0.02).translate(0, s * 0.735, -0.172));
    for (const e of [-1, 1]) {
      const y = s * 0.735 + e * 0.105;
      const klip = new THREE.CatmullRomCurve3([[-0.05, 0.035, 0], [-0.045, 0.01, 0.028], [-0.02, -0.035, 0.018], [0, 0.02, 0.034], [0.02, -0.035, 0.018], [0.045, 0.01, 0.028], [0.05, 0.035, 0]].map(([x, d, z]) => new THREE.Vector3(x, y + e * d, z - 0.152)));
      g.push(new THREE.TubeGeometry(klip, 9, 0.0085, 3));
      g.push(new THREE.CylinderGeometry(0.017, 0.017, 0.05, 5, 1, true).rotateX(Math.PI / 2).translate(0, y + e * 0.012, -0.14));
    }
  }
  return mergeGeometries(g.map((x) => (x.index ? x.toNonIndexed() : x)));
}

export function buatLatar(scene: THREE.Scene, peta: PetaPermukaan) {
  const buang: { dispose(): void }[] = [];
  const simpan = <T extends { dispose(): void }>(x: T) => {
    buang.push(x);
    return x;
  };
  const TEDUH = "1.0 - 0.96 * tertutupKereta(vDunia, normalDunia)";
  // debu rem yang mengarat di antara dan di tepi rel
  const KARAT = "diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.56, 0.42), 0.75 * smoothstep(1.5, 0.75, abs(vDunia.y)));";
  // Bantalan yang jauh lebih rapat dari satu piksel hanya jadi pola berdenyut, jadi piksel demi piksel diganti balas.
  const PUDAR = "if (smoothstep(24.0, 48.0, length(vViewPosition)) > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;";
  const bahan = (p: THREE.MeshStandardMaterialParameters, o: Parameters<typeof perkaya>[1]) => simpan(perkaya(new THREE.MeshStandardMaterial(p), { teduh: TEDUH, tepian: 0, ...o }));
  // tanah, batu, beton, dan kulit kayu tidak mengilap, jadi cukup Lambert: separuh kerja GPU dan jauh lebih cepat dikompilasi
  const kusam = (p: THREE.MeshLambertMaterialParameters, o: Parameters<typeof perkaya>[1]) => simpan(perkaya(new THREE.MeshLambertMaterial(p), { teduh: TEDUH, ...o }));
  const pasang = (geo: THREE.BufferGeometry, mat: THREE.Material, jatuh = false, induk: THREE.Object3D = scene) => {
    const m = new THREE.Mesh(simpan(geo), mat);
    m.castShadow = jatuh;
    m.receiveShadow = true;
    m.renderOrder = URUT;
    induk.add(m);
    return m;
  };
  // kelompok: benda dengan nilai yang sama jadi satu mesh, dan mesh yang di luar pandangan tidak diproses GPU sama sekali
  const sebar = (geo: THREE.BufferGeometry, mat: THREE.Material, letak: THREE.Matrix4[], jatuh = false, warna?: THREE.Color[], kelompok: (x: number, y: number) => number = () => 0) => {
    simpan(geo);
    const petak = new Map<number, number[]>();
    letak.forEach(({ elements: e }, i) => {
      const kunci = kelompok(e[12], e[13]);
      if (!petak.has(kunci)) petak.set(kunci, []);
      petak.get(kunci)!.push(i);
    });
    return [...petak.values()].map((isi) => {
      const im = new THREE.InstancedMesh(geo, mat, isi.length);
      isi.forEach((asal, i) => {
        im.setMatrixAt(i, letak[asal]);
        if (warna) im.setColorAt(i, warna[asal]);
      });
      im.computeBoundingSphere(); // selagi jumlahnya penuh; three.js menghitungnya sekali saja, padahal batu bisa sedang dikurangi
      im.castShadow = jatuh;
      im.receiveShadow = true;
      im.renderOrder = URUT;
      scene.add(im);
      return simpan(im);
    });
  };
  const susun = (() => {
    const [p, q, s, e] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Euler()];
    return (x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy = sx, sz = sx) => new THREE.Matrix4().compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s.set(sx, sy, sz));
  })();
  // ---- tanah berumput; bercak kering dan tanah gundul mengikuti noda besar dari petak yang sama
  const tanah = pasang(
    new THREE.CircleGeometry(230, 72),
    kusam(
      { color: "#ffffff" },
      {
        peta: peta.rumput,
        ulang: 0.5,
        lekuk: 0.9,
        sesudahWarna: `{
  float noda = 0.6 * texture2D(petaRinci, vDunia.xy * 0.017).b + 0.4 * texture2D(petaRinci, vDunia.yx * 0.071 + 0.3).b;
  float gundul = smoothstep(0.0, 1.0, (4.4 - abs(vDunia.y)) * 0.6 + (noda - 0.66) * 5.0);
  vec3 hijau = mix(vec3(0.06, 0.105, 0.02), vec3(0.155, 0.16, 0.045), smoothstep(0.25, 0.75, noda));
  diffuseColor.rgb *= 1.15 * mix(hijau, vec3(0.17, 0.12, 0.075), gundul * 0.8);
}`,
      },
    ),
  );
  tanah.position.z = -0.75;

  // ---- badan balas: petak batu bertumpuk, ditambah batu lepas sungguhan di atasnya
  const bahanBalas = kusam({ color: "#827d76" }, { peta: peta.balas, ulang: 0.95, lekuk: 1.35, sesudahWarna: KARAT });
  // di antara bantalan batunya sedikit lebih rendah, jadi muka bantalan terlihat
  const penampang: [number, number][] = [[-3.5, -0.8], [-1.95, -0.24], [-1.25, -0.222], [1.25, -0.222], [1.95, -0.24], [3.5, -0.8]];
  const [pos, ix]: number[][] = [[], []];
  penampang.forEach(([y, z], i) => {
    pos.push(X0, y, z, X1, y, z);
    if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i);
  });
  const balas = new THREE.BufferGeometry();
  balas.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  balas.setIndex(ix);
  balas.computeVertexNormals();
  pasang(balas, bahanBalas);
  const tinggiBalas = (y: number) => {
    const i = Math.max(1, penampang.findIndex(([p]) => p > y));
    const [[y0, z0], [y1, z1]] = [penampang[i - 1], penampang[i]];
    return z0 + ((z1 - z0) * (y - y0)) / (y1 - y0);
  };
  const acak = acakDari(11);
  const batu = new THREE.IcosahedronGeometry(1, 0);
  const pb = batu.getAttribute("position");
  // titik yang sama di tiap segitiga harus bergeser sama, jadi gesernya dari letaknya
  for (let i = 0; i < pb.count; i++) {
    const k = 0.74 + 0.4 * Math.abs(Math.sin(12.7 * pb.getX(i) + 7.1 * pb.getY(i) + 3.3 * pb.getZ(i)));
    pb.setXYZ(i, pb.getX(i) * k, pb.getY(i) * k, pb.getZ(i) * k);
  }
  batu.deleteAttribute("uv");
  const BATU = GPU_LEMAH ? 2000 : 11000;
  const [batuLepas] = sebar(
    batu,
    kusam({ color: "#ffffff", flatShading: true }, { peta: peta.beton, ulang: 4, rona: 0.6, sesudahWarna: KARAT }),
    Array.from({ length: BATU }, () => {
      // makin rapat di dekat gerbong depan, tempat kamera paling sering mendekat
      const x = 6 + (acak() + acak() - 1) * 24;
      const y = (2 * acak() - 1) * 3.4;
      const s = 0.02 + 0.026 * acak();
      return susun(x, y, tinggiBalas(y) + 0.25 * s, acak() * 6.28, acak() * 6.28, acak() * 6.28, s * (0.8 + 0.6 * acak()), s, s * (0.7 + 0.4 * acak()));
    }),
    false,
    Array.from({ length: BATU }, () => new THREE.Color("#827d76").multiplyScalar(0.55 + 0.6 * acak())),
  );

  // ---- bantalan beton, penambat, dan rel
  const bantalan = new Rakit();
  bantalan.prisma(["cat", "#ffffff"], -0.12, 0.12, [[-1.16, -0.4], [1.16, -0.4], [1.12, -0.18], [0.5, -0.18], [0.42, -0.205], [-0.42, -0.205], [-0.5, -0.18], [-1.12, -0.18]]);
  const geoBantalan = bantalan.bagian()[0].geo;
  geoBantalan.deleteAttribute("color");
  const n = Math.floor((X1 - X0) / JARAK_BANTALAN);
  const deret = Array.from({ length: n }, (_, i) => new THREE.Matrix4().makeTranslation(X0 + i * JARAK_BANTALAN, 0, 0));
  sebar(geoBantalan, kusam({ color: "#b3aca1" }, { peta: peta.beton, ulang: 0.9, lekuk: 1.3, sesudahWarna: PUDAR + KARAT }), deret, false);
  const [klip] = sebar(penambat(), kusam({ color: "#5e4334" }, { peta: peta.karat, ulang: 3 }), deret.filter((_, i) => Math.abs(X0 + i * JARAK_BANTALAN) < 20));
  const rel = new Rakit();
  for (const s of [-1, 1]) {
    const y = s * 0.735;
    rel.prisma(["cat", "#ffffff"], X0, X1, [[y - 0.07, -0.165], [y + 0.07, -0.165], [y + 0.07, -0.155], [y + 0.012, -0.135], [y - 0.012, -0.135], [y - 0.07, -0.155]]);
    rel.prisma(["cat", "#ffffff"], X0, X1, [[y - 0.0085, -0.14], [y + 0.0085, -0.14], [y + 0.0085, -0.045], [y - 0.0085, -0.045]]);
    rel.prisma(["cat", "#ffffff"], X0, X1, [[y - 0.012, -0.052], [y + 0.012, -0.052], [y + 0.036, -0.038], [y + 0.036, -0.012], [y + 0.027, -0.002], [y - 0.027, -0.002], [y - 0.036, -0.012], [y - 0.036, -0.038]]);
  }
  const geoRel = rel.bagian()[0].geo;
  geoRel.deleteAttribute("color");
  // sisi rel berkarat, kepalanya digosok roda sampai mengilap
  pasang(
    geoRel,
    bahan(
      { color: "#7c5743", roughness: 1, metalness: 0 },
      {
        peta: peta.karat,
        ulang: 1.7,
        tepian: 0.1,
        sesudahWarna: `float gosok = smoothstep(-0.009, -0.004, vDunia.z) * smoothstep(0.034, 0.024, abs(abs(vDunia.y) - 0.735));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.64, 0.66), gosok);
roughnessFactor = mix(roughnessFactor, 0.2 + 0.14 * rinciW.b, gosok);
metalnessFactor = 0.9 * gosok;`,
      },
    ),
    true,
  );

  // ---- saluran kabel beton di sisi rel
  const saluran = new Rakit();
  for (let x = -60; x < 40; x += 1) {
    saluran.kotak(["cat", "#ffffff"], x + 0.006, x + 0.994, -4.62, -4.2, -0.8, -0.6);
    saluran.kotak(["cat", "#ffffff"], x + 0.003, x + 0.997, -4.65, -4.17, -0.6, -0.545);
  }
  const geoSaluran = saluran.bagian()[0].geo;
  geoSaluran.deleteAttribute("color");
  pasang(geoSaluran, kusam({ color: "#918b80" }, { peta: peta.beton, ulang: 0.8, lekuk: 1.5 }), true);

  // ---- tiang listrik dan kawatnya; hanya untuk kereta berpantograf
  const listrik = new THREE.Group();
  scene.add(listrik);
  const bahanTiang = bahan({ color: "#9aa1a6", metalness: 0.75, roughness: 0.9 }, { peta: peta.cat, ulang: 1.2, lekuk: 1.4, tepian: 1 });
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Mesh(TIANG(), bahanTiang); // geometrinya milik bersama dengan peta, jadi tidak ikut dibuang
    t.position.set(X_TIANG + i * JARAK_TIANG, 0, -0.7);
    t.castShadow = t.receiveShadow = true;
    listrik.add(t);
  }
  const [bawah, atas] = TINGGI_KAWAT;
  const kawat: number[] = [X0, 0, bawah, X1, 0, bawah];
  const kendur = (x: number) => atas - 0.55 * Math.sin((((x - X_TIANG) / JARAK_TIANG) % 1) * Math.PI);
  for (let i = 0; i < 5 * 10; i++) {
    const [a, b] = [X_TIANG + (i * JARAK_TIANG) / 10, X_TIANG + ((i + 1) * JARAK_TIANG) / 10 - 1e-4];
    kawat.push(a, 0, kendur(a), b, 0, kendur(b));
    if (i % 2) kawat.push(a, 0, kendur(a), a, 0, bawah); // penggantung
  }
  const geoKawat = simpan(new THREE.BufferGeometry());
  geoKawat.setAttribute("position", new THREE.Float32BufferAttribute(kawat, 3));
  listrik.add(new THREE.LineSegments(geoKawat, simpan(new THREE.LineBasicMaterial({ color: "#1d2125" }))));

  // ---- rumput tinggi di tepi balas
  const helai: number[] = [];
  const warnaHelai: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39996;
    const [r, miring, t, l] = [0.05 + 0.05 * acak(), 0.09 + 0.13 * acak(), 0.16 + 0.17 * acak(), 0.008 + 0.006 * acak()];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [x, y] = [c * r, s * r];
    helai.push(x + s * l, y - c * l, 0, x - s * l, y + c * l, 0, x + c * miring, y + s * miring, t);
    for (const k of [0.45, 0.45, 1.15]) warnaHelai.push(k, k, k);
  }
  const rumpun = new THREE.BufferGeometry();
  rumpun.setAttribute("position", new THREE.Float32BufferAttribute(helai, 3));
  rumpun.setAttribute("normal", new THREE.Float32BufferAttribute(helai.map((_, i) => [0, 0.25, 0.97][i % 3]), 3));
  rumpun.setAttribute("color", new THREE.Float32BufferAttribute(warnaHelai, 3));
  const RUMPUT = GPU_LEMAH ? 4600 : 20000;
  sebar(
    rumpun,
    simpan(perkayaDaun(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))),
    Array.from({ length: RUMPUT }, () => {
      const s = acak() < 0.72 ? -1 : 1;
      const y = s * (3.45 + 13 * acak() ** 2.2);
      const b = 0.75 + 0.9 * acak();
      return susun(-4 + (acak() + acak() - 1) * 36, y, -0.76, 0, 0, acak() * 6.28, b, b, b * (0.7 + 0.8 * acak()));
    }),
    false,
    Array.from({ length: RUMPUT }, () => new THREE.Color("#7f9a3c").lerp(new THREE.Color("#b9a45c"), acak() ** 2).multiplyScalar(0.55 + 0.4 * acak())),
    (x) => Math.floor(x / 24),
  );

  // ---- pepohonan
  const kulit = kusam({ color: "#8a7560" }, { peta: peta.kayu, ulang: 1.1, lekuk: 1.2 });
  const bahanDaun = (map: THREE.Texture, tajuk?: number) => simpan(perkayaDaun(new THREE.MeshLambertMaterial({ map: simpan(map), alphaTest: 0.35, side: THREE.DoubleSide }), tajuk));
  const daun = bahanDaun(teksturDaun(), 4.6);
  const pelepah = bahanDaun(teksturPelepah());
  for (const [bentuk, mat, banyak, besar] of [
    [(jauh: boolean) => rindang(3, jauh), daun, 30, 1],
    [(jauh: boolean) => rindang(17, jauh), daun, 30, 1.15],
    [kelapa, pelepah, 20, 1],
  ] as const) {
    const letak = Array.from({ length: banyak }, () => {
      const y = acak() < 0.7 ? 13 + 62 * acak() : -36 - 60 * acak();
      const s = besar * (0.75 + 0.7 * acak());
      return susun(-115 + acak() * 205, y, -0.8, 0, 0, acak() * 6.28, s, s, s * (0.9 + 0.25 * acak()));
    }).sort((a, b) => Math.abs(a.elements[13]) - Math.abs(b.elements[13])); // yang dekat menutupi yang jauh
    // kamera selalu di sekitar kereta, jadi jauh-dekatnya pohon cukup ditentukan sekali dari jaraknya ke rel
    const batas = letak.findIndex((m) => Math.abs(m.elements[13]) > 34);
    for (const [jauh, milik] of [[false, letak.slice(0, batas)], [true, letak.slice(batas)]] as const) {
      const { batang, daun: geoDaun } = bentuk(jauh);
      sebar(batang, kulit, milik, true, undefined, (_, y) => Math.sign(y));
      sebar(geoDaun, mat, milik, true, milik.map(() => new THREE.Color(0.8 + 0.4 * acak(), 0.9 + 0.2 * acak(), 0.75 + 0.2 * acak())), (_, y) => Math.sign(y));
    }
  }

  // ---- langit: gradasi menurut jam, matahari, awan yang berarak pelan, dan perbukitan berkabut di cakrawala
  const langit = new THREE.Mesh(
    simpan(new THREE.SphereGeometry(420, 32, 20)),
    simpan(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { atas: { value: new THREE.Color() }, ufuk: { value: new THREE.Color() }, arahSinar: { value: new THREE.Vector3() }, siang: { value: 1 }, detik: DETIK, petaAwan: { value: peta.awan } },
        vertexShader: "varying vec3 arah;\nvoid main() {\n  arah = position;\n  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n}",
        fragmentShader: `uniform vec3 atas;
uniform vec3 ufuk;
uniform vec3 arahSinar;
uniform float siang;
uniform float detik;
uniform sampler2D petaAwan;
varying vec3 arah;
float acak(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// dua bacaan pola yang diputar dan beda ukuran, supaya petaknya tidak terlihat berulang
float gumpal(vec2 p) { return 0.85 * textureLod(petaAwan, p * 0.125, 0.0).b + 0.52 * textureLod(petaAwan, mat2(0.8, -0.6, 0.6, 0.8) * p * 0.29, 0.0).a - 0.18; }
void main() {
  vec3 d = normalize(arah);
  float tinggi = max(d.z, 0.0);
  float s = max(dot(d, arahSinar), 0.0);
  vec3 sinar = mix(vec3(0.5, 0.6, 0.9), vec3(1.0, 0.86, 0.62), siang);
  vec3 w = mix(ufuk * vec3(0.86, 0.97, 1.08), atas, 1.0 - exp(-4.2 * tinggi));
  w += sinar * 0.22 * pow(s, 6.0) * (1.0 - 0.6 * tinggi);
  if (tinggi > 0.005) {
    vec2 p = d.xy / (tinggi + 0.14) * 1.15 + detik * 0.008;
    float n = gumpal(p);
    float awan = smoothstep(0.5, 0.76, n) * smoothstep(0.03, 0.16, tinggi);
    // sisi awan yang menghadap matahari lebih tipis isinya, jadi lebih terang
    float teduh = clamp((gumpal(p + arahSinar.xy * 0.22) - n) * 3.0 + 0.55, 0.0, 1.0);
    vec3 warna = mix(mix(ufuk * 1.25, vec3(1.5, 1.44, 1.36), siang), mix(ufuk * 0.8, vec3(0.8, 0.88, 1.0), siang), teduh * smoothstep(0.47, 0.9, n));
    w = mix(w, warna + sinar * 0.5 * pow(s, 10.0), awan * (0.35 + 0.55 * siang));
    w += sinar * (0.3 * pow(s, 40.0) + 14.0 * smoothstep(0.9994, 0.9998, s) * (1.0 - 0.85 * awan));
  }
  if (siang < 0.5) w += (1.0 - 2.0 * siang) * step(0.9975, acak(floor(d.xy / (tinggi + 0.3) * 260.0))) * smoothstep(0.12, 0.4, tinggi) * 0.7;
  // dua lapis perbukitan, yang jauh lebih pudar
  float sudut = atan(d.y, d.x);
  for (int i = 0; i < 2; i++) {
    float g = float(i);
    float bukit = (0.075 - 0.042 * g) * (0.35 + 1.1 * gumpal(vec2(cos(sudut), sin(sudut)) * (2.1 + 2.2 * g) + 9.0 * g));
    w = mix(w, mix(ufuk, mix(vec3(0.02, 0.03, 0.05), vec3(0.2, 0.31, 0.33), siang), 0.34 + 0.24 * g), smoothstep(0.0025, -0.0025, d.z - bukit));
  }
  w = max(mix(vec3(dot(w, vec3(0.2126, 0.7152, 0.0722))), w, 1.0 + 0.25 * siang), 0.0);
  gl_FragColor = vec4(w * 0.82, 1.0);
}`,
      }),
    ),
  );
  langit.renderOrder = URUT + 1;
  scene.add(langit);
  // Batu lepas dan penambat rel hanya terbaca dari dekat. Batunya berkurang satu-satu menurut jarak kamera ke rel (m), jadi
  // hilangnya tidak terlihat.
  const aturRinci = (jarak: number) => {
    batuLepas.count = Math.round(BATU * THREE.MathUtils.clamp((15 - jarak) / 8, 0, 1));
    klip.visible = jarak < 13;
  };
  return { aturRinci, listrik, langit, buang: () => buang.forEach((x) => x.dispose()) };
}
