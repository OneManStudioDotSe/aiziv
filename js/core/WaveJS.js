import * as THREE from 'three';
import { BaseVisualizer } from './BaseVisualizer.js';
import { TriBatch } from './WaveShapes.js';

// Shared engine for the wave.js visualizer set - a port of the 10 animations in
// foobar404/wave.js (MIT, Austin Michaud) from Canvas 2D onto Three.js geometry.
//
// The original draws into a 2D context every frame with no retained state. Here the
// per-frame maths is kept verbatim but the allocation is hoisted: one TriBatch is
// built in init() and its buffers are rewritten in update(). Subclasses set
// `static options` (the analogue of wave.js's per-animation option object) and
// implement build(b).
//
// Differences from the original, all deliberate:
//   - `rounded` polygon smoothing (quadraticCurveTo) is dropped; hard edges suit the
//     neo-brutalist mandate, and the option only softened corners.
//   - gradient/image fills and shadowBlur glow are dropped in favour of the palette.
//   - amplitude is scaled to the viewport (see AMP_FRACTION) instead of wave.js's
//     raw 0-255 pixel units, which only fill a fixed 255px however large the screen.
//   - SPEED drives temporal smoothing and rotation, which the original has no
//     equivalent for (its `rotate` is a static offset).

const ORTHO_SCALE = 10;      // must match the 'front-2d' camera preset
const MAX_TRIS = 24000;
const AMP_FRACTION = 0.35;   // peak amplitude as a fraction of the short viewport edge;
                             // 0.35 of 720px = 252px, i.e. wave.js's own 0-255 at 720p

export class WaveJS extends BaseVisualizer {
    static options = {};

    constructor() {
        super();
        this.t = 0;
        this._data = new Float32Array(2048);
        this._smoothed = new Float32Array(2048);
        this._len = 0;
        this._primed = false;
        this._colors = [new THREE.Color(), new THREE.Color(), new THREE.Color()];
    }

    // wave.js merges defaults inside draw() each frame; ours are static per subclass.
    get options() {
        return this.constructor.options || {};
    }

    // --- lifecycle --------------------------------------------------------

    init(scene, camera, renderer) {
        this.batch = new TriBatch(MAX_TRIS);
        this.group = new THREE.Group();
        this.group.add(this.batch.mesh);
        scene.add(this.group);
        this._syncColors();
    }

    onParamsChanged() {
        this._syncColors();
    }

    _syncColors() {
        for (let i = 0; i < 3; i++) {
            this._colors[i].setHex(this.palette[i % this.palette.length]);
        }
    }

    // Palette accent as a THREE.Color; reused, so don't retain the reference.
    color(index = 0) {
        return this._colors[index % this._colors.length];
    }

    dispose(scene) {
        if (this.group) scene.remove(this.group);
        if (this.batch) this.batch.dispose();
        this.batch = null;
        this.group = null;
    }

    // --- audio (port of wave.js src/util/AudioData.ts) --------------------

    // Band slice fractions are lifted from AudioData.setFrequencyBand. wave.js runs
    // fftSize 1024 (512 bins) against our 2048 (1024 bins); both cover 0-22050 Hz, so
    // the same fractions select the same frequencies at twice the resolution.
    _slice(data, band) {
        const len = data.length;
        const baseLen = Math.floor(len * 0.0625);
        const lowsLen = Math.floor(len * 0.0625);
        const midsLen = Math.floor(len * 0.375);

        let start, end;
        switch (band) {
            case 'base':  start = 0;                              end = baseLen; break;
            case 'lows':  start = baseLen + 1;                     end = baseLen + lowsLen; break;
            case 'highs': start = baseLen + lowsLen + midsLen + 1; end = len; break;
            case 'full':  start = 0;                              end = len; break;
            case 'mids':
            default:      start = baseLen + lowsLen + 1;           end = baseLen + lowsLen + midsLen; break;
        }
        return { start, end: Math.max(end, start + 1) };
    }

    _prepare(audio, deltaTime) {
        const raw = audio.getFrequencyData();
        if (!raw) return false;

        const { start, end } = this._slice(raw, this.options.frequencyBand || 'mids');
        const n = Math.min(end, raw.length) - start;
        if (n <= 0) return false;

        // scaleData(): map 0-255 onto a viewport-relative peak
        const peak = Math.min(this.w, this.h) * AMP_FRACTION * (this.options.amp ?? 1);

        // Temporal smoothing gives SPEED something to bite on; higher speed = snappier.
        const k = this._primed ? Math.min(1, Math.max(0.02, this.getLerpSpeed(0.08))) : 1;

        for (let i = 0; i < n; i++) {
            const target = (raw[start + i] / 255) * peak;
            this._smoothed[i] += (target - this._smoothed[i]) * k;
            this._data[i] = this._smoothed[i];
        }
        this._len = n;
        this._peak = peak;
        this._primed = true;

        if (this.options.mirroredX) this._mirror();
        return true;
    }

    // AudioData has no mirror; wave.js does this inline in Cubes/Glob/Lines/Wave.
    _mirror() {
        const half = Math.ceil(this._len / 2);
        let n = 1;
        for (let i = half; i < this._len; i++) {
            this._data[i] = this._data[Math.max(0, half - n)];
            n++;
        }
    }

    // Peak amplitude in pixels, so subclasses can recover wave.js's 0-1 ratios from
    // formulas the original wrote against raw 0-255 byte values.
    get peak() {
        return this._peak || 1;
    }

    // Normalised (0-1) sample, the equivalent of wave.js's dataValue / 255.
    norm(i, count) {
        return this.at(i, count) / this.peak;
    }

    // wave.js's sampling idiom: data[floor(len / count) * i]. The original reads past
    // the end whenever i == count (undefined -> NaN, which Canvas 2D silently drops but
    // would poison a BufferGeometry), so the index is clamped here.
    at(i, count) {
        const step = Math.floor(this._len / count) || 1;
        const idx = Math.min(step * i, this._len - 1);
        return this._data[Math.max(0, idx)];
    }

    // --- frame ------------------------------------------------------------

    update(audio, deltaTime, time) {
        if (!this.batch) return;

        this.w = window.innerWidth;
        this.h = window.innerHeight;
        this.cx = this.w / 2;
        this.cy = this.h / 2;
        this.t += (deltaTime / 1000) * (this.params.speed / 3);

        if (!this._prepare(audio, deltaTime)) return;

        const b = this.batch.begin(this.w, this.h, ORTHO_SCALE);
        this.build(b);
        b.end();
    }

    // Subclass hook: write this frame's geometry into the batch, in canvas pixels.
    build(b) {}

    // --- helpers for subclasses -------------------------------------------

    // Stroke weight in pixels, honouring the 3px neo-brutalist default.
    get lineWidth() {
        return this.options.lineWidth ?? 3;
    }

    // wave.js's `diameter` defaults are all expressed as height/3.
    get diameter() {
        const d = this.options.diameter;
        if (d === undefined) return this.h / 3;
        return typeof d === 'function' ? d(this.w, this.h) : d;
    }

    // Static `rotate` offset plus the SPEED-driven spin, in degrees.
    rotation(degreesPerSecond = 0) {
        return (this.options.rotate ?? 0) + this.t * degreesPerSecond;
    }
}
