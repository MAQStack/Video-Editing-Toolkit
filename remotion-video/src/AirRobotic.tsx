import {
  AbsoluteFill,
  Audio,
  Easing,
  getRemotionEnvironment,
  Img,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { bassEnv, energyEnv } from "./roboticEnvelope";

/* ================================================================== *
 * AIR // SYSTEMS ONLINE — a robotic boot / CAD-construction reveal.   *
 * Blueprint grid · HUD telemetry · circuit traces route energy in ·  *
 * CAD wireframe builds the badge · mechanical lock-in surge · radar   *
 * rings · audio-reactive to the actual sound design.                  *
 * ================================================================== */

const CX = 960;
const CY = 466;
const EXPO = Easing.bezier(0.16, 1, 0.3, 1);
const MONO = "'JetBrains Mono','Consolas','SF Mono',monospace";
const SANS = "'Inter','Helvetica Neue',system-ui,sans-serif";
const TEAL = "84,216,234";
const RED = "#d62828";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const E = (f: number) => energyEnv[Math.max(0, Math.min(f, energyEnv.length - 1))] ?? 0;
const B = (f: number) => bassEnv[Math.max(0, Math.min(f, bassEnv.length - 1))] ?? 0;
const LOCK = 130;

const typed = (text: string, start: number, frame: number, cps = 1.1) =>
  text.slice(0, Math.max(0, Math.floor((frame - start) * cps)));

/* ---------------------------- Blueprint grid ---------------------------- */
const BlueprintGrid: React.FC = () => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [4, 40], [0, 1], clamp) * interpolate(frame, [200, 300], [1, 0.65], clamp);
  const fine = `repeating-linear-gradient(0deg, rgba(${TEAL},0.05) 0 1px, transparent 1px 40px), repeating-linear-gradient(90deg, rgba(${TEAL},0.05) 0 1px, transparent 1px 40px)`;
  const coarse = `repeating-linear-gradient(0deg, rgba(${TEAL},0.09) 0 1px, transparent 1px 200px), repeating-linear-gradient(90deg, rgba(${TEAL},0.09) 0 1px, transparent 1px 200px)`;
  return (
    <AbsoluteFill
      style={{
        opacity: op,
        background: `${coarse}, ${fine}`,
        maskImage: "radial-gradient(circle at 50% 47%, black 28%, transparent 78%)",
        WebkitMaskImage: "radial-gradient(circle at 50% 47%, black 28%, transparent 78%)",
      }}
    />
  );
};

/* ---------------------------- HUD corner brackets ----------------------- */
const HudBrackets: React.FC = () => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [10, 40], [0, 1], { ...clamp, easing: EXPO });
  const op = interpolate(frame, [10, 30], [0, 0.8], clamp);
  const L = 76 * p;
  const m = 56;
  const locked = interpolate(frame, [LOCK, LOCK + 8], [0, 1], clamp);
  const col = `rgba(${TEAL},${op})`;
  const line = (s: React.CSSProperties) => <div style={{ position: "absolute", background: col, ...s }} />;
  return (
    <AbsoluteFill style={{ filter: `drop-shadow(0 0 ${6 + locked * 6}px rgba(${TEAL},0.6))` }}>
      {/* TL */}
      {line({ left: m, top: m, width: L, height: 2 })}
      {line({ left: m, top: m, width: 2, height: L })}
      {/* TR */}
      {line({ right: m, top: m, width: L, height: 2 })}
      {line({ right: m, top: m, width: 2, height: L })}
      {/* BL */}
      {line({ left: m, bottom: m, width: L, height: 2 })}
      {line({ left: m, bottom: m, width: 2, height: L })}
      {/* BR */}
      {line({ right: m, bottom: m, width: L, height: 2 })}
      {line({ right: m, bottom: m, width: 2, height: L })}
    </AbsoluteFill>
  );
};

