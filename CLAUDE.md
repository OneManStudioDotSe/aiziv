# VIZIA — Audio Visualizer

A high-performance, browser-native audio visualizer with 45 real-time WebGL visualizations driven by Web Audio API. Neo-brutalist UI design. Zero build tooling.

## Project Structure

```
/index.html                    — Entry point, Three.js import map
/js/app.js                     — Composition root: builds everything, wires callbacks, runs the render loop
/js/config.js                  — Palettes, backgrounds, per-family defaults, timings, audio settings
/js/core/AudioEngine.js        — Web Audio graph, sources (file/mic), per-frame AudioFrame
/js/core/Stage.js              — Renderer, scene, lights, background color
/js/core/CameraManager.js      — Camera presets, apply/zoom/pan/reset, OrbitControls
/js/core/VisualizerHost.js     — Race-safe loading, mounting, updating, disposing of visualizers
/js/core/BaseVisualizer.js     — Base class every visualizer extends
/js/core/MilkdropBase.js       — MilkDrop-style feedback engine (warp → draw → blur → composite) for the MILKDROP family
/js/core/AutoRotate.js         — Decides when auto-rotate moves to the next visualizer (on a beat, 15–22 s)
/js/core/SettingsStore.js      — Speed/palette/background per visualizer family, saved in localStorage
/js/core/color.js              — Legible palettes, vivid blends (mixHue), luminance
/js/core/math.js, tween.js     — damp/clamp/easing, cancellable tweens
/js/ui/*.js                    — One module per panel: SourcePanel, VisualsPanel, SceneControls, StatsPanel, ZenMode, Fullscreen, PanelFit
/js/visualizers/registry.js    — The list of visualizers (id, name, group, lazy loader)
/js/visualizers/*.js           — One class per visualizer
/css/style.css                 — Neo-brutalist design system, Zen Mode, all panels
/dev/smoke.html                — Test page: runs every visualizer + audio engine checks
/GEMINI.md                     — Core design & technical mandates (read before touching anything)
/_docs/ADDING_VISUALIZERS.md   — How to add a visualizer (template + API reference)
/_docs/CONTROLS.md             — Visualizer parameter contract
/_docs/IDEAS.md                — Future feature ideas
```

## Running

```bash
python3 -m http.server 8080
# or: npx serve .
```
Open `http://localhost:8080`. No install, no build. Test page: `http://localhost:8080/dev/smoke.html`. All rows must PASS after any change to a visualizer or core module.

## Architecture

**app.js** is the only place modules meet. UI modules take dependencies and callbacks in their constructors, and there is no global state or event bus. Each frame it calls `audio.sample()` once, builds a frame object, and passes it to the active visualizer.

**AudioEngine** is the single source of truth for audio. Graph: file `elementSource → analyser` and `elementSource → gain → destination`; mic `micSource → analyser` only (never audible, so no feedback). The analyser taps before the volume gain. It emits `statechange` and `error` events, which the UI listens to.

**Visualizer contract**: extend `BaseVisualizer` and override what you need. See `_docs/ADDING_VISUALIZERS.md`.
```js
static descriptor = { camera: { preset: 'front-3d', ...overrides } }
init({ camera, renderer, viewport })    // build objects, add with this.add(obj)
update({ audio, time, delta, dt, scaledTime })   // every frame; dt = 1 at 60 fps
onParamsChanged()                       // speed/palette/background changed; also runs once after init
onResize(viewport)                      // optional
onDispose()                             // optional; everything under this.root is disposed automatically
```
Adding a visualizer means one file plus one line in `registry.js`. Name and group live only in the registry.

**Camera**: each visualizer declares its camera. `CameraManager.apply()` fully resets position, target and zoom on every switch. Perspective presets get OrbitControls, and the `front-2d` orthographic preset is used by the Preziotte set. Zoom, pan and reset work in both modes.

**VisualizerHost**: dropped loads never mount, the previous visualizer keeps running if the next one fails to load, and a visualizer that throws in `update()` is paused and logged once.

**Zen Mode**: 5s without pointer, touch, wheel or keyboard activity minimizes all four panels to 44px icon buttons. Any activity restores them.

**Short windows**: the visuals panel grows up from the bottom right, so it never reaches the main panel above it. `PanelFit` measures the main panel's content into `--main-content-height`, the visuals panel's `max-height` stops 1rem below it, and its content scrolls. It is laid out bottom-up (`column-reverse` with `order`, so the tab order is unchanged): it opens on the family row and the list, and the controls above are a scroll away.

**Auto-rotate**: the AUTO toggle in the visuals panel (or the R key) moves to a random other visualizer of the current family every 15–22 s, switching on a bass hit when it can. Picking a visualizer by hand restarts the countdown.

**Morphing**: when both the old and new visualizer extend `MilkdropBase`, `VisualizerHost` keeps the old one alive for `TIMINGS.morph` ms, the new one starts from the old one's image (`morphFrom`), and the two crossfade (`setFade`). Presets that never fade (decay 1, e.g. Paint Spill) only crossfade. Other visualizers switch instantly.

