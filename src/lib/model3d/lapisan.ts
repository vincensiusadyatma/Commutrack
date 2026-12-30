import { ANISOTROPI, keWarna, Rakit, type Cetak, type V3 } from "./rakit";
import { MEMORI_HEMAT } from "@/lib/peta/mutu";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const UKURAN = 512;
const SISI = MEMORI_HEMAT ? 256 : 512;
const LAPIS = { polos: 6, genteng: 2.4, seng: 2, paving: 2, batu: 2.4, marmer: 2.4, kayu: 2, rumput: 4, belang: 1.6, aspal: 5 } as const;
export type Lapis = keyof typeof LAPIS;
export type Petak = readonly [Lapis, string];
const NAMA = Object.keys(LAPIS) as Lapis[];

const acakDari = (benih: number) => () => (benih = (Math.imul(benih, 1664525) + 1013904223) >>> 0) / 4294967296;
type Lukis = (g: CanvasRenderingContext2D, a: () => number) => void;
const kelabu = (t: number, tembus = 1) =>
  `rgba(${Array(3)
    .fill(Math.round(255 * t))
    .join()},${tembus})`;
const isi = (g: CanvasRenderingContext2D, w: string, x = 0, y = 0, l = UKURAN, t = UKURAN) => {
  g.fillStyle = w;
  g.fillRect(x, y, l, t);
};
const bercak = (g: CanvasRenderingContext2D, a: () => number, n: number, besar: number, warna: string) => {
  for (let i = 0; i < n; i++) {
    const [x, y, r] = [a() * UKURAN, a() * UKURAN, besar * (0.4 + a())];
    for (const dx of [-UKURAN, 0, UKURAN])
      for (const dy of [-UKURAN, 0, UKURAN]) {
        if (x + dx < -r || x + dx > UKURAN + r || y + dy < -r || y + dy > UKURAN + r) continue;
        const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        grad.addColorStop(0, warna);
        grad.addColorStop(1, warna.replace(/[\d.]+\)$/, "0)"));
        isi(g, grad as unknown as string, x + dx - r, y + dy - r, 2 * r, 2 * r);
      }
  }
};
const LUKISAN: Record<Lapis, Lukis> = {
  polos(g, a) {
    isi(g, kelabu(0.97));
    bercak(g, a, 26, 90, "rgba(120,112,98,0.07)");
    for (let i = 0; i < 40; i++) isi(g, "rgba(110,100,84,0.045)", a() * UKURAN, a() * UKURAN, 2 + a() * 5, 40 + a() * 120);
  },
  genteng(g, a) {
    const [kolom, baris] = [10, 8];
    const [l, t] = [UKURAN / kolom, UKURAN / baris];
    for (let j = 0; j < baris; j++)
      for (let i = 0; i < kolom; i++) {
        const terang = 0.74 + 0.24 * a();
        const x = i * l;
        const y = j * t;
        const grad = g.createLinearGradient(x, 0, x + l, 0);
        [0.5, 0.82, 1, 0.92, 0.62].forEach((k, n) => grad.addColorStop(n / 4, `rgb(${[1, 0.985, 0.97].map((w) => Math.round(255 * terang * k * w)).join()})`));
        isi(g, grad as unknown as string, x, y, l + 1, t + 1);
        const tepi = g.createLinearGradient(0, y, 0, y + t);
        tepi.addColorStop(0, "rgba(255,255,255,0.2)");
        tepi.addColorStop(0.2, "rgba(255,255,255,0.02)");
        tepi.addColorStop(0.8, "rgba(0,0,0,0.12)");
        tepi.addColorStop(1, "rgba(0,0,0,0.62)");
        isi(g, tepi as unknown as string, x, y, l + 1, t + 1);
      }
    bercak(g, a, 14, 70, "rgba(20,26,18,0.2)");
  },
  seng(g, a) {
    for (let i = 0; i < 16; i++) {
      const x = (i * UKURAN) / 16;
      const grad = g.createLinearGradient(x, 0, x + UKURAN / 16, 0);
      [0.66, 0.9, 1, 0.9, 0.66].forEach((k, n) => grad.addColorStop(n / 4, kelabu(k)));
      isi(g, grad as unknown as string, x, 0, UKURAN / 16 + 1);
    }
    isi(g, "rgba(0,0,0,0.28)", 0, 0, UKURAN, 4);
    bercak(g, a, 12, 60, "rgba(110,72,46,0.1)");
  },
  paving(g, a) {
    isi(g, kelabu(0.62));
    const [l, t] = [UKURAN / 8, UKURAN / 16];
    for (let j = 0; j < 16; j++)
      for (let i = -1; i < 9; i++) {
        const x = i * l + (j % 2 ? l / 2 : 0);
        isi(g, kelabu(0.84 + 0.16 * a()), x + 2, j * t + 2, l - 4, t - 4);
      }
    bercak(g, a, 10, 80, "rgba(40,40,36,0.12)");
  },
  batu(g, a) {
    isi(g, "#f3f1ea");
    const n = 7;
    const s = UKURAN / n;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const [cx, cy] = [(i + 0.5 + (j % 2 ? 0.25 : -0.25)) * s, (j + 0.5) * s];
        const sudut = Array.from({ length: 7 }, (_, k) => {
          const u = (k / 7) * 2 * Math.PI + a() * 0.35;
          const r = s * (0.44 + 0.09 * a());
          return [cx + Math.cos(u) * r * 1.02, cy + Math.sin(u) * r];
        });
        g.fillStyle = kelabu(0.2 + 0.16 * a());
        for (const dx of [-UKURAN, 0, UKURAN]) {
          g.beginPath();
          sudut.forEach(([x, y], k) => (k ? g.lineTo(x + dx, y) : g.moveTo(x + dx, y)));
          g.closePath();
          g.fill();
        }
      }
  },
  marmer(g, a) {
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const terang = 0.88 + 0.12 * a();
        isi(g, `rgb(${[1, 0.985, 0.95].map((w) => Math.round(255 * w * terang)).join()})`, i * 128, j * 128, 128, 128);
      }
    bercak(g, a, 26, 60, "rgba(130,112,84,0.08)");
    for (let k = 0; k < 4; k++) {
      isi(g, "rgba(90,84,74,0.4)", k * 128, 0, 2);
      isi(g, "rgba(90,84,74,0.4)", 0, k * 128, UKURAN, 2);
    }
  },
  kayu(g, a) {
    for (let i = 0; i < 12; i++) {
      const x = (i * UKURAN) / 12;
      isi(g, kelabu(0.78 + 0.22 * a()), x, 0, UKURAN / 12 + 1);
      for (let k = 0; k < 7; k++) isi(g, "rgba(40,20,8,0.1)", x + a() * 40, 0, 1 + a() * 2);
      isi(g, "rgba(20,10,4,0.6)", x, 0, 3);
    }
  },
  rumput(g, a) {
    isi(g, kelabu(0.82));
    for (let i = 0; i < 5200; i++) isi(g, kelabu(0.5 + 0.5 * a(), 0.55), a() * UKURAN, a() * UKURAN, 2, 3 + a() * 7);
  },
  belang(g) {
    isi(g, "#f2c119");
    isi(g, "#17181a", 0, 0, UKURAN / 2);
  },
  aspal(g, a) {
    isi(g, kelabu(0.86));
    for (let i = 0; i < 6000; i++) isi(g, kelabu(0.55 + 0.45 * a(), 0.5), a() * UKURAN, a() * UKURAN, 2, 2);
    bercak(g, a, 9, 110, "rgba(20,20,22,0.045)");
  },
};

