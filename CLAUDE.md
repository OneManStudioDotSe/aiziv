# VIZIA — Audio Visualizer

Browser-native, zero-build audio visualizer. 41 real-time Three.js/WebGL visualizations
driven by the Web Audio API, wrapped in a neo-brutalist UI.

## Project Structure

```
/index.html                    — Entry point, Three.js import map, all UI markup
/js/app.js                     — Orchestration: UI, visualizer loading, param propagation
/js/audio-engine.js            — Web Audio API wrapper: FFT, waveform, volume, playback
/js/stream-resolver.js         — Experimental stream proxy (YouTube/SoundCloud/Bandcamp)
/js/core/BaseVisualizer.js     — Optional base class: audio/color/speed/dispose helpers
/js/core/CameraManager.js      — Camera presets, perspective/ortho switching, OrbitControls
/js/core/VisualizerDescriptor.js — Descriptor defaults + validation
/js/core/MilkWave.js           — Shared engine for the 8 MilkDrop wave modes
/js/core/WaveJS.js             — Shared engine for the 10 wave.js animations (WAVE.JS)
/js/core/WaveShapes.js         — Canvas-2D-style primitives tessellated into one triangle batch
/js/core/PolarChart.js         — Chart-unit/world mapping, line bundles, live BPM (CIRCULAR AUDIO)
/js/core/P5Sketch.js           — p5-style 2D API (matrix stack, p5.sound FFT) for the CODROPS set
/js/visualizers/*.js           — One class per visualizer (41 files)
/css/style.css                 — Neo-brutalist design system, Zen Mode, all panels
/GEMINI.md                     — Core design & technical mandates (read before touching anything)
/_docs/CONTROLS.md             — Visualizer parameter contract & speed/palette mapping table
/_docs/IDEAS.md                — Backlog of feature directions
```

## Running

```bash
python3 -m http.server 8080
# or: npx serve .
```
Open `http://localhost:8080`. No install, no build, no package.json.

## Architecture

**`app.js`** owns everything: it holds the palette/background tables and the
`groups` registry (visualizer id → name → category), dynamically `import()`s a
visualizer module on selection, relays audio data every frame, and manages UI state.
Adding a visualizer means adding a file **and** an entry in `this.groups`.

**`AudioEngine`** is the single source of truth for audio. Visualizers receive the engine
itself (not raw arrays) and pull from it:

```js
getFrequencyData()   getWaveformData()   getAverageFrequency()   getVolume()
isPlaying()          getCurrentTime()    getDuration()           seek(time)
startMic()           playFile(file)      playUrl(url)            setVolume(val)
```

Never create a second `AudioContext`.

### Visualizer contract

Every visualizer is a `export default class` implementing:

```js
constructor()
init(scene, camera, renderer)   // build Three.js geometry, add to scene
update(audio, time)             // called every frame; `audio` is the AudioEngine
setParams(params, palette)      // called on speed/palette/background change
dispose(scene)                  // remove from scene, dispose geometries & materials
```

`params` is `{ speed, palette, background }`; `palette` is a 3-entry array of hex ints.

### Descriptors (in-progress migration)

A visualizer may declare a `static descriptor` that drives camera setup declaratively:

```js
static descriptor = {
    id: 'sphere', name: 'Spectrum Sphere', group: '3D GEOMETRY',
    perspective: '3d',                                    // '2d' | '3d' | 'mixed'
    camera: { preset: 'close-up-3d', orbitEnabled: true },
    audio:  { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
};
```

`app.js` runs it through `fillDefaults()` + `validate()` and hands it to
`CameraManager.applyDescriptor()`. Without a descriptor it falls back to
`CameraManager.applyLegacy(id)`, which switches to the ortho camera for `prez_*`
ids and leaves camera positioning to the visualizer's own `init()`.

**Current state: 28 of 41 migrated** — `sphere`, `voxels`, `prez_circle`, all 8 `milk_*`,
all 10 `wjs_*`, both `caw_*`, and all 5 `cav_*`.
New visualizers should ship a descriptor. Camera presets live in `CameraManager`'s
`PRESETS` table (`front-3d`, `close-up-3d`, `elevated-3d`, `isometric-3d`,
`diagonal-3d`, `top-down`, `wide-3d`, `front-2d`, `close-2d`).

### BaseVisualizer (adopted by the ported sets)

