import {
  AbsoluteFill,
  Easing,
  interpolate,
  random,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/* ================================================================== *
 * Transparent HUD overlay for the bipedal PID-testing footage.        *
 * Cyan AIR-HUD aesthetic: transition glitch · lower-thirds · live PID  *
 * gain readout + oscilloscope · in-house badge · REC frame · outro.    *
 * Rendered to ProRes 4444 alpha, composited by video-use.             *
 * 30fps · 582 frames (19.4s) to match the source.                     *
 * ================================================================== */

const TEAL = "84,216,234";
const RED = "214,40,40";
const MONO = "'JetBrains Mono','Consolas','SF Mono',monospace";
const SANS = "'Inter','Helvetica Neue',system-ui,sans-serif";
const EXPO = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/* ----------------------------- transition glitch (head) ----------------- */
const TransitionGlitch: React.FC = () => {
  const frame = useCurrentFrame();
  if (frame > 22) return null;
  const intensity = interpolate(frame, [0, 4, 22], [1, 0.8, 0], clamp);
  const wipe = interpolate(frame, [0, 14], [0, 100], { ...clamp, easing: EXPO });
  return (
    <AbsoluteFill>
      {/* cyan scan wipe revealing the footage */}
      <div style={{ position: "absolute", left: `${wipe}%`, top: 0, width: 5, height: "100%", background: `rgba(${TEAL},${intensity})`, boxShadow: `0 0 30px rgba(${TEAL},0.9)` }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: `${wipe}%`, height: "100%", background: `linear-gradient(90deg, transparent, rgba(${TEAL},${0.12 * intensity}))` }} />
      {/* glitch tear bands */}
      {new Array(6).fill(0).map((_, i) => {
        if (random(`g${frame}-${i}`) > 0.55) return null;
        const y = random(`gy${frame}-${i}`) * 1080;
        const h = 2 + random(`gh${frame}-${i}`) * 10;
        const tint = random(`gt${frame}-${i}`) > 0.5 ? `rgba(${TEAL},0.85)` : `rgba(${RED},0.7)`;
        return <div key={i} style={{ position: "absolute", left: 0, top: y, width: "100%", height: h, background: tint, opacity: intensity * 0.75, mixBlendMode: "screen" }} />;
      })}
      {frame < 4 && <AbsoluteFill style={{ background: "rgba(255,255,255,1)", opacity: interpolate(frame, [0, 4], [0.5, 0], clamp) }} />}
    </AbsoluteFill>
  );
};

