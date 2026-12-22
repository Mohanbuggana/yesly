import type { CSSProperties, ReactNode } from "react";
import type { Effect } from "@/lib/themes";

/**
 * Festive particle layer drawn over the guest card. Plain CSS keyframes on
 * transforms (compositor-only) rather than dozens of JS-driven loops, so cheap
 * phones stay smooth. Positions come from a seeded PRNG so server and client
 * render identical markup. Hidden for prefers-reduced-motion.
 *
 * Distances use container units (cqh/cqw) so the same keyframes work in the
 * full-screen guest page (fixed) and the admin preview box (absolute).
 */
const FX_CSS = `
.yfx{position:absolute;inset:0;overflow:hidden;pointer-events:none;container-type:size;z-index:2}
.yfx[data-fixed]{position:fixed}
.yfx-fall{position:absolute;top:-40px;animation:yfx-fall linear infinite;will-change:transform}
@keyframes yfx-fall{to{transform:translateY(calc(100cqh + 80px))}}
.yfx-sway{animation:yfx-sway ease-in-out infinite alternate}
@keyframes yfx-sway{from{transform:translateX(-14px)}to{transform:translateX(14px)}}
.yfx-spin{animation:yfx-spin linear infinite}
@keyframes yfx-spin{to{transform:rotate3d(1,.6,.2,360deg)}}
.yfx-rise{position:absolute;bottom:-160px;animation:yfx-rise linear infinite;will-change:transform}
@keyframes yfx-rise{to{transform:translateY(calc(-100cqh - 200px))}}
.yfx-bob{animation:yfx-bob ease-in-out infinite alternate}
@keyframes yfx-bob{from{transform:translateX(-10px) rotate(-5deg)}to{transform:translateX(10px) rotate(5deg)}}
.yfx-fly{position:absolute;left:-70px;animation:yfx-fly linear infinite;will-change:transform}
@keyframes yfx-fly{to{transform:translateX(calc(100cqw + 140px))}}
.yfx-hover{animation:yfx-hover ease-in-out infinite alternate}
@keyframes yfx-hover{from{transform:translateY(-14px)}to{transform:translateY(14px)}}
.yfx-flap{display:block;animation:yfx-flap .26s ease-in-out infinite alternate}
@keyframes yfx-flap{to{transform:scaleY(.4)}}
.yfx-burst{position:absolute;width:0;height:0}
.yfx-spark{position:absolute;left:-2px;top:-2px;width:4px;height:4px;border-radius:50%;opacity:0;animation:yfx-spark cubic-bezier(.15,.7,.3,1) infinite}
@keyframes yfx-spark{0%{transform:translate(0,0);opacity:0}3%{opacity:1}35%{opacity:.95}50%{transform:translate(var(--dx),var(--dy));opacity:0}100%{transform:translate(var(--dx),var(--dy));opacity:0}}
@media (prefers-reduced-motion:reduce){.yfx{display:none}}
`;

type Rand = () => number;

/** mulberry32: tiny deterministic PRNG. */
function seeded(seed: number): Rand {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const pick = <T,>(rand: Rand, xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;

/** Duration plus a negative delay, so the scene starts mid-flight, not empty. */
function timing(rand: Rand, min: number, max: number): CSSProperties {
  const d = min + rand() * (max - min);
  return { animationDuration: `${r2(d)}s`, animationDelay: `${r2(-rand() * d)}s` };
}

const CONFETTI = ["#e11d48", "#f59e0b", "#10b981", "#3b82f6", "#a855f7", "#facc15"] as const;
const PETALS = ["#f4a7b4", "#f8c6cf", "#eb8fa0", "#fbd9de"] as const;
const BALLOONS = ["#ec4899", "#8b5cf6", "#f59e0b", "#06b6d4", "#ef4444", "#22c55e"] as const;
const SPARKS = ["#ffd166", "#ff6b6b", "#4cc9f0", "#f72585", "#b8f2e6", "#ffb547"] as const;

function falling(rand: Rand, count: number, sway: [number, number], render: (rand: Rand) => ReactNode) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className="yfx-fall" style={{ left: `${r2(rand() * 100)}%`, ...timing(rand, 7, 14) }}>
      <div className="yfx-sway" style={timing(rand, sway[0], sway[1])}>
        {render(rand)}
      </div>
    </div>
  ));
}

