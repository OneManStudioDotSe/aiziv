# Vizia Visualizer Controls Template

This document defines the common parameters used by Vizia visualizers and their category organization. Values are defined in `js/config.js`.

## Common Parameters

| Parameter | Type | Range | Description |
|-----------|------|-------|-------------|
| **Speed** | Step | 1 - 5 | Multiplier for rotation, flow, or deformation speed. Read `this.params.speed`, scale per-frame motion by `dt`, and use `scaledTime` for phases. |
| **Palette**| Choice | 0 - 3 | Index of the 3-color array used for materials and particles. Read `this.palette`, `this.color(i)`, `this.gradient(t)`, `this.blendRange()` or `this.standoutColor()`. `this.palette` is already legible on the background: a color too close to it becomes black (light) or white (dark). |
| **Background**| Choice | 0 - 4 | Index of the scene background color. `Stage` paints it; visualizers can read `this.background` / `this.isDarkBackground` to adapt (Plasma does). |

## Per-Family Settings

All three settings belong to the visualizer's family (its registry `group`), not to the whole app. Each family starts from `FAMILY_DEFAULTS` in `js/config.js`:

| Family | Speed | Palette | Background | Why |
|--------|-------|---------|------------|-----|
| 3D GEOMETRY | 3 | Vizia Classic | Dark | Neon wireframes glow on black. |
| CLASSIC | 3 | Terminal | Dark | Green-on-black CRT scope. |
| PARTICLES | 4 | Cyberpunk | Dark | Additive glow needs a dark sky. |
| EXPERIMENTAL | 3 | Vizia Classic | Light | Lit solids read best on light; the feedback experiments print as ink there and glow on Dark. |
| PREZIOTTE | 3 | Cyberpunk | Light | Bold flat shapes, poster style. |
| MILKDROP | 3 | Cyberpunk | Dark | Feedback trails are light on black. |

Changes made while a family's visualizer is showing stick to that family and are saved in localStorage (`vizia.settings.v1`, by palette/background name). A family without an entry starts from `DEFAULTS.params`.

## Extra Controls

These appear in the visuals panel only when the active visualizer supports them.

| Control | Key | Shown for | What it does |
|---------|-----|-----------|--------------|
| **AUTO** | R | Every visualizer | Moves to a random other visualizer of the family every 15–22 s (`TIMINGS.autoRotateMin/Max`), on a bass hit when possible. |
| **SHAPE** | — | Classes with `static shapes` (MILKDROP presets; Mirror Me, Poster, Type) | 2D, TUBE, GLOBE or RELIEF. Applies the shape's camera and carries over to the next visualizer that offers it. |
| **REMIX** | M | Classes with `remix()` unless `static remixable = false` | NEW rolls a random variation (zoom, spin, wobble, pivot, mirror, palette order); OFF restores the preset. Resets when the visualizer changes. |
| **TEXT** | — | Classes with `setText()` (Type) | The word used as the seed, up to 24 characters. Saved in localStorage (`vizia.seedText`). |

## Implementation Progress

