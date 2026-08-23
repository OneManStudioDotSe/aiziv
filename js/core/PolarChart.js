import * as THREE from 'three';

// Shared plumbing for the two ports of kelvinau/circular-audio-wave.
//
// The original renders into ECharts coordinate systems measured in "chart units":
// the circular wave uses a radiusAxis with max 290, the sunburst positions its rings
// with explicit r0/r values up to 145. We keep those numbers verbatim in the two
// visualizers and convert to the 'front-2d' ortho camera's world units here, so the
// proportions of the source charts survive the port.
//
// Note on palettes: nothing here uses palette index 2. In the Vizia Classic and
// Terminal palettes that slot is white, which disappears against the default light
// background - the same trap documented in MilkWave. Both ports stay on indices 0/1
// and interpolate between them when they need a third tone.

export const ORTHO_SCALE = 10;   // matches the 'front-2d' preset's orthoScale

// Chart units -> world units, given the chart's own radius axis maximum.
export function chartToWorld(axisMax) {
    return ORTHO_SCALE / axisMax;
}

// One screen pixel in world units, for the 1px line-offset thickness trick.
export function pixelInWorld() {
    return ORTHO_SCALE / (window.innerHeight / 2);
}

// ECharts' angleAxis here is `clockwise: false`, so angle grows counter-clockwise
// from the +X axis. Degrees in, world offsets out (caller applies the radius).
export function polarXY(radius, degrees, out = { x: 0, y: 0 }) {
    const a = degrees * Math.PI / 180;
    out.x = Math.cos(a) * radius;
    out.y = Math.sin(a) * radius;
    return out;
}

// A unit-radius closed circle as a line, used for the peak-hold ring and the
// ripple rings: both are perfect circles, so one geometry scaled per frame beats
// rewriting a position buffer.
export function unitCircleGeometry(segments = 180) {
    const pts = new Float32Array((segments + 1) * 3);
    for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        pts[i * 3] = Math.cos(a);
        pts[i * 3 + 1] = Math.sin(a);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    return geo;
}

// LineBasicMaterial.linewidth is ignored on most platforms, so weight comes from
// MilkDrop's trick (see MilkWave): draw the same geometry four times, each copy
// nudged one screen pixel. The copies share geometry and material.
export class LineBundle {
    constructor(geometry, material, parent, copies = 4) {
        this.geometry = geometry;
        this.material = material;
        this.lines = [];
        for (let c = 0; c < copies; c++) {
            const line = new THREE.Line(geometry, material);
            line.frustumCulled = false;
            parent.add(line);
            this.lines.push(line);
        }
    }

    // px: one screen pixel in world units. scale: uniform scale for the geometry.
    layout(px, scale = 1) {
        this.lines.forEach((line, c) => {
            const ox = c === 1 ? px : c === 3 ? -px : 0;
            const oy = c === 2 ? px : 0;
            line.position.set(ox, oy, line.position.z);
            line.scale.set(scale, scale, 1);
        });
    }

    setZ(z) {
        this.lines.forEach(l => (l.position.z = z));
    }

    dispose() {
        this.geometry.dispose();
        this.material.dispose();
    }
}

// The original derives BPM once, offline: it decodes the whole file into an
// OfflineAudioContext, band-passes 100-150 Hz and picks the modal peak spacing
// (CircularAudioWave._getBPM). We can't do that - AudioEngine owns playback, and
// mic input has no buffer to pre-analyse - so this is the same idea run live:
// onsets on smoothed bass energy, inter-onset intervals folded into the original's
// 90-180 BPM window, modal value wins.
const HISTORY_FRAMES = 48;   // ~0.8s of local mean at 60fps
const ONSET_FACTOR = 1.32;   // energy must beat this * local mean to count
const REFRACTORY_MS = 200;   // ignore onsets closer together than this
const MAX_INTERVALS = 24;    // votes kept in the histogram

export class BeatTracker {
    constructor() {
        this.bpm = 120;          // the original's chart also starts before BPM is known
        this._history = [];
        this._votes = [];
        this._lastOnset = -Infinity;
    }

    // energy: bass band energy 0-1. timeMs: monotonic clock.
    update(energy, timeMs) {
        this._history.push(energy);
        if (this._history.length > HISTORY_FRAMES) this._history.shift();

        if (this._history.length < HISTORY_FRAMES) return this.bpm;

        let sum = 0;
        for (const e of this._history) sum += e;
        const mean = sum / this._history.length;

        const isOnset = energy > mean * ONSET_FACTOR && energy > 0.05;
        if (!isOnset || timeMs - this._lastOnset < REFRACTORY_MS) return this.bpm;

        if (this._lastOnset > -Infinity) {
            this._votes.push(BeatTracker.fold(60000 / (timeMs - this._lastOnset)));
            if (this._votes.length > MAX_INTERVALS) this._votes.shift();
            this.bpm = BeatTracker._mode(this._votes);
        }
        this._lastOnset = timeMs;
        return this.bpm;
    }

    // Verbatim from the original: octave-fold any candidate into [90, 180].
    static fold(bpm) {
        if (!isFinite(bpm) || bpm <= 0) return 120;
        while (bpm < 90) bpm *= 2;
        while (bpm > 180) bpm /= 2;
        return Math.round(bpm);
    }

    static _mode(votes) {
        const counts = new Map();
        let best = votes[0], bestCount = 0;
        for (const v of votes) {
            const c = (counts.get(v) || 0) + 1;
            counts.set(v, c);
            if (c > bestCount) { bestCount = c; best = v; }
        }
        return best;
    }
}
