# VIZIA // 2026 AUDIO VISUALIZER

**Vizia** is a browser-native audio visualizer built with Three.js and WebGL. It
blends neo-brutalist design with the spirit of classic visualizers (Winamp,
MilkDrop), providing a distraction-free, immersive listening experience.

**41 real-time visualizations across 9 categories. Zero build tooling** — no
`package.json`, no bundler, no install step. Serve the root directory and it runs.

## 🚀 Features

### 1. Visualization engine
- **41 visualizers** in 9 categories, dynamically `import()`ed on selection.
- **Four faithful ports** of external visualizer projects — MilkDrop's wave modes,
  foobar404/wave.js, kelvinau/circular-audio-wave, and codrops/AudioVisualizers —
  each on a shared engine in `js/core/`. See [Credits](#-credits).
- **Preziotte Collection**: 2D recreations of the "Party Mode" visualizers using
  orthographic projection.
- **Dual camera system**: one `PerspectiveCamera` with OrbitControls and one
  `OrthographicCamera` for the 2D sets, swapped per visualizer.

### 2. Immersive UX
- **Zen Mode**: all four UI panels minimize to 44px icon buttons after 5 seconds of
  inactivity, and restore on any mouse/touch activity.
- **Neo-brutalist design**: solid 3px black borders, hard offset shadows, stark
  white, segmented mechanical controls.
- **Unified controls**: Speed, Palette and Background apply across every visualizer.

### 3. Audio handling
- **Microphone input** with low-latency live analysis.
- **Local file playback** via upload.
- **Single source of truth**: all FFT and waveform data flows through `AudioEngine`.
  Visualizers receive the engine itself and pull from it — never a second
  `AudioContext`.

---

## 🖥 How to Run

Vizia uses native ES Modules and an import map, so it needs a local server (opening
`index.html` from disk won't work).

```bash
python3 -m http.server 8080
# or: npx serve .
```

Then open <http://localhost:8080>.

---

## 🛠 Project Structure

```
index.html                     Entry point, Three.js import map, all UI markup
js/app.js                      Orchestration: UI, visualizer loading, param propagation
js/audio-engine.js             Web Audio API wrapper: FFT, waveform, volume, playback
js/stream-resolver.js          Experimental stream proxy (blocked by CORS)
js/core/                       Shared engines and infrastructure
  BaseVisualizer.js              Audio/color/speed/dispose helpers
  CameraManager.js               Camera presets, perspective/ortho switching
  VisualizerDescriptor.js        Descriptor defaults + validation
  MilkWave.js                    Engine for the 8 MilkDrop wave modes
  WaveJS.js / WaveShapes.js      Engine + Canvas-2D-style primitives for wave.js
  PolarChart.js                  Chart-unit mapping and live BPM for circular audio
  P5Sketch.js                    p5-style 2D API for the Codrops set
js/visualizers/                One class per visualizer (41 files)
css/style.css                  Design system, Zen Mode, all panels
```

### Documentation

| File | Contents |
|------|----------|
| `CLAUDE.md` | **Current source of truth.** Architecture, the visualizer contract, and per-port fidelity notes. |
| `GEMINI.md` | Core design & technical mandates. Read before changing anything. |
| `_docs/CONTROLS.md` | Parameter contract and the speed/palette mapping for all 41 visualizers. |
| `_docs/IDEAS.md` | Backlog of feature directions. |

---

## 🎨 Visualizers

| Category | Name | ID |
|----------|------|----|
| **3D GEOMETRY** | Spectrum Sphere, Neon Glow Cube, Wireframe Torus | `sphere`, `neon_cube`, `torus` |
| **CLASSIC** | Waveform Bars, Oscilloscope | `bars`, `oscilloscope` |
| **PARTICLES** | Hyper Speed, Plasma Dust | `starfield`, `plasma` |
| **EXPERIMENTAL** | Liquid Surface, Voxel Pulse | `liquid`, `voxels` |
| **PREZIOTTE** | Circle, Chop, Equal, Spin, Diagonal, Icosahedron, Hex Grid | `prez_*` |
| **MILKDROP** | Circular Wave, Spiral Osc, Centered Spiro, Spiro Pulse, Script, Complex Explosion, Angled Wave, Dual Channel | `milk_*` |
| **WAVE.JS** | Wave, Lines, Cubes, Circles, Glob, Flower, Shine, Turntable, Square, Arcs | `wjs_*` |
| **CIRCULAR AUDIO** | Polar Wave, Sunburst | `caw_*` |
| **CODROPS** | Kaleidoscope, Dense Bloom, Orbit Points, Bezier Storm, Polygon Swarm | `cav_*` |

## 🎛 Shared Parameters

- **SPEED** (1–5, step selector) — rotation / flow / smoothing velocity. 3 is neutral.
- **PALETTE** (0–3) — Vizia Classic, Cyberpunk, Terminal, Construction.
- **BACKGROUND** (0–4) — Light, Dark, Safety Yellow, Neon Teal, Hot Pink; eased over 600ms.

Full per-visualizer mapping in [`_docs/CONTROLS.md`](_docs/CONTROLS.md).

---

## ➕ Adding a visualizer

1. Create `js/visualizers/<id>.js` exporting a default class with `init`, `update`,
   `setParams` and `dispose`.
2. Ship a `static descriptor` so `CameraManager` can set the camera declaratively.
3. Register it in `app.js`'s `groups` table — a file alone won't appear in the UI.
4. Document its speed/palette mapping in `_docs/CONTROLS.md`.

The contract, the descriptor schema and the available camera presets are in
`CLAUDE.md`.

---

## ⚠️ Known Constraints

- Stream resolution (YouTube/SoundCloud/Bandcamp) is blocked by CORS — needs a
  backend proxy.
- OrbitControls are not touch-optimized for mobile.
- No fullscreen API integration.
- Parameters are global — there is no per-visualizer memory.
- `AudioEngine` has a single mono analyser, so true stereo visualizers
  (e.g. `milk_dual`) draw two identical channels. A `ChannelSplitterNode` plus a
  second analyser would fix it.

---

## 🙏 Credits

Four of the nine categories are ports of external work, reproduced with their
original constants and behaviour preserved where possible:

- **MILKDROP** — the 8 built-in wave modes from MilkDrop 2.25c (Ryan Geiss).
- **WAVE.JS** — all 10 animations from [foobar404/wave.js](https://github.com/foobar404/wave.js) (MIT).
- **CIRCULAR AUDIO** — [kelvinau/circular-audio-wave](https://github.com/kelvinau/circular-audio-wave).
- **CODROPS** — [codrops/AudioVisualizers](https://github.com/codrops/AudioVisualizers)
  by Yannis Yannakopoulos.

Rendering by [Three.js](https://threejs.org).

## 📄 License

See [LICENSE](LICENSE). Ported sets remain subject to their original licenses.
