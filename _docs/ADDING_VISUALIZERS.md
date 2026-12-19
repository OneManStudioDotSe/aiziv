# Adding a Visualizer

A visualizer is one ES module in `js/visualizers/` plus one line in `js/visualizers/registry.js`. Everything else is handled for you: menu entry, camera setup, speed/palette/background propagation, resize, cleanup, and error isolation.

## 1. Create the file

`js/visualizers/my_thing.js`:

```js
import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';
import { damp } from '../core/math.js';

const COUNT = 32;

export default class MyThingVisualizer extends BaseVisualizer {
    // Camera: pick a preset and override any field you need (see "Camera" below).
    static descriptor = { camera: { preset: 'front-3d' } };

    // Build your objects. Anything passed to this.add() is removed and disposed automatically.
    init({ camera, renderer, viewport }) {
        const geometry = new THREE.BoxGeometry(0.3, 1, 0.3);   // share geometry where you can
        this.items = Array.from({ length: COUNT }, (_, i) => {
            const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
            mesh.position.x = (i - COUNT / 2) * 0.4;
            return this.add(mesh);
        });
    }

    // Palette, speed or background changed. Also runs once right after init(), so colors only live here.
    onParamsChanged() {
        this.items.forEach((mesh, i) => mesh.material.color.setHex(this.color(i)));
    }

    // Every frame.
    update({ audio, dt, scaledTime }) {
        const k = damp(0.15, dt);                                // frame-rate independent smoothing
        this.items.forEach((mesh, i) => {
            const target = 0.1 + audio.bin(i / COUNT, 0.5) * 6;  // first half of the spectrum
            mesh.scale.y = THREE.MathUtils.lerp(mesh.scale.y, target, k);
        });
        this.root.rotation.y = Math.sin(scaledTime * 0.0005) * 0.3; // phase follows SPEED smoothly
    }

    // Optional: onResize(viewport) and onDispose() (for things not under this.root).
}
```

## 2. Register it

Add one line to `VISUALIZERS` in `js/visualizers/registry.js`:

```js
{ id: 'my_thing', name: 'My Thing', group: 'EXPERIMENTAL', load: () => import('./my_thing.js') },
```

`group` is a menu category (a *family*). Use an existing one or a new name, which creates a new category. Categories show up in order of first appearance. Speed, palette and background are remembered per family, so a new family also needs an entry in `FAMILY_DEFAULTS` in `js/config.js` with the settings that suit it; the smoke test fails without one.

## 3. Check it

```bash
python3 -m http.server 8080
```

- Open `http://localhost:8080/dev/smoke.html`. Your visualizer must PASS. The page runs it through silence, a sweep, full scale, long frames, every speed, palette and background, a resize and a dispose, and then checks for errors, non-finite transforms and leaked GPU resources.
- Open `http://localhost:8080`, pick it from the menu and play some music.

---

## Reference

### What `update(frame)` receives

| Field | Meaning |
|---|---|
| `audio` | The shared `AudioFrame` for this frame (see below). It's overwritten every frame, so don't keep references to it. |
| `dt` | Frame length relative to 60 fps (1.0 at 60 fps, 0.5 at 120 fps, at most 3). Multiply per-frame increments by it: `rotation.y += speed * 0.002 * dt`. |
| `scaledTime` | The sum of `delta × speed`, in ms. Use it for phases: `Math.sin(scaledTime * 0.001)`. It stays continuous when SPEED changes. |
| `time` | Elapsed ms (clamped per frame), not scaled by speed. |
| `delta` | This frame's length in ms (clamped to 50). |

Use `damp(k, dt)` from `js/core/math.js` instead of a raw per-frame lerp factor `k`.

### `AudioFrame`