const SCENES: Record<Effect, (rand: Rand) => ReactNode> = {
  snow: (rand) =>
    falling(rand, 34, [2, 4], (rand) => {
      const size = r2(3 + rand() * 5);
      return (
        <div
          style={{
            width: size,
            height: size,
            borderRadius: "50%",
            background: "#ffffff",
            opacity: r2(0.6 + rand() * 0.4),
            boxShadow: "0 0 3px rgba(0,0,0,.25)",
          }}
        />
      );
    }),

  confetti: (rand) =>
    falling(rand, 30, [1.5, 3], (rand) => (
      <div
        className="yfx-spin"
        style={{
          width: r2(6 + rand() * 3),
          height: r2(10 + rand() * 4),
          borderRadius: 2,
          background: pick(rand, CONFETTI),
          ...timing(rand, 1.4, 3),
        }}
      />
    )),

  petals: (rand) =>
    falling(rand, 16, [2.5, 4.5], (rand) => {
      const size = r2(10 + rand() * 7);
      return (
        <div
          className="yfx-spin"
          style={{
            width: size,
            height: r2(size * 0.7),
            borderRadius: "100% 0 100% 0",
            background: pick(rand, PETALS),
            opacity: 0.9,
            ...timing(rand, 4, 7),
          }}
        />
      );
    }),

  balloons: (rand) =>
    Array.from({ length: 7 }, (_, i) => {
      const w = r2(26 + rand() * 14);
      const c = pick(rand, BALLOONS);
      return (
        <div key={i} className="yfx-rise" style={{ left: `${r2(4 + rand() * 88)}%`, ...timing(rand, 12, 20) }}>
          <div className="yfx-bob" style={timing(rand, 2.5, 4)}>
            <svg width={w} height={r2(w * 1.9)} viewBox="0 0 40 76" aria-hidden style={{ opacity: 0.85 }}>
              <ellipse cx="20" cy="22" rx="17" ry="21" fill={c} />
              <path d="M17 42 L23 42 L20 46 Z" fill={c} />
              <path d="M20 46 C16 54 24 60 19 76" stroke="rgba(0,0,0,.3)" strokeWidth="1" fill="none" />
              <ellipse cx="13" cy="14" rx="4" ry="6" fill="#ffffff" opacity=".35" />
            </svg>
          </div>
        </div>
      );
    }),

  bats: (rand) =>
    Array.from({ length: 5 }, (_, i) => {
      const w = r2(22 + rand() * 14);
      return (
        <div key={i} className="yfx-fly" style={{ top: `${r2(5 + rand() * 55)}%`, ...timing(rand, 14, 22) }}>
          <div className="yfx-hover" style={timing(rand, 1.5, 3)}>
            <svg className="yfx-flap" width={w} height={r2(w / 2)} viewBox="0 0 64 32" aria-hidden>
              <path
                d="M32 10C29 6 27 6 26 9C22 4 14 2 2 6C8 9 10 14 9 18C13 15 18 15 21 19C24 15 28 16 32 22C36 16 40 15 43 19C46 15 51 15 55 18C54 14 56 9 62 6C50 2 42 4 38 9C37 6 35 6 32 10Z"
                fill="#7c5ca6"
              />
            </svg>
          </div>
        </div>
      );
    }),

  fireworks: (rand) =>
    Array.from({ length: 6 }, (_, i) => {
      const c = pick(rand, SPARKS);
      const t = timing(rand, 2.6, 3.8);
      const sparks = 14;
      return (
        <div key={i} className="yfx-burst" style={{ left: `${r2(10 + rand() * 80)}%`, top: `${r2(6 + rand() * 50)}%` }}>
          {Array.from({ length: sparks }, (_, j) => {
            const a = (j / sparks) * Math.PI * 2 + rand() * 0.3;
            const r = 40 + rand() * 35;
            return (
              <span
                key={j}
                className="yfx-spark"
                style={
                  {
                    background: c,
                    boxShadow: `0 0 6px ${c}`,
                    "--dx": `${r2(Math.cos(a) * r)}px`,
                    "--dy": `${r2(Math.sin(a) * r + 14)}px`, // +14: a little gravity
                    ...t,
                  } as CSSProperties
                }
              />
            );
          })}
        </div>
      );
    }),
};

export function ThemeEffects({ effect, fixed }: { effect: Effect; fixed: boolean }) {
  return (
    <>
      <style href="yesly-fx" precedence="default">
        {FX_CSS}
      </style>
      <div className="yfx" data-fixed={fixed ? "" : undefined} aria-hidden>
        {SCENES[effect](seeded(effect.length * 7919))}
      </div>
    </>
  );
}