/* ------------------------------ Telemetry ------------------------------- */
const Telemetry: React.FC = () => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [18, 40], [0, 0.85], clamp);
  const blink = Math.floor(frame / 9) % 2 === 0;
  const scanPct = Math.max(0, Math.min(100, Math.round(interpolate(frame, [60, 128], [0, 100], clamp))));
  const online = frame >= LOCK + 6;
  const cell: React.CSSProperties = {
    position: "absolute",
    fontFamily: MONO,
    fontSize: 19,
    letterSpacing: 1,
    color: `rgba(${TEAL},${op})`,
    lineHeight: "26px",
    textShadow: `0 0 8px rgba(${TEAL},0.4)`,
  };
  const st1 = typed("AIR ROBOTICS // CORE", 16, frame);
  const st2 = online ? "STATUS  ● ONLINE" : typed("STATUS  · INIT", 34, frame);
  return (
    <>
      <div style={{ ...cell, left: 70, top: 70 }}>
        {st1}
        <br />
        <span style={{ color: online ? "#46e0a0" : `rgba(${TEAL},${op})` }}>{st2}</span>
        {!online && blink ? "_" : ""}
      </div>
      <div style={{ ...cell, right: 70, top: 70, textAlign: "right" }}>
        {typed("PWR  100%", 24, frame)}
        <br />
        {typed("LAT 25.43  LON 81.84", 30, frame)}
      </div>
      <div style={{ ...cell, left: 70, bottom: 70 }}>
        {online ? "ASSEMBLY  COMPLETE" : `SCANNING  ${String(scanPct).padStart(3, " ")}%`}
        <div style={{ marginTop: 6, width: 230, height: 4, background: `rgba(${TEAL},0.18)` }}>
          <div style={{ height: "100%", width: `${online ? 100 : scanPct}%`, background: `rgba(${TEAL},0.85)`, boxShadow: `0 0 8px rgba(${TEAL},0.8)` }} />
        </div>
      </div>
      <div style={{ ...cell, right: 70, bottom: 70, textAlign: "right" }}>
        {typed("UNIT // AIR-01", 26, frame)}
        <br />
        {typed("BUILD v4.0", 32, frame)}
      </div>
    </>
  );
};

