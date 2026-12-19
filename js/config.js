// Global, shared settings. Visualizers receive `params` and the active palette's
// `colors` array through setParams(); they never import this file directly.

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

export const DEFAULTS = {
    visualizer: 'sphere',
    params: { speed: 3, palette: 0, background: 0 },
    volume: 0.5, // matches the 4-of-8 segment meter shown on load
};

export const TIMINGS = {
    zenTimeout: 5000,      // ms of inactivity before panels minimize
    backgroundFade: 600,   // ms
    cameraMove: 400,       // ms
    statsInterval: 500,    // ms between FPS readouts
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
