# Implementation Plan — Merry Christmas 2 (3D Christmas Tree Reconstruction + Upgrades)

## 1. Technology Stack Selection

| Layer | Choice | Rationale |
|---|---|---|
| **Framework** | React 19 + TypeScript (strict) | Clean UI state management, strong typing for 3D scene configs, zero uncontrolled globals. |
| **Build Tool** | Vite 6 | Fast HMR, vendor code-splitting (`three` chunk), clean `dist/` excluding reference video & original HTMLs. |
| **3D Engine** | Vanilla Three.js (`three` npm package) | Maximum control over `InstancedMesh`, procedural `CanvasTexture`, vertex-animated cape, dynamic `setDrawRange` particle pools, `PMREMGenerator`, and exact `setViewOffset` camera framing. |
| **Typography** | `@fontsource/dancing-script` (700) | Offline-bundled cursive font matching the glowing 3D sign (`TÊN MUỐN GHI`) with zero external CDN requests. |
| **Styling** | Modular CSS with design tokens (`src/styles/tokens.css`, `src/styles/app.css`) | Zero CSS framework bloat; exact reproduction of `#veil`, `#tint`, `#nav`, `#hint`, plus polished frosted glass customization drawer. |
| **Audio** | Local binary `public/audio/bgm.m4a` (`audio/mp4`) | Extracted once from reference audio — removes 1.33 MB Base64 JS bloat and fixes Safari/iOS MIME compatibility. |

## 2. Project Directory Architecture

```text
merry christmas 2/
├── index.html                          # Entry HTML (WCAG-compliant viewport, no zoom lock)
├── package.json
├── tsconfig.json
├── vite.config.ts                      # Separate `three` vendor chunk, clean build
├── public/
│   └── audio/
│       └── bgm.m4a                     # Extracted M4A soundtrack (audio/mp4)
├── src/
│   ├── main.tsx                        # Imports @fontsource/dancing-script & mounts App
│   ├── App.tsx                         # Top-level state, audio controller, keyboard shortcuts
│   ├── types/
│   │   └── scene.ts                    # SceneConfig, WeatherMode, BackdropMode, CharacterMode
│   ├── styles/
│   │   ├── tokens.css                  # Centralized design tokens
│   │   └── app.css                     # Stage, veil, nav, hint, drawer, responsive & reduced-motion
│   ├── scene/
│   │   ├── math.ts                     # Deterministic RNG option, easing, tree profile helpers
│   │   ├── textures.ts                 # All procedural CanvasTextures (frond, snowFrond, bark, paper, glow, flake, sign, ray, rainbow, nightSky)
│   │   ├── environment.ts              # Lighting rig, PMREM environment, ground & snow mound
│   │   ├── tree.ts                     # Tree fronds, snow puffs, ornaments, garland, 150 lights, extruded star, 3D sign
│   │   ├── gifts.ts                    # 6 patterned gift boxes with ribbons, bows & spring drop
│   │   ├── characters.ts               # Reindeer, Santa, Ice Princess (vertex cape + trail) + optional 4-reindeer flying team
│   │   ├── weather.ts                  # Snow, crystal flakes, rain, ground ripples, sun, 9 god rays, 6-band rainbow
│   │   └── NoelEngine.ts               # Lifecycle, responsive camera fit(), step(dt), WebGL safety, GPU dispose(), QA hooks
│   └── components/
│       ├── StageCanvas.tsx             # Stage container, tint, canvas, veil, WebGL fallback
│       ├── AudioHint.tsx               # Top audio unlock prompt
│       ├── ControlsNav.tsx             # Bottom 3-button nav bar (exact video replica) + subtle Customize trigger
│       ├── CustomizeDrawer.tsx         # Optional live customization panel (sign text, backdrop/photo, weather, characters)
│       └── LiveAnnouncer.tsx           # WCAG 2.2 AA aria-live status announcer
└── docs/
    ├── VIDEO_REVERSE_ENGINEERING_SPEC.md
    ├── IMPLEMENTATION_PLAN.md
    └── VISUAL_FIDELITY_REPORT.md
```

## 3. Skill-Driven Upgrades (Non-Intrusive to Reference Fidelity)

1. **Zero-CDN Offline Reliability:** Local `three`, local `@fontsource/dancing-script`, local `public/audio/bgm.m4a` (`audio/mp4`).
2. **WebGL & Performance Hardening:**
   - Proper `dispose()` traversal of all geometries, materials, textures, and PMREM render targets on unmount.
   - `webglcontextlost` / `webglcontextrestored` handling + graceful fallback message if WebGL is unavailable.
   - Automatic render loop pause when `document.hidden === true`.
   - `prefers-reduced-motion` support (dampens rapid strobing/motion when user requests reduced motion).
3. **WCAG 2.2 AA Accessibility:**
   - Semantic `<main>`, `<nav aria-label="...">`, `aria-live="polite"` announcements, `aria-pressed` toggle states, visible `:focus-visible` rings, `>= 36px` touch targets, zoom-friendly viewport (`width=device-width, initial-scale=1, viewport-fit=cover`).
4. **Live Customization Drawer (Hidden by Default):**
   - Edit 3D sign text live (default: `TÊN MUỐN GHI`).
   - Switch backdrop: Default `#222` (video match), Starry Night Sky (PC version), or Upload Portrait Photo (solves `@@PHOTO@@`!).
   - Switch weather: `Tự động` (video cycle) or pin `Tuyết rơi`, `Nắng & Tia sáng`, `Mưa & Cầu vồng`, `Mưa rào`.
   - Toggle enhanced 4-reindeer flying formation from the PC version alongside Ice Princess.
   - Toggle interactive mouse/touch camera orbit parallax.
5. **Reproducible Visual QA Hooks:**
   - URL params `?t=18&weather=rainbow&paused=1&seed=42` and `window.__NOEL_DEBUG__` enable Playwright to capture exact video timestamps for pixel-level visual comparison.

## 4. Verification Strategy

1. `npm run typecheck` (`tsc --noEmit`) — 0 errors.
2. `npm run build` (`vite build`) — clean bundle with separate `three` chunk, 0 warnings/errors.
3. Automated Playwright visual & runtime suite:
   - Capture screenshots at `1280×596` (matching recorded Chrome viewport) across 6 key video states: Veil (`t=0.5s`), Tree Growth (`t=2.0s`), Settled Snow (`t=12s`), Sun + God Rays (`t=18s, weather=sun`), Rain + Sun + Rainbow (`t=24s, weather=rainbow`), Heavy Rain (`t=30s, weather=rain`).
   - Capture Tablet (`768×1024`) and Mobile (`390×844`) responsive screenshots + Customization Drawer screenshot.
   - Assert 0 console errors, 0 page errors, 0 failed network requests, 0 horizontal overflow, and verify Replay / Pause / Music / Customize interactions.
   - Inspect all screenshots visually against the reference video frames and iterate on any lighting, framing, color, or animation mismatch.