let tekstur: THREE.DataArrayTexture | null = null;
export const teksturLapis = () => {
  if (tekstur) return tekstur;
  const isiLapis = SISI * SISI * 4;
  const data = new Uint8Array(isiLapis * NAMA.length);
  const c = Object.assign(document.createElement("canvas"), { width: SISI, height: SISI });
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.scale(SISI / UKURAN, SISI / UKURAN);
  NAMA.forEach((nama, i) => {
    LUKISAN[nama](g, acakDari(31 + i));
    data.set(g.getImageData(0, 0, SISI, SISI).data, i * isiLapis);
  });
  tekstur = new THREE.DataArrayTexture(data, SISI, SISI, NAMA.length);
  tekstur.colorSpace = THREE.SRGBColorSpace;
  tekstur.wrapS = tekstur.wrapT = THREE.RepeatWrapping;
  tekstur.magFilter = THREE.LinearFilter;
  tekstur.minFilter = THREE.LinearMipmapLinearFilter;
  tekstur.generateMipmaps = true;
  tekstur.anisotropy = ANISOTROPI;
  tekstur.needsUpdate = true;
  return tekstur;
};

export const BAHAN_LAPIS = new THREE.MeshBasicMaterial();
export const pasangLapis = (m: THREE.Material) => {
  const asal = m.onBeforeCompile.bind(m);
  const kunci = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    asal(sh, r);
    sh.uniforms.lapisan = { value: teksturLapis() };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 letak;\nvarying vec3 vLapis;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLapis = letak;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform mediump sampler2DArray lapisan;\nvarying vec3 vLapis;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= texture(lapisan, vLapis).rgb;");
  };
  m.customProgramCacheKey = () => `${kunci}-lapis`;
  return m;
};