| Field | Meaning |
|---|---|
| `frequency` | `Uint8Array` of 1024 FFT bins (0–255), from low to high frequency. Zero-filled before any source is chosen. |
| `waveform` | `Uint8Array` of 2048 time-domain samples (the full FFT window, ~43 ms), where 128 is silence. `oscilloscope.js` shows how to trigger on a rising zero crossing so the wave holds still. |
| `volume` | Loudest bin, 0–1. |
| `peak` | Loudest bin as a raw value (0–255). Normalize with `value / (audio.peak \|\| 1)`. |
| `energy` | Mean of all bins, 0–1. |
| `bass`, `mid`, `treble` | Mean energy of 20–250 Hz, 250–4000 Hz and 4–16 kHz, each 0–1. |
| `active` | `true` while a file is playing or the mic is live. |
| `bin(t, range = 1)` | Normalized value at relative position `t` (0–1) within the first `range` of the spectrum. |

The analyser taps the signal before the volume control, so visuals react the same at any volume. Visualizers never touch the Web Audio API directly.

### Camera

`static descriptor = { camera: { preset, type, position, lookAt, fov, orthoScale, orbit } }`. Every field except `preset` overrides the preset. Presets live in `js/core/CameraManager.js`:

| Preset | Type | Position → look-at |
|---|---|---|
| `front-3d` (default) | perspective | `[0, 5, 12]` → origin |
| `close-up-3d` | perspective | `[0, 0, 8]` |
| `elevated-3d` | perspective | `[0, 8, 12]` |
| `isometric-3d` | perspective | `[10, 10, 10]` |
| `diagonal-3d` | perspective | `[4, 4, 8]` |
| `top-down` | perspective | `[0, 20, 0.001]`, fov 60 |
| `wide-3d` | perspective | `[0, 0, 25]` |
| `front-2d` | orthographic | `[0, 0, 50]`, visible area `20 × 20·aspect` world units |

Perspective cameras get OrbitControls unless you set `orbit: false`; orthographic ones never do. Zoom, pan and reset in the scene controls work for both, and Reset returns to your descriptor's framing. To add a shared preset, call `CameraManager.registerPreset(name, config)`.

### `viewport` (in `init` and `onResize`)

`{ width, height, aspect, worldWidth, worldHeight }`. The `world*` values are the area visible at the focus plane: the frustum for 2D, or the look-at distance for 3D. Use them to fill the screen, as `prez_chop.js` and `prez_equal.js` do.

### `BaseVisualizer` helpers