**Shapes**: a visualizer class can offer `static shapes = [{ name, camera }]`. The visuals panel then shows a SHAPE selector, `VisualizerHost.setShape(name)` applies that shape's camera and calls the visualizer's `setShape(name)`, and the choice carries over to the next visualizer that offers the same shape. `MilkdropBase` offers 2D, TUBE (seen from inside), GLOBE and RELIEF (height follows brightness), so every MILKDROP preset works on all four.

**Remix**: a visualizer with a `remix(on)` method gets REMIX buttons (NEW / OFF) and the M key. `MilkdropBase.remix()` rolls a random variation on top of the preset: extra zoom, spin, wobble, an off-center pivot, a mirror mode (left-right, four-way, kaleidoscope) and a rotated palette. It resets when the visualizer changes.

**Experimental feedback visualizers** (`exp_*.js`) extend `MilkdropBase` and add input the engine doesn't have by default:
- Mirror Me: the webcam (video only, never leaves the page; the camera stops on dispose). Falls back to a ring without one.
- Finger Paint: pointer drags on the canvas paint and push the image (`pointerToP(event)`).
- Breeder: four genomes in a 2×2 grid inside one shader. Click two tiles to breed four children, click one twice for full screen. Saved in localStorage (`vizia.breeder`).
- Time Stack: recent frames (`copyFrameTo(target)`) shown as a stack of slices in 3D.
- Cube Flow: its own feedback loop on a cube map (`WebGLCubeRenderTarget`, one pass per face). The warp works on directions, so the image crosses edges and corners without a seam. Extends `BaseVisualizer`, not `MilkdropBase`.
- Poster: flat palette colors, black outlines and halftone, through `preset.comp4` (exact color + coverage instead of glow/ink).
- Type: a word from the TEXT box (a visualizer with `setText(text)` gets one), or a dropped image/SVG, stamped into the feedback. Saved in localStorage (`vizia.seedText`).
A preset can add uniforms with `preset.uniforms`, opt out of shapes (`static shapes = null`) and of remix (`static remixable = false`).

**Fullscreen**: the last scene-controls button, or the F key, toggles fullscreen on the whole page. The button hides where the browser can't go fullscreen (iPhone Safari).

## Mandates (from GEMINI.md — non-negotiable)

1. **Neo-Brutalist aesthetics only**: solid 3px black borders, hard 3px offset shadows (no blur), stark white `#f0f0f0` / accent orange-red `#ff3e00` / cyan `#00ffcc`.
2. **Zero build process**: pure Vanilla JS + ES Modules + import maps. No Vite, Webpack, Babel, or npm install.
3. **Visualization is the hero**: UI is secondary. Zen Mode must always work.
4. **Centralized audio**: all audio data comes through `AudioEngine` (as the per-frame `AudioFrame`); never bypass it.
5. **All new visualizers must implement `onParamsChanged()`** for palette/speed/background (the base class's `setParams(params, palette, background)` calls it).

## Visualizer Categories

| Category | Visualizers |
|----------|-------------|
| 3D GEOMETRY | Spectrum Sphere, Neon Glow Cube, Wireframe Torus |
| CLASSIC | Waveform Bars, Oscilloscope |
| PARTICLES | Hyper Speed (starfield), Plasma Dust |
| EXPERIMENTAL | Liquid Surface, Voxel Pulse, Mirror Me, Finger Paint, Breeder, Time Stack, Cube Flow, Poster, Type |
| PREZIOTTE | Circle, Chop, Equal, Spin, Diagonal, Icosahedron, Hex Grid |
| MILKDROP | Tunnel, Spikeball, Mandala, Glowsticks, Paint Spill, Reaction, Liquid Fire, Starburst, Vortex, Echo Hall, Julia, Aurora, Cells, Ripple, Nebula, Scope, Skyline, Spiro, Fireflies, Hypno, Prism, Voice Paint |

## Shared Parameters

All visualizers respond to:
- **SPEED** (1–5): step selector, controls rotation / flow / deformation velocity
- **PALETTE** (4 options): Vizia Classic, Cyberpunk, Terminal, Construction
- **BACKGROUND** (5 options): animated 600ms eased color transition

Settings belong to the visualizer's **family** (registry `group`). Each family starts from its own defaults (`FAMILY_DEFAULTS` in `js/config.js`), changes stick to that family, and `SettingsStore` saves them in localStorage. Switching to another family switches to its settings. Visualizers get a *legible* palette: a color that would vanish into the background is drawn black (light backgrounds) or white (dark ones).

Values live in `js/config.js`. A new family needs a `FAMILY_DEFAULTS` entry (the smoke test checks).

## Known Constraints

- The microphone and webcam need `localhost` or HTTPS (GitHub Pages is fine).
- No streaming sources (YouTube/SoundCloud); they'd need a backend proxy. Only mic and local files are supported.
- Camera controls (OrbitControls) are not touch-optimized for mobile, and the visuals panel is 600px wide.
- Settings are remembered per family, not per individual visualizer.
- MILKDROP presets glow on dark backgrounds and switch to saturated "ink" on light ones, so the two looks differ by design.
