import { keWarna, MALAM, Rakit, type Cetak, KACA, HITAM } from "./rakit";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PANJANG } from "@/lib/gerbong";
import { PALET } from "@/lib/peta/konstanta";
import { XE } from "./rakit";

let bayangan: { geo: THREE.PlaneGeometry; mat: THREE.MeshBasicMaterial } | null = null;
export const BAYANGAN = () => {
  if (bayangan) return bayangan;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.shadowColor = "#000";
  g.shadowBlur = 14;
  g.shadowOffsetX = 1000;
  g.fillStyle = "#000";
  g.beginPath();
  g.roundRect(18 - 1000, 13, 220, 38, 12);
  g.fill();
  return (bayangan = {
    geo: new THREE.PlaneGeometry(PANJANG + 2.5, 4.6),
    mat: new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }),
  });
};

let sorot: { geo: THREE.PlaneGeometry; mat: THREE.MeshBasicMaterial } | null = null;
export const SOROT = () => {
  if (sorot) return sorot;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(0, 64, 0, 0, 64, 256);
  grad.addColorStop(0, "rgba(255,240,205,0.95)");
  grad.addColorStop(1, "rgba(255,240,205,0)");
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, 54);
  g.lineTo(256, 0);
  g.lineTo(256, 128);
  g.lineTo(0, 74);
  g.closePath();
  g.fill();
  return (sorot = {
    geo: new THREE.PlaneGeometry(45, 16),
    mat: new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  });
};

export const KUAT_BERKAS = { value: 0 };
export const DETIK = { value: 0 };
export const BAHAN_BERKAS = new THREE.ShaderMaterial({
  uniforms: { kuat: KUAT_BERKAS, detik: DETIK },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
  vertexShader: `varying vec3 vN;
varying vec3 vP;
varying float vT;
void main() {
  mat3 m = mat3(instanceMatrix);
  vec4 p = instanceMatrix * vec4(position, 1.0);
  vN = m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])));
  vP = p.xyz;
  vT = uv.y;
  gl_Position = projectionMatrix * modelViewMatrix * p;
}`,
  fragmentShader: `uniform float kuat;
uniform float detik;
varying vec3 vN;
varying vec3 vP;
varying float vT;
void main() {
  if (vP.z < 0.03) discard;
  float hadap = abs(dot(normalize(vN), normalize(cameraPosition - vP)));
  float debu = 0.82 + 0.18 * sin(vP.x * 0.9 + detik) * sin(vP.y * 1.3 - detik * 0.7) * sin(vP.z * 2.1 + detik * 0.4);
  float a = kuat * debu * hadap * hadap * pow(max(0.0, 1.0 - vT), 1.8) * smoothstep(0.0, 0.04, vT);
  gl_FragColor = vec4(1.0, 0.9, 0.72, a);
}`,
});
let berkas: THREE.BufferGeometry | null = null;
export const BERKAS_KERETA = () =>
  (berkas ??= new THREE.CylinderGeometry(4.2, 0.35, 34, 28, 1, true)
    .rotateZ(-Math.PI / 2)
    .translate(17, 0, 0)
    .rotateY(0.045)
    .translate(XE + 0.1, 0, 1.6));