/* --------------- Vector tech: traces · rings · reticle · wireframe ------- */
const TechSVG: React.FC = () => {
  const frame = useCurrentFrame();
  const energy = E(frame);
  // holographic flicker while constructing
  const holo =
    frame < LOCK
      ? (0.85 + 0.15 * random(`fl${frame}`)) * (random(`hb${Math.floor(frame / 3)}`) > 0.95 ? 0.55 : 1)
      : 1;

  // circuit traces: dim radial conduits + a pulse travelling inward on charge
  const traceOp = interpolate(frame, [56, 72, LOCK + 16, LOCK + 40], [0, 0.5, 0.5, 0], clamp);
  const N = 12;
  const rOuter = 760;
  const rInner = 162;

  // radar rings
  const ringP = interpolate(frame, [70, 120], [0, 1], { ...clamp, easing: EXPO });
  const ringOp = interpolate(frame, [70, 100, 290, 300], [0, 0.55, 0.5, 0], clamp);
  const rot1 = interpolate(frame, [70, 300], [0, 70]);
  const rot2 = interpolate(frame, [70, 300], [0, -50]);

  // reticle
  const retOp = interpolate(frame, [30, 50, LOCK + 30, LOCK + 60], [0, 0.7, 0.7, 0.25], clamp);
  const retRot = interpolate(frame, [30, 300], [0, 120]);

  // badge wireframe draw, then hand off to the solid badge at LOCK
  const drawP = interpolate(frame, [72, 126], [0, 1], { ...clamp, easing: EXPO });
  const wireOp = interpolate(frame, [72, 90, LOCK, LOCK + 10], [0, 0.8, 0.8, 0], clamp);
  const perim = 970;

  const lockFlash = interpolate(frame, [LOCK, LOCK + 4, LOCK + 18], [0, 1, 0], clamp);

  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: holo }}>
      <defs>
        <radialGradient id="rfade" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" stopOpacity="1" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* circuit traces */}
      {traceOp > 0.01 &&
        new Array(N).fill(0).map((_, i) => {
          const a = (i / N) * Math.PI * 2 + 0.26;
          const ox = CX + Math.cos(a) * rOuter;
          const oy = CY + Math.sin(a) * rOuter;
          const ix = CX + Math.cos(a) * rInner;
          const iy = CY + Math.sin(a) * rInner;
          const pp = interpolate(frame, [64 + (i % 4) * 4, LOCK], [0, 1], clamp);
          const px = ox + (ix - ox) * pp;
          const py = oy + (iy - oy) * pp;
          return (
            <g key={i}>
              <line x1={ox} y1={oy} x2={ix} y2={iy} stroke={`rgba(${TEAL},${traceOp * 0.5})`} strokeWidth={1} />
              {pp > 0 && pp < 1 && (
                <circle cx={px} cy={py} r={3 + energy * 3} fill={`rgba(${TEAL},${traceOp + 0.3})`} />
              )}
              {/* node tick at inner end */}
              <circle cx={ix} cy={iy} r={2} fill={`rgba(${TEAL},${traceOp + lockFlash * 0.6})`} />
            </g>
          );
        })}

      {/* radar rings */}
      {ringOp > 0.01 && (
        <g transform={`translate(${CX},${CY})`} opacity={ringOp}>
          <g transform={`rotate(${rot1})`}>
            <circle r={208 * ringP} fill="none" stroke={`rgb(${TEAL})`} strokeWidth={1.5} strokeDasharray="3 12" opacity={0.7} />
          </g>
          <g transform={`rotate(${rot2})`}>
            <circle r={246 * ringP} fill="none" stroke={`rgb(${TEAL})`} strokeWidth={1} strokeDasharray="1 22" opacity={0.55} />
          </g>
          {/* sweep tick markers on outer ring */}
          {ringP > 0.9 &&
            new Array(24).fill(0).map((_, i) => {
              const a = (i / 24) * Math.PI * 2;
              const r0 = 252,
                r1 = i % 6 === 0 ? 264 : 258;
              return <line key={i} x1={Math.cos(a) * r0} y1={Math.sin(a) * r0} x2={Math.cos(a) * r1} y2={Math.sin(a) * r1} stroke={`rgb(${TEAL})`} strokeWidth={1} opacity={0.5} />;
            })}
        </g>
      )}

      {/* center reticle */}
      {retOp > 0.01 && (
        <g transform={`translate(${CX},${CY})`} opacity={retOp} stroke={`rgb(${TEAL})`} fill="none">
          <g transform={`rotate(${retRot})`}>
            <circle r={40} strokeWidth={1} strokeDasharray="4 6" />
          </g>
          <circle r={20} strokeWidth={1} />
          <line x1={-54} y1={0} x2={-30} y2={0} strokeWidth={1} />
          <line x1={30} y1={0} x2={54} y2={0} strokeWidth={1} />
          <line x1={0} y1={-54} x2={0} y2={-30} strokeWidth={1} />
          <line x1={0} y1={30} x2={0} y2={54} strokeWidth={1} />
        </g>
      )}

      {/* badge wireframe (CAD construction) */}
      {wireOp > 0.01 && (
        <rect
          x={CX - 131}
          y={CY - 131}
          width={262}
          height={262}
          rx={46}
          ry={46}
          fill="none"
          stroke={`rgba(${TEAL},${wireOp + lockFlash})`}
          strokeWidth={2}
          strokeDasharray={perim}
          strokeDashoffset={perim * (1 - drawP)}
          style={{ filter: `drop-shadow(0 0 6px rgba(${TEAL},0.7))` }}
        />
      )}
    </svg>
  );
};

