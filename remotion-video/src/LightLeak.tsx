import {
  AbsoluteFill,
  interpolate,
  random,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/* Transparent cinematic overlay for the AIR intro: warm light-leak sweep
 * timed to the logo reveal + impact flare + drifting bokeh dust.
 * Rendered to ProRes 4444 (alpha) and composited by video-use's render.py.
 * Keep everything subtle — it enhances, it doesn't take over. */

const warm = (a: number) => `rgba(255, 178, 108, ${a})`;
const gold = (a: number) => `rgba(255, 212, 150, ${a})`;

export const LightLeak: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

  // diagonal light-leak sweep — drifts across, peaks at the reveal (~frame 110)
  const sweepX = interpolate(frame, [30, 185], [-0.55, 1.5]);
  const sweepOp = interpolate(frame, [30, 110, 175, 205], [0, 0.2, 0.09, 0], clamp);

  // impact flare (~frame 104, the logo lock-in)
  const flareOp = interpolate(frame, [98, 106, 120], [0, 0.5, 0], clamp);

  // gentle warm corner-glow breathing
  const cornerOp = 0.05 + 0.035 * Math.sin(frame * 0.05);
  // slow overall fade-in/out so edges are clean
  const master = interpolate(frame, [0, 18, 282, 300], [0, 1, 1, 0], clamp);

  return (
    <AbsoluteFill style={{ opacity: master }}>
      {/* warm corner glows */}
      <div
        style={{
          position: "absolute",
          left: "-12%",
          top: "-16%",
          width: "60%",
          height: "60%",
          background: `radial-gradient(circle at 30% 30%, ${warm(cornerOp)}, transparent 60%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          right: "-12%",
          bottom: "-16%",
          width: "55%",
          height: "55%",
          background: `radial-gradient(circle at 70% 70%, rgba(255,150,92,${cornerOp * 0.8}), transparent 60%)`,
        }}
      />

      {/* drifting bokeh dust */}
      {new Array(26).fill(0).map((_, i) => {
        const x = random(`x${i}`) * width;
        const y0 = random(`y${i}`) * height;
        const size = 6 + random(`s${i}`) * 42;
        const speed = 0.1 + random(`v${i}`) * 0.4;
        const drift = (y0 - frame * speed) % (height + 100);
        const y = drift < -50 ? drift + height + 100 : drift;
        const tw = 0.3 + 0.7 * Math.abs(Math.sin(frame * 0.03 + i));
        const a = (0.05 + random(`a${i}`) * 0.07) * tw;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: size,
              height: size,
              borderRadius: "50%",
              background: `radial-gradient(circle, ${gold(a)}, transparent 70%)`,
            }}
          />
        );
      })}

      {/* diagonal light-leak sweep */}
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <div
          style={{
            position: "absolute",
            left: `${sweepX * 100}%`,
            top: "-30%",
            width: "38%",
            height: "160%",
            transform: "rotate(18deg)",
            background: `linear-gradient(90deg, transparent, ${warm(sweepOp)}, ${gold(sweepOp * 0.7)}, transparent)`,
            filter: "blur(42px)",
          }}
        />
      </AbsoluteFill>

      {/* impact: horizontal anamorphic flare + bloom at center */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: "45.5%",
          width: "100%",
          height: 6,
          background: `linear-gradient(90deg, transparent, rgba(255,222,172,${flareOp}), rgba(255,255,255,${flareOp}), rgba(255,222,172,${flareOp}), transparent)`,
          filter: "blur(2px)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "45.5%",
          width: 520,
          height: 520,
          transform: "translate(-50%,-50%)",
          background: `radial-gradient(circle, rgba(255,212,162,${flareOp * 0.5}), transparent 60%)`,
          filter: "blur(22px)",
        }}
      />
    </AbsoluteFill>
  );
};
