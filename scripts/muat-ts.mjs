import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const SRC = new URL("../src/", import.meta.url);

registerHooks({
  resolve(nama, konteks, lanjut) {
    if (!/^(@\/|\.)/.test(nama)) return lanjut(nama, konteks);
    const alamat = nama.startsWith("@/") ? new URL(nama.slice(2), SRC) : new URL(nama, konteks.parentURL);
    if (alamat.pathname.endsWith(".json")) return { url: alamat.href, importAttributes: { type: "json" }, shortCircuit: true };
    const ts = `${alamat.href}.ts`;
    return lanjut(existsSync(fileURLToPath(ts)) ? ts : alamat.href, konteks);
  },
});
