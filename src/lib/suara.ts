export type Bunyi = { dalam: boolean; kereta: { no: string; jarak: number; laju: number; pintu: number } | null };
export type Bel = "panjang" | "pendek" | "kereta";

const VOLUME = 0.35;
const JANGKAU_M = 90;
const PANJANG_REL_M = 25;
const KLAKSON_M = 180;
const REDAM_BICARA = 0.4;
const TUNGGU_BICARA_MS = 14_000;
const MS_PER_HURUF = 68;
const LAMA_BEL = { panjang: 8.7, pendek: 4.35, kereta: 1.1 };

export const lamaBaca = (teks: string) => teks.length * MS_PER_HURUF + 900;

const suaraIndonesia = () => {
  const semua = window.speechSynthesis?.getVoices().filter((x) => /^id/i.test(x.lang)) ?? [];
  return semua.find((x) => /natural|online/i.test(x.name)) ?? semua.find((x) => /google|gadis|damayanti/i.test(x.name)) ?? semua[0];
};

export function mesinSuara() {
  const ctx = new AudioContext();
  const utama = ctx.createGain();
  const latar = ctx.createGain();
  utama.gain.value = 0;
  latar.connect(utama).connect(ctx.destination);

  const desis = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = desis.getChannelData(0);
  for (let i = 0, lalu = 0; i < data.length; i++) data[i] = lalu = (lalu + 0.06 * (Math.random() * 2 - 1)) / 1.02;
  const putih = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  putih.getChannelData(0).forEach((_, i, x) => (x[i] = Math.random() * 2 - 1));

  const saring = (jenis: BiquadFilterType, hz: number) => {
    const f = ctx.createBiquadFilter();
    f.type = jenis;
    f.frequency.value = hz;
    return f;
  };
  const lapis = (buffer: AudioBuffer, jenis: BiquadFilterType, hz: number) => {
    const sumber = ctx.createBufferSource();
    const kuat = ctx.createGain();
    sumber.buffer = buffer;
    sumber.loop = true;
    kuat.gain.value = 0;
    sumber.connect(saring(jenis, hz)).connect(kuat).connect(latar);
    sumber.start();
    return kuat.gain;
  };

  const peron = lapis(desis, "lowpass", 900);
  const ramai = lapis(putih, "bandpass", 520);
  const deru = lapis(desis, "lowpass", 220);
  const motor = ctx.createOscillator();
  const kuatMotor = ctx.createGain();
  motor.type = "triangle";
  kuatMotor.gain.value = 0;
  motor.connect(saring("lowpass", 1200)).connect(kuatMotor).connect(latar);
  motor.start();

  const sekali = (buffer: AudioBuffer, jenis: BiquadFilterType, hz: number, kuat: number, lama: number, tunda = 0) => {
    const sumber = ctx.createBufferSource();
    const g = ctx.createGain();
    const t = ctx.currentTime + tunda;
    sumber.buffer = buffer;
    g.gain.setValueAtTime(kuat, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + lama);
    sumber.connect(saring(jenis, hz)).connect(g).connect(latar);
    sumber.start(t, Math.random() * 0.4, lama);
  };
  const nada = (hz: number, tunda: number, kuat: number, ke: AudioNode = latar) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime + tunda;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(kuat, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    o.connect(g).connect(ke);
    o.start(t);
    o.stop(t + 0.75);
  };

  const klakson = (kuat: number) => {
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(kuat, t + 0.12);
    g.gain.setValueAtTime(kuat, t + 1);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    g.connect(saring("lowpass", 1100)).connect(latar);
    for (const hz of [311, 370]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = hz;
      o.connect(g);
      o.start(t);
      o.stop(t + 1.55);
    }
  };

  const batal = new AbortController();
  let isiBel: AudioBuffer | null = null;
  fetch("/bunyi/bel.mp3", { signal: batal.signal })
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
    .then((isi) => ctx.decodeAudioData(isi))
    .then(
      (isi) => (isiBel = isi),
      () => {},
    );

  window.speechSynthesis?.getVoices();
  let noLalu: string | undefined;
  let diklakson = "";
  let jarakLalu = Infinity;
  let pintuLalu = 0;
  let arah = 0;
  let sambungan = 0;
  let waktuLalu = ctx.currentTime;

  const tunda = new Set<number>();
  let bebas = 0;
  let belBunyi: AudioBufferSourceNode | null = null;
  const nanti = (ms: number, f: () => void) => {
    const id = window.setTimeout(() => {
      tunda.delete(id);
      f();
    }, ms);
    tunda.add(id);
  };
  const redam = (nyala: boolean) => latar.gain.setTargetAtTime(nyala ? REDAM_BICARA : 1, ctx.currentTime, 0.3);
  const hening = () => {
    for (const id of tunda) clearTimeout(id);
    tunda.clear();
    bebas = 0;
    belBunyi?.stop();
    belBunyi = null;
    redam(false);
    window.speechSynthesis?.cancel();
  };
  const bunyikanBel = (bel: Bel) => {
    if (bel === "kereta") {
      nada(659, 0, 0.4, utama);
      nada(523, 0.4, 0.4, utama);
      return;
    }
    if (!isiBel) return;
    const g = ctx.createGain();
    const akhir = ctx.currentTime + LAMA_BEL[bel];
    belBunyi = ctx.createBufferSource();
    belBunyi.buffer = isiBel;
    g.gain.setValueAtTime(0.8, ctx.currentTime);
    g.gain.setValueAtTime(0.8, akhir - 0.15);
    g.gain.linearRampToValueAtTime(0, akhir);
    belBunyi.connect(g).connect(utama);
    belBunyi.start();
    belBunyi.stop(akhir + 0.02);
  };
  const bicara = (teks: string) => {
    const suara = suaraIndonesia();
    if (!suara) return;
    const u = new SpeechSynthesisUtterance(teks);
    Object.assign(u, { voice: suara, lang: suara.lang, rate: 0.96, pitch: 1.05, volume: 1 });
    window.speechSynthesis.speak(u);
  };

  return {
    atur({ dalam, kereta }: Bunyi, bisu: boolean) {
      if (ctx.state === "suspended" && !document.hidden) void ctx.resume();
      if (ctx.state === "running" && document.hidden) void ctx.suspend();
      const t = ctx.currentTime;
      const dt = t - waktuLalu;
      waktuLalu = t;
      const halus = (p: AudioParam, x: number) => p.setTargetAtTime(x, t, 0.25);
      halus(utama.gain, bisu ? 0 : VOLUME);
      const dekat = kereta ? (dalam ? 1 : Math.max(0, 1 - kereta.jarak / JANGKAU_M) ** 2) : 0;
      const laju = kereta?.laju ?? 0;
      const cepat = Math.min(1, laju / 70);
      halus(peron, dalam ? 0.06 : 0.5);
      halus(ramai, dalam ? 0.004 : 0.012 + 0.006 * Math.sin(t * 0.7) * Math.sin(t * 0.23));
      halus(deru, dekat * (0.15 + 1.4 * cepat));
      halus(kuatMotor.gain, dekat * Math.min(1, laju / 12) * (0.035 - 0.02 * cepat));
      motor.frequency.setTargetAtTime(170 + 9 * laju, t, 0.2);

      sambungan += (laju / 3.6) * dt;
      if (sambungan >= PANJANG_REL_M) {
        sambungan %= PANJANG_REL_M;
        if (dekat > 0 && !bisu) for (const tunda of [0, 0.11]) sekali(desis, "lowpass", 600, 2.2 * dekat, 0.09, tunda);
      }

      const jarak = kereta?.jarak ?? Infinity;
      if (kereta?.no !== noLalu) {
        noLalu = kereta?.no;
        jarakLalu = jarak;
        pintuLalu = kereta?.pintu ?? 0;
        arah = 0;
      }
      if (!dalam && kereta && kereta.no !== diklakson && laju > 8 && jarak < KLAKSON_M && jarak < jarakLalu) {
        diklakson = kereta.no;
        klakson(0.09 * (1 - jarak / (2 * KLAKSON_M)));
      }
      jarakLalu = jarak;

      const pintu = kereta?.pintu ?? 0;
      const gerak = Math.sign(pintu - pintuLalu);
      pintuLalu = pintu;
      if (!gerak || gerak === arah || dekat < 0.3) return;
      arah = gerak;
      if (gerak < 0) {
        nada(880, 0, 0.18 * dekat);
        nada(660, 0.35, 0.18 * dekat);
      }
      const tunda = gerak < 0 ? 0.8 : 0;
      sekali(putih, "highpass", 2500, 0.12 * dekat, 0.6, tunda);
      sekali(desis, "lowpass", 300, 1.6 * dekat, 0.18, tunda + 0.6);
    },
    umumkan(teks: string, bel: Bel) {
      const kini = performance.now();
      const mulai = Math.max(kini, bebas);
      if (mulai - kini > TUNGGU_BICARA_MS) return null;
      const lamaBel = LAMA_BEL[bel] * 1000;
      const lama = lamaBel + lamaBaca(teks);
      bebas = mulai + lama;
      nanti(mulai - kini, () => {
        redam(true);
        bunyikanBel(bel);
      });
      nanti(mulai - kini + lamaBel, () => bicara(teks));
      nanti(mulai - kini + lama, () => redam(bebas > performance.now() + 50));
      return { tunda: mulai - kini, lama };
    },
    hening,
    buang() {
      hening();
      batal.abort();
      void ctx.close();
    },
  };
}