`js/core/BaseVisualizer.js` offers `getFreqBin()`, `getFreqBand()` (named bands from
sub-bass to high), `getSpeedFactor()`, `getLerpSpeed()`, `getPaletteColor()`,
`lerpColor()`, and `track()`/`_disposeTracked()` for automatic cleanup.
**25 of 41 extend it**: all 8 `milk_*` (via `MilkWave`), all 10 `wjs_*` (via
`WaveJS`), both `caw_*` directly, and all 5 `cav_*` (via `P5Sketch`). The other 16
duplicate this logic inline — `sphere`, `neon_cube`, `torus`, `bars`,
`oscilloscope`, `starfield`, `plasma`, `liquid`, `voxels`, and all 7 `prez_*`.
Prefer extending it in new code; don't retrofit existing visualizers unprompted.

### MilkDrop wave modes

`js/core/MilkWave.js` is a direct port of MilkDrop 2.25c's 8 built-in wave modes
(`CPlugin::DrawWave`). The 8 `milk_*` files are thin subclasses that set `static mode`.
Fidelity notes worth knowing before editing:

- Constants (480 samples, 0.75 smoothing, the per-mode magic numbers) are verbatim from
  the original. Points are computed in MilkDrop's `[-1,1]` NDC space, then mapped to the
  `front-2d` ortho camera's world units — don't "simplify" the aspect terms.
- Line thickness uses MilkDrop's own trick: draw the same geometry 4× at 1-pixel offsets,
  because `LineBasicMaterial.linewidth` is ignored on most platforms.
- Modes 2/3/5 look right in MilkDrop only because its feedback buffer accumulates faint
  lines over many frames. We have no feedback buffer, so they keep a ring buffer of the
  last N frames' geometry with decaying opacity instead.
- Audio drives **alpha**, never a lerp between two palette accents — mixing the orange-red
  and cyan accents in RGB lands on a khaki that disappears against the light background.
- Modes 1/2/3/5/7 read left and right channels in the original. `AudioEngine` has a single
  mono analyser, so both channels are the same buffer; the modes still work (MilkDrop's
  `+32` sample offset alone produces the Lissajous), but `milk_dual` draws two identical
  strips rather than two channels. A `ChannelSplitterNode` + second analyser would fix it.

### Circular audio wave ports

