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
import { bassEnv, energyEnv } from "./audioEnvelope";

/* ------------------------------------------------------------------ *
 * AIR — cinematic, audio-reactive logo reveal.                        *
 * Visuals are driven by a pre-computed energy envelope of the actual  *
 * sound design (energyEnv/bassEnv), so the hit lands ON the impact.   *
 * ------------------------------------------------------------------ */

const CX = 960;
const CY = 492;
const EXPO = Easing.bezier(0.16, 1, 0.3, 1);
const FONT = "'Inter','Helvetica Neue',-apple-system,system-ui,sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const E = (f: number) => energyEnv[Math.max(0, Math.min(f, energyEnv.length - 1))] ?? 0;
const B = (f: number) => bassEnv[Math.max(0, Math.min(f, bassEnv.length - 1))] ?? 0;

/* ----------------------------- Backdrop ----------------------------- */
const Backdrop: React.FC = () => (
  <>
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(120% 100% at 50% 42%, #181b21 0%, #101216 45%, #08090c 100%)",
      }}
    />
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(120% 110% at 50% 46%, transparent 50%, rgba(0,0,0,0.6) 100%)",
      }}
    />
  </>
);

const Bokeh: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const energy = E(frame);
  return (
    <AbsoluteFill style={{ opacity: 0.5 + energy * 0.4 }}>
      {new Array(13).fill(0).map((_, i) => {
        const x = random(`bx${i}`) * width;
        const y0 = random(`by${i}`) * height;
        const size = 40 + random(`bs${i}`) * 120;
        const speed = 0.05 + random(`bv${i}`) * 0.18;
        const drift = (y0 - frame * speed) % (height + 200);
        const y = drift < -100 ? drift + height + 200 : drift;
        const tw = 0.3 + 0.7 * Math.abs(Math.sin(frame * 0.02 + i));
        const warm = i % 3 === 0;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: size * (1 + energy * 0.3),
              height: size * (1 + energy * 0.3),
              borderRadius: "50%",
              background: `radial-gradient(circle, ${
                warm ? "rgba(255,150,90,0.10)" : "rgba(120,160,220,0.08)"
              }, transparent 70%)`,
              opacity: tw,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/* ----------------- Energy streaks converging on the riser ----------- */
const EnergyStreaks: React.FC = () => {
  const frame = useCurrentFrame();
  if (frame < 40 || frame > 122) return null;
  const energy = E(frame);
  const phase = interpolate(frame, [44, 104], [0, 1], { ...clamp, easing: EXPO });
  const N = 18;
  return (
    <AbsoluteFill>
      {new Array(N).fill(0).map((_, i) => {
        const ang = (i / N) * Math.PI * 2 + 0.25;
        const conv = interpolate(phase, [0, 1], [720, 168]);
        const r = frame > 104 ? interpolate(frame, [104, 118], [168, 560], clamp) : conv;
        const x = CX + Math.cos(ang) * r;
        const y = CY + Math.sin(ang) * r;
        const len = 50 + energy * 150 + phase * 60;
        const fade = frame > 104 ? interpolate(frame, [104, 118], [1, 0], clamp) : phase;
        const op = (0.15 + energy * 0.85) * fade;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: len,
              height: 2,
              transformOrigin: "center",
              transform: `translate(-50%,-50%) rotate(${(ang * 180) / Math.PI}deg)`,
              background: `linear-gradient(90deg, rgba(255,120,80,${op}), transparent)`,
              filter: "blur(1px)",
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/* --------------------- Shockwave rings on impact -------------------- */
const Shockwaves: React.FC = () => {
  const frame = useCurrentFrame();
  if (frame < 102 || frame > 160) return null;
  const eImpact = E(105);
  return (
    <AbsoluteFill>
      {[0, 9].map((delay, k) => {
        const p = interpolate(frame, [104 + delay, 138 + delay], [0, 1], clamp);
        if (p <= 0 || p >= 1) return null;
        const size = interpolate(p, [0, 1], [140, 820]);
        const op = interpolate(p, [0, 0.12, 1], [0, 0.55, 0], clamp) * (0.6 + eImpact * 0.4);
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: CX,
              top: CY,
              width: size,
              height: size,
              transform: "translate(-50%,-50%)",
              borderRadius: "50%",
              border: `${interpolate(p, [0, 1], [3, 0.4])}px solid rgba(255,205,175,${op})`,
              boxShadow: `0 0 ${24 * op}px rgba(255,185,140,${op * 0.6})`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/* ---------------------- God rays from the badge --------------------- */
const GodRays: React.FC = () => {
  const frame = useCurrentFrame();
  const energy = E(frame);
  const base = interpolate(frame, [104, 132, 300], [0, 0.1, 0.07], clamp);
  const op = base * (0.5 + energy * 0.9);
  if (op <= 0.004) return null;
  const rot = interpolate(frame, [104, 300], [0, 38]);
  return (
    <div
      style={{
        position: "absolute",
        left: CX,
        top: CY,
        width: 1500,
        height: 1500,
        transform: `translate(-50%,-50%) rotate(${rot}deg)`,
        background: `repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,210,170,${op}) 0deg, transparent 2.2deg, transparent 15deg)`,
        maskImage: "radial-gradient(circle, rgba(0,0,0,0.85) 0%, transparent 52%)",
        WebkitMaskImage: "radial-gradient(circle, rgba(0,0,0,0.85) 0%, transparent 52%)",
        mixBlendMode: "screen",
      }}
    />
  );
};

const FocusRing: React.FC = () => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [48, 104], [0, 1], { ...clamp, easing: EXPO });
  const op = interpolate(frame, [48, 64, 100, 110], [0, 0.7, 0.7, 0], clamp);
  if (op <= 0.01) return null;
  const d = interpolate(p, [0, 1], [560, 300]);
  const rot = interpolate(frame, [48, 110], [0, 90]);
  return (
    <div
      style={{
        position: "absolute",
        left: CX,
        top: CY,
        width: d,
        height: d,
        transform: `translate(-50%,-50%) rotate(${rot}deg)`,
        borderRadius: "50%",
        border: `1.5px solid rgba(181,31,31,${op})`,
        boxShadow: `0 0 18px rgba(181,31,31,${op * 0.4})`,
      }}
    />
  );
};

/* ------------------------------- Logo ------------------------------- */
const logoStyle: React.CSSProperties = {
  position: "absolute",
  left: "50%",
  top: "50%",
  width: 170,
  height: "auto",
  transform: "translate(-50%,-50%)",
  filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.5))",
};
const LogoMark: React.FC = () => {
  const src = staticFile("logo-hd.png");
  return getRemotionEnvironment().isRendering ? (
    <Img src={src} style={logoStyle} />
  ) : (
    <img src={src} style={logoStyle} alt="" />
  );
};

/* ------------------------------- Hero ------------------------------- */
const Hero: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const energy = E(frame);
  const bass = B(frame);

  const push = interpolate(frame, [90, 300], [1, 1.035], clamp);
  const badgeOp = interpolate(frame, [50, 92], [0, 1], { ...clamp, easing: EXPO });
  const settle = interpolate(frame, [50, 110], [1.1, 1], { ...clamp, easing: EXPO });
  const pop = spring({ frame: frame - 104, fps, config: { damping: 9, mass: 0.4, stiffness: 140 } });
  const popScale = 1 + interpolate(pop, [0, 1], [0.04, 0], clamp);
  // audio-reactive breathing once settled
  const reactScale = 1 + (frame > 108 ? bass * 0.03 : 0);

  // chromatic aberration punch on impact
  const ca = interpolate(frame, [100, 106, 120], [0, 1, 0], clamp) * (0.5 + energy);

  // glint sweep
  const glint = interpolate(frame, [120, 150], [-1.4, 1.4], clamp);
  const glintOp = interpolate(frame, [118, 126, 146, 152], [0, 1, 1, 0], clamp);

  // wordmark + divider + glowing border
  const wordOp = interpolate(frame, [132, 166], [0, 1], { ...clamp, easing: EXPO });
  const wordY = interpolate(frame, [132, 166], [22, 0], { ...clamp, easing: EXPO });
  const divW = interpolate(frame, [142, 178], [0, 330], { ...clamp, easing: EXPO });
  const borderGlow = interpolate(frame, [130, 172], [0, 1], { ...clamp, easing: EXPO });
  const bg2 = borderGlow * (0.8 + energy * 0.5); // border glow pulses with audio

  return (
    <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: `${CX}px 540px` }}>
      {/* warm glow behind badge — pulses with energy */}
      <div
        style={{
          position: "absolute",
          left: CX,
          top: CY,
          width: 620,
          height: 620,
          transform: `translate(-50%,-50%) scale(${1 + energy * 0.25})`,
          background:
            "radial-gradient(circle, rgba(181,31,31,0.24), rgba(181,31,31,0.05) 45%, transparent 70%)",
          opacity: badgeOp * (0.7 + energy * 0.6),
        }}
      />

      {/* badge + logo */}
      <div
        style={{
          position: "absolute",
          left: CX,
          top: CY,
          transform: `translate(-50%,-50%) scale(${popScale * settle * reactScale})`,
          opacity: badgeOp,
          filter:
            ca > 0.03
              ? `drop-shadow(${-ca * 9}px 0 0 rgba(255,40,40,0.55)) drop-shadow(${ca * 9}px 0 0 rgba(40,220,255,0.55))`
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
            border: `1px solid rgba(255,255,255,${0.22 + bg2 * 0.7})`,
            boxShadow: `0 30px 70px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.08), inset 0 0 40px rgba(0,0,0,0.5), 0 0 ${bg2 * 34}px rgba(255,255,255,${bg2 * 0.55}), inset 0 0 ${bg2 * 18}px rgba(255,255,255,${bg2 * 0.22}), inset 0 0 0 ${bg2 * 1.6}px rgba(255,255,255,${bg2 * 0.9})`,
            overflow: "hidden",
          }}
        >
          <LogoMark />
          <div
            style={{
              position: "absolute",
              top: -40,
              left: 0,
              width: "55%",
              height: "180%",
              transform: `translateX(${glint * 262}px) rotate(18deg)`,
              background:
                "linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent)",
              opacity: glintOp,
            }}
          />
        </div>
      </div>

      {/* divider */}
      <div
        style={{
          position: "absolute",
          left: CX - divW / 2,
          top: 660,
          width: divW,
          height: 1,
          background:
            "linear-gradient(90deg, transparent, rgba(214,40,40,0.95), transparent)",
        }}
      />

      {/* wordmark */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 700,
          width: "100%",
          textAlign: "center",
          opacity: wordOp,
          transform: `translateY(${wordY}px)`,
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: 82,
          letterSpacing: "0.42em",
          paddingLeft: "0.42em",
          color: "#d62828",
          textShadow: `0 0 ${24 + energy * 24}px rgba(214,40,40,${0.5 + energy * 0.4}), 0 0 6px rgba(214,40,40,0.4)`,
        }}
      >
        AIR
      </div>
    </AbsoluteFill>
  );
};

/* =============================== MAIN =============================== */
export const AirLogoBuild: React.FC = () => {
  const frame = useCurrentFrame();
  const energy = E(frame);

  const ember = interpolate(frame, [6, 40, 96, 116], [0, 0.5, 0.5, 0], clamp);
  const scanY = interpolate(frame, [8, 42], [220, 800], { ...clamp, easing: EXPO });
  const scanOp = interpolate(frame, [8, 14, 36, 44], [0, 0.5, 0.5, 0], clamp);
  const bloom = interpolate(frame, [102, 110, 130], [0, 0.55, 0], clamp) * (0.6 + energy * 0.7);
  const flash = interpolate(frame, [103, 106, 113], [0, 0.42, 0], clamp);

  // audio-reactive camera shake, focused on the impact
  const shakeEnv = interpolate(frame, [100, 106, 130], [0, 1, 0], clamp) * energy;
  const sx = (random(`sx${frame}`) - 0.5) * shakeEnv * 20;
  const sy = (random(`sy${frame}`) - 0.5) * shakeEnv * 20;

  return (
    <AbsoluteFill style={{ backgroundColor: "#08090c", overflow: "hidden" }}>
      <Backdrop />

      {/* shaken content layer */}
      <AbsoluteFill style={{ transform: `translate(${sx}px, ${sy}px)` }}>
        <Bokeh />
        <GodRays />

        <div
          style={{
            position: "absolute",
            left: CX,
            top: CY,
            width: 700,
            height: 700,
            transform: "translate(-50%,-50%)",
            background:
              "radial-gradient(circle, rgba(181,31,31,0.5), rgba(181,31,31,0.08) 40%, transparent 65%)",
            opacity: ember,
          }}
        />

        <div
          style={{
            position: "absolute",
            left: 0,
            top: scanY,
            width: "100%",
            height: 2,
            background:
              "linear-gradient(90deg, transparent, rgba(200,220,245,0.8), transparent)",
            opacity: scanOp,
          }}
        />

        <EnergyStreaks />
        <FocusRing />
        <Shockwaves />
        <Hero />

        {bloom > 0.01 && (
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(circle at 50% 46%, rgba(255,255,255,0.9), rgba(255,120,90,0.4) 18%, transparent 45%)",
              opacity: bloom,
            }}
          />
        )}
        {flash > 0.01 && (
          <AbsoluteFill style={{ background: "rgba(255,245,235,1)", opacity: flash }} />
        )}
      </AbsoluteFill>

      {/* AUDIO — single mastered mix, render-only so the live preview stays snappy */}
      {getRemotionEnvironment().isRendering && (
        <Audio src={staticFile("sfx/master.wav")} volume={0.9} />
      )}
    </AbsoluteFill>
  );
};
