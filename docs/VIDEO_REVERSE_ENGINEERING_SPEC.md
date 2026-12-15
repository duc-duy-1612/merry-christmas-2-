# Video Reverse-Engineering Specification — Merry Christmas 2 (3D Christmas Tree Experience)

## 1. Source Video Metadata & Integrity Record

| Property | Verified Value |
|---|---|
| **File Path** | `d:\IT for you\merry christmas 2\ThreadsDown_Threads_GemGy-s-Media_4051270275672108157_001_1076p.mp4` |
| **SHA-256** | `FDAFB2EDC0F74AA5696C6511849F2819AE954BA1B15ECEDF84346E4BC9766E22` |
| **File Size** | `29,873,755 bytes` (`28.49 MB`) |
| **Container / Codecs** | MP4 — Video: H.264 (`avc1`), Audio: AAC (`mp4a`, 48 kHz) |
| **Recorded Resolution** | `1281 × 720` (~16:9 widescreen desktop screen capture) |
| **Estimated Browser Viewport** | `~1280 × 596` CSS px (Chrome window excluding ~76px tab/address bar & ~48px Windows 11 taskbar) |
| **Duration** | `72.938s` (video track `72.833s`, 2,185 frames) |
| **Frame Rate** | `30.00 fps` |
| **Workspace Additional References** | `noel_dienthoai.html` (source matched by video runtime), `NOEL DÀNH CHO PC.html` (extended desktop variant with starry backdrop, 4 flying reindeer, snow accumulation) |

> **Immutability Guarantee:** The source MP4 and both original HTML reference files remain completely untouched and are excluded from production builds (`dist/`).

---

## 2. Timestamped Storyboard

> **Note on Recording vs. Application Content:** Timestamps `00:00 – 00:07` show the presenter scrolling through `form.html` inside VS Code and launching Chrome. The actual web application experience runs from `00:08` through `01:12` (~64 seconds of live runtime).

| Video Time | App Time (`t`) | Visual State / Section | Layout, Elements & Motion Behavior |
|---|---|---|---|
| `00:00 – 00:07` | *(Editor)* | VS Code window | Presenter scrolls code in VS Code (`form.html`) and runs it in Chrome. Not part of web UI. |
| `00:08 – 00:09` | `0.0s – 1.0s` | **Veil Curtain Entrance** | Full-screen dark charcoal `#222` stage covered by vertical frosted translucent stripes (`#veil`, `blur(26px)`). Bottom centered nav bar visible with 3 dark translucent buttons (`Chạy lại`, `Tạm dừng`, `Tắt nhạc`). |
| `00:10 – 00:11` | `1.0s – 2.5s` | **Veil Clearing + Audio Prompt + Ground Reveal** | Frosted veil dissolves smoothly (`4s cubic-bezier(.3,.1,.4,1)`). Top-center pill `#hint` (`Chạm vào màn hình để bật nhạc nền`) appears because browser blocks autoplay; clicking dismisses hint and starts BGM (`"Lắc lư theo nào..."`). Circular soft-edge snow ground + central snow mound reveal. |
| `00:11 – 00:13` | `0.15s – 2.6s` | **Tree Growth & Snowfall Start** | Procedural evergreen Christmas tree scales up rapidly from base (`cubic ease-out` on Y, `0.35 → 1.0` on X/Z). Fine round snow dots and larger 6-pointed crystal snowflakes begin drifting downward with gentle wind sway. |
| `00:13 – 00:14` | `1.6s – 3.4s` | **Decorations, Lights, Star & Gift Drop** | 96 shiny metallic/clearcoat baubles + 380 golden garland beads scale in (`1.6s–3.1s`). 150 twinkling warm-white & colored light bulbs + additive glow halos fade in (`1.9s–3.4s`). 6 pastel gift boxes drop from `y + 6` with staggered spring overshoot (`easeBack`, `2.3s–3.4s`) and rotate slowly (`0.12 rad/s`). Extruded golden 5-point star pops onto apex (`2.6s–3.6s`). |
| `00:14 – 00:16` | `3.0s – 4.1s` | **3D Sign & Character Entrances** | Glowing cursive neon text **`TÊN MUỐN GHI`** fades in across front of tree (`3.0s–3.8s`) with subtle sinusoidal bob. Santa riding Rudolph pops in (`3.0s–3.8s`) at radius `3.0`, followed by Ice Princess (`3.3s–4.1s`) at radius `3.35`. |
| `00:16 – 00:30` | `4.1s – 18s` | **Settled Snow Scene** | Full snowy winter showcase: Santa+Reindeer gallop counter-clockwise (`+0.55 rad/s`), Ice Princess glides clockwise (`-0.45 rad/s`) with animated braid, flowing vertex-waved ice cape, and cyan sparkle trail. 160 golden fireflies rise slowly; 460 branch sparkles pulse; camera sways gently horizontally (`sin(t*0.22)*0.7`). |
| `00:31 – 00:37` | `~19s – 25s` | **Golden Sun & God Rays** | Weather cross-fades to Sun: warm amber radial gradient tint from top-right, bright glowing sun sprite (`6.5, 13, -4`), and **9 translucent diagonal light beams (god rays)** fanning across the tree with gentle breathing sway. Snowflakes fade out; scene directional light brightens warmly. |
| `00:38 – 00:42` | `~26s – 30s` | **Return to Snow + Nav Auto-Hide** | Sun rays fade out; heavy crisp snowfall returns. Bottom 3-button nav bar fades out (`opacity: 0` over `0.6s`) after 3 seconds of mouse inactivity. |
| `00:43 – 00:48` | `~31s – 36s` | **Sun Showcase (2nd cycle)** | Warm sun glow and 9 diagonal god rays fade back in cleanly over the dark charcoal background. |
| `00:49 – 00:57` | `~37s – 45s` | **Rain + Sun + Rainbow Climax** | Dual weather (`rain: 0.6, sun: 1.0`): slanted rain streaks (`8,000` pool) fall diagonally with expanding white ground ripples (`60` instanced rings), golden sun rays stay lit, and a **large soft-blurred 6-color semicircular Rainbow** arches symmetrically behind the tree (`z = -12`). |
| `00:58 – 01:04` | `~46s – 52s` | **Snow Showcase (3rd cycle)** | Rain and rainbow dissolve smoothly into snowfall; characters continue smooth opposing orbits around the lit tree. |
| `01:05 – 01:12` | `~53s – 60s` | **Heavy Rain Finale** | Dense slanted rain (`rain: 1.0, snow: 0.15`), cool slate-blue `#tint` atmosphere wash, subtle exponential fog (`density = 0.02`), and active expanding ground water ripples until video ends. |

