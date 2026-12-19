# VIZIA // 2026 AUDIO VISUALIZER

**Vizia** is a high-performance, web-based audio visualizer built with Three.js and WebGL. It blends modern Neo-brutalist aesthetics with the nostalgic spirit of classic visualizers (like Winamp), providing a distraction-free, immersive listening experience.

## 🚀 Features

### 1. Advanced 3D Engine
- **45 Unique Visualizers**: Organized into categories like 3D Geometry, Particles, Experimental and MilkDrop-style feedback presets.
- **Preziotte Collection**: Exact 2D recreations of the iconic "Party Mode" visualizers using Orthographic projection.
- **Dynamic Camera**: Full Orbit controls (Zoom, Pan, Rotate) plus manual mechanical scene controls with smooth ease-out transitions, in both 3D and 2D. Reset returns to each visualizer's own framing.

### 2. Immersive UX
- **Zen Mode**: UI panels automatically minimize into compact square icons after 5 seconds of inactivity.
- **Neo-brutalist Design**: Stark white/black themes, bold borders, and segmented mechanical controls.
- **Per-Family Settings**: Speed, Palette and Background start from defaults chosen for each family of visualizations and are remembered per family between visits.
- **Fullscreen**: One click in the scene controls, or press **F**.
- **3D Shapes**: Show any MilkDrop preset flat, inside a tube, on a globe, or as a relief map raised by its own brightness.
- **Remix**: Press NEW (or **M**) to roll a random variation of any MilkDrop preset: new motion, mirrors and palette order.
- **Voice Paint**: With the microphone on, your voice is the brush. Pitch sets where it paints, loudness how thick.
- **Interactive experiments**: Mirror Me feeds your webcam into the visuals (the video stays in your browser), Finger Paint lets you drag paint across the canvas, Breeder lets you pick two variations and grow their children, Time Stack shows recent frames as a 3D stack, Cube Flow wraps a feedback loop around a cube so the image flows over its edges, Poster prints everything as a halftone gig poster, and Type builds the visuals from a word you type or a logo you drop on the page.
- **Auto-Rotate**: Toggle AUTO (or press **R**) to cycle through the current family on the beat, with MilkDrop presets morphing into each other.

### 3. Smart Audio Handling
- **Microphone Input**: Live analysis with low-latency visualization.
- **Local File Support**: Upload local audio files.
- **Dynamic States**: UI intelligently enables/disables controls (Play/Pause, Volume, Progress) based on the input type.

---

## 🛠 Project Structure

- `js/app.js`: Composition root and render loop.
- `js/config.js`: Palettes, backgrounds, per-family defaults and timings.
- `js/core/`: Engine pieces: `AudioEngine`, `Stage`, `CameraManager`, `VisualizerHost`, `BaseVisualizer`, `SettingsStore`, color helpers.
- `js/ui/`: One module per UI panel.
- `js/visualizers/`: One class per visualizer, plus `registry.js` listing them all.
- `css/style.css`: The "Vizia Machine" design system.
- `dev/smoke.html`: Test page that runs every visualizer and the audio engine.
- `_docs/ADDING_VISUALIZERS.md`: How to add a visualizer (one file + one registry line).
- `_docs/CONTROLS.md`: Technical documentation for visualizer parameters.

---

## 🖥 How to Run

Vizia uses ES Modules and requires a local server.

```bash
# Using Python
python3 -m http.server 8000

# Using Node.js
npx serve .
```

Then open `http://localhost:8000`. To check that every visualizer mounts, animates and cleans up correctly, open `http://localhost:8000/dev/smoke.html`.

---

## 🎨 Visualizers Included

| Category | Name | ID |
|----------|------|----|
| **3D GEOMETRY** | Spectrum Sphere, Neon Glow Cube, Wireframe Torus | `sphere`, `neon_cube`, `torus` |
| **CLASSIC** | Waveform Bars, Oscilloscope | `bars`, `oscilloscope` |
| **PARTICLES** | Hyper Speed, Plasma Dust | `starfield`, `plasma` |
| **EXPERIMENTAL** | Liquid Surface, Voxel Pulse, Mirror Me, Finger Paint, Breeder, Time Stack, Cube Flow, Poster, Type | `liquid`, `voxels`, `exp_mirror`, `exp_fingerpaint`, `exp_breeder`, `exp_timestack`, `exp_cube`, `exp_poster`, `exp_type` |
| **PREZIOTTE** | Circle, Chop, Equal, Spin, Diagonal, Icosahedron, Hex Grid | `prez_*` |
| **MILKDROP** | Tunnel, Spikeball, Mandala, Glowsticks, Paint Spill, Reaction, Liquid Fire, Starburst, Vortex, Echo Hall, Julia, Aurora, Cells, Ripple, Nebula, Scope, Skyline, Spiro, Fireflies, Hypno, Prism, Voice Paint | `md_*` |
