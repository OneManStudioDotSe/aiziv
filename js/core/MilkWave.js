import * as THREE from 'three';
import { BaseVisualizer } from './BaseVisualizer.js';

// Port of MilkDrop 2.25c's 8 built-in wave modes (CPlugin::DrawWave, milkdropfs.cpp:2765).
//
// Each mode is pure math over the waveform buffer producing a polyline in MilkDrop's
// [-1,1] NDC space, which we then map into the ortho camera's world units. Constants
// and magic numbers below are lifted verbatim from the original so the shapes match.
//
// Subclasses set `static mode` (0-7). See _buildMode() for the per-mode geometry.

const NUM_SAMPLES = 480;     // milkdrop's NUM_WAVEFORM_SAMPLES (defines.h:188)
const BUFFER_SAMPLES = 576;  // raw buffer size; modes 2/3/5 peek up to 32 samples past NUM_SAMPLES
const REF_TEX_SIZE = 1024;   // stands in for m_nTexSizeX in milkdrop's vertex-count clamps
const WAVE_SMOOTHING = 0.75; // state.cpp:573 default
const MAX_VERTS = 1024;      // worst case after tessellation is 959 (mode 2/3/5)
const NDC_TO_WORLD = 10;     // matches the 'front-2d' ortho preset's orthoScale

// Per-mode presentation. MilkDrop's spiro modes (2/3/5) use very low alpha and rely on
// the feedback buffer accumulating them over many frames; we have no feedback buffer, so
// we keep an explicit trail of the last N frames instead and use a higher per-line alpha.
const MODE_STYLE = {
    0: { trail: 1,  thick: true,  alpha: 0.90 },  // circular wave
    1: { trail: 1,  thick: true,  alpha: 0.90 },  // x-y spiral oscillator
    2: { trail: 32, thick: false, alpha: 0.55 },  // centered spiro, constant alpha
    3: { trail: 32, thick: false, alpha: 0.70 },  // centered spiro, alpha tied to treble
    4: { trail: 1,  thick: true,  alpha: 0.90 },  // horizontal script
    5: { trail: 24, thick: false, alpha: 0.60 },  // complex-number explosion
    6: { trail: 1,  thick: true,  alpha: 0.90 },  // angled wave, single channel
    7: { trail: 1,  thick: true,  alpha: 0.90 },  // angled wave, dual channel
};

const TRAIL_DECAY = 0.93;    // per-frame-of-age opacity falloff, stands in for m_fDecay

export class MilkWave extends BaseVisualizer {
    constructor() {
        super();
        this.t = 0;
        this.wave = new Float32Array(BUFFER_SAMPLES);

        // NDC scratch: raw points, then tessellated points
        this._x = new Float32Array(MAX_VERTS);
        this._y = new Float32Array(MAX_VERTS);
        this._tx = new Float32Array(MAX_VERTS);
        this._ty = new Float32Array(MAX_VERTS);

        this.nVerts = 0;
        this.nBreak = -1;
        this.volPulse = 0;

        this.slots = [];
        this.head = 0;
    }

    get mode() { return this.constructor.mode || 0; }