/* ------------------------------ persistent HUD frame -------------------- */
const HudFrame: React.FC = () => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [24, 50], [0, 1], { ...clamp, easing: EXPO });
  const fade = interpolate(frame, [560, 582], [1, 0], clamp);
  const op = 0.8 * p * fade;
  const L = 60 * p;
  const m = 54;
  const line = (s: React.CSSProperties) => <div style={{ position: "absolute", background: `rgba(${TEAL},${op})`, ...s }} />;
  const recOn = Math.floor(frame / 14) % 2 === 0;
  const tc = (() => {
    const t = frame / 30;
    const mm = String(Math.floor(t / 60)).padStart(2, "0");
    const ss = String(Math.floor(t % 60)).padStart(2, "0");
    const ff = String(frame % 30).padStart(2, "0");
    return `${mm}:${ss}:${ff}`;
  })();
  return (
    <AbsoluteFill style={{ filter: `drop-shadow(0 0 5px rgba(${TEAL},0.5))` }}>
      {line({ left: m, top: m, width: L, height: 2 })}
      {line({ left: m, top: m, width: 2, height: L })}
      {line({ right: m, top: m, width: L, height: 2 })}
      {line({ right: m, top: m, width: 2, height: L })}
      {line({ left: m, bottom: m, width: L, height: 2 })}
      {line({ left: m, bottom: m, width: 2, height: L })}
      {line({ right: m, bottom: m, width: L, height: 2 })}
      {line({ right: m, bottom: m, width: 2, height: L })}
      {/* REC */}
      <div style={{ position: "absolute", left: 70, top: 64, display: "flex", alignItems: "center", gap: 10, opacity: op, fontFamily: MONO, fontSize: 20, color: `rgba(${TEAL},1)`, letterSpacing: 2 }}>
        <div style={{ width: 12, height: 12, borderRadius: "50%", background: `rgba(${RED},1)`, opacity: recOn ? 1 : 0.25, boxShadow: `0 0 8px rgba(${RED},0.9)` }} />
        REC <span style={{ opacity: 0.8 }}>{tc}</span>
      </div>
      {/* watermark */}
      <div style={{ position: "absolute", right: 70, bottom: 62, opacity: op * 0.9, fontFamily: SANS, fontWeight: 700, fontSize: 22, letterSpacing: 4, color: `rgba(${TEAL},1)` }}>
        AIR <span style={{ color: `rgba(${RED},1)` }}>//</span> R&amp;D
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------ lower third ----------------------------- */
const LowerThird: React.FC<{ from: number; to: number; title: string; sub: string; accent?: boolean }> = ({ from, to, title, sub, accent }) => {
  const frame = useCurrentFrame();
  if (frame < from - 4 || frame > to + 4) return null;
  const inP = interpolate(frame, [from, from + 16], [0, 1], { ...clamp, easing: EXPO });
  const outP = interpolate(frame, [to - 14, to], [1, 0], clamp);
  const op = Math.min(inP, outP);
  const x = interpolate(inP, [0, 1], [-40, 0]);
  const barW = interpolate(inP, [0, 1], [0, 8]);
  const accCol = accent ? RED : TEAL;
  return (
    <div style={{ position: "absolute", left: 90, bottom: 168, opacity: op, transform: `translateX(${x}px)` }}>
      <div style={{ display: "flex", alignItems: "stretch", gap: 18 }}>
        <div style={{ width: barW, background: `rgba(${accCol},1)`, boxShadow: `0 0 14px rgba(${accCol},0.8)` }} />
        <div>
          <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 44, letterSpacing: 1, color: "#f3f6f8", textShadow: "0 2px 14px rgba(0,0,0,0.6)" }}>{title}</div>
          <div style={{ fontFamily: MONO, fontSize: 21, letterSpacing: 3, color: `rgba(${TEAL},0.95)`, marginTop: 4 }}>{sub}</div>
        </div>
      </div>
    </div>
  );
};

/* ------------------------ PID gain readout + scope ---------------------- */
const PidReadout: React.FC = () => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [60, 84, 540, 575], [0, 0.92, 0.92, 0], clamp);
  if (op <= 0.01) return null;
  // gains that drift slightly as if being tuned, then settle
  const jitter = (s: string, base: number, amp: number) => {
    const settle = interpolate(frame, [60, 360], [1, 0.12], clamp);
    return (base + (random(`${s}${Math.floor(frame / 10)}`) - 0.5) * amp * settle).toFixed(2);
  };
  const W = 300;
  const H = 70;
  // damped error-signal oscilloscope (PID converging)
  const pts: string[] = [];
  for (let i = 0; i <= 60; i++) {
    const tx = i / 60;
    const ph = frame * 0.18 - i * 0.5;
    const decay = Math.exp(-((frame / 30) * 0.25)) * 0.7 + 0.06;
    const y = H / 2 - Math.sin(ph) * (H / 2) * decay * (0.5 + 0.5 * Math.sin(i * 0.3));
    pts.push(`${tx * W},${y.toFixed(1)}`);
  }
  return (
    <div style={{ position: "absolute", right: 78, top: 120, opacity: op, fontFamily: MONO, color: `rgba(${TEAL},1)`, textAlign: "right" }}>
      <div style={{ fontSize: 18, letterSpacing: 2, opacity: 0.8, marginBottom: 8 }}>PID CONTROLLER · GAINS</div>
      <div style={{ fontSize: 30, letterSpacing: 1, lineHeight: "38px" }}>
        Kp <span style={{ color: "#fff" }}>{jitter("kp", 2.4, 0.5)}</span>{"   "}
        Ki <span style={{ color: "#fff" }}>{jitter("ki", 0.85, 0.3)}</span>{"   "}
        Kd <span style={{ color: "#fff" }}>{jitter("kd", 0.12, 0.08)}</span>
      </div>
      <svg width={W} height={H} style={{ marginTop: 12, marginLeft: "auto", display: "block" }}>
        <rect x={0} y={0} width={W} height={H} fill="none" stroke={`rgba(${TEAL},0.25)`} />
        <line x1={0} y1={H / 2} x2={W} y2={H / 2} stroke={`rgba(${TEAL},0.2)`} strokeDasharray="3 5" />
        <polyline points={pts.join(" ")} fill="none" stroke={`rgb(${TEAL})`} strokeWidth={1.5} style={{ filter: `drop-shadow(0 0 4px rgba(${TEAL},0.7))` }} />
      </svg>
      <div style={{ fontSize: 15, letterSpacing: 2, opacity: 0.7, marginTop: 4 }}>ERROR → SETPOINT</div>
    </div>
  );
};

