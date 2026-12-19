// App-wide settings. Visualizers receive `params`, the active palette's `colors`
// and the background color through setParams(); they never import this file directly.

export const PALETTES = [
    { name: 'Vizia Classic', colors: [0xff3e00, 0x00ffcc, 0xffffff] },
    { name: 'Cyberpunk',     colors: [0x8800ff, 0xff0088, 0x00ffff] },
    { name: 'Terminal',      colors: [0x00ff00, 0x333333, 0xffffff] },
    { name: 'Construction',  colors: [0xffcc00, 0x000000, 0xff3300] },
];

export const BACKGROUNDS = [
    { name: 'Light',         color: 0xf0f0f0 },
    { name: 'Dark',          color: 0x1a1a1a },
    { name: 'Safety Yellow', color: 0xffcc00 },
    { name: 'Neon Teal',     color: 0x00ffcc },
    { name: 'Hot Pink',      color: 0xff0066 },
];

export const SPEED_STEPS = 5;

// Starting speed / palette / background for each visualizer family (the `group`
// in visualizers/registry.js), by palette and background name. The user's changes
// are then remembered per family. A family missing here starts from DEFAULTS.params.
export const FAMILY_DEFAULTS = {
    '3D GEOMETRY':  { speed: 3, palette: 'Vizia Classic', background: 'Dark' },  // neon wireframes glow on black
    'CLASSIC':      { speed: 3, palette: 'Terminal',      background: 'Dark' },  // green-on-black CRT scope
    'PARTICLES':    { speed: 4, palette: 'Cyberpunk',     background: 'Dark' },  // additive glow needs a dark sky
    'EXPERIMENTAL': { speed: 3, palette: 'Vizia Classic', background: 'Light' }, // lit solids read best on light
    'PREZIOTTE':    { speed: 3, palette: 'Cyberpunk',     background: 'Light' }, // bold flat shapes, poster style
    'MILKDROP':     { speed: 3, palette: 'Cyberpunk',     background: 'Dark' },  // feedback trails are light on black
};

export const DEFAULTS = {
    visualizer: 'sphere',
    params: { speed: 3, palette: 0, background: 0 }, // fallback for families not in FAMILY_DEFAULTS
    volume: 0.5, // matches the 4-of-8 segment meter shown on load
};

export const TIMINGS = {
    zenTimeout: 5000,      // ms of inactivity before panels minimize
    backgroundFade: 600,   // ms
    cameraMove: 400,       // ms
    statsInterval: 500,    // ms between FPS readouts
    autoRotateMin: 15000,  // ms on a visualizer before auto-rotate looks for a beat to switch on
    autoRotateMax: 22000,  // ms after which it switches anyway
    morph: 1800,           // ms crossfade when one visualizer can morph into the next
    maxFrameDelta: 50,     // ms; clamps long frames (tab switches) to avoid jumps
};

export const AUDIO = {
    fftSize: 2048,
    smoothing: 0.8,
    // Named bands in Hz, computed against the real AudioContext sample rate.
    bands: {
        bass:   [20, 250],
        mid:    [250, 4000],
        treble: [4000, 16000],
    },
};

export const toCss = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
