import React, { useRef } from "react";
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useTransform,
  useReducedMotion,
} from "framer-motion";

/* ------------------------------------------------------------------ */
/*  Palette                                                            */
/* ------------------------------------------------------------------ */
const CREAM = "#FFF8E8";
const MINT = "#78CFA5";
const FOREST = "#173F35";
const CORAL = "#FF806B";
const BUTTER = "#FFD866";
const SAGE = "#A9E1BD";
const SHADOW = "#5C6B4A";

/* ------------------------------------------------------------------ */
/*  Master timeline: one seamless 8s loop                              */
/*  0.0–1.2  sleeping seed        3.8–5.1  joyful hop                  */
/*  1.2–2.1  raindrop arrives     5.1–6.3  flower bloom                */
/*  2.1–2.6  soft impact          6.3–7.0  pollen release              */
/*  2.6–3.8  sprouting            7.0–8.0  return to seed              */
/* ------------------------------------------------------------------ */
const DUR = 8;

/* Easing library ---------------------------------------------------- */
const EASE = {
  linear: (p) => p,
  inSine: (p) => 1 - Math.cos((p * Math.PI) / 2),
  outSine: (p) => Math.sin((p * Math.PI) / 2),
  inOutSine: (p) => -(Math.cos(Math.PI * p) - 1) / 2,
  inQuad: (p) => p * p,
  outQuad: (p) => 1 - (1 - p) * (1 - p),
  inCubic: (p) => p * p * p,
  outCubic: (p) => 1 - Math.pow(1 - p, 3),
  inOutCubic: (p) =>
    p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2,
  // soft overshoot for unfolding leaves / petals
  outBack: (p) => {
    const c = 1.55;
    return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
  },
};

/* A track is a list of [time, value, easeIntoThisKey] keyframes.      */
/* First and last values match so the loop closes without a jump.     */
const tk = (...keys) => (t) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const [t1, v1, e] = keys[i];
      const p = (t - t0) / (t1 - t0);
      return v0 + (v1 - v0) * EASE[e || "inOutSine"](p);
    }
  }
  return keys[keys.length - 1][1];
};

/* ------------------------------------------------------------------ */
/*  Geometry — the two body poses share an identical path structure    */
/*  (same commands, same point count, same winding, same start),      */
/*  so the morph interpolates cleanly without twisting.               */
/* ------------------------------------------------------------------ */
const SEED_D =
  "M 298 244 C 340 258 366 306 362 344 C 359 376 334 396 300 396 C 264 396 238 374 236 342 C 232 302 258 260 298 244 Z";
const SPROUT_D =
  "M 299 196 C 338 214 356 300 353 344 C 351 378 330 396 300 396 C 268 396 246 376 244 342 C 240 296 260 216 299 196 Z";

const LEAF_D =
  "M 0 0 C 6 -24 30 -44 56 -42 C 58 -18 38 2 8 6 C 3 6 0 4 0 0 Z";
const LEAF_VEIN_D = "M 6 -3 C 18 -15 32 -27 46 -35";
const DROP_D =
  "M 0 -11 C 5 -4 8 1 8 5 A 8 8 0 1 1 -8 5 C -8 1 -5 -4 0 -11 Z";

