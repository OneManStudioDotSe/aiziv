# Vizia Visualizer Controls Template

This document defines the common parameters used by Vizia visualizers and their category organization. Values are defined in `js/config.js`.

## Common Parameters

| Parameter | Type | Range | Description |
|-----------|------|-------|-------------|
| **Speed** | Step | 1 - 5 | Multiplier for rotation, flow, or deformation speed. Read `this.params.speed`, scale per-frame motion by `dt`, and use `scaledTime` for phases. |
| **Palette**| Choice | 0 - 3 | Index of the 3-color array used for materials and particles. Read `this.palette`, `this.color(i)` or `this.gradient(t)`. |
| **Background**| Choice | 0 - 4 | Index of the scene background color. `Stage` paints it; visualizers can read `this.background` / `this.isDarkBackground` to adapt (Plasma does). |

## Implementation Progress

| Category         | ID              | Name            | Camera          | Speed Mapping                         | Palette Mapping |
|------------------|-----------------|-----------------|-----------------|---------------------------------------|-----------------|
| **3D GEOMETRY**  | `sphere`        | Spectrum Sphere | close-up-3d     | Mesh rotation velocity.               | Wireframe & emissive color (palette[0]). |
| **3D GEOMETRY**  | `neon_cube`     | Neon Glow Cube  | diagonal-3d     | Group and outer-cube rotation speed.  | Inner (palette[1]) / outer (palette[0]) wireframe colors. |
| **3D GEOMETRY**  | `torus`         | Wireframe Torus | front-3d @ z=10 | Spin velocity on two axes.            | Wireframe & emissive color (palette[0]). |
| **CLASSIC**      | `bars`          | Waveform Bars   | elevated-3d     | Ring rotation and height smoothing.   | Bars cycle through the palette; glow in their own color. |
| **CLASSIC**      | `oscilloscope`  | Oscilloscope    | front-3d @ z=10 | Ripple phase and sway speed.          | 4px line in palette[0]; triggered so the wave holds still. |
| **PARTICLES**    | `starfield`     | Hyper Speed     | front-3d @ z=5  | Base star velocity (boosted by volume). | Star color (palette[0]). |
| **PARTICLES**    | `plasma`        | Plasma Dust     | front-3d @ z=15 | Drift phase and cloud rotation.       | Per-particle blend palette[0] → palette[1] through hue; glows on dark backgrounds, solid on light. |
| **EXPERIMENTAL** | `liquid`        | Liquid Surface  | front-3d        | Wave phase speed.                     | Surface color (palette[0]), hue shifts with volume. |
| **EXPERIMENTAL** | `voxels`        | Voxel Pulse     | isometric-3d    | Height smoothing and grid rotation.   | Per-voxel blend palette[0] → palette[1] through hue, by height. |
| **PREZIOTTE**    | `prez_circle`   | Circle          | front-2d        | Scale smoothing and spin.             | Gradient through the full palette, outer → inner. |
| **PREZIOTTE**    | `prez_chop`     | Chop            | front-2d        | Horizontal slide phase.               | Bars cycle through the palette. |
| **PREZIOTTE**    | `prez_equal`    | Equal           | front-2d        | —                                     | Blend first → last palette color by amplitude. |
| **PREZIOTTE**    | `prez_spin`     | Spin            | front-2d        | Arc rotation speed.                   | Arcs cycle through the palette. |
| **PREZIOTTE**    | `prez_diagonal` | Diagonal        | front-2d        | Diagonal drift phase.                 | Bands cycle through the palette. |
| **PREZIOTTE**    | `prez_icosa`    | Icosahedron     | front-2d        | Counter-rotation speed.               | Shapes cycle through the palette. |
| **PREZIOTTE**    | `prez_hexgrid`  | Hex Grid        | front-2d        | —                                     | All hexagons palette[0]; opacity follows amplitude. |

## Implementation Pattern
Each visualizer extends `BaseVisualizer` and applies palette, speed and background changes in `onParamsChanged()`. The base class's `setParams(params, palette, background)` stores them and calls the hook, which also runs once after `init()`. See `ADDING_VISUALIZERS.md`.