---

## 3. Complete Section & Experience Structure

- **Application Type:** Single-page, full-viewport (`100vw × 100vh`, `overflow: hidden`) interactive 3D WebGL stage — no vertical scrolling or multi-page routing.
- **Layer Stack (bottom → top):**
  1. `#stage` (`position: fixed; inset: 0`): Base `#222` background (supports optional portrait photo backdrop via customization).
  2. `#tint` (`z-index: 1`, `pointer-events: none`): Dynamic atmospheric CSS radial/solid tint driven by `sun` and `rain` intensities.
  3. `#gl` (`z-index: 2`, `<canvas>`): Transparent WebGL2/WebGL Three.js 3D scene canvas (`alpha: true`).
  4. `#veil` (`z-index: 3`, `pointer-events: none`): 4-second opening frosted vertical striped curtain animation.
  5. `#nav` (`z-index: 5`, `position: fixed; bottom: 12px`): Centered horizontal control bar (`Chạy lại`, `Tạm dừng`, `Tắt nhạc`), auto-hides after 3s idle.
  6. `#hint` (`z-index: 6`, `position: fixed; top: 12px`): Centered audio unlock prompt pill, shown only when browser blocks autoplay.

---

## 4. Visual Design System

### 4.1 Colors & Visual Treatments
- **Page / Stage Base:** `#0d0a10` (`html, body`), `#222222` (`#stage` fallback matching video).
- **Veil Stripes:** `repeating-linear-gradient(90deg, rgba(255,247,252,.62) 0 22px, rgba(232,222,244,.4) 22px 44px)` with `backdrop-filter: blur(26px)`.
- **Atmospheric Tint (`#tint`):**
  - Sun glow: `radial-gradient(ellipse at 90% 0%, rgba(255,222,150, 0.5*sun), rgba(255,222,150,0) 70%)`
  - Rain wash: `rgba(60, 80, 120, 0.28*rain)`
- **3D Scene Lighting:**
  - Hemisphere: Sky `#dde8ff` / Ground `#4a3a2c`, intensity `0.55`
  - Key Directional: `#fff0dd`, intensity `1.5`, position `(6, 11, 8)`, `2048×2048` PCFSoftShadowMap
  - Fill Directional: `#aec8ff`, intensity `0.35`, position `(-7, 5, -4)`
  - Point Lights: Warm tree core `#ffc477` (`1.4`), Pink accent `#ff9ec8` (`0.5`), Blue accent `#8ec5ff` (`0.5`), Star `#ffd98a` (`1.2`), Rudolph nose `#ff3a3a` (`0.6`), Princess glow `#9fd4ff` (`0.8`)