/* ------------------------------- Logo ----------------------------------- */
const logoStyle: React.CSSProperties = {
  position: "absolute",
  left: "50%",
  top: "50%",
  width: 168,
  height: "auto",
  transform: "translate(-50%,-50%)",
  filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.5))",
};
const LogoMark: React.FC = () => {
  const src = staticFile("logo-hd.png");
  return getRemotionEnvironment().isRendering ? <Img src={src} style={logoStyle} /> : <img src={src} style={logoStyle} alt="" />;
};

/* ------------------------- Solid badge (after lock) --------------------- */
const SolidBadge: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const energy = E(frame);
  const bass = B(frame);
  if (frame < LOCK - 2) return null;

  const pop = spring({ frame: frame - LOCK, fps, config: { damping: 10, mass: 0.4, stiffness: 150 } });
  const op = interpolate(frame, [LOCK - 2, LOCK + 6], [0, 1], clamp);
  const scale = interpolate(pop, [0, 1], [0.86, 1]) * (1 + (frame > LOCK + 6 ? bass * 0.025 : 0));
  const bg = interpolate(frame, [LOCK, LOCK + 24], [0, 1], { ...clamp, easing: EXPO }) * (0.85 + energy * 0.4);
  const ca = interpolate(frame, [LOCK - 2, LOCK + 3, LOCK + 14], [0, 1, 0], clamp) * (0.5 + energy);

  return (
    <div
      style={{
        position: "absolute",
        left: CX,
        top: CY,
        transform: `translate(-50%,-50%) scale(${scale})`,
        opacity: op,
        filter:
          ca > 0.04
            ? `drop-shadow(${-ca * 8}px 0 0 rgba(255,40,40,0.5)) drop-shadow(${ca * 8}px 0 0 rgba(40,220,255,0.5))`
            : undefined,
      }}
    >
      <div
        style={{
          position: "relative",
          width: 262,
          height: 262,
          borderRadius: 46,
          background: "linear-gradient(155deg, #20242c 0%, #14171c 55%, #0d0f13 100%)",
          border: `1px solid rgba(255,255,255,${0.22 + bg * 0.7})`,
          boxShadow: `0 30px 70px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.08), inset 0 0 40px rgba(0,0,0,0.5), 0 0 ${bg * 34}px rgba(255,255,255,${bg * 0.5}), inset 0 0 0 ${bg * 1.6}px rgba(255,255,255,${bg * 0.9})`,
          overflow: "hidden",
        }}
      >
        <LogoMark />
      </div>
    </div>
  );
};

/* ----- holographic scanlines materializing over the badge ----- */
const HoloScanlines: React.FC = () => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [78, 92, LOCK, LOCK + 6], [0, 0.45, 0.45, 0], clamp);
  if (op <= 0.01) return null;
  const offset = (frame * 2) % 8;
  return (
    <div
      style={{
        position: "absolute",
        left: CX - 132,
        top: CY - 132,
        width: 264,
        height: 264,
        borderRadius: 46,
        overflow: "hidden",
        opacity: op,
        background: `repeating-linear-gradient(0deg, rgba(${TEAL},0.3) ${offset}px, transparent ${offset + 1}px, transparent ${offset + 7}px)`,
        maskImage: "radial-gradient(circle, black 55%, transparent 100%)",
        WebkitMaskImage: "radial-gradient(circle, black 55%, transparent 100%)",
      }}
    />
  );
};

