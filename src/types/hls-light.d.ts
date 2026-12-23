// paket hls.js/light tidak menyertakan berkas tipe sendiri
declare module "hls.js/light" {
  export { default } from "hls.js";
}
