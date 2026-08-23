# VIZIA — Visualizer Parameter Contract

How the three global parameters reach a visualizer, and what each of the 41
visualizers does with them. Coefficients below are read from the source; if you
change one, change it here too.

## The contract

Every visualizer is an `export default class` implementing:

```js
constructor()
init(scene, camera, renderer)   // build Three.js geometry, add to scene
update(audio, time)             // every frame; `audio` is the AudioEngine itself
setParams(params, palette)      // on speed/palette/background change
dispose(scene)                  // remove from scene, dispose geometries & materials
```

Visualizers that declare a `static descriptor` receive
`update(audio, deltaTime, time)` instead — `app.js` picks the signature based on
the descriptor's presence. See `CLAUDE.md` for the descriptor schema.

`setParams` is called once right after `init()` and again on every control change.
It must apply state immediately; there is no per-frame parameter polling.

## Common parameters

| Parameter | Type | Range | Passed as | Description |
|-----------|------|-------|-----------|-------------|
| **Speed** | Step | 1 – 5 | `params.speed` | Multiplier for rotation, flow, smoothing, or deformation rate. **3 is the neutral/default value** — ported sets reproduce their original's rate at 3. |
| **Palette** | Choice | 0 – 3 | `palette` (resolved array) | A 3-entry array of hex ints. The visualizer receives the array, not the index. |
| **Background** | Choice | 0 – 4 | `params.background` | Index only. `app.js` owns the scene background and eases it over 600ms; visualizers that need the live colour read `scene.background`. |

Palette and background tables are defined in `app.js`'s constructor:

| Index | Palette | Colors |
|-------|---------|--------|
| 0 | Vizia Classic | `#ff3e00`, `#00ffcc`, `#ffffff` |
| 1 | Cyberpunk | `#8800ff`, `#ff0088`, `#00ffff` |
| 2 | Terminal | `#00ff00`, `#333333`, `#ffffff` |
| 3 | Construction | `#ffcc00`, `#000000`, `#ff3300` |

| Index | Background | Color |
|-------|------------|-------|
| 0 | Default Light | `#f0f0f0` |
| 1 | Dark | `#1a1a1a` |
| 2 | Safety Yellow | `#ffcc00` |
| 3 | Neon Teal | `#00ffcc` |
| 4 | Hot Pink | `#ff0066` |

### The palette index 2 trap

Palette index 2 is `#ffffff` in both Vizia Classic and Terminal, which is invisible
on the default light background. Most visualizers avoid it by using only accents 0
and 1. The `cav_*` set can't — it draws three superimposed layers that need three
distinguishable colours — so `P5Sketch.bandColor()` applies a contrast guard
instead. See the CODROPS notes below.

---

## Per-visualizer mapping

### 3D GEOMETRY

| ID | Name | Speed | Palette |
|----|------|-------|---------|
| `sphere` | Spectrum Sphere | Mesh rotation velocity, `speed * 0.002`. | Wireframe & emissive color. |
| `neon_cube` | Neon Glow Cube | Inner/outer rotation, `speed * 0.005`. | Inner/outer wireframe colors. |
| `torus` | Wireframe Torus | Twist and spin, `speed * 0.005`. | Primary wireframe color. |

### CLASSIC

| ID | Name | Speed | Palette |
|----|------|-------|---------|
| `bars` | Waveform Bars | Bar height lerp, `speed * 0.05`; plus group spin at `0.002 * speed`. | Gradient across the bar circle. |
| `oscilloscope` | Oscilloscope | Phase shift and flow, `speed * 0.002`. | Line emissive color. |

### PARTICLES

| ID | Name | Speed | Palette |
|----|------|-------|---------|
| `starfield` | Hyper Speed | Particle velocity, `speed * 0.5`, further multiplied by `1 + volume * 10`. | Star glow and HSL shift. |
| `plasma` | Plasma Dust | Float and drift turbulence, `speed * 0.001`. | Vertex color interpolation range. |

