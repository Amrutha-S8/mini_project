# Smart Home Security – frontend

Preact app for the six pages (Dashboard, Live Monitoring, Access Management, Security Events, Analytics, Settings).
Every number comes from the backend; with the backend offline the pages say so. For real use, build it and open
it through the backend: `http://127.0.0.1:8000` (see the main README and `docs/windows-setup.md`).

## Build and test

```bash
bun install          # installs the vendored packages in ./vendor (works offline)
bun run build        # type-check + Tailwind + bundle -> dist/ (the backend serves this folder)
bun test tests       # unit tests
bun run preview      # static server on http://127.0.0.1:5173 (calls the backend on port 8000)
```

Tailwind CSS v4 is compiled with the standalone CLI at `tools/tailwindcss` (not committed, about 109 MB).
If that file is missing, the build falls back to `npx @tailwindcss/cli`.

Browser tests (headless Chromium, `playwright-core`): `scripts/*-test.mjs`, each documented at the top of the file.

## Why the stack differs from the brief

The build sandbox had no npm registry access. Only GitHub was reachable, so the dependencies were taken from official GitHub sources and vendored:

| Requested | Used here | Source |
|---|---|---|
| React | Preact 11.2.0 (React-compatible API, JSX + hooks) | preactjs/preact tag 11.2.0 |
| Vite | Bun 1.2 bundler + static server | preinstalled |
| Three.js | three r187 (core + GLTFLoader, Reflector, bloom) | mrdoob/three.js tag r187 |
| React Three Fiber / Drei | `src/scene/HoloScene.ts` is a framework-agnostic class, mounted by `HologramStage.tsx` | — |
| Framer Motion | CSS keyframes (`styles.css`) | — |
| Recharts | SVG donut in `DonutChart.tsx` | — |
| Lucide React | Official Lucide SVG paths in `Icon.tsx` | lucide-icons/lucide |
| Tailwind CSS | Tailwind v4.3.5 standalone CLI | tailwindlabs/tailwindcss release |

## 3D head credits

- Head model: "Infinite, 3D Head Scan" by Lee Perry-Smith, licensed [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Distributed with the three.js examples. See `public/models/LeePerrySmith_License.txt`.
- The particle wobble and scatter-in techniques are adapted from [keldevca/Particle-face-webgl](https://github.com/keldevca/Particle-face-webgl) (MIT).
- Font: Inter (SIL OFL), `public/fonts/`.
