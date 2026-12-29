import assert from "node:assert/strict";
import test from "node:test";
import { gpuLemah } from "@/lib/peta/mutu";

test("GPU yang dimulai dari mutu rendah", () => {
  for (const nama of [
    "",
    "ANGLE (Intel, Intel(R) UHD Graphics 630 Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "Adreno (TM) 619",
    "Mali-G57 MC2",
    "PowerVR Rogue GE8320",
    "Google SwiftShader",
  ])
    assert.equal(gpuLemah(nama), true, nama);
});

test("GPU yang dimulai dari mutu penuh", () => {
  for (const nama of [
    "Apple GPU",
    "ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)",
    "Adreno (TM) 740",
    "ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)",
  ])
    assert.equal(gpuLemah(nama), false, nama);
});