### EXPERIMENTAL

| ID | Name | Speed | Palette |
|----|------|-------|---------|
| `liquid` | Liquid Surface | Wave frequency and phase, `speed * 0.002`. | Surface HSL range. |
| `voxels` | Voxel Pulse | Height transition lerp, `speed * 0.05`; plus group spin at `0.001 * speed`. | Grid base and pulse colors. |

### PREZIOTTE

2D orthographic recreations. Two of these ignore SPEED entirely — noted below, and
worth knowing before you file a bug about the control doing nothing.

| ID | Name | Speed | Palette |
|----|------|-------|---------|
| `prez_circle` | Circle | Scale lerp `0.1 * (speed / 3)`; ring counter-rotation `0.001 * speed`. | Smooth gradient interpolating the **full** palette, not just two stops. |
| `prez_chop` | Chop | Horizontal oscillation rate, `time * 0.001 * speed`. | Per-bar cycling through the palette. |
| `prez_equal` | Equal | **Unused.** The visualizer has no time-varying term. | Two-stop gradient, `palette[0]` → `palette[last]`. |
| `prez_spin` | Spin | Arc rotation `speed * 0.005`, alternating direction, scaled per-arc by its radius ratio. | Per-arc cycling through the palette. |
| `prez_diagonal` | Diagonal | Band drift, `speed * 0.001`. | Per-band cycling through the palette. |
| `prez_icosa` | Icosahedron | Per-shape rotation `speed * 0.001 * (i + 1)`, alternating on Y, half rate on X. | Per-shape cycling through the palette. |
| `prez_hexgrid` | Hex Grid | **Unused.** Cells respond to audio only. | `palette[0]` only. |

### MILKDROP

All 8 share `js/core/MilkWave.js`; the per-file difference is `static mode`.

- **Speed** — advances the engine clock, `t += dt * (speed / 3)`. Speed 3 reproduces
  MilkDrop's own rate.
- **Palette** — `palette[0]` only. Audio drives line **alpha**, never a lerp between
  two accents: mixing the orange-red and cyan accents in RGB lands on a khaki that
  disappears against the light background. Per-mode alpha and trail length are in
  `MilkWave`'s style table.

| ID | Name | Mode | Trail | Alpha |
|----|------|------|-------|-------|
| `milk_circle` | Circular Wave | 0 | 1 | 0.90 |
| `milk_spiral` | Spiral Osc | 1 | 1 | 0.90 |
| `milk_spiro` | Centered Spiro | 2 | 32 | 0.55 |
| `milk_spiro_pulse` | Spiro Pulse | 3 | 32 | 0.70 (tied to treble) |
| `milk_script` | Script | 4 | 1 | 0.90 |
| `milk_complex` | Complex Explosion | 5 | 24 | 0.60 |
| `milk_angled` | Angled Wave | 6 | 1 | 0.90 |
| `milk_dual` | Dual Channel | 7 | 1 | 0.90 |

Modes with a trail > 1 keep a ring buffer of recent frames at decaying opacity,
standing in for MilkDrop's feedback buffer, which we don't have.

### WAVE.JS

All 10 share `js/core/WaveJS.js` + `js/core/WaveShapes.js`.

- **Speed** — two roles at once: temporal smoothing of the FFT
  (`getLerpSpeed(0.08)`, clamped to 0.02–1, so higher speed is *snappier*, not just
  faster) and the rotation term via `t += dt * (speed / 3)`. The original wave.js has
  no speed concept; its `rotate` is a static offset.
- **Palette** — accents 0 and 1 only, alternating. Index 2 is unused throughout.

