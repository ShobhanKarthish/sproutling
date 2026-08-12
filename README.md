# Sproutling 🌱

A tiny plant-creature mascot animation — one seamless 8-second loop, rendered entirely in a single responsive SVG with React + Framer Motion. No image assets, no Lottie, no canvas.

**[Live demo →](https://shobhankarthish.github.io/sproutling/)**

![Sproutling](https://raw.githubusercontent.com/ShobhanKarthish/sproutling/main/preview.png)

## The loop

| Time | Beat |
| --- | --- |
| 0.0–1.2s | Sleeping seed, gentle breathing |
| 1.2–2.1s | A coral raindrop falls; Sproutling notices just before impact |
| 2.1–2.6s | Soft squash-and-stretch impact; the drop is absorbed |
| 2.6–3.8s | Seed morphs into a sprout; leaves unfold one after the other with overshoot |
| 3.8–5.1s | One joyful hop — anticipation, takeoff stretch, airborne tilt, rebound landing |
| 5.1–6.3s | A five-petal coral flower blooms from the tip, petals staggered |
| 6.3–7.0s | Three pollen dots drift away on curved paths |
| 7.0–8.0s | Everything folds back into the sleeping seed — the loop closes seamlessly |

## How it works

- **One master clock.** A single `useAnimationFrame` callback evaluates hand-authored keyframe tracks (time, value, easing per segment) and writes SVG transforms and motion values. React never re-renders during playback.
- **Path morphing.** The seed and sprout body are two paths with identical command structure, interpolated by Framer Motion's `useTransform` — the face and leaves stay attached through the deformation.
- **Animation principles.** Anticipation before the hop, squash-and-stretch with volume preservation, `outBack` overshoot on leaves and petals, delayed secondary motion, and matched first/last keyframes so the loop has no visible jump.
- **Reduced motion.** With `prefers-reduced-motion`, Sproutling rests in its bloomed sprout form with only a subtle breathing animation.

## Develop

```sh
npm install
npm run build   # bundles src/ into a self-contained index.html-compatible page
npm run serve   # serves the folder at http://127.0.0.1:8642
```

- `src/Sproutling.jsx` — the whole character: palette, timeline tracks, geometry, component
- `build.mjs` — esbuild bundle, inlined into `page.html` / `index.html`

## License

MIT