- **UI Controls:**
  - Background `#000000aa`, text `#ffffff`, border `1px solid #ffffff55`, border-radius `6px`, padding `8px 16px`.
- **3D Sign Neon Glow:** White-to-blush gradient (`#ffffff → #ffd1e6`) with layered pink outer shadows (`blur 44px rgba(255,140,200,.9)` and `blur 20px rgba(255,190,220,.9)`).

### 4.2 Typography
- **3D Sign Text:** `'Dancing Script'`, weight `700`, `150px` on `1024×256` canvas (bundled locally via `@fontsource/dancing-script`, fallback `'Segoe Script', 'Brush Script MT', cursive`).
- **UI Buttons & Hint:** `14px system-ui, sans-serif`, `color: #fff`.

### 4.3 Asset Inventory
- **Procedural 2D Canvas Textures (no external images required):**
  - `GLOW`: Radial white alpha halo (`128×128`)
  - `flakeTex(false/true)`: Soft snow dot & 6-branch snow crystal (`64×64`)
  - `frondTex`: Procedural pine branch with 88 pairs of dual-tone green needles (`256×256`)
  - `barkTex`: Wood bark with 260 bezier grain strokes (`128×256`)
  - `paperTex(base, kind, accent)`: 3 gift wrapping patterns — stripes, polka dots, snowflakes (`128×128`)
  - `ground alpha & bump`: Radial edge fade + 900 soft snow bumps (`256×256`)
  - `signCanvas`: High-res glowing cursive name plate (`1024×256`)
  - `rayTex`: Soft vertical light beam fade (`32×256`)
  - `rainbowCanvas`: 6-band blurred spectral arc (`1024×512`)
- **Audio Asset:** Extracted cleanly from original workspace embedded M4A (`public/audio/bgm.m4a`, `audio/mp4`, looping, `volume: 0.9`).

---

## 5. Complete Animation Inventory

| Target | Trigger | Initial State | Final / Active State | Duration & Delay | Easing / Curve | Repeat |
|---|---|---|---|---|---|---|
| `#veil` frosted curtain | Page load / Replay | `opacity: 1; blur(26px)` | `opacity: 0; blur(0)` | `4.0s`, delay `0s` | `cubic-bezier(.3,.1,.4,1)` | One-shot |
| `treeG` Christmas tree | Timeline `t > 0.12` | `scale(0.35, 0.001, 0.35)` | `scale(1, 1, 1)` | `2.3s`, delay `0.15s` | Cubic ease-out `1-(1-u)^3` | One-shot |
| `decor` baubles & beads | Timeline `t` | `scale(0.001)` | `scale(1)` | `1.5s`, delay `1.6s` | Smoothstep `sstep` | One-shot |
| `lights` 150 bulbs + halos | Timeline `t` | `opacity: 0` | Twinkling `0.7 + 0.3*sin(t*sp + ph)` | Fade `1.5s`, delay `1.9s` | Smoothstep + Sinusoidal | Continuous |
| `giftsG` 6 gift boxes | Timeline `t > 2.3` | `y = h0 + 6` | `y = h0`, rotating `y = t*0.12` | `1.1s`, stagger `0.08s/box` | `easeBack` spring overshoot | Drop once + rotate loop |
| `starG` top star + halo | Timeline `t` | `scale(0.001)` | `scale(1)`, halo pulsing, yaw sway `sin(t*0.6)*0.5` | `1.0s`, delay `2.6s` | `easeBack` + Sinusoidal | Continuous |
| `sign` 3D neon text | Timeline `t` | `opacity: 0` | `opacity: 1`, `y = 2.35 + sin(t*1.3)*0.04` | `0.8s`, delay `3.0s` | Smoothstep + Sinusoidal | Continuous |
| `santaG` Santa & Reindeer | Timeline `t` | `scale(0.001)` | `scale(1.15)`, orbit `R=3.0`, `+0.55 rad/s`, leg gallop + hop | `0.8s`, delay `3.0s` | `easeBack` + Articulated trig | Continuous |
| `princG` Ice Princess | Timeline `t` | `scale(0.001)` | `scale(1.6)`, orbit `R=3.35`, `-0.45 rad/s`, cape wave + braid + limbs + cyan trail | `0.8s`, delay `3.3s` | `easeBack` + Vertex animation | Continuous |
| `SPK` & `fire` particles | Timeline `t` | `opacity: 0` | 460 branch sparkles pulsing; 160 fireflies rising `y: 0.2→6.5` | Fade `1.0s`, delay `3.0s` | Smoothstep + Linear/Sin | Continuous |
| Weather (`snow`/`rain`/`sun`/`rainbow`) | Timer `wxNext` (`4–8s`) | `snow: 1, rain: 0, sun: 0` | Smooth lerp (`dt*1.2`) across 4 states: Snow (40%), Rain (22%), Sun (20%), Rain+Sun+Rainbow (18%) | Transition `~1.5s` | Exponential damping | Infinite loop |
| `camera` subtle sway | Continuous | `x = 0` | `x = sin(t*0.22)*0.7`, `lookAt(sin(t*0.22)*0.1, 2.1, 0)` | Period `~28.6s` | Sinusoidal | Continuous |
| `#nav` control bar | Pointer wake / 3s idle | `opacity: 1` | `opacity: 0` (`.hide`) | `0.6s` transition after `3.0s` idle | CSS ease | On pointer activity |