/* ----- scrolling data column (left edge) ----- */
const DataStream: React.FC = () => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [40, 60, 290, 300], [0, 0.4, 0.4, 0], clamp);
  if (op <= 0.01) return null;
  const hex = "0123456789ABCDEF";
  const scroll = (frame * 0.6) % 1;
  return (
    <div
      style={{
        position: "absolute",
        left: 30,
        top: 150,
        height: 380,
        width: 90,
        overflow: "hidden",
        fontFamily: MONO,
        fontSize: 13,
        lineHeight: "17px",
        color: `rgba(${TEAL},${op})`,
        letterSpacing: 1,
      }}
    >
      <div style={{ transform: `translateY(${-scroll * 17}px)` }}>
        {new Array(24).fill(0).map((_, i) => {
          const r = Math.floor(frame / 6) + i;
          const s = new Array(6)
            .fill(0)
            .map((_, j) => hex[Math.floor(random(`d${r}-${j}`) * 16)])
            .join("");
          return (
            <div key={i} style={{ opacity: 0.35 + 0.65 * random(`o${r}`) }}>
              {s}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ----- compact audio-reactive signal meter ----- */
const SignalBars: React.FC = () => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [44, 62], [0, 0.7], clamp);
  if (op <= 0.01) return null;
  const energy = E(frame);
  return (
    <div style={{ position: "absolute", left: 70, top: 132, display: "flex", alignItems: "flex-end", gap: 3, height: 22, opacity: op }}>
      {new Array(12).fill(0).map((_, i) => {
        const base = 0.2 + 0.8 * Math.abs(Math.sin(frame * 0.15 + i * 0.7));
        const h = Math.max(2, (0.3 + energy * 0.7) * base * 22);
        return <div key={i} style={{ width: 4, height: h, background: `rgba(${TEAL},${op + 0.2})`, boxShadow: `0 0 4px rgba(${TEAL},0.5)` }} />;
      })}
    </div>
  );
};

/* ----- digital glitch lines at lock-in ----- */
const GlitchLines: React.FC = () => {
  const frame = useCurrentFrame();
  if (frame < LOCK - 3 || frame > LOCK + 8) return null;
  const intensity = interpolate(frame, [LOCK - 3, LOCK, LOCK + 8], [0, 1, 0], clamp);
  if (intensity <= 0.05) return null;
  return (
    <AbsoluteFill>
      {new Array(5).fill(0).map((_, i) => {
        if (random(`g${frame}-${i}`) > 0.6) return null;
        const y = random(`gy${frame}-${i}`) * 1080;
        const h = 2 + random(`gh${frame}-${i}`) * 9;
        const tint = random(`gt${frame}-${i}`) > 0.5 ? `rgba(${TEAL},0.8)` : "rgba(214,40,40,0.7)";
        return <div key={i} style={{ position: "absolute", left: 0, top: y, width: "100%", height: h, background: tint, opacity: intensity * 0.7, mixBlendMode: "screen" }} />;
      })}
    </AbsoluteFill>
  );
};

/* ------------------------------- Main ----------------------------------- */
export const AirRobotic: React.FC = () => {
  const frame = useCurrentFrame();
  const energy = E(frame);

  // scan beam sweeping the badge at lock-in
  const scanActive = frame >= LOCK - 6 && frame <= LOCK + 12;
  const scanY = interpolate(frame, [LOCK - 6, LOCK + 12], [CY - 150, CY + 150], clamp);

  // surge / shockwave / flash / shake at lock
  const bloom = interpolate(frame, [LOCK - 2, LOCK + 6, LOCK + 26], [0, 0.5, 0], clamp) * (0.6 + energy * 0.7);
  const flash = interpolate(frame, [LOCK - 1, LOCK + 3, LOCK + 11], [0, 0.4, 0], clamp);
  const shakeEnv = interpolate(frame, [LOCK - 4, LOCK + 2, LOCK + 26], [0, 1, 0], clamp) * energy;
  const sx = (random(`sx${frame}`) - 0.5) * shakeEnv * 22;
  const sy = (random(`sy${frame}`) - 0.5) * shakeEnv * 22;

  // shockwave ring
  const swP = interpolate(frame, [LOCK, LOCK + 30], [0, 1], clamp);

  // AIR wordmark
  const wordOp = interpolate(frame, [LOCK + 18, LOCK + 46], [0, 1], { ...clamp, easing: EXPO });
  const wordY = interpolate(frame, [LOCK + 18, LOCK + 46], [20, 0], { ...clamp, easing: EXPO });
  const divW = interpolate(frame, [LOCK + 26, LOCK + 60], [0, 320], { ...clamp, easing: EXPO });

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0c10", overflow: "hidden", fontFamily: SANS }}>
      {/* faint vignette base */}
      <AbsoluteFill style={{ background: "radial-gradient(120% 110% at 50% 45%, transparent 50%, rgba(0,0,0,0.6))" }} />

      <BlueprintGrid />

      {/* shaken content */}
      <AbsoluteFill style={{ transform: `translate(${sx}px,${sy}px)` }}>
        {/* warm/red glow behind badge, energy reactive */}
        <div
          style={{
            position: "absolute",
            left: CX,
            top: CY,
            width: 640,
            height: 640,
            transform: `translate(-50%,-50%) scale(${1 + energy * 0.25})`,
            background: "radial-gradient(circle, rgba(214,40,40,0.22), rgba(214,40,40,0.05) 45%, transparent 70%)",
            opacity: interpolate(frame, [LOCK - 10, LOCK + 10], [0, 1], clamp) * (0.7 + energy * 0.6),
          }}
        />

        <TechSVG />
        <HoloScanlines />
        <SolidBadge />

        {/* shockwave ring */}
        {swP > 0 && swP < 1 && (
          <div
            style={{
              position: "absolute",
              left: CX,
              top: CY,
              width: interpolate(swP, [0, 1], [200, 820]),
              height: interpolate(swP, [0, 1], [200, 820]),
              transform: "translate(-50%,-50%)",
              borderRadius: "50%",
              border: `${interpolate(swP, [0, 1], [3, 0.4])}px solid rgba(${TEAL},${interpolate(swP, [0, 0.1, 1], [0, 0.6, 0], clamp)})`,
            }}
          />
        )}

        {/* scan beam */}
        {scanActive && (
          <div
            style={{
              position: "absolute",
              left: CX - 170,
              top: scanY,
              width: 340,
              height: 3,
              background: `linear-gradient(90deg, transparent, rgba(${TEAL},0.95), #fff, rgba(${TEAL},0.95), transparent)`,
              boxShadow: `0 0 22px rgba(${TEAL},0.9)`,
            }}
          />
        )}

        {/* divider + AIR */}
        <div style={{ position: "absolute", left: CX - divW / 2, top: 636, width: divW, height: 1, background: "linear-gradient(90deg, transparent, rgba(214,40,40,0.95), transparent)" }} />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 676,
            width: "100%",
            textAlign: "center",
            opacity: wordOp,
            transform: `translateY(${wordY}px)`,
            fontFamily: SANS,
            fontWeight: 700,
            fontSize: 80,
            letterSpacing: "0.42em",
            paddingLeft: "0.42em",
            color: RED,
            textShadow: `0 0 ${24 + energy * 24}px rgba(214,40,40,${0.5 + energy * 0.4})`,
          }}
        >
          AIR
        </div>

        {bloom > 0.01 && (
          <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 43%, rgba(255,255,255,0.9), rgba(255,120,90,0.4) 18%, transparent 45%)", opacity: bloom }} />
        )}
        {flash > 0.01 && <AbsoluteFill style={{ background: "rgba(235,250,255,1)", opacity: flash }} />}
        <GlitchLines />
      </AbsoluteFill>

      {/* HUD lives above the shake so the frame stays locked */}
      <HudBrackets />
      <Telemetry />
      <DataStream />
      <SignalBars />

      {getRemotionEnvironment().isRendering && <Audio src={staticFile("sfx/robotic-master.wav")} volume={0.9} />}
    </AbsoluteFill>
  );
};