| Category         | ID              | Name            | Camera          | Speed Mapping                         | Palette Mapping |
|------------------|-----------------|-----------------|-----------------|---------------------------------------|-----------------|
| **3D GEOMETRY**  | `sphere`        | Spectrum Sphere | close-up-3d     | Mesh rotation velocity.               | Wireframe & emissive color (palette[0]). |
| **3D GEOMETRY**  | `neon_cube`     | Neon Glow Cube  | diagonal-3d     | Group and outer-cube rotation speed.  | Inner (palette[1]) / outer (palette[0]) wireframe colors. |
| **3D GEOMETRY**  | `torus`         | Wireframe Torus | front-3d @ z=10 | Spin velocity on two axes.            | Wireframe & emissive color (palette[0]); swells up to 1.45× with volume. |
| **CLASSIC**      | `bars`          | Waveform Bars   | elevated-3d     | Ring rotation and height smoothing.   | Bars cycle through the palette; glow in their own color. |
| **CLASSIC**      | `oscilloscope`  | Oscilloscope    | front-3d @ z=10 | Ripple phase and sway speed.          | 4px line in palette[0]; triggered so the wave holds still. |
| **PARTICLES**    | `starfield`     | Hyper Speed     | front-3d @ z=5  | Base star velocity (boosted by volume). | Star color: the palette color with the most contrast against the background. |
| **PARTICLES**    | `plasma`        | Plasma Dust     | front-3d @ z=15 | Drift phase and cloud rotation.       | Per-particle blend across `blendRange()` (two vivid palette colors) by spectrum; glows on dark backgrounds, solid on light. |
| **EXPERIMENTAL** | `liquid`        | Liquid Surface  | front-3d        | Wave phase speed.                     | Surface color (palette[0]), hue shifts with volume. |
| **EXPERIMENTAL** | `voxels`        | Voxel Pulse     | isometric-3d    | Height smoothing and grid rotation.   | Per-voxel blend across `blendRange()` (two vivid palette colors), by height. |
| **EXPERIMENTAL** | `exp_mirror`    | Mirror Me       | front-2d (shapes) | Zoom and sway of the feedback.      | Webcam outlines tinted palette[0] → [1] by brightness, [2] on beats. |
| **EXPERIMENTAL** | `exp_fingerpaint` | Finger Paint  | front-2d        | —                                     | Stroke color travels through the palette gradient along the drag. |
| **EXPERIMENTAL** | `exp_breeder`   | Breeder         | front-2d        | —                                     | Each tile's wave uses the palette gradient at its genome's hue offset. |
| **EXPERIMENTAL** | `exp_timestack` | Time Stack      | front-3d, orbit | Image rotation.                       | Ring through the palette gradient; star in palette[2]. |
| **EXPERIMENTAL** | `exp_cube`      | Cube Flow       | front-3d, orbit | Spin of the image and of the cube.    | Belt blends palette[0] ↔ [1]; beat flares in palette[2]; edges in the standout color. |
| **EXPERIMENTAL** | `exp_poster`    | Poster          | front-2d (shapes) | Zoom and rotation of the feedback.  | Three flat bands: palette[0], [1], [2], with black outlines. Black is a valid ink here. |
| **EXPERIMENTAL** | `exp_type`      | Type            | front-2d (shapes) | Zoom and sway of the echoes.        | Echoes blend palette[0] ↔ [1], [2] on beats; the word itself is white (black on light backgrounds). |
| **PREZIOTTE**    | `prez_circle`   | Circle          | front-2d        | Scale smoothing and spin.             | Gradient through the full palette, outer → inner. |
| **PREZIOTTE**    | `prez_chop`     | Chop            | front-2d        | Horizontal slide phase.               | Bars cycle through the palette. |
| **PREZIOTTE**    | `prez_equal`    | Equal           | front-2d        | —                                     | Blend first → last palette color by amplitude. |
| **PREZIOTTE**    | `prez_spin`     | Spin            | front-2d        | Arc rotation speed.                   | Arcs cycle through the palette. |
| **PREZIOTTE**    | `prez_diagonal` | Diagonal        | front-2d        | Diagonal drift phase.                 | Bands cycle through the palette. |
| **PREZIOTTE**    | `prez_icosa`    | Icosahedron     | front-2d        | Counter-rotation speed.               | Shapes cycle through the palette. |
| **PREZIOTTE**    | `prez_hexgrid`  | Hex Grid        | front-2d        | —                                     | All hexagons palette[0]; opacity follows amplitude. |

| **MILKDROP**     | `md_*` (22)     | See README      | front-2d (shapes) | `speed / 3` scales zoom, rotation and drift; `time` runs on `scaledTime`. | Waves use `paletteColor(i)` and `gradient(t)`; shaders use `uC0`–`uC2` and `ramp()`. Glow on Dark, ink on every other background. |

### How MILKDROP presets treat backgrounds

Only **Dark** counts as dark. On every other background the engine prints "ink": full-strength hue with denser coverage, white-hot areas turn black, black and grey palette colors are drawn as black ink, and ink close to the background color is darkened so it stands out. Presets don't handle this themselves.

## Implementation Pattern
Each visualizer extends `BaseVisualizer` and applies palette, speed and background changes in `onParamsChanged()`. The base class's `setParams(params, palette, background)` stores them and calls the hook, which also runs once after `init()`. See `ADDING_VISUALIZERS.md`.
