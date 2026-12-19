# VIZIA // 2026 AUDIO VISUALIZER

**Vizia** is a browser-native audio visualizer built with Three.js and WebGL. It pairs a neo-brutalist interface with the spirit of classic visualizers like Winamp's MilkDrop: 45 visualizations driven by your microphone or a local audio file, with no install and no build step.

**Live demo:** https://onemanstudiodotse.github.io/aiziv/

## 🚀 Features

### 1. Visualizations
- **45 visualizers in six families**: 3D Geometry, Classic, Particles, Experimental, Preziotte and MilkDrop.
- **MilkDrop family**: 22 original feedback presets on Vizia's own engine. Each frame bends and fades the previous one, draws new waves on top and colors the result with the active palette.
- **3D Shapes**: show any MilkDrop preset flat, inside a tube, on a globe, or as a relief map raised by its own brightness.
- **Remix**: press NEW (or **M**) to roll a random variation of a MilkDrop preset: new motion, mirrors and palette order.
- **Morphing**: switching between MilkDrop presets carries the old image into the new one.
- **Preziotte Collection**: 2D recreations of the "Party Mode" visualizers, using an orthographic camera.

### 2. Play with it
- **Voice Paint**: with the microphone on, your voice is the brush. Pitch sets where it paints, loudness how thick.
- **Mirror Me**: outlines from your webcam are fed into the visuals. The video never leaves your browser.
- **Finger Paint**: drag on the canvas to paint and to push the paint that is already there.
- **Breeder**: four variations run side by side. Click two you like to get four children; click one twice to see it full screen.
- **Type**: type a word in the TEXT box, or drop an image or SVG on the page, and the visuals grow out of it.
- **Time Stack, Cube Flow, Poster**: recent frames as a 3D stack, a feedback loop wrapped around a cube, and a halftone gig-poster look.

### 3. Interface
- **Zen Mode**: panels minimize into square icons after 5 seconds of inactivity.
- **Auto-Rotate**: AUTO (or **R**) moves to another visualizer of the current family every 15–22 seconds, on the beat when it can.
- **Per-Family Settings**: speed, palette and background start from defaults chosen for each family and are remembered between visits.
- **Legible on any background**: colors that would vanish into the background are swapped, and MilkDrop presets switch from glow to saturated ink on light backgrounds.
- **Camera**: orbit, zoom and pan with the mouse or the scene controls, in 3D and 2D. Reset returns to each visualizer's own framing.
- **Fullscreen**: one click in the scene controls, or **F**.

### 4. Audio
- **Microphone**: live analysis; the mic is never played back, so there is no feedback.
- **Local files**: play, pause, seek and volume. The visuals react the same at any volume.
- No streaming sources (YouTube, SoundCloud): they would need a backend.

## ⌨️ Shortcuts

| Key | Action |
|-----|--------|
| **F** | Fullscreen |
| **R** | Auto-rotate on/off |
| **M** | New remix of the current MilkDrop preset |

---

## 🖥 How to Run

Vizia uses ES Modules, so it needs a local server. There is nothing to install or build.

```bash
# Using Python
python3 -m http.server 8000

# Using Node.js
npx serve .
```

Then open `http://localhost:8000`. The microphone and webcam only work on `localhost` or over HTTPS.

To check that every visualizer mounts, animates and cleans up correctly, open `http://localhost:8000/dev/smoke.html`.

---

## 🎨 Visualizers Included

| Category | Name | ID |
|----------|------|----|
| **3D GEOMETRY** | Spectrum Sphere, Neon Glow Cube, Wireframe Torus | `sphere`, `neon_cube`, `torus` |
| **CLASSIC** | Waveform Bars, Oscilloscope | `bars`, `oscilloscope` |
| **PARTICLES** | Hyper Speed, Plasma Dust | `starfield`, `plasma` |
| **EXPERIMENTAL** | Liquid Surface, Voxel Pulse, Mirror Me, Finger Paint, Breeder, Time Stack, Cube Flow, Poster, Type | `liquid`, `voxels`, `exp_*` |
| **PREZIOTTE** | Circle, Chop, Equal, Spin, Diagonal, Icosahedron, Hex Grid | `prez_*` |
| **MILKDROP** | Tunnel, Spikeball, Mandala, Glowsticks, Paint Spill, Reaction, Liquid Fire, Starburst, Vortex, Echo Hall, Julia, Aurora, Cells, Ripple, Nebula, Scope, Skyline, Spiro, Fireflies, Hypno, Prism, Voice Paint | `md_*` |

---

## 🛠 Project Structure

- `index.html`: entry point and the Three.js import map.
- `js/app.js`: composition root and render loop.
- `js/config.js`: palettes, backgrounds, per-family defaults and timings.
- `js/core/`: engine pieces: `AudioEngine`, `Stage`, `CameraManager`, `VisualizerHost`, `BaseVisualizer`, `MilkdropBase` (the feedback engine), `AutoRotate`, `SettingsStore`, color helpers.
- `js/ui/`: one module per UI panel.
- `js/visualizers/`: one class per visualizer, plus `registry.js` listing them all.
- `css/style.css`: the neo-brutalist design system.
- `dev/smoke.html`: test page that runs every visualizer and the audio engine.
- `_docs/ADDING_VISUALIZERS.md`: how to add a visualizer or a MilkDrop preset (one file + one registry line).
- `_docs/CONTROLS.md`: the controls and how each visualizer uses speed and palette.
- `_docs/IDEAS.md`: what has been built from the idea list and what is still open.
- `GEMINI.md`: the design and technical mandates.

## Credits

The MilkDrop family is inspired by Ryan Geiss's MilkDrop for Winamp. The engine and all presets are original to this project. The Preziotte family recreates visualizers from Party Mode by Preziotte.