---

## 6. Interaction Inventory

1. **Chạy lại (`#replay` / Key `R`):** Resets timeline `t = 0`, resets weather to Snow, replays 4s frosted `#veil` curtain animation.
2. **Tạm dừng / Tiếp tục (`#pause` / Key `Space`):** Pauses/resumes both 3D simulation (`dt = 0`) and background music; toggles label and `aria-pressed`.
3. **Tắt nhạc / Bật nhạc (`#music` / Key `M`):** Mutes/unmutes looping BGM and updates button text & `aria-pressed`.
4. **Screen Click / Touch / Key Unlock:** Unlocks browser-blocked audio automatically and hides `#hint`.
5. **Pointer Move / Tap Wake:** Reveals auto-hidden `#nav` bar for 3 seconds.
6. **Non-Intrusive Upgrade Drawer (Key `C` or discreet top-right icon button):** Optional customization (live 3D sign text editor, portrait photo / starry backdrop selector, manual weather selector, PC 4-reindeer flying formation toggle, optional camera drag orbit) — **100% hidden/off by default** so initial appearance matches the video faithfully.

---

## 7. Confidence Levels & Technical Notes

- **High Confidence (Directly Verified from Video + Workspace Source):** Exact geometry counts, proportions, camera formula (`setViewOffset`), lighting colors, weather probabilities, animation timings, typography, button labels, and audio track.
- **Estimated / Environment-Dependent:** Exact random seed of particle/bauble placement and exact random weather sequence per playback (mitigated for visual QA by supporting deterministic `?seed=...&weather=...&t=...` parameters).
- **Important Three.js Modernization Note:** Original file used `three@0.128.0` (`sRGBEncoding`, legacy light intensity scaling). When using modern `three` (r160+), we explicitly enable `THREE.ColorManagement.enabled = true`, `renderer.outputColorSpace = THREE.SRGBColorSpace`, and `useLegacyLights` / calibrated light intensities & tone mapping exposure so rendered brightness and saturation match the video frames accurately.

---

## 8. Prioritized Implementation Checklist

- [ ] P0: Scaffold React 19 + TypeScript + Vite 6 + Three.js + `@fontsource/dancing-script`.
- [ ] P0: Extract embedded M4A audio cleanly to `public/audio/bgm.m4a`.
- [ ] P0: Build modular Three.js engine (`textures`, `environment`, `tree`, `gifts`, `characters`, `weather`, `NoelEngine`) matching video 1:1.
- [ ] P0: Implement Stage, Veil curtain, AudioHint, and auto-hiding ControlsNav with exact styling & keyboard/a11y support.
- [ ] P1: Add non-intrusive Customization Drawer (live sign text, backdrop/photo upload, weather override, 4-reindeer PC mode, drag camera).
- [ ] P1: Add WebGL context-loss recovery, tab-visibility pause, `prefers-reduced-motion`, and full GPU resource disposal.
- [ ] P0: Run Playwright visual QA capturing all key video milestones + desktop/tablet/mobile viewports, compare against video frames, and refine any discrepancies.
- [ ] P0: Pass `tsc --noEmit`, `vite build`, zero console/network errors, and write `docs/VISUAL_FIDELITY_REPORT.md` + `README.md`.