- `this.add(...objects)` adds the objects under `this.root` and returns the first one.
- `this.color(i)` returns the palette color as a hex number, wrapping around the palette.
- `this.gradient(t, targetColor?)` returns a smooth `THREE.Color` through the whole palette at `t` (0–1), blending through hue.
- `this.blendRange()` returns `[from, to]` hex colors for a two-color blend that stays vivid: two saturated palette colors, skipping black, white and grey (or dark-to-bright of a palette's only vivid color). Blend with `mixHue(from, to, t, target)` from `core/color.js`, as `voxels.js` does.
- `this.standoutColor()` returns the palette color with the most contrast against the background. Use it for small or thin marks (`starfield.js`).
- `this.params.speed` is 1–5, and `this.palette` is an array of hex numbers, already made legible: a color too close to the background is replaced with black (light backgrounds) or white (dark ones).
- `this.background` is the scene background as a hex number, and `this.isDarkBackground` is true when it's dark enough for glow. Additive blending only brightens, so it vanishes on light backgrounds; switch to normal blending there, as `plasma.js` does.

### Rules

- Implement `onParamsChanged()` if anything you draw uses palette colors (GEMINI.md mandate).
- Don't allocate in `update()` (`new THREE.Color`, `clone()`, array spreads). Cache what you need in `init` or `onParamsChanged`.
- For hundreds of similar objects, use one `THREE.InstancedMesh` (see `starfield.js` and `voxels.js`), not hundreds of meshes.
- Set `frustumCulled = false` on objects whose vertices you move every frame.
- WebGL ignores `linewidth` on `THREE.Line`, so lines are always 1px. For thicker lines use `Line2` + `LineGeometry` + `LineMaterial` from `three/addons/lines/`, set `material.resolution` from the viewport in `init` and `onResize`, and write into the existing segment buffer instead of calling `setPositions()` every frame (it allocates new GPU buffers). See `oscilloscope.js`.
- Lit materials (`MeshStandardMaterial`, `MeshPhongMaterial`) share `Stage`'s ambient + directional key light. Keep `metalness` low (≤ 0.2): there's no environment map, so metal surfaces turn dark. Unlit `MeshBasicMaterial` ignores lights entirely.
- When blending between palette colors, use `mixHue()` from `core/color.js`. `lerp()` turns complementary pairs grey in the middle, and `Color.lerpHSL()` takes the long way round the color wheel and turns blends into black or grey brown.
- If `init()` throws, the previous visualizer keeps running. If `update()` throws, your visualizer is paused and the error is logged once.

---

## MilkDrop-style presets

The MILKDROP family extends `MilkdropBase` (`js/core/MilkdropBase.js`) instead of `BaseVisualizer`. The engine keeps the previous frame, bends and fades it, draws new waves and shapes on top, and shows the result through a color shader. A preset is one small file:

```js
import { MilkdropBase } from '../core/MilkdropBase.js';

export default class MyPreset extends MilkdropBase {
    static preset = {
        decay: 0.96,   // how much of the last frame survives
        warp: `vec2 warp(vec2 src, vec2 p, float rad, float ang) { return src; }`,   // where each pixel comes from
        bake: `vec3 bake(vec3 col, vec2 uv, vec2 p) { return col; }`,                // stays in the feedback
        comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb; }`,     // final color only
    };
    setup() { this.line = this.addWave({ points: 128, width: 3 }); }
    frame({ time, bass, beat, speed }) {
        this.motion.zoom = 1.02;                       // also rot, dx, dy, cx, cy, sx, sy, warp
        for (let i = 0; i < this.line.count; i++) this.line.set(i, x, y + this.waveAt(i / this.line.count));
        this.paletteColor(0, this.line.color);
    }
}
```

Every preset can be remixed (REMIX → NEW) with no extra code, and every preset also works on the engine's 3D shapes (TUBE, GLOBE, RELIEF) with no extra code: the shape only changes the surface the finished image is shown on. On light backgrounds the engine switches to "ink" automatically (saturated color, white becomes black), so presets don't handle backgrounds themselves. Read audio with `this.waveAt(t)` and `this.specAt(t)`.

### Going beyond waves and shapes

The experimental visualizers (`exp_*.js`) use a few extra engine hooks:

| Hook | What it gives you | Example |
|------|-------------------|---------|
| `preset.uniforms: () => ({ uMine: { value: 0 } })` | Your own uniforms, reachable as `this._u.uMine`. Declare them in your GLSL (`uniform float uMine;`). | `exp_mirror.js` (webcam texture) |
| `preset.comp4` instead of `comp` | `vec4 comp4(vec2 uv, vec2 p)` returns the exact color and how much of the background it covers. No glow or ink rules are applied, so black is a real color. | `exp_poster.js` |
| `this.pointerToP(event)` | A pointer event's position in image coordinates. Only meaningful on the flat shape, so pair it with `static shapes = null`. | `exp_fingerpaint.js`, `exp_breeder.js` |
| `this.copyFrameTo(target)` | Copies the newest feedback frame into a render target of any size. | `exp_timestack.js` |
| `static shapes = null` | Hides the SHAPE selector and keeps the visualizer flat. | `exp_breeder.js` |
| `static remixable = false` | Hides the REMIX buttons. | `exp_fingerpaint.js` |
| `setText(text)` + `this.text` | The visuals panel shows a TEXT box and calls `setText` as the user types. | `exp_type.js` |
| `morphFrom() { return false; }` | Opts out of carrying over the previous preset's image. | `exp_breeder.js` |

Anything you attach outside the engine (event listeners, a camera stream, extra render targets) must be released in `onDispose()`, followed by `super.onDispose()`. A visualizer that needs a different kind of feedback entirely can extend `BaseVisualizer` and run its own passes inside `update()`, as `exp_cube.js` does with a cube map.

`frame()` gets `bass`, `mid`, `treb` relative to their recent average (about 1 normally, higher on hits), `beat` (1 on a hit, fading), `isBeat`, `vol` and `time`. Coordinates run -1..1 vertically and -aspect..aspect horizontally. All parts are optional; see the file header and `md_tunnel.js` for the GLSL uniforms and helpers (`ramp()`, `rot2()`, `hash()`, `luma()`).
