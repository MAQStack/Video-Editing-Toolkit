import fs from "fs";
import path from "path";

const SR = 44100;
const FPS = 30;
const FRAMES = 302;
const SFX = path.join(process.cwd(), "public", "sfx");
fs.mkdirSync(SFX, { recursive: true });

let seed = 7777;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const TAU = Math.PI * 2;
const gen = (dur, fn) => {
  const n = Math.floor(dur * SR);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = fn(i / SR, i);
  return a;
};

// ---------- robotic sound design ----------
const boot = gen(0.7, (t) => {
  const click = t < 0.015 ? (rnd() * 2 - 1) * Math.exp(-t * 300) * 0.5 : 0;
  const hum = Math.sin(TAU * (80 + 120 * Math.min(1, t / 0.5)) * t) * Math.min(1, t * 8) * Math.exp(-t * 1.2) * 0.4;
  const whine = Math.sin(TAU * (400 + 1200 * Math.min(1, t / 0.6)) * t) * 0.08 * Math.min(1, t * 4) * Math.exp(-t * 2);
  return click + hum + whine;
});

const charge = gen(2.2, (t) => {
  const p = t / 2.2;
  let s = 0;
  for (const d of [0, 0.011, -0.013]) {
    const f = 120 * (1 + d) * Math.pow(2, p * 2.2);
    s += Math.sin(TAU * f * t);
  }
  s /= 3;
  const shimmer = Math.sin(TAU * (2000 + 1500 * p) * t) * 0.06 * p;
  const trem = 0.7 + 0.3 * Math.sin(TAU * (8 + 22 * p) * t);
  return (s * 0.3 * trem + shimmer) * (p * p);
});

const beep = (freq) =>
  gen(0.09, (t) => {
    const sq = Math.sign(Math.sin(TAU * freq * t)) * 0.45 + Math.sin(TAU * freq * t) * 0.45;
    const env = Math.min(1, t * 60) * Math.exp(-t * 30);
    return sq * 0.22 * env;
  });
const beep1 = beep(1320);
const beep2 = beep(1760);

const clunk = gen(0.5, (t) => {
  const thud = Math.sin(TAU * 60 * t) * Math.exp(-t * 9) * 0.8 + Math.sin(TAU * 40 * t) * Math.exp(-t * 7) * 0.5;
  const metal = t < 0.05 ? (rnd() * 2 - 1) * Math.exp(-t * 60) * 0.5 : 0;
  const ring = (Math.sin(TAU * 220 * t) * 0.15 + Math.sin(TAU * 330 * t) * 0.1) * Math.exp(-t * 12);
  return thud + metal + ring;
});

const surge = gen(0.4, (t) => {
  const sweep = Math.sin(TAU * (1800 * Math.exp(-t * 6) + 200) * t) * 0.3 * Math.exp(-t * 5);
  const crackle = (rnd() * 2 - 1) * 0.2 * Math.exp(-t * 10) * (0.5 + 0.5 * Math.sin(TAU * 80 * t));
  return sweep + crackle;
});

const bell = (f, t) => {
  if (t < 0) return 0;
  const parts = [1, 2.01, 3.0];
  const amps = [1, 0.4, 0.2];
  let v = 0;
  for (let k = 0; k < parts.length; k++) v += Math.sin(TAU * f * parts[k] * t) * amps[k];
  return v * Math.exp(-t * 2.6) * 0.5;
};
const confirm = gen(1.2, (t) => (bell(587.33, t) + bell(880, t - 0.18)) * 0.4);

const drone = gen(10, (t) => {
  const lfo = 0.6 + 0.4 * Math.sin(TAU * 0.08 * t);
  const low = Math.sin(TAU * 55 * t) + Math.sin(TAU * 55.3 * t) * 0.8 + Math.sin(TAU * 110 * t) * 0.4;
  const env = Math.min(1, t / 2) * Math.min(1, (10 - t) / 2);
  return low * 0.17 * lfo * env;
});

// ---------- mix into master ----------
const total = Math.ceil((FRAMES / FPS) * SR);
const master = new Float32Array(total);
const place = (arr, frame, gain) => {
  const start = Math.floor((frame / FPS) * SR);
  for (let i = 0; i < arr.length && start + i < master.length; i++) master[start + i] += arr[i] * gain;
};

place(drone, 0, 0.5);
place(boot, 0, 0.7);
place(beep1, 32, 0.4);
place(beep2, 52, 0.4);
place(beep1, 72, 0.4);
place(beep2, 92, 0.4);
place(beep1, 112, 0.4);
place(charge, 64, 0.55);
place(clunk, 130, 0.95);
place(surge, 130, 0.6);
place(confirm, 142, 0.6);

for (let i = 0; i < master.length; i++) master[i] = Math.max(-1, Math.min(1, master[i]));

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
  for (let i = 0; i < n; i++) buf.writeInt16LE((Math.max(-1, Math.min(1, samples[i])) * 32767) | 0, 44 + i * 2);
  fs.writeFileSync(path.join(SFX, name), buf);
};
writeWav("robotic-master.wav", master);

// ---------- per-frame energy + bass envelopes ----------
const energy = [];
const bass = [];
let lp = 0;
for (let f = 0; f < FRAMES; f++) {
  const s0 = Math.floor((f / FPS) * SR);
  const s1 = Math.floor(((f + 1) / FPS) * SR);
  let sumSq = 0,
    bassSq = 0,
    cnt = 0;
  for (let i = s0; i < s1 && i < master.length; i++) {
    const x = master[i];
    sumSq += x * x;
    lp += 0.015 * (x - lp);
    bassSq += lp * lp;
    cnt++;
  }
  energy.push(cnt ? Math.sqrt(sumSq / cnt) : 0);
  bass.push(cnt ? Math.sqrt(bassSq / cnt) : 0);
}
const norm = (a) => {
  const m = Math.max(...a, 1e-6);
  return a.map((v) => +(v / m).toFixed(4));
};
const e = norm(energy);
const b = norm(bass);
fs.writeFileSync(
  path.join(process.cwd(), "src", "roboticEnvelope.ts"),
  "// AUTO-GENERATED — per-frame audio envelopes (0..1) for the robotic intro\n" +
    `export const energyEnv: number[] = ${JSON.stringify(e)};\n` +
    `export const bassEnv: number[] = ${JSON.stringify(b)};\n`,
);
console.log("robotic-master.wav +", e.length, "frames | peak energy @", e.indexOf(Math.max(...e)));