/* ------------------------------------------------------------------ */
/*  Animation tracks                                                   */
/* ------------------------------------------------------------------ */
const T = {
  // breathing envelope: on while asleep, off mid-story, back on at the end
  env: tk([0, 1], [1.6, 1], [2.0, 0], [7.3, 0], [7.85, 1], [8, 1]),

  // body squash & stretch (multiplier on top of breathing)
  sy: tk(
    [0, 1], [1.9, 1],
    [2.06, 1.035, "outSine"], [2.16, 1.02],          // anticipation
    [2.3, 0.78, "outCubic"],                          // impact squash
    [2.52, 1.06, "outCubic"], [2.7, 0.965], [2.9, 1.015], [3.15, 1],
    [3.9, 1],
    [4.14, 0.85, "inOutCubic"],                       // hop anticipation
    [4.32, 1.12, "outCubic"], [4.5, 1.05],            // takeoff stretch
    [4.64, 0.87, "inQuad"],                           // landing
    [4.82, 1.06, "outCubic"], [5.0, 0.975], [5.22, 1.008], [5.45, 1],
    [8, 1]
  ),

  // whole-character lift (growth rise + the hop itself)
  hopY: tk(
    [0, 0], [2.85, 0],
    [3.35, -9, "inOutSine"], [3.8, -1, "inOutSine"], [4.05, 0],
    [4.16, 0],
    [4.44, -66, "outCubic"],                          // airborne
    [4.66, 0, "inQuad"],                              // touch down
    [8, 0]
  ),

  // whole-character tilt (lean back at the drop, tumble in the air)
  rot: tk(
    [0, 0], [1.9, 0],
    [2.06, -3.5, "outSine"], [2.24, -1], [2.5, 1], [2.75, 0],
    [4.1, 0], [4.2, -2, "inOutSine"],
    [4.44, 7, "outSine"], [4.62, 3], [4.78, -2, "outSine"],
    [5.0, 1], [5.25, 0],
    [8, 0]
  ),

  // seed -> sprout morph (slight overshoot, then settles)
  morph: tk(
    [0, 0], [2.62, 0],
    [3.3, 1.05, "inOutCubic"], [3.62, 1, "inOutSine"],
    [7.05, 1],
    [7.72, 0, "inOutCubic"],
    [8, 0]
  ),

  /* leaves — left opens first, right follows ~120ms later ------------ */
  leafLRot: tk(
    [0, -112], [1.9, -112],
    [2.05, -121, "outSine"], [2.18, -121],            // tense inward
    [2.36, -96, "outCubic"], [2.62, -114], [2.8, -112], // impact bounce
    [3.32, -6, "outBack"],                            // unfold + overshoot
    [4.0, -6], [4.16, -24, "inOutSine"],              // hop anticipation
    [4.35, -20], [4.52, 8, "outSine"],                // trail / flutter
    [4.68, -16], [4.9, 4], [5.1, -4], [5.32, -6],
    [7.1, -6], [7.62, -112, "inOutCubic"],            // fold to sleep
    [8, -112]
  ),
  leafRRot: tk(
    [0, 112], [1.94, 112],
    [2.09, 122, "outSine"], [2.22, 122],
    [2.4, 95, "outCubic"], [2.66, 115], [2.84, 112],
    [2.92, 112],
    [3.44, 8, "outBack"],
    [4.04, 8], [4.2, 26, "inOutSine"],
    [4.38, 22], [4.56, -6, "outSine"],
    [4.72, 18], [4.94, -2], [5.14, 6], [5.36, 8],
    [7.16, 8], [7.7, 112, "inOutCubic"],
    [8, 112]
  ),
  leafLScale: tk(
    [0, 0.5], [2.8, 0.5], [3.32, 1, "outBack"],
    [7.1, 1], [7.62, 0.5, "inOutCubic"], [8, 0.5]
  ),
  leafRScale: tk(
    [0, 0.5], [2.92, 0.5], [3.44, 1, "outBack"],
    [7.16, 1], [7.7, 0.5, "inOutCubic"], [8, 0.5]
  ),

  /* ground shadow ---------------------------------------------------- */
  shadowRx: tk(
    [0, 60], [2.1, 60],
    [2.28, 73, "outCubic"], [2.58, 63],
    [3.35, 56, "inOutSine"], [3.8, 59],
    [4.14, 69, "inOutSine"],
    [4.44, 42, "outCubic"], [4.66, 70, "outCubic"],
    [4.92, 60], [5.2, 62], [5.45, 60],
    [8, 60]
  ),
  shadowOp: tk(
    [0, 0.18], [2.1, 0.18], [2.28, 0.25, "outCubic"], [2.6, 0.19],
    [4.14, 0.22], [4.44, 0.09, "outCubic"], [4.66, 0.23],
    [5.0, 0.18], [8, 0.18]
  ),

  /* face ------------------------------------------------------------- */
  eyeClosed: tk([0, 1], [1.68, 1], [1.78, 0], [7.35, 0], [7.5, 1], [8, 1]),
  eyeOpen: tk(
    [0, 0], [1.7, 0], [1.8, 1],
    [2.98, 1], [3.08, 0],
    [5.06, 0], [5.16, 1], [6.4, 1], [6.5, 0],
    [8, 0]
  ),
  eyeHappy: tk(
    [0, 0], [3.0, 0], [3.1, 1],
    [5.08, 1], [5.18, 0],
    [6.42, 0], [6.52, 1],
    [7.32, 1], [7.42, 0],
    [8, 0]
  ),
  eyesY: tk(
    [0, 0], [5.1, 0], [5.35, -7, "inOutSine"],
    [6.55, -7], [6.95, 0, "inOutSine"], [8, 0]
  ),
  mouthNeutral: tk([0, 1], [1.7, 1], [1.8, 0], [7.4, 0], [7.55, 1], [8, 1]),
  mouthO: tk(
    [0, 0], [1.72, 0], [1.82, 1], [3.0, 1], [3.1, 0],
    [5.14, 0], [5.26, 1], [5.72, 1], [5.86, 0],
    [8, 0]
  ),
  mouthSmile: tk(
    [0, 0], [3.02, 0], [3.12, 1],
    [5.16, 1], [5.28, 0], [5.8, 0], [5.94, 1],
    [7.38, 1], [7.5, 0],
    [8, 0]
  ),
  blush: tk(
    [0, 0.45], [2.08, 0.45], [2.2, 0.85, "outCubic"], [2.7, 0.6],
    [3.2, 0.7], [7.4, 0.7], [7.7, 0.45], [8, 0.45]
  ),

  /* raindrop ---------------------------------------------------------- */
  dropOp: tk(
    [0, 0], [1.18, 0], [1.3, 1, "outCubic"],
    [2.14, 1], [2.3, 0, "inQuad"], [8, 0]
  ),
  dropY: tk(
    [0, 96], [1.2, 96], [1.55, 104, "inOutSine"],
    [2.1, 230, "inCubic"],                            // gravity fall
    [2.32, 272, "outSine"], [8, 272]                  // rides the squashing head
  ),
  dropSX: tk(
    [0, 0.5], [1.2, 0.5], [1.42, 1, "outBack"], [1.6, 1],
    [2.08, 0.85, "inQuad"], [2.3, 1.5], [8, 1.5]
  ),
  dropSY: tk(
    [0, 0.5], [1.2, 0.5], [1.42, 1, "outBack"], [1.6, 1],
    [2.08, 1.3, "inQuad"], [2.3, 0.35], [8, 0.35]
  ),

  /* flower ------------------------------------------------------------ */
  budS: tk(
    [0, 0], [5.02, 0], [5.34, 1, "outBack"],
    [7.02, 1], [7.34, 0, "inCubic"], [8, 0]
  ),
};