const mentah = (hex: string) => `vec3(${[1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4))})`;
const siangMalam = (k: "kerikil" | "bantalan" | "rel") => `mix(${mentah(PALET.terang[k])}, ${mentah(PALET.gelap[k])}, malam)`;
export const SETENGAH_BALAS = 1.7;
export const BAHAN_REL = new THREE.ShaderMaterial({
  uniforms: { malam: MALAM },
  vertexShader: `attribute vec2 letak;
varying vec2 vLetak;
void main() {
  vLetak = letak;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragmentShader: `uniform float malam;
varying vec2 vLetak;
void main() {
  vec2 e = fwidth(vLetak);
  float y = abs(vLetak.y);
  float bantalan = smoothstep(-e.x, e.x, 0.12 - 0.6 * abs(fract(vLetak.x / 0.6) - 0.5));
  bantalan = mix(bantalan, 0.4, smoothstep(0.12, 0.4, e.x)) * (1.0 - smoothstep(1.2, 1.2 + e.y, y));
  vec3 w = mix(${siangMalam("kerikil")}, ${siangMalam("bantalan")}, bantalan);
  w = mix(w, ${siangMalam("rel")}, 1.0 - smoothstep(0.036, 0.036 + e.y, abs(y - 0.5335)));
  gl_FragColor = vec4(w, 1.0);
}`,
});

let tiangGeo: THREE.BufferGeometry | null = null;
export const TIANG = () =>
  (tiangGeo ??= mergeGeometries(
    [
      new THREE.BoxGeometry(0.7, 0.7, 0.4).translate(0, 2.75, 0.2),
      new THREE.BoxGeometry(0.26, 0.05, 7.2).translate(0, 2.64, 3.6),
      new THREE.BoxGeometry(0.26, 0.05, 7.2).translate(0, 2.86, 3.6),
      new THREE.BoxGeometry(0.05, 0.2, 7.2).translate(0, 2.75, 3.6),
      new THREE.BoxGeometry(0.1, 2.9, 0.1).translate(0, 1.4, 6.2),
      new THREE.BoxGeometry(0.07, 2.9, 0.07).translate(0, 1.4, 5.2),
      new THREE.BoxGeometry(0.06, 2.5, 0.06).rotateX(-0.42).translate(0, 1.5, 5.7),
      ...[1.9, 2.1, 2.3].flatMap((y) => [5.2, 6.2].map((z) => new THREE.BoxGeometry(0.22, 0.08, 0.22).translate(0, y, z))),
    ].map((g) => {
      g.deleteAttribute("uv");
      return g;
    }),
  ));
export const JARAK_TIANG = 50;
export const TIANG_MAKS = 600;
export const TINGGI_KAWAT = [5.2, 6.2];

let palangCetak: { tiang: Cetak; lengan: Cetak; gardu: Cetak } | null = null;
export const PALANG = () => {
  if (palangCetak) return palangCetak;
  const t = new Rakit();
  for (let k = 0; k < 8; k++) t.kotak(["cat", k % 2 ? "#f4f4f2" : "#1c1c1c"], -0.08, 0.08, -4.28, -4.12, k * 0.4, Math.min(3, (k + 1) * 0.4));
  t.kotak(["cat", "#d9d4c5"], -0.6, 0, -4.8, -4.32, 0, 0.85);
  for (const dy of [-0.32, 0.32]) {
    t.kotak(HITAM, 0.08, 0.3, -4.35 + dy, -4.05 + dy, 2.3, 2.6);
    t.kotak(HITAM, 0.3, 0.44, -4.35 + dy, -4.05 + dy, 2.58, 2.62);
  }
  t.kotak(HITAM, 0.06, 0.1, -4.75, -3.65, 2.22, 2.68);
  for (const s of [-1, 1]) {
    t.batang(["cat", "#d01f1f"], [0.13, -4.75, 3.25 - s * 0.35], [0.13, -3.65, 3.25 + s * 0.35], 0.2);
    t.batang(["cat", "#f4f4f2"], [0.17, -4.72, 3.25 - s * 0.33], [0.17, -3.68, 3.25 + s * 0.33], 0.13);
  }
  const l = new Rakit();
  for (let k = 0; k < 13; k++) l.kotak(["cat", k % 2 ? "#f4f4f2" : "#d01f1f"], -0.05, 0.05, k * 0.6, (k + 1) * 0.6, -0.07, 0.07);
  l.kotak(["cat", "#3a3e43"], -0.12, 0.12, -0.7, 0, -0.15, 0.15);
  const g = new Rakit();
  g.kotak(["cat", "#ece4d0"], 1, 3.4, -8, -5.6, 0, 2.5);
  g.kotak(KACA, 1.4, 3.0, -5.63, -5.57, 1.2, 2.0);
  g.kotak(KACA, 0.96, 1.04, -7.4, -6.2, 1.2, 2.0);
  g.kotak(["cat", "#5b3a29"], 3.38, 3.44, -7.6, -6.8, 0, 2.1);
  g.kotak(["cat", "#b5462f"], 0.8, 3.6, -8.2, -5.4, 2.5, 2.72);
  return (palangCetak = { tiang: t.bagian(), lengan: l.bagian(), gardu: g.bagian() });
};

let kilau: { geo: THREE.PlaneGeometry; mat: THREE.MeshBasicMaterial } | null = null;
export const KILAU = () => {
  if (kilau) return kilau;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.2, "rgba(255,255,255,0.7)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return (kilau = {
    geo: new THREE.PlaneGeometry(1, 1),
    mat: new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  });
};

export const BAHAN_POHON = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
let pohonGeo: THREE.BufferGeometry[] | null = null;
export const POHON = () => {
  if (pohonGeo) return pohonGeo;
  const w = new THREE.Color();
  const warnai = (g: THREE.BufferGeometry, bawah: string, atas = bawah) => {
    const x = g.index ? g.toNonIndexed() : g;
    x.deleteAttribute("uv");
    const p = x.getAttribute("position");
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < p.count; i++) {
      z0 = Math.min(z0, p.getZ(i));
      z1 = Math.max(z1, p.getZ(i));
    }
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      w.copy(keWarna(bawah)).lerp(keWarna(atas), (p.getZ(i) - z0) / (z1 - z0 || 1));
      c.set([w.r, w.g, w.b], i * 3);
    }
    x.setAttribute("color", new THREE.BufferAttribute(c, 3));
    return x;
  };
  const tegak = (r0: number, r1: number, h: number, segi: number, tingkat = 1) =>
    new THREE.CylinderGeometry(r0, r1, h, segi, tingkat, true).rotateX(Math.PI / 2).translate(0, 0, h / 2);
  const rindang = mergeGeometries([
    warnai(tegak(0.17, 0.28, 3.4, 6), "#3f2d1f", "#6b4f37"),
    ...[
      [0, 0, 4.9, 2.5],
      [1.3, 0.6, 4.2, 1.8],
      [-1.1, -0.8, 4.4, 1.9],
      [0.3, -0.2, 6.1, 1.7],
    ].map(([x, y, z, r]) => warnai(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z), "#284f24", "#62a248")),
  ]);
  const batang = tegak(0.13, 0.2, 8, 5, 4);
  const p = batang.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.9 * (p.getZ(i) / 8) ** 2);
  const kelapa = mergeGeometries([
    warnai(batang, "#6e5d47", "#9a8668"),
    ...Array.from({ length: 7 }, (_, k) =>
      warnai(
        new THREE.BoxGeometry(3.2, 0.5, 0.05)
          .translate(1.6, 0, 0)
          .rotateY(0.35 + (k % 2) * 0.25)
          .rotateZ((k / 7) * Math.PI * 2 + 0.3)
          .translate(0.9, 0, 8),
        "#3a6f27",
        "#6fa83d",
      ),
    ),
    warnai(new THREE.IcosahedronGeometry(0.45, 0).translate(0.9, 0, 7.7), "#5a4620"),
  ]);
  return (pohonGeo = [rindang, kelapa]);
};