| ID | Name | Band | Palette use |
|----|------|------|-------------|
| `wjs_wave` | Wave | mids | 0 and 1 |
| `wjs_lines` | Lines | mids | 0 |
| `wjs_cubes` | Cubes | mids | alternates 0/1 per cube |
| `wjs_circles` | Circles | mids | alternates 0/1 per ring |
| `wjs_glob` | Glob | mids | 0 and 1 |
| `wjs_flower` | Flower | mids | 0 fill, 1 stroke |
| `wjs_shine` | Shine | mids | 0 |
| `wjs_turntable` | Turntable | mids | alternates 0/1 |
| `wjs_square` | Square | mids | 0 |
| `wjs_arcs` | Arcs | mids | 0 and 1 |

### CIRCULAR AUDIO

Both share `js/core/PolarChart.js`. Neither uses palette index 2.

| ID | Name | Speed | Palette |
|----|------|-------|---------|
| `caw_wave` | Polar Wave | `speed / 3` scales the peak-hold ring's decay rate and the ripple period (`150 / BPM` seconds per cycle at speed 3). | `palette[0]` → `palette[1]` as a two-stop vertical gradient, applied as vertex colors. |
| `caw_sunburst` | Sunburst | `speed / 3` scales bar attack (18/s) and decay (6/s), plus a disc rotation of `0.05 rad/s` at speed 3 — a spin the original doesn't have. | `palette[0]`, `palette[1]`, and a 50% mix of the two for the middle ring. |

BPM is estimated live from bass energy by `PolarChart.BeatTracker`, octave-folded
into 90–180 BPM. The original pre-analyses the whole file offline, which we can't do.

### CODROPS

All 5 share `js/core/P5Sketch.js`.

- **Speed** — scales the p5 `frameCount` clock: `frameCount += dt * 60 * (speed / 3)`,
  so speed 3 matches the originals' 60fps rate while staying frame-rate independent.
  Every `rotate(frameCount * k)` term in the demos inherits this. The originals have
  no speed control.
- **Palette** — three superimposed layers map to bass → `bandColor(0)`,
  mid → `bandColor(1)`, treble → `bandColor(2)`. `bandColor()` applies a **contrast
  guard**: if a colour's luminance sits within 0.35 of the live background's, it is
  mixed toward black (light background) or white (dark one) by the closed-form
  amount needed to clear the gap. Per-primitive alpha is baked by `fade()`,
  pre-blending against the background, since the triangle batch carries one
  material-wide opacity.
- **Pointer** — not a global parameter, but load-bearing: each demo maps
  `mouseX`/`mouseY` onto the two numbers that define its composition. Defaults to
  screen centre until the pointer moves.

| ID | Name | Pointer X | Pointer Y |
|----|------|-----------|-----------|
| `cav_kaleido` | Kaleidoscope | spokes, 4 → 10 | radius, `h/4` → `h` |
| `cav_bloom` | Dense Bloom | winding, 2 → 0.1 | radius, `h/8` → `h/6` |
| `cav_orbit` | Orbit Points | bass point scale 0.35 → 0.2, tether origin 100 → 200 | tether endpoint (used raw) |
| `cav_bezier` | Bezier Storm | curve spread, 400 → 1200 | curve anchor, and rect placement |
| `cav_polygon` | Polygon Swarm | mid radius ×1 → ×50, bass ×1 → ×5, treble scale and spin | treble radius ×2 → ×6 |

---

## BaseVisualizer

`js/core/BaseVisualizer.js` offers `getFreqBin()`, `getFreqBand()` (named bands from
sub-bass to high), `getSpeedFactor()`, `getLerpSpeed()`, `getPaletteColor()`,
`lerpColor()`, and `track()` / `_disposeTracked()` for automatic cleanup.

**25 of 41 visualizers extend it** — all 8 `milk_*` (via `MilkWave`), all 10 `wjs_*`
(via `WaveJS`), both `caw_*` directly, and all 5 `cav_*` (via `P5Sketch`). The other
16 duplicate the logic inline: `sphere`, `neon_cube`, `torus`, `bars`,
`oscilloscope`, `starfield`, `plasma`, `liquid`, `voxels`, and all 7 `prez_*`.

Prefer extending it in new code; don't retrofit existing visualizers unprompted.
