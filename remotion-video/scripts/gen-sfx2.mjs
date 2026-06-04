import fs from "fs";
import path from "path";

const SR = 44100;
const OUT = path.join(process.cwd(), "public", "sfx");
fs.mkdirSync(OUT, { recursive: true });

let seed = 9001;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const TAU = Math.PI * 2;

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

// Ambient evolving pad — stacked detuned low sines, slow movement
writeWav(
  "pad.wav",
  gen(10, (t) => {
    const fs2 = [55, 55.25, 82.4, 110, 164.8, 220.5];
    let s = 0;
    for (const f of fs2) s += Math.sin(TAU * f * t + Math.sin(TAU * 0.05 * f * 0.01 * t));
    s /= fs2.length;
    const lfo = 0.6 + 0.4 * Math.sin(TAU * 0.07 * t);
    const env = Math.min(1, t / 3) * Math.min(1, (10 - t) / 2.2);
    const air = (rnd() * 2 - 1) * 0.01;
    return (s * 0.24 * lfo + air) * env;
  }),
);

// Riser — accelerating airy build into the impact
writeWav(
  "riser.wav",
  gen(2.3, (t) => {
    const p = t / 2.3;
    const noise = rnd() * 2 - 1;
    const sweep = Math.sin(TAU * (180 + 1700 * p * p) * t) * 0.14 * p;
    const env = p * p;
    return (noise * 0.22 + sweep) * env;
  }),
);

// Impact — deep cinematic boom with pitch drop
writeWav(
  "impact.wav",
  gen(2.0, (t) => {
    const sub = Math.sin(TAU * 42 * t + 2.5 * Math.exp(-t * 8)) * Math.exp(-t * 2.2);
    const body = Math.sin(TAU * 70 * t) * Math.exp(-t * 4) * 0.55;
    const click = t < 0.02 ? (rnd() * 2 - 1) * Math.exp(-t * 300) * 0.5 : 0;
    const rumble = (rnd() * 2 - 1) * 0.04 * Math.exp(-t * 3);
    return sub * 0.92 + body + click + rumble;
  }),
);

// Shimmer — bell-like inharmonic reveal
writeWav(
  "shimmer.wav",
  gen(2.6, (t) => {
    const parts = [1318, 1760, 2217, 2637, 3520];
    const amps = [0.5, 0.35, 0.25, 0.18, 0.1];
    let s = 0;
    for (let k = 0; k < parts.length; k++)
      s += Math.sin(TAU * parts[k] * t) * amps[k] * Math.exp(-t * (1.4 + k * 0.3));
    const env = Math.min(1, t * 40);
    const sparkle = (rnd() * 2 - 1) * 0.03 * Math.exp(-t * 2);
    return s * 0.18 * env + sparkle * env;
  }),
);

// Whoosh — soft airy light sweep
writeWav(
  "whoosh.wav",
  gen(0.8, (t) => {
    const env = Math.sin(Math.PI * Math.min(1, t / 0.8));
    const noise = rnd() * 2 - 1;
    return noise * 0.18 * env;
  }),
);

console.log("cinematic SFX written");
