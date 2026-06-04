import fs from "fs";
import path from "path";

const SR = 44100;
const OUT = path.join(process.cwd(), "public", "sfx");
fs.mkdirSync(OUT, { recursive: true });

// deterministic PRNG
let seed = 1337;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

const writeWav = (name, samples) => {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE((s * 32767) | 0, 44 + i * 2);
  }
  fs.writeFileSync(path.join(OUT, name), buf);
  console.log(name, (n / SR).toFixed(2) + "s");
};

const gen = (dur, fn) => {
  const n = Math.floor(dur * SR);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = fn(i / SR, i);
  return a;
};
const TAU = Math.PI * 2;

// 1) place thud — deep "kerr-chunk" + metallic ring
writeWav(
  "place_thud.wav",
  gen(0.7, (t) => {
    const click = t < 0.012 ? (rnd() * 2 - 1) * Math.exp(-t * 400) * 0.6 : 0;
    const body = Math.sin(TAU * 62 * t) * Math.exp(-t * 7) * 0.9;
    const sub = Math.sin(TAU * 40 * t) * Math.exp(-t * 5) * 0.5;
    const ring =
      (Math.sin(TAU * 180 * t) * 0.2 + Math.sin(TAU * 245 * t) * 0.15) *
      Math.exp(-t * 9);
    return click + body + sub + ring;
  }),
);

// 2) servo whir — buzzy harmonic tone with vibrato
writeWav(
  "servo.wav",
  gen(0.6, (t) => {
    const f = 320 * (1 + 0.04 * Math.sin(TAU * 28 * t));
    let s = 0;
    for (let h = 1; h <= 4; h++) s += Math.sin(TAU * f * h * t) / h;
    const env = Math.min(1, t * 20) * Math.exp(-t * 2.2);
    const hiss = (rnd() * 2 - 1) * 0.05;
    return (s * 0.18 + hiss) * env;
  }),
);

// 3) zip-snap — magnetic upward sweep + sharp snap
writeWav(
  "zip_snap.wav",
  gen(0.35, (t) => {
    const f = 200 + (1400 - 200) * Math.min(1, t / 0.18);
    const sweep = Math.sin(TAU * f * t) * 0.4 * Math.exp(-t * 3);
    const snap =
      Math.abs(t - 0.2) < 0.012
        ? (rnd() * 2 - 1) * 0.8 * Math.exp(-Math.abs(t - 0.2) * 300)
        : 0;
    const ring = Math.sin(TAU * 900 * t) * Math.exp(-t * 14) * 0.2;
    return sweep + snap + ring;
  }),
);

// 4) electric arc — flickering high-freq crackle
writeWav(
  "arc.wav",
  gen(0.3, (t) => {
    const flick = 0.5 + 0.5 * Math.sin(TAU * 60 * t) * Math.sin(TAU * 123 * t);
    const noise = rnd() * 2 - 1;
    return noise * flick * 0.35 * Math.exp(-t * 8);
  }),
);

// 5) assembly clicks — rapid metal ticks over hydraulic hiss
{
  const a = gen(1.9, (t) => {
    const hiss = (rnd() * 2 - 1) * 0.06 * (0.5 + 0.5 * Math.sin(TAU * 1.5 * t));
    return hiss;
  });
  for (let c = 0; c < 26; c++) {
    const ct = 0.05 + rnd() * 1.7;
    const f = 1500 + rnd() * 1900;
    const start = Math.floor(ct * SR);
    const len = Math.floor(0.035 * SR);
    for (let i = 0; i < len; i++) {
      const tt = i / SR;
      const v = Math.sin(TAU * f * tt) * Math.exp(-tt * 120) * 0.5;
      if (start + i < a.length) a[start + i] += v;
    }
  }
  writeWav("clicks.wav", a);
}

// 6) magnetic drone — pulsating build to crescendo
writeWav(
  "drone_build.wav",
  gen(2.3, (t) => {
    const ramp = Math.min(1, t / 2.0);
    const trem = 0.7 + 0.3 * Math.sin(TAU * (6 + 8 * ramp) * t);
    const low = Math.sin(TAU * 60 * t) + Math.sin(TAU * 90 * t) * 0.7;
    const whine = Math.sin(TAU * (200 + 320 * ramp) * t) * 0.15 * ramp;
    return (low * 0.4 * trem + whine) * (ramp * ramp);
  }),
);

// 7) weld bzzt -> thud -> chime
writeWav(
  "weld_chime.wav",
  gen(1.9, (t) => {
    let s = 0;
    if (t < 0.3) {
      const f = 1200 + (rnd() * 2 - 1) * 200;
      s += Math.sin(TAU * f * t) * 0.16 * (0.5 + 0.5 * Math.sin(TAU * 90 * t));
    }
    const td = t - 0.28;
    if (td > 0)
      s +=
        Math.sin(TAU * 58 * td) * Math.exp(-td * 8) * 0.8 +
        Math.sin(TAU * 38 * td) * Math.exp(-td * 6) * 0.4;
    const cd = t - 0.34;
    if (cd > 0) {
      const parts = [880, 1320, 1760, 2640];
      const amps = [0.5, 0.3, 0.18, 0.08];
      let c = 0;
      for (let k = 0; k < parts.length; k++)
        c += Math.sin(TAU * parts[k] * cd) * amps[k];
      s += c * Math.exp(-cd * 2.2) * 0.5;
    }
    return s;
  }),
);

// 8) laser engrave — FM buzz with fast AM + end click
writeWav(
  "laser_engrave.wav",
  gen(1.6, (t) => {
    const env = Math.min(1, t * 30) * (t < 1.4 ? 1 : Math.exp(-(t - 1.4) * 20));
    const buzz = Math.sin(TAU * 2200 * t + 6 * Math.sin(TAU * 55 * t));
    const am = 0.5 + 0.5 * Math.sin(TAU * 70 * t);
    const sparkle = (rnd() * 2 - 1) * 0.08;
    let s = (buzz * 0.16 * am + sparkle) * env;
    const cd = t - 1.45;
    if (cd > 0 && cd < 0.03) s += (rnd() * 2 - 1) * 0.6 * Math.exp(-cd * 150);
    return s;
  }),
);

// 9) ambient lab hum bed (full length)
writeWav(
  "ambient_hum.wav",
  gen(16, (t) => {
    const hum = Math.sin(TAU * 50 * t) * 0.05 + Math.sin(TAU * 100 * t) * 0.025;
    const air = (rnd() * 2 - 1) * 0.012;
    return hum + air;
  }),
);

console.log("SFX written to", OUT);
