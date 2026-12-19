# VIZIA // CORE MANDATES & PHILOSOPHY

This document serves as the foundational guide for any AI or developer working on the **Vizia** project.

## 1. Aesthetic Mandate: Neo-Brutalism
- **Borders**: Always use solid black borders (default `3px`).
- **Shadows**: Use hard, non-blurred offset shadows (default `3px`). No soft drop shadows allowed.
- **Color**: Use stark white/off-white backgrounds (`#ffffff`, `#f0f0f0`) with high-saturation accents (`#ff3e00`, `#00ffcc`).
- **Typography**: Strictly use Monospaced fonts for technical data and Bold Sans-serif for headers.
- **Interactions**: UI elements should feel mechanical. Use step-based selectors instead of smooth sliders where possible (e.g., the Volume Meter and Speed Selector).

## 2. Technical Mandate: No Build Process
- Vizia must remain a **pure Vanilla JS/HTML/CSS** project.
- **ES Modules**: Use browser-native `import` and `export`.
- **Import Maps**: Maintain the `index.html` import map for external dependencies (Three.js).
- **Zero Build**: The project must be testable by simply serving the root directory. Do not introduce Vite, Webpack, or Babel.

## 3. UI/UX Mandate: The "Zen" Machine
- **Non-Intrusive**: The visualization is the hero. The UI must always support **Zen Mode** (automatic minimization on inactivity).
- **Responsive Animations**: Use mechanical, cubic-bezier transitions for panel movements. Avoid "bouncy" or "cutesy" spring animations.
- **Consistency**: All new visualizers MUST react to palette, speed and background through the `setParams(params, palette, background)` → `onParamsChanged()` pattern defined in `_docs/CONTROLS.md`.

## 4. Architectural Patterns
- **Modular Visualizers**: Each visualizer is a class in `js/visualizers/` that extends `BaseVisualizer` (`init`, `update`, `onParamsChanged`, optional `onResize`/`onDispose`; disposal is automatic) and is listed once in `js/visualizers/registry.js`. See `_docs/ADDING_VISUALIZERS.md`.
- **Centralized Audio**: All FFT and Waveform data must flow through the `AudioEngine` class, sampled once per frame into a shared `AudioFrame`, to ensure minimal latency and single-source-of-truth.
- **Dual Camera Support**: Support both `PerspectiveCamera` (for 3D Geometry) and `OrthographicCamera` (for 2D Recreations like the Preziotte set). Each visualizer declares its camera in `static descriptor`.
- **Feedback Visualizers**: The MILKDROP family and most of the EXPERIMENTAL one extend `MilkdropBase`, which renders offscreen (warp → draw → blur) and shows the result on one surface in the scene. New presets are one small file; they never handle backgrounds, shapes or remixing themselves.
- **Local Only**: Camera and microphone data never leave the page. A visualizer that opens a device stream stops it when it is disposed.
- **Frame-rate Independence**: Scale per-frame motion by `dt` and drive phases from `scaledTime`, so visuals look the same at 60, 120 or 144 Hz.
