import { BAHAN } from "./rakit";
import { MALAM, PINTU } from "./interior";
import { LAMPU_PERON, SINAR } from "./stasiun";
import { BAYANGAN, SOROT, BAYANG_BULAT } from "./properti";
import * as THREE from "three";
import { arahCahaya, faktorSenja, faktorSiang, redup } from "@/lib/langit";

// Matahari/bulan, langit, dan nyala lampu mengikuti jam jadwal.
export function buatCahaya(scene: THREE.Scene, gelap: boolean) {
  const langit = new THREE.HemisphereLight(0xffffff, 0x50555c, 1);
  const matahari = new THREE.DirectionalLight(0xffffff, 1);
  scene.add(langit, matahari);
  let tema = gelap ? 0.55 : 1;
  const C = (hex: string) => new THREE.Color(hex);
  const SIANG = C("#fff4e2");
  const SENJA = C("#ffad66");
  const BULAN = C("#8fa6ff");
  const LANGIT_SIANG = C("#d6e6ff");
  const LANGIT_SENJA = C("#ffc9a0");
  const LANGIT_MALAM = C("#2c3a6a");
  const TANAH_SIANG = C("#7d725f");
  const TANAH_MALAM = C("#16171d");
  const KACA_SIANG = C("#0b1e36");
  const KACA_MALAM = C("#ffbf66");
  // warna pengali interior gerbong: redup di siang hari, lampu hangat di malam hari
  const DALAM_SIANG = C("#8a949d");
  const DALAM_MALAM = C("#ffe6c2");
  const LAMPU_MATI = C("#9aa0a6");
  const LAMPU_NYALA = C("#ffe2a8");
  const arahMatahari = new THREE.Vector3();

  const atur = (menit: number, mendung: number) => {
    const f = faktorSiang(menit) * redup(mendung);
    const senja = faktorSenja(menit) * (1 - mendung);
    const malam = 1 - f;
    langit.intensity = 1.15 * tema * (0.3 + 0.7 * f);
    langit.color.copy(LANGIT_MALAM).lerp(LANGIT_SIANG, f).lerp(LANGIT_SENJA, 0.5 * senja);
    langit.groundColor.copy(TANAH_MALAM).lerp(TANAH_SIANG, f);
    matahari.intensity = 2.3 * tema * (0.15 + 0.85 * f);
    matahari.color.copy(BULAN).lerp(SIANG, f).lerp(SENJA, 0.8 * senja);
    arahMatahari.copy(matahari.position.copy(arahCahaya(menit)));
    scene.environmentIntensity = tema * (0.25 + 0.75 * f);
    const { kaca, ruang, kabin } = BAHAN() as Record<string, THREE.MeshStandardMaterial>;
    kaca.emissive.copy(KACA_SIANG).lerp(KACA_MALAM, malam);
    kaca.emissiveIntensity = 1 - 0.45 * malam;
    MALAM.value = malam;
    for (const k of [kaca, ruang, kabin].map(PINTU) as THREE.MeshStandardMaterial[]) {
      k.emissive.copy(DALAM_SIANG).lerp(DALAM_MALAM, malam);
      k.emissiveIntensity = 1;
    }
    SOROT().mat.opacity = 0.6 * malam;
    SOROT().mat.visible = malam > 0.05;
    BAYANGAN().mat.opacity = 0.18 + 0.32 * f;
    BAYANG_BULAT().mat.opacity = 0.1 + 0.3 * f;
    LAMPU_PERON.color.copy(LAMPU_MATI).lerp(LAMPU_NYALA, malam);
    SINAR().mat.opacity = 0.45 * malam;
    SINAR().mat.visible = malam > 0.05;
    return f;
  };
  const aturTema = (g: boolean) => {
    tema = g ? 0.55 : 1;
  };
  return { arahMatahari, atur, aturTema };
}
