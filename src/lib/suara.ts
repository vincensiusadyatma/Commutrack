export type Bunyi = { dalam: boolean; kereta: { no: string; jarak: number; laju: number; pintu: number } | null };

const VOLUME = 0.35;
const JANGKAU_M = 90;
const PANJANG_REL_M = 25;
const KLAKSON_M = 180;

export function mesinSuara() {
  const ctx = new AudioContext();
  const utama = ctx.createGain();
  utama.gain.value = 0;
  utama.connect(ctx.destination);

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
    sumber.connect(saring(jenis, hz)).connect(kuat).connect(utama);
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
  motor.connect(saring("lowpass", 1200)).connect(kuatMotor).connect(utama);
  motor.start();

  const sekali = (buffer: AudioBuffer, jenis: BiquadFilterType, hz: number, kuat: number, lama: number, tunda = 0) => {
    const sumber = ctx.createBufferSource();
    const g = ctx.createGain();
    const t = ctx.currentTime + tunda;
    sumber.buffer = buffer;
    g.gain.setValueAtTime(kuat, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + lama);
    sumber.connect(saring(jenis, hz)).connect(g).connect(utama);
    sumber.start(t, Math.random() * 0.4, lama);
  };
  const nada = (hz: number, tunda: number, kuat: number) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime + tunda;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(kuat, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    o.connect(g).connect(utama);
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
    g.connect(saring("lowpass", 1100)).connect(utama);
    for (const hz of [311, 370]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = hz;
      o.connect(g);
      o.start(t);
      o.stop(t + 1.55);
    }
  };

  window.speechSynthesis?.getVoices();
  let noLalu: string | undefined;
  let diklakson = "";
  let jarakLalu = Infinity;
  let pintuLalu = 0;
  let arah = 0;
  let sambungan = 0;
  let waktuLalu = ctx.currentTime;

  let tundaBicara = 0;
  const diam = () => {
    clearTimeout(tundaBicara);
    window.speechSynthesis?.cancel();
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
    umumkan(teks: string) {
      [392, 523, 659, 587].forEach((hz, i) => {
        nada(hz, i * 0.32, 0.14);
        nada(hz * 2, i * 0.32, 0.025);
      });
      clearTimeout(tundaBicara);
      tundaBicara = window.setTimeout(() => {
        const bicara = window.speechSynthesis;
        const suara = bicara?.getVoices().find((x) => x.lang.toLowerCase().startsWith("id"));
        if (!suara) return;
        const u = new SpeechSynthesisUtterance(teks);
        Object.assign(u, { voice: suara, lang: suara.lang, rate: 0.95, volume: 0.6 });
        bicara.cancel();
        bicara.speak(u);
      }, 1800);
    },
    diam,
    buang() {
      diam();
      void ctx.close();
    },
  };
}