    init(scene, camera, renderer) {
        this.group = new THREE.Group();
        scene.add(this.group);

        const style = MODE_STYLE[this.mode];
        // Thick modes reuse milkdrop's own trick: draw the same geometry 4 times at
        // 1-pixel offsets (LineBasicMaterial.linewidth is ignored on most platforms).
        const copies = style.thick ? 4 : 1;

        for (let s = 0; s < style.trail; s++) {
            // one geometry per segment: a broken wave (mode 7) is two strips, and
            // drawRange lives on the geometry so the strips can't share one.
            const geoA = new THREE.BufferGeometry();
            const geoB = new THREE.BufferGeometry();
            for (const g of [geoA, geoB]) {
                g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_VERTS * 3), 3));
                g.setDrawRange(0, 0);
            }

            const mat = new THREE.LineBasicMaterial({
                color: this.palette[0],
                transparent: true,
                opacity: style.alpha,
                depthTest: false,
                depthWrite: false,
            });

            const slot = { geoA, geoB, mat, lines: [], age: 1e9 };

            for (let c = 0; c < copies; c++) {
                const a = new THREE.Line(geoA, mat);
                const b = new THREE.Line(geoB, mat);
                a.frustumCulled = false;
                b.frustumCulled = false;
                this.group.add(a, b);
                slot.lines.push({ a, b, copy: c });
            }

            this.slots.push(slot);
        }
    }

    // --- audio ------------------------------------------------------------

    _readWave(audio) {
        const raw = audio.getWaveformData();
        if (!raw) return false;

        // milkdrop scales + smooths the waveform once per frame (milkdropfs.cpp:936):
        //   w[i] = w[i]*mix1 + w[i-1]*mix2,  mix2 = smoothing, mix1 = scale*(1-mix2)
        const mix2 = WAVE_SMOOTHING;
        const mix1 = 1.0 - mix2;
        const n = Math.min(BUFFER_SAMPLES, raw.length);

        this.wave[0] = (raw[0] - 128) / 128;
        for (let i = 1; i < n; i++) {
            this.wave[i] = ((raw[i] - 128) / 128) * mix1 + this.wave[i - 1] * mix2;
        }
        return true;
    }

    // --- per-mode geometry (milkdropfs.cpp:2765) ---------------------------

    _buildMode(aspectX, aspectY) {
        const w = this.wave;   // mono source stands in for both channels
        const L = w, R = w;
        const x = this._x, y = this._y;
        const t = this.t;
        const posX = 0, posY = 0;  // milkdrop's wave_x/wave_y default to 0.5 -> centered

        let n = 0;
        let brk = -1;

        switch (this.mode) {
            case 0: {
                // circular wave
                n = NUM_SAMPLES / 2;
                const off = (NUM_SAMPLES - n) / 2;
                const invN1 = 1.0 / (n - 1);
                for (let i = 0; i < n; i++) {
                    let rad = 0.5 + 0.4 * R[i + off];
                    const ang = i * invN1 * 6.28 + t * 0.2;
                    if (i < n / 10) {
                        // crossfade the first 10% into the far end to hide the seam
                        let mix = i / (n * 0.1);
                        mix = 0.5 - 0.5 * Math.cos(mix * 3.1416);
                        const rad2 = 0.5 + 0.4 * R[i + n + off];
                        rad = rad2 * (1.0 - mix) + rad * mix;
                    }
                    x[i] = rad * Math.cos(ang) * aspectY + posX;
                    y[i] = rad * Math.sin(ang) * aspectX + posY;
                }
                // close the loop
                x[n] = x[0];
                y[n] = y[0];
                n++;
                break;
            }
            case 1: {
                // x-y oscillator that spirals in time
                n = NUM_SAMPLES / 2;
                for (let i = 0; i < n; i++) {
                    const rad = 0.53 + 0.43 * R[i];
                    const ang = L[i + 32] * 1.57 + t * 2.3;
                    x[i] = rad * Math.cos(ang) * aspectY + posX;
                    y[i] = rad * Math.sin(ang) * aspectX + posY;
                }
                break;
            }
            case 2:
            case 3: {
                // centered spiro - a phase-plane plot of the waveform against itself
                n = NUM_SAMPLES;
                for (let i = 0; i < n; i++) {
                    x[i] = R[i] * aspectY + posX;
                    y[i] = L[i + 32] * aspectX + posY;
                }
                break;
            }
            case 4: {
                // horizontal "script" - a line with momentum, giving loopy handwriting
                n = Math.min(NUM_SAMPLES, Math.floor(REF_TEX_SIZE / 3));
                const off = Math.floor((NUM_SAMPLES - n) / 2);
                const w1 = 0.45 + 0.5 * 0.5;  // wave_param default 0
                const w2 = 1.0 - w1;
                const invN = 1.0 / n;
                for (let i = 0; i < n; i++) {
                    x[i] = -1.0 + 2.0 * (i * invN) + posX + R[i + 25 + off] * 0.44;
                    y[i] = L[i + off] * 0.47 + posY;
                    if (i > 1) {
                        x[i] = x[i] * w2 + w1 * (x[i - 1] * 2.0 - x[i - 2]);
                        y[i] = y[i] * w2 + w1 * (y[i - 1] * 2.0 - y[i - 2]);
                    }
                }
                break;
            }
            case 5: {
                // "weird explosive complex # thingy" - complex squaring of (w[i], w[i+32])
                n = NUM_SAMPLES;
                const cosRot = Math.cos(t * 0.3);
                const sinRot = Math.sin(t * 0.3);
                for (let i = 0; i < n; i++) {
                    const x0 = R[i] * L[i + 32] + L[i] * R[i + 32];
                    const y0 = R[i] * R[i] - L[i + 32] * L[i + 32];
                    x[i] = (x0 * cosRot - y0 * sinRot) * aspectY + posX;
                    y[i] = (x0 * sinRot + y0 * cosRot) * aspectX + posY;
                }
                break;
            }
            case 6:
            case 7: {
                // angle-adjustable line; mode 7 shows both channels, split apart.
                // wave_param drives the angle, so we sweep it slowly rather than pinning it.
                n = Math.min(NUM_SAMPLES / 2, Math.floor(REF_TEX_SIZE / 3));
                const off = Math.floor((NUM_SAMPLES - n) / 2);
                const param = Math.sin(t * 0.13);

                const ang = 1.57 * param;
                let dx = Math.cos(ang);
                let dy = Math.sin(ang);
                const ex = [
                    posX * Math.cos(ang + 1.57) - dx * 3.0,
                    posX * Math.cos(ang + 1.57) + dx * 3.0,
                ];
                const ey = [
                    posX * Math.sin(ang + 1.57) - dy * 3.0,
                    posX * Math.sin(ang + 1.57) + dy * 3.0,
                ];

                // clip each endpoint against the screen box (lenient +/-1.1)
                for (let i = 0; i < 2; i++) {
                    for (let j = 0; j < 4; j++) {
                        let clipT = 0;
                        let bClip = false;
                        if (j === 0 && ex[i] > 1.1) { clipT = (1.1 - ex[1 - i]) / (ex[i] - ex[1 - i]); bClip = true; }
                        else if (j === 1 && ex[i] < -1.1) { clipT = (-1.1 - ex[1 - i]) / (ex[i] - ex[1 - i]); bClip = true; }
                        else if (j === 2 && ey[i] > 1.1) { clipT = (1.1 - ey[1 - i]) / (ey[i] - ey[1 - i]); bClip = true; }
                        else if (j === 3 && ey[i] < -1.1) { clipT = (-1.1 - ey[1 - i]) / (ey[i] - ey[1 - i]); bClip = true; }
                        if (bClip) {
                            const cdx = ex[i] - ex[1 - i];
                            const cdy = ey[i] - ey[1 - i];
                            ex[i] = ex[1 - i] + cdx * clipT;
                            ey[i] = ey[1 - i] + cdy * clipT;
                        }
                    }
                }

                dx = (ex[1] - ex[0]) / n;
                dy = (ey[1] - ey[0]) / n;
                const ang2 = Math.atan2(dy, dx);
                const perpDx = Math.cos(ang2 + 1.57);
                const perpDy = Math.sin(ang2 + 1.57);

                if (this.mode === 6) {
                    for (let i = 0; i < n; i++) {
                        x[i] = ex[0] + dx * i + perpDx * 0.25 * L[i + off];
                        y[i] = ey[0] + dy * i + perpDy * 0.25 * L[i + off];
                    }
                } else {
                    const sep = Math.pow(posY * 0.5 + 0.5, 2.0);
                    for (let i = 0; i < n; i++) {
                        x[i] = ex[0] + dx * i + perpDx * (0.25 * L[i + off] + sep);
                        y[i] = ey[0] + dy * i + perpDy * (0.25 * L[i + off] + sep);
                        x[i + n] = ex[0] + dx * i + perpDx * (0.25 * R[i + off] - sep);
                        y[i + n] = ey[0] + dy * i + perpDy * (0.25 * R[i + off] - sep);
                    }
                    brk = n;
                    n *= 2;
                }
                break;
            }
        }

        // milkdrop flips y at the very end to stay consistent with pre-VMS milkdrop
        for (let i = 0; i < n; i++) y[i] = -y[i];

        this.nVerts = n;
        this.nBreak = brk;
    }

    // 4-tap smoothing that doubles the vertex count (SmoothWave, milkdropfs.cpp:2549).
    // This is what gives milkdrop waves their characteristic softness.
    _smooth(inStart, inCount, outStart) {
        const c1 = -0.15, c2 = 1.15, c3 = 1.15, c4 = -0.15;
        const invSum = 1.0 / (c1 + c2 + c3 + c4);
        const xi = this._x, yi = this._y, xo = this._tx, yo = this._ty;

        let j = outStart;
        let below = inStart;
        let above2 = inStart + 1;
        const last = inStart + inCount - 1;

        for (let i = inStart; i < last; i++) {
            const above = above2;
            above2 = Math.min(last, i + 2);
            xo[j] = xi[i];
            yo[j] = yi[i];
            xo[j + 1] = (c1 * xi[below] + c2 * xi[i] + c3 * xi[above] + c4 * xi[above2]) * invSum;
            yo[j + 1] = (c1 * yi[below] + c2 * yi[i] + c3 * yi[above] + c4 * yi[above2]) * invSum;
            below = i;
            j += 2;
        }
        xo[j] = xi[last];
        yo[j] = yi[last];
        j++;

        return j - outStart;
    }

    // --- frame ------------------------------------------------------------

    update(audio, deltaTime, time) {
        if (!this.slots.length) return;
        if (!this._readWave(audio)) return;

        this.t += (deltaTime / 1000) * (this.params.speed / 3);

        const w = window.innerWidth, h = window.innerHeight;
        const aspectX = h > w ? w / h : 1;
        const aspectY = w > h ? h / w : 1;
        const worldScaleX = NDC_TO_WORLD * (w / h);
        const px = NDC_TO_WORLD / (h / 2);   // one screen pixel in world units

        this._buildMode(aspectX, aspectY);

        // tessellate, respecting the break so the two strips stay separate
        let tessVerts, tessBreak = -1;
        if (this.nBreak === -1) {
            tessVerts = this._smooth(0, this.nVerts, 0);
        } else {
            tessBreak = this._smooth(0, this.nBreak, 0);
            tessVerts = tessBreak + this._smooth(this.nBreak, this.nVerts - this.nBreak, tessBreak);
        }

        // advance the ring buffer and write this frame into the new head
        this.head = (this.head + 1) % this.slots.length;
        const slot = this.slots[this.head];
        if (tessBreak === -1) {
            this._writeSeg(slot.geoA, 0, tessVerts, worldScaleX);
            slot.geoB.setDrawRange(0, 0);
        } else {
            this._writeSeg(slot.geoA, 0, tessBreak, worldScaleX);
            this._writeSeg(slot.geoB, tessBreak, tessVerts - tessBreak, worldScaleX);
        }
        slot.hasBreak = tessBreak !== -1;
        slot.age = 0;

        // Colour stays on the palette accent - lerping between two accents (orange-red
        // and cyan) lands on a muddy khaki that vanishes against the light background.
        // Audio drives alpha instead, which is what milkdrop's bModWaveAlphaByVolume does.
        const color = this.getPaletteColor(0);

        const style = MODE_STYLE[this.mode];
        const vol = audio.getVolume();
        this.volPulse += (vol - this.volPulse) * 0.2;
        let alpha = style.alpha * (0.6 + 0.4 * Math.min(1, this.volPulse * 1.6));
        if (this.mode === 3) {
            // milkdrop ties this mode's alpha to treble squared
            const treb = this.getFreqBand(audio, 'high');
            alpha *= Math.min(1, 0.3 + treb * treb * 4.0);
        }

        for (const s of this.slots) {
            if (s !== slot) s.age++;
            if (s.age > 1e8) {
                // never written to yet - stays hidden until the trail fills up
                s.lines.forEach(({ a, b }) => { a.visible = false; b.visible = false; });
                continue;
            }

            s.mat.color.copy(color);
            s.mat.opacity = alpha * Math.pow(TRAIL_DECAY, s.age);

            s.lines.forEach(({ a, b, copy }) => {
                a.visible = true;
                b.visible = s.hasBreak === true;
                // milkdrop fakes line thickness by redrawing at 1-pixel offsets
                const ox = copy === 1 ? px : copy === 3 ? -px : 0;
                const oy = copy === 2 ? px : 0;
                a.position.set(ox, oy, 0);
                b.position.set(ox, oy, 0);
            });
        }
    }

    _writeSeg(geo, from, count, worldScaleX) {
        const pos = geo.attributes.position;
        const arr = pos.array;
        for (let i = 0; i < count; i++) {
            arr[i * 3] = this._tx[from + i] * worldScaleX;
            arr[i * 3 + 1] = this._ty[from + i] * NDC_TO_WORLD;
            arr[i * 3 + 2] = 0;
        }
        pos.needsUpdate = true;
        geo.setDrawRange(0, count);
    }

    dispose(scene) {
        if (this.group) scene.remove(this.group);
        for (const s of this.slots) {
            s.geoA.dispose();
            s.geoB.dispose();
            s.mat.dispose();
        }
        this.slots = [];
        this.group = null;
    }
}