/* five petals, staggered open (outBack) and staggered fold */
const PETALS = [0, 1, 2, 3, 4].map((i) => ({
  angle: i * 72,
  scale: tk(
    [0, 0],
    [5.36 + i * 0.11, 0],
    [5.7 + i * 0.11, 1, "outBack"],
    [6.98 + (4 - i) * 0.05, 1],
    [7.2 + (4 - i) * 0.05, 0, "inCubic"],
    [8, 0]
  ),
}));

const POLLEN = [
  { dx: -4, r: 4.6, color: BUTTER, t0: 6.3, wob: 10, ph: 0 },
  { dx: 7, r: 3.2, color: CORAL, t0: 6.41, wob: 13, ph: 2.4 },
  { dx: -11, r: 2.4, color: BUTTER, t0: 6.52, wob: 16, ph: 4.4 },
];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/*                                                                     */
/*  One master clock (useAnimationFrame) evaluates every track and     */
/*  writes SVG `transform` attributes through refs — React never       */
/*  re-renders during the animation. Paint-style values (path morph,   */
/*  opacities, shadow radius) ride framer-motion motion values.        */
/* ------------------------------------------------------------------ */
export default function Sproutling() {
  const reduced = useReducedMotion();

  /* transform targets, written imperatively once per frame */
  const charRef = useRef(null);     // hop + tilt
  const deformRef = useRef(null);   // squash & stretch about the base
  const faceRef = useRef(null);     // rides the growing body
  const eyesRef = useRef(null);     // looks up at the flower
  const leafLRef = useRef(null);
  const leafRRef = useRef(null);
  const dropRef = useRef(null);
  const flowerRef = useRef(null);   // rides the growing tip
  const budRef = useRef(null);
  const petalRefs = useRef([]);
  const pollenRefs = useRef([]);

  /* paint-style motion values */
  const morph = useMotionValue(reduced ? 1 : 0);
  const shadowRx = useMotionValue(60);
  const shadowOp = useMotionValue(0.18);
  const eyeClosed = useMotionValue(1);
  const eyeOpen = useMotionValue(0);
  const eyeHappy = useMotionValue(0);
  const mouthN = useMotionValue(1);
  const mouthO = useMotionValue(0);
  const mouthS = useMotionValue(0);
  const blushOp = useMotionValue(0.45);
  const dropOp = useMotionValue(0);
  const pOp = [useMotionValue(0), useMotionValue(0), useMotionValue(0)];

  const dBody = useTransform(morph, [0, 1], [SEED_D, SPROUT_D]);

  useAnimationFrame((ms) => {
    const t = (ms / 1000) % DUR;
    const setT = (ref, v) => ref.current && ref.current.setAttribute("transform", v);

    if (reduced) {
      /* completed sprout, gentle breathing only */
      const b = 1 + 0.009 * Math.sin((Math.PI * 2 * t) / 4);
      const bx = 1 - (b - 1) * 0.85;
      morph.set(1);
      setT(charRef, "translate(0 0)");
      setT(deformRef, `translate(300 396) scale(${bx} ${b}) translate(-300 -396)`);
      setT(faceRef, "translate(0 -28)");
      setT(eyesRef, "translate(0 0)");
      setT(leafLRef, "translate(258 276) rotate(-6) scale(-1 1)");
      setT(leafRRef, "translate(342 276) rotate(8) scale(1 1)");
      setT(flowerRef, "translate(300 197)");
      setT(budRef, "scale(1)");
      for (let i = 0; i < 5; i++)
        petalRefs.current[i]?.setAttribute("transform", `rotate(${PETALS[i].angle}) scale(1)`);
      shadowRx.set(60 + 1.2 * Math.sin((Math.PI * 2 * t) / 4));
      shadowOp.set(0.18);
      eyeClosed.set(0); eyeOpen.set(0); eyeHappy.set(1);
      mouthN.set(0); mouthO.set(0); mouthS.set(1);
      blushOp.set(0.6);
      dropOp.set(0);
      for (let i = 0; i < 3; i++) pOp[i].set(0);
      return;
    }

    const env = T.env(t);
    const breath = Math.sin((Math.PI * 2 * t) / 4);
    const m = T.morph(t);

    const sy = T.sy(t) * (1 + 0.014 * env * breath);
    const sx = 1 - (sy - 1) * 0.85; // preserve perceived volume
    setT(charRef, `translate(0 ${T.hopY(t)}) rotate(${T.rot(t)} 300 396)`);
    setT(deformRef, `translate(300 396) scale(${sx} ${sy}) translate(-300 -396)`);
    morph.set(m);

    shadowRx.set(T.shadowRx(t) + 1.6 * env * breath);
    shadowOp.set(T.shadowOp(t) + 0.008 * env * breath);

    setT(faceRef, `translate(0 ${-28 * m})`);
    setT(eyesRef, `translate(0 ${T.eyesY(t)})`);
    eyeClosed.set(T.eyeClosed(t));
    eyeOpen.set(T.eyeOpen(t));
    eyeHappy.set(T.eyeHappy(t));
    mouthN.set(T.mouthNeutral(t));
    mouthO.set(T.mouthO(t));
    mouthS.set(T.mouthSmile(t));
    blushOp.set(T.blush(t));

    /* leaves ride the body as it grows; tiny asymmetric sleep sway */
    const sway = env * 2.2;
    const swayL = sway * Math.sin((Math.PI * 2 * t) / 4 + 0.6);
    const swayR = sway * Math.sin((Math.PI * 2 * t) / 4 + 1.7);
    const sL = T.leafLScale(t);
    const sR = T.leafRScale(t);
    setT(
      leafLRef,
      `translate(${249 + 9 * m} ${322 - 46 * m}) rotate(${T.leafLRot(t) + swayL}) scale(${-sL} ${sL})`
    );
    setT(
      leafRRef,
      `translate(${351 - 9 * m} ${322 - 46 * m}) rotate(${T.leafRRot(t) - swayR}) scale(${sR} ${sR})`
    );

    setT(dropRef, `translate(310 ${T.dropY(t)}) scale(${T.dropSX(t)} ${T.dropSY(t)})`);
    dropOp.set(T.dropOp(t));

    setT(flowerRef, `translate(300 ${250 - 53 * m})`);
    setT(budRef, `scale(${T.budS(t)})`);
    for (let i = 0; i < 5; i++)
      petalRefs.current[i]?.setAttribute(
        "transform",
        `rotate(${PETALS[i].angle}) scale(${PETALS[i].scale(t)})`
      );

    /* pollen — three dots on drifting, curved paths */
    for (let i = 0; i < 3; i++) {
      const d = POLLEN[i];
      const p = (t - d.t0) / 0.74;
      if (p <= 0 || p >= 1) {
        pOp[i].set(0);
        continue;
      }
      const rise = 1 - (1 - p) * (1 - p);
      const y = -58 * rise - i * 5;
      const x = d.dx + Math.sin(p * Math.PI * 1.6 + d.ph) * d.wob * (0.25 + 0.75 * p);
      const s = 1 - 0.5 * Math.max(0, (p - 0.5) / 0.5);
      pollenRefs.current[i]?.setAttribute("transform", `translate(${x} ${y}) scale(${s})`);
      pOp[i].set(p < 0.15 ? p / 0.15 : p > 0.62 ? (1 - p) / 0.38 : 1);
    }
  });

  const leaf = (
    <>
      <path d={LEAF_D} fill={SAGE} />
      <path
        d={LEAF_VEIN_D}
        fill="none"
        stroke={MINT}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  );

  return (
    <svg
      viewBox="0 0 600 600"
      role="img"
      aria-label="Sproutling, a small plant creature, wakes from a raindrop, sprouts leaves, hops, blooms a flower, and settles back to sleep"
    >
      {/* 1 — background */}
      <rect width="600" height="600" fill={CREAM} />

      {/* 2 — ground shadow */}
      <motion.ellipse
        cx="300"
        cy="413"
        ry="9"
        rx={shadowRx}
        opacity={shadowOp}
        fill={SHADOW}
      />

      {/* character (hop + tilt) */}
      <g ref={charRef}>
        {/* squash & stretch about the base */}
        <g ref={deformRef}>
          {/* 5 — leaves (behind the body so they fold into it) */}
          <g ref={leafLRef} transform="translate(249 322) rotate(-112) scale(-0.5 0.5)">
            {leaf}
          </g>
          <g ref={leafRRef} transform="translate(351 322) rotate(112) scale(0.5 0.5)">
            {leaf}
          </g>

          {/* 3 — body */}
          <motion.path d={dBody} fill={MINT} />

          {/* 4 — face */}
          <g ref={faceRef}>
            <motion.g opacity={blushOp}>
              <ellipse cx="262" cy="333" rx="8.5" ry="5.2" fill={CORAL} />
              <ellipse cx="338" cy="333" rx="8.5" ry="5.2" fill={CORAL} />
            </motion.g>

            <g ref={eyesRef}>
              <motion.g
                opacity={eyeClosed}
                stroke={FOREST}
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
              >
                <path d="M 270 318 Q 278 323.5 286 318" />
                <path d="M 314 318 Q 322 323.5 330 318" />
              </motion.g>
              <motion.g opacity={eyeOpen} fill={FOREST}>
                <ellipse cx="278" cy="317" rx="5" ry="6.2" />
                <ellipse cx="322" cy="317" rx="5" ry="6.2" />
              </motion.g>
              <motion.g
                opacity={eyeHappy}
                stroke={FOREST}
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
              >
                <path d="M 270 320 Q 278 311 286 320" />
                <path d="M 314 320 Q 322 311 330 320" />
              </motion.g>
            </g>

            <motion.path
              opacity={mouthN}
              d="M 294 340 Q 300 343.5 306 340"
              stroke={FOREST}
              strokeWidth="4.5"
              strokeLinecap="round"
              fill="none"
            />
            <motion.ellipse
              opacity={mouthO}
              cx="300"
              cy="342"
              rx="4.5"
              ry="5.5"
              fill={FOREST}
            />
            <motion.path
              opacity={mouthS}
              d="M 291.5 338 Q 300 347 308.5 338"
              stroke={FOREST}
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        </g>

        {/* 7 — flower (rides the growing tip, above the deform group) */}
        <g ref={flowerRef} transform="translate(300 250)">
          <g ref={budRef} transform="scale(0)">
            {PETALS.map((p, i) => (
              <g
                key={i}
                ref={(el) => (petalRefs.current[i] = el)}
                transform={`rotate(${p.angle}) scale(0)`}
              >
                <ellipse cx="0" cy="-14" rx="6.5" ry="11" fill={CORAL} />
              </g>
            ))}
            <circle r="6.5" fill={BUTTER} />
            <circle r="2.4" fill={CORAL} opacity="0.55" />
          </g>
        </g>
      </g>

      {/* 6 — raindrop */}
      <motion.g opacity={dropOp}>
        <g ref={dropRef} transform="translate(310 96) scale(0.5 0.5)">
          <path d={DROP_D} fill={CORAL} />
          <circle cx="-2.5" cy="1.5" r="2" fill={CREAM} opacity="0.55" />
        </g>
      </motion.g>

      {/* 8 — pollen */}
      <g transform="translate(300 186)">
        {POLLEN.map((d, i) => (
          <motion.g key={i} opacity={pOp[i]}>
            <g ref={(el) => (pollenRefs.current[i] = el)}>
              <circle r={d.r} fill={d.color} />
              <circle r={d.r * 1.9} fill={d.color} opacity="0.25" />
            </g>
          </motion.g>
        ))}
      </g>
    </svg>
  );
}