const TANAH_LIAT = keWarna("#c9ad9a");
const DIBELAH = new Set<Lapis>(["polos", "kayu"]);
const RUAS_BELAH = 1.8;
type Segitiga = [V3, V3, V3];
const belah = (s: Segitiga, sisa: number): Segitiga[] => {
  const [a, b, c] = s;
  const jarak = (p: V3, q: V3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  if (!sisa || Math.max(jarak(a, b), jarak(b, c), jarak(c, a)) < RUAS_BELAH) return [s];
  const tengah = (p: V3, q: V3): V3 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  const [ab, bc, ca] = [tengah(a, b), tengah(b, c), tengah(c, a)];
  return (
    [
      [a, ab, ca],
      [ab, b, bc],
      [ca, bc, c],
      [ab, bc, ca],
    ] as Segitiga[]
  ).flatMap((x) => belah(x, sisa - 1));
};
export class Bangun extends Rakit {
  lapisan: THREE.BufferGeometry[] = [];

  tempel([lapis, warna]: Petak, g: THREE.BufferGeometry, m?: THREE.Matrix4) {
    const x = new THREE.BufferGeometry();
    for (const nama of ["position", "normal"]) x.setAttribute(nama, g.getAttribute(nama));
    const n = x.getAttribute("position").count;
    x.setIndex(g.index ?? Array.from({ length: n }, (_, i) => i));
    if (m) x.applyMatrix4(m);
    const [p, q] = [x.getAttribute("position"), x.getAttribute("normal")];
    const letak = new Float32Array(n * 3);
    const cat = new Float32Array(n * 3);
    const k = keWarna(warna).clone();
    if (lapis === "genteng") k.lerp(TANAH_LIAT, 0.24);
    const s = 1 / LAPIS[lapis];
    const nomor = NAMA.indexOf(lapis);
    for (let i = 0; i < n; i++) {
      const [px, py, pz, nx, ny, nz] = [p.getX(i), p.getY(i), p.getZ(i), q.getX(i), q.getY(i), q.getZ(i)];
      const h = Math.hypot(nx, ny);
      const [u, v] = h < 0.05 ? [px, py] : [(-ny * px + nx * py) / h, pz * h - (nz * (nx * px + ny * py)) / h];
      letak.set([u * s, v * s, nomor], i * 3);
      cat.set([k.r, k.g, k.b], i * 3);
    }
    x.setAttribute("letak", new THREE.BufferAttribute(letak, 3));
    x.setAttribute("color", new THREE.BufferAttribute(cat, 3));
    this.lapisan.push(x);
  }

  balok(w: Petak, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, petak = 1.6) {
    const bagi = (p: number) => Math.max(1, Math.ceil(p / petak));
    const [l, d, t] = [x1 - x0, y1 - y0, z1 - z0];
    this.tempel(w, new THREE.BoxGeometry(l, d, t, bagi(l), bagi(d), bagi(t)), new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  }

  bidang(w: Petak, segi: V3[], ke: V3 = [0, 0, 1]) {
    const [a, b, c] = segi.map((t) => new THREE.Vector3(...t));
    const arah = b.clone().sub(a).cross(c.clone().sub(a));
    const t = arah.dot(new THREE.Vector3(...ke)) < 0 ? [...segi].reverse() : segi;
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        t
          .slice(2)
          .flatMap((v, i) => belah([t[0], t[i + 1], v], DIBELAH.has(w[0]) ? 3 : 0))
          .flat(2),
        3,
      ),
    );
    g.computeVertexNormals();
    this.tempel(w, g);
  }

  geserY(dy: number) {
    for (const g of this.lapisan) g.translate(0, dy, 0);
    for (const daftar of Object.values(this.ekstra)) for (const g of daftar) g.translate(0, dy, 0);
    for (const daftar of Object.values(this.pos)) for (let i = 1; i < daftar.length; i += 3) daftar[i] += dy;
    return this;
  }

  bagian(): Cetak {
    const c = super.bagian();
    if (!this.lapisan.length) return c;
    const geo = mergeGeometries(this.lapisan);
    return [...c, { geo, mat: BAHAN_LAPIS, batas: [geo.index!.count] }];
  }
}
