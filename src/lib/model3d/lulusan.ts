import * as THREE from "three";

const LAYAR = "varying vec2 vUv;\nvoid main() {\n  vUv = uv;\n  gl_Position = vec4(position.xy, 0.0, 1.0);\n}";
export type Lulusan = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

export function buatLulusan(renderer: THREE.WebGLRenderer) {
  const segitiga = new THREE.BufferGeometry();
  segitiga.setAttribute("position", new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
  segitiga.setAttribute("uv", new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
  const kamera = new THREE.Camera();
  const semua = new THREE.Group();
  return {
    lulusan(uniforms: Record<string, THREE.IUniform>, fragmen: string, tambah = false): Lulusan {
      const m = new THREE.Mesh(
        segitiga,
        new THREE.ShaderMaterial({
          uniforms,
          vertexShader: LAYAR,
          fragmentShader: `varying vec2 vUv;\n${fragmen}`,
          depthTest: false,
          depthWrite: false,
          blending: tambah ? THREE.AdditiveBlending : THREE.NoBlending,
        }),
      );
      m.frustumCulled = false;
      semua.add(m);
      return m;
    },
    jalankan(l: Lulusan, ke: THREE.WebGLRenderTarget | null) {
      renderer.setRenderTarget(ke);
      renderer.render(l, kamera);
    },
    susun(sasaran: THREE.WebGLRenderTarget, keLayar?: Lulusan) {
      renderer.setRenderTarget(sasaran);
      const siap = [renderer.compileAsync(semua, kamera)];
      renderer.setRenderTarget(null);
      if (keLayar) siap.push(renderer.compileAsync(keLayar, kamera));
      return Promise.all(siap);
    },
    buang() {
      segitiga.dispose();
      for (const m of semua.children as Lulusan[]) m.material.dispose();
    },
  };
}