`js/core/PolarChart.js` + the two `caw_*` visualizers port
[kelvinau/circular-audio-wave](https://github.com/kelvinau/circular-audio-wave), which is
an ECharts library, not a Three.js one. The two modes it ships (`circular-wave.html`
and `sunburst.html` in its `demo/`) become one visualizer each.

- The original measures everything in **chart units** — the wave's `radiusAxis.max` is
  290, the sunburst's ring radii run to 145. Those numbers are kept verbatim in the
  visualizers and converted once via `chartToWorld(axisMax)`, so the source
  proportions survive. Don't re-tune them into world units.
- `caw_wave` reproduces all three ECharts series: the 361-point wave line (one point
  per whole degree, with the original's two-stop vertical gradient as vertex colors),
  the peak-hold "maxbar" ring (attack `+4`, decay `-2` per 25ms frame), and the
  interior disc with ripple rings at `150/BPM` seconds per cycle.
- **BPM is estimated live.** The original decodes the whole file into an
  `OfflineAudioContext`, band-passes 100–150 Hz and takes the modal peak spacing. We
  can't: `AudioEngine` owns playback and mic input has no buffer to pre-analyse.
  `PolarChart.BeatTracker` runs the same idea on live bass energy and reuses the
  original's octave-fold into 90–180 BPM.
- `caw_sunburst`'s tree is fixed furniture — node values never change in the original,
  so the rings are static and only the ten outermost **labels** animate (their text is
  a run of `r` spaces given a solid background, reading as radial bars). The port draws
  those as ten quads scaled along their own x axis.
- Deviations, each commented at its site: the ten bars tap log-spaced FFT bins instead
  of `data[0..9]` (which is all sub-215 Hz and moves in unison); SPEED drives a slow
  rotation the original doesn't have; the `shadowBlur` glow on every series is dropped
  under the neo-brutalist mandate.
- Nothing here uses palette index 2 — it's white in two of the four palettes and
  vanishes on the light background. Same trap MilkWave documents.

### The wave.js set (`wjs_*`)

A port of all 10 animations from [foobar404/wave.js](https://github.com/foobar404/wave.js)
(MIT), which draws them on a Canvas 2D context. `js/core/WaveJS.js` holds the engine and
`js/core/WaveShapes.js` the drawing primitives; each `wjs_*.js` file is a subclass that
sets `static options` (the analogue of wave.js's per-animation option object) and
implements `build(b)`.

Subclasses compute in **canvas-pixel space** — origin top-left, y down — exactly as the
original does, so its maths transfers line for line. `TriBatch` maps that into the ortho
camera's world units. There is no `ctx.lineWidth`, so stroke weight is real geometry:
every primitive tessellates into one preallocated triangle buffer (24k triangles) that
`update()` rewrites in place.

Deliberate divergences from the original: `rounded` polygon smoothing, gradient/image
fills, and `shadowBlur` glow are dropped in favour of the palette and hard edges;
amplitude scales with the viewport instead of wave.js's fixed 0–255 pixel range; and
SPEED drives temporal smoothing plus rotation, which the original has no equivalent for.
Per-file comments flag the few places a visualizer departs from wave.js's own defaults.

### The Codrops set (`cav_*`)

A port of all 5 demos from [codrops/AudioVisualizers](https://github.com/codrops/AudioVisualizers)
(Yannis Yannakopoulos, 2018), which are **p5.js sketches**, not Three.js ones.
`js/core/P5Sketch.js` reimplements the slice of p5 they use — a matrix stack with
`push/pop/translate/rotate/scale`, `line/point/rect/bezier/beginShape/polygon`,
stroke and fill state, `map()`/`random()`/`frameCount`, plus p5.sound's
`FFT.getEnergy()` and `Amplitude.getLevel()` — on top of the same `TriBatch` the
wave.js set uses. Each `cav_*.js` is that demo's `draw()`, ported statement for
statement in canvas-pixel space.

- **The pointer is not decoration.** Every demo maps `mouseX`/`mouseY` onto the two
  numbers that define its composition (`pieces` and `radius`), so `P5Sketch` listens
  for `pointermove` and defaults to screen centre. Without it each visualizer is one
  frozen configuration. The listener is removed in `dispose()`, and Zen Mode is
  unaffected (it watches `mousemove` separately).
- Four of the five read `radius` while mapping mid/treble and only assign it further
  down, so each frame maps against the **previous** frame's radius — and frame 1
  against `undefined`. Canvas 2D drops NaN geometry silently; a `BufferGeometry`
  would not. The subclasses seed `this.radius` in their constructor, which keeps the
  one-frame lag (it is what the motion looks like) without the NaN.
- `getEnergy()` is reproduced exactly, including p5's band table and its
  `round(freq / nyquist * bins)` indexing. Several demos pass **raw Hz** rather than
  band names, sometimes landing well outside the band they name — `cav_bezier` reads
  its "treble" from 2–250 Hz. That is the original; don't "fix" it.
- The demos hardcode their own 4-colour palettes; we take the app's PALETTE and
  BACKGROUND instead (mandate 6). Because these are three superimposed layers, they
  genuinely need three distinguishable colours and can't dodge palette index 2 the
  way the `caw_*` ports do. `P5Sketch.bandColor()` therefore applies a **contrast
  guard**: if a colour's luminance is within `CONTRAST` of the live background's, it
  is mixed toward black (light background) or white (dark one) by exactly the
  closed-form amount that clears the gap. Verified across all 4x5 palette/background
  combinations. Per-primitive alpha is baked the same way, via `fade()`, since the
  batch carries one material-wide opacity.
- `frameCount` advances with elapsed time (60/sec at SPEED 3) instead of once per
  frame, so the originals' rotation rates survive while staying frame-rate
  independent and giving SPEED something to drive. The originals have no speed control.
- `cav_bezier` gates two of its three layers on `currentTime()` passing 5s and 7s —
  the original knows its own demo track. Mic input has no `currentTime` at all, which
  would strand those layers forever, so it falls back to time spent playing.
- Dead code in the originals (unused `scaleMid`/`mapMouseY` reads, a random `fill()`
  overwritten on the next line) is dropped, each noted at its site.

### Dual camera system

`CameraManager` owns one `PerspectiveCamera` (OrbitControls enabled) and one
`OrthographicCamera` (controls disabled, used by the 2D Preziotte set), and swaps the
active one per visualizer. Manual zoom/pan buttons in `app.js` animate the active
camera's position with eased transitions.

### Zen Mode

5s of inactivity minimizes all four UI panels to 44px icon buttons. Any mouse/touch
activity restores them. This must never break.

## Mandates (from GEMINI.md — non-negotiable)

1. **Neo-brutalism only**: solid 3px black borders, hard 3px offset shadows (never
   blurred), stark white `#f0f0f0`/`#ffffff`, accents orange-red `#ff3e00` and cyan
   `#00ffcc`. Mono for data, bold sans for headers. Step selectors over smooth sliders.
2. **Zero build process**: Vanilla JS + native ES Modules + import maps. No Vite,
   Webpack, Babel, or `npm install`. The repo must run by serving the root directory.
3. **Visualization is the hero**: UI is secondary; Zen Mode always works.
4. **Centralized audio**: all data through `AudioEngine`.
5. **Mechanical motion**: cubic-bezier transitions, never bouncy/spring easing.
6. **Every visualizer implements `setParams(params, palette)`.**

## Visualizer Registry

| Category | Name | ID |
|----------|------|----|
| 3D GEOMETRY | Spectrum Sphere, Neon Glow Cube, Wireframe Torus | `sphere`, `neon_cube`, `torus` |
| CLASSIC | Waveform Bars, Oscilloscope | `bars`, `oscilloscope` |
| PARTICLES | Hyper Speed, Plasma Dust | `starfield`, `plasma` |
| EXPERIMENTAL | Liquid Surface, Voxel Pulse | `liquid`, `voxels` |
| PREZIOTTE | Circle, Chop, Equal, Spin, Diagonal, Icosahedron, Hex Grid | `prez_circle`, `prez_chop`, `prez_equal`, `prez_spin`, `prez_diagonal`, `prez_icosa`, `prez_hexgrid` |
| MILKDROP | Circular Wave, Spiral Osc, Centered Spiro, Spiro Pulse, Script, Complex Explosion, Angled Wave, Dual Channel | `milk_circle`, `milk_spiral`, `milk_spiro`, `milk_spiro_pulse`, `milk_script`, `milk_complex`, `milk_angled`, `milk_dual` |
| WAVE.JS | Wave, Lines, Cubes, Circles, Glob, Flower, Shine, Turntable, Square, Arcs | `wjs_wave`, `wjs_lines`, `wjs_cubes`, `wjs_circles`, `wjs_glob`, `wjs_flower`, `wjs_shine`, `wjs_turntable`, `wjs_square`, `wjs_arcs` |
| CIRCULAR AUDIO | Polar Wave, Sunburst | `caw_wave`, `caw_sunburst` |
| CODROPS | Kaleidoscope, Dense Bloom, Orbit Points, Bezier Storm, Polygon Swarm | `cav_kaleido`, `cav_bloom`, `cav_orbit`, `cav_bezier`, `cav_polygon` |

Per-visualizer speed and palette mappings for all 41 are tabulated in
`_docs/CONTROLS.md`, with the source coefficients.

## Shared Parameters

- **SPEED** (1–5, step selector) — rotation / flow / deformation velocity
- **PALETTE** (0–3) — Vizia Classic, Cyberpunk, Terminal, Construction; each a 3-color array
- **BACKGROUND** (0–4) — Light `#f0f0f0`, Dark `#1a1a1a`, Safety Yellow, Neon Teal, Hot Pink;
  animated 600ms eased transition

Palette and background tables are defined in `app.js`'s constructor.

## Known Constraints

- Stream resolution (YouTube/SoundCloud/Bandcamp) is blocked by CORS — needs a backend proxy
- OrbitControls are not touch-optimized for mobile
- No fullscreen API integration
- Parameters are global — no per-visualizer memory
- `AudioEngine` has a single mono analyser, so `milk_dual` draws two identical
  strips rather than two channels (see the MilkDrop notes)
- SPEED is inert for `prez_equal` and `prez_hexgrid` — neither has a time-varying
  term. Documented in `_docs/CONTROLS.md`; not a bug to "fix" unprompted

## Documentation map

All four docs are current as of the 41-visualizer count. Keep them that way:

- `CLAUDE.md` (this file) — architecture, contracts, per-port fidelity notes
- `GEMINI.md` — the non-negotiable design/technical mandates
- `_docs/CONTROLS.md` — parameter contract + speed/palette mapping for all 41
- `README.md` — public-facing overview, run instructions, credits

Adding a visualizer means four edits: the file itself, the `app.js` registry, a
`_docs/CONTROLS.md` row, and the registry tables here and in `README.md`.