/* --------------------------- in-house badge ----------------------------- */
const InHouseBadge: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const from = 250;
  if (frame < from - 4 || frame > 360 + 4) return null;
  const pop = spring({ frame: frame - from, fps, config: { damping: 12, mass: 0.5 } });
  const out = interpolate(frame, [346, 360], [1, 0], clamp);
  const op = interpolate(frame, [from, from + 10], [0, 1], clamp) * out;
  return (
    <div style={{ position: "absolute", left: 90, top: 150, opacity: op, transform: `scale(${interpolate(pop, [0, 1], [0.7, 1])})`, transformOrigin: "left center" }}>
      <div style={{ display: "inline-flex", alignItems: "center", gap: 12, padding: "12px 20px", borderRadius: 8, border: `1.5px solid rgba(${TEAL},0.7)`, background: "rgba(10,14,18,0.55)", boxShadow: `0 0 22px rgba(${TEAL},0.3)` }}>
        <div style={{ width: 22, height: 22, borderRadius: "50%", border: `2px solid rgba(${TEAL},1)`, display: "flex", alignItems: "center", justifyContent: "center", color: `rgb(${TEAL})`, fontSize: 15, fontWeight: 700 }}>✓</div>
        <span style={{ fontFamily: SANS, fontWeight: 700, fontSize: 24, letterSpacing: 2, color: "#fff" }}>100% IN‑HOUSE PRINTED</span>
      </div>
    </div>
  );
};

/* ----------------------------- scan passes ------------------------------ */
const ScanPass: React.FC = () => {
  const frame = useCurrentFrame();
  const cycle = 150;
  const local = frame % cycle;
  if (local > 26 || frame < 40 || frame > 470) return null;
  const y = interpolate(local, [0, 26], [120, 960], clamp);
  const op = interpolate(local, [0, 6, 20, 26], [0, 0.35, 0.35, 0], clamp);
  return <div style={{ position: "absolute", left: 0, top: y, width: "100%", height: 2, background: `linear-gradient(90deg, transparent, rgba(${TEAL},0.7), transparent)`, opacity: op }} />;
};

/* ------------------------------ outro ----------------------------------- */
const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const from = 478;
  if (frame < from) return null;
  const inP = interpolate(frame, [from, from + 18], [0, 1], { ...clamp, easing: EXPO });
  const divW = interpolate(frame, [from + 8, from + 30], [0, 360], { ...clamp, easing: EXPO });
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: inP }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 56, letterSpacing: 6, color: "#fff", textShadow: `0 0 24px rgba(${RED},0.5)` }}>
          UPDATES <span style={{ color: `rgb(${RED})` }}>COMING SOON</span>
        </div>
        <div style={{ width: divW, height: 2, margin: "18px auto", background: `linear-gradient(90deg, transparent, rgba(${TEAL},0.9), transparent)` }} />
        <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: 5, color: `rgba(${TEAL},0.9)` }}>FOLLOW THE BUILD · AIR ROBOTICS</div>
      </div>
    </AbsoluteFill>
  );
};

/* =============================== MAIN =============================== */
export const BipedalOverlay: React.FC = () => {
  return (
    <AbsoluteFill>
      {/* subtle top/bottom cinematic scrims so text/HUD reads on any footage */}
      <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: 260, background: "linear-gradient(180deg, rgba(0,0,0,0.45), transparent)" }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, width: "100%", height: 300, background: "linear-gradient(0deg, rgba(0,0,0,0.55), transparent)" }} />

      <ScanPass />
      <HudFrame />
      <PidReadout />
      <LowerThird from={40} to={158} title="BIPEDAL PLATFORM" sub="PID TUNING · BALANCE CONTROL" />
      <InHouseBadge />
      <LowerThird from={390} to={476} title="REAL-TIME STABILIZATION" sub="CLOSED-LOOP FEEDBACK" accent />
      <Outro />

      <TransitionGlitch />
    </AbsoluteFill>
  );
};
