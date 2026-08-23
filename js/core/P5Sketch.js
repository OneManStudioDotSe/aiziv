import * as THREE from 'three';
import { BaseVisualizer } from './BaseVisualizer.js';
import { TriBatch } from './WaveShapes.js';

// Shared engine for the Codrops "Creative Audio Visualizers" set - a port of the 5
// demos in codrops/AudioVisualizers (Yannis Yannakopoulos, 2018) from p5.js onto
// Three.js geometry.
//
// The originals are p5 sketches: an immediate-mode 2D canvas with a matrix stack,
// stroke styles, and p5.sound's FFT/Amplitude. This class reimplements just the
// slice of that API the 5 demos actually touch, so each demo's draw() ports over
// statement for statement. Everything is emitted into one preallocated TriBatch,
// the same substrate the wave.js set uses, so "stroke weight" is real geometry
// rather than a ctx.lineWidth the GPU would ignore.
//
// Subclasses compute in CANVAS-PIXEL space - origin top-left, y down, sized to the
// viewport exactly like p5's createCanvas(windowWidth, windowHeight) - and the
// batch maps that into the front-2d ortho camera's world units.
//
// Deliberate divergences from the originals, each also flagged at its site:
//   - `frameCount` advances with real elapsed time (60/sec at SPEED 3) instead of
//     once per frame, so the motion is frame-rate independent and SPEED has
//     something to drive. The originals have no speed control.
//   - The demos hardcode their own 4-colour palettes; we take the app's PALETTE
//     and BACKGROUND params instead (mandate 6). See bandColor() for the contrast
//     guard that keeps a 3-layer drawing legible on all 4x5 palette/background
//     combinations - the trap MilkWave and the caw_* ports documented and avoided
//     by simply never using palette index 2.
//   - Per-primitive alpha (demo 1 strokes bass at 50%) is baked by pre-blending
//     against the live background colour: TriBatch has one material-wide opacity.
//   - p5's round line caps become TriBatch's square joint stamps; point() keeps a
//     real disc, since demo 3 is built almost entirely out of fat points.

const ORTHO_SCALE = 10;    // must match the 'front-2d' camera preset
const MAX_TRIS = 40000;    // demo 4's bass loop is the worst case: ~255 beziers
const BEZIER_DETAIL = 20;  // p5's default bezierDetail()
const CONTRAST = 0.35;     // min luminance gap between a stroke and the background
const WHITE = new THREE.Color(0xffffff);
const BLACK = new THREE.Color(0x000000);

const BANDS = {            // p5.sound's named ranges (p5.FFT.prototype.getEnergy)
    bass:     [20, 140],
    lowMid:   [140, 400],
    mid:      [400, 2600],
    highMid:  [2600, 5200],
    treble:   [5200, 14000],
};

export class P5Sketch extends BaseVisualizer {
    constructor() {
        super();
        this.frameCount = 0;
        this.deltaTime = 0;   // ms since the last frame, as p5 spells it
        this.elapsed = 0;     // real seconds since init, unscaled by SPEED
        this.TWO_PI = Math.PI * 2;
        this.PI = Math.PI;

        // Pointer position, in canvas pixels. The originals map mouseX/mouseY onto
        // the two parameters that define each composition (`pieces` and `radius`),
        // so this is not decoration - without it every demo is one frozen frame.
        // Defaults to dead centre until the pointer first moves.
        this.mouseX = window.innerWidth / 2;
        this.mouseY = window.innerHeight / 2;

        this._colors = [new THREE.Color(), new THREE.Color(), new THREE.Color()];
        this._scratch = new THREE.Color();
        this._scratch2 = new THREE.Color();
        this._bg = new THREE.Color(0xf0f0f0);

        // Transform stack: canvas-style affine [a, b, c, d, e, f].
        this._m = [1, 0, 0, 1, 0, 0];
        this._stack = [];

        // Style state.
        this._stroke = new THREE.Color(0x000000);
        this._weight = 1;
        this._fill = new THREE.Color(0xffffff);
        this._doStroke = true;
        this._doFill = true;

        this._shape = null;
    }

    // --- lifecycle --------------------------------------------------------

    init(scene, camera, renderer) {
        this.batch = new TriBatch(MAX_TRIS);
        this.group = new THREE.Group();
        this.group.add(this.batch.mesh);
        scene.add(this.group);

        // Read the live scene background every frame: app.js eases it over 600ms on
        // change, and the contrast guard and alpha blending both need the real colour.
        this._scene = scene;

        this._onPointer = (e) => {
            this.mouseX = e.clientX;
            this.mouseY = e.clientY;
        };
        window.addEventListener('pointermove', this._onPointer);

        this._syncColors();
    }

    dispose(scene) {
        if (this._onPointer) window.removeEventListener('pointermove', this._onPointer);
        this._onPointer = null;
        if (this.group) scene.remove(this.group);
        if (this.batch) this.batch.dispose();
        this.batch = null;
        this.group = null;
        this._scene = null;
    }

    onParamsChanged() {
        this._syncColors();
    }

    _syncColors() {
        for (let i = 0; i < 3; i++) {
            this._colors[i].setHex(this.palette[i % this.palette.length]);
        }
    }

    // --- colour -----------------------------------------------------------

    static _lum(c) {
        return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    }

    // Palette accent for one of the three audio layers, nudged away from the
    // background if it would otherwise disappear into it.
    //
    // These demos are three superimposed drawings (bass / mid / treble) and need
    // three telling-apart colours, so unlike the caw_* ports we can't just skip
    // palette index 2 - which is pure white in Vizia Classic and Terminal, i.e.
    // invisible on the default light background. Instead: if a colour's luminance
    // sits within CONTRAST of the background's, mix it toward black (on a light
    // background) or white (on a dark one) by exactly the amount that clears the
    // gap. Luminance is linear in the mix, so the required t is closed-form.
    //
    // The returned Color is reused - don't retain the reference.
    bandColor(index) {
        const c = this._scratch.copy(this._colors[index % this._colors.length]);
        const bg = this._bg;
        const L = P5Sketch._lum(c);
        const B = P5Sketch._lum(bg);
        if (Math.abs(L - B) >= CONTRAST) return c;

        const towardWhite = B <= 0.5;
        const G = towardWhite ? 1 : 0;
        const denom = towardWhite ? (G - L) : (L - G);
        // denom <= 0 means the colour is already past the target; nothing to do.
        if (denom <= 1e-6) return c;
        const t = Math.min(1, Math.max(0, (CONTRAST - Math.abs(L - B)) / denom));
        return c.lerp(towardWhite ? WHITE : BLACK, t);
    }

    // Bake a per-primitive alpha by pre-blending against the background, since the
    // batch's material carries a single opacity for the whole frame.
    fade(color, alpha) {
        return this._scratch2.copy(this._bg).lerp(color, alpha);
    }

    // --- p5 maths ---------------------------------------------------------

    map(v, a, b, c, d) {
        return c + ((v - a) / (b - a)) * (d - c);
    }

    random(a, b) {
        if (a === undefined) return Math.random();
        if (b === undefined) return Math.random() * a;
        return a + Math.random() * (b - a);
    }

    // --- p5.sound ---------------------------------------------------------

    // p5.FFT.getEnergy(): average of the byte FFT bins spanning a frequency range,
    // 0-255. Accepts a p5 band name or an explicit Hz pair, exactly as the demos
    // call it (several of them pass raw Hz, sometimes overlapping the named bands).
    energy(a, b) {
        const data = this._freq;
        if (!data) return 0;

        let lo, hi;
        if (typeof a === 'string') {
            const band = BANDS[a];
            if (!band) return 0;
            [lo, hi] = band;
        } else {
            lo = a; hi = b;
        }

        const nyquist = 22050;               // AudioEngine pins sampleRate to 44100
        const n = data.length;               // fftSize 2048 -> 1024 bins
        let i0 = Math.round((lo / nyquist) * n);
        let i1 = Math.round((hi / nyquist) * n);
        i0 = Math.max(0, Math.min(n - 1, i0));
        i1 = Math.max(i0, Math.min(n - 1, i1));

        let sum = 0;
        for (let i = i0; i <= i1; i++) sum += data[i];
        return sum / (i1 - i0 + 1);
    }

    // p5.Amplitude.getLevel(): RMS of the time-domain signal, ~0-1. AudioEngine's
    // getVolume() is a peak-of-FFT reading, which behaves quite differently, and
    // demos 4 and 5 scale whole layers by this - so compute the real RMS.
    get level() {
        return this._level;
    }

    // --- transform stack (canvas/p5 semantics) ----------------------------

    push() {
        this._stack.push(this._m.slice());
        this._stack.push([this._stroke.getHex(), this._weight, this._fill.getHex(), this._doStroke, this._doFill]);
        return this;
    }

    pop() {
        const style = this._stack.pop();
        const m = this._stack.pop();
        if (m) this._m = m;
        if (style) {
            this._stroke.setHex(style[0]);
            this._weight = style[1];
            this._fill.setHex(style[2]);
            this._doStroke = style[3];
            this._doFill = style[4];
        }
        return this;
    }

    translate(tx, ty) {
        const m = this._m;
        m[4] += m[0] * tx + m[2] * ty;
        m[5] += m[1] * tx + m[3] * ty;
        return this;
    }

    rotate(angle) {
        const m = this._m;
        const c = Math.cos(angle), s = Math.sin(angle);
        const a = m[0], b = m[1], cc = m[2], d = m[3];
        m[0] = a * c + cc * s;
        m[1] = b * c + d * s;
        m[2] = cc * c - a * s;
        m[3] = d * c - b * s;
        return this;
    }

    scale(sx, sy = sx) {
        const m = this._m;
        m[0] *= sx; m[1] *= sx;
        m[2] *= sy; m[3] *= sy;
        return this;
    }

    resetMatrix() {
        this._m = [1, 0, 0, 1, 0, 0];
        this._stack.length = 0;
        return this;
    }

    _tx(x, y) {
        const m = this._m;
        return { x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] };
    }

    // Canvas scales stroke width along with the geometry; for the uniform scales
    // these demos use, that factor is sqrt(|det|).
    get _scaledWeight() {
        const m = this._m;
        return this._weight * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
    }

    // --- style ------------------------------------------------------------

    stroke(color) {
        this._doStroke = true;
        if (color && color.isColor) this._stroke.copy(color);
        else this._stroke.set(color);
        return this;
    }

    noStroke() { this._doStroke = false; return this; }

    strokeWeight(w) { this._weight = w; return this; }

    fill(color) {
        this._doFill = true;
        if (color && color.isColor) this._fill.copy(color);
        else this._fill.set(color);
        return this;
    }

    noFill() { this._doFill = false; return this; }

    // --- primitives -------------------------------------------------------

    line(x1, y1, x2, y2) {
        if (!this._doStroke) return this;
        const p1 = this._tx(x1, y1), p2 = this._tx(x2, y2);
        this.batch.segment(p1.x, p1.y, p2.x, p2.y, this._scaledWeight, this._stroke);
        return this;
    }

    // p5 draws a point as a round cap of strokeWeight diameter. Demo 3 is built
    // almost entirely from fat points, so keep a real disc rather than the square
    // stamp TriBatch uses for line joints.
    point(x, y) {
        if (!this._doStroke) return this;
        const p = this._tx(x, y);
        const w = this._scaledWeight;
        if (w <= 0) return this;
        const segs = w < 3 ? 6 : (w < 10 ? 10 : 16);
        this.batch.disc(p.x, p.y, w, this._stroke, segs);
        return this;
    }

    rect(x, y, w, h) {
        const pts = [
            this._tx(x, y), this._tx(x + w, y),
            this._tx(x + w, y + h), this._tx(x, y + h),
        ];
        if (this._doFill) {
            this.batch.quad(
                pts[0].x, pts[0].y, pts[1].x, pts[1].y,
                pts[2].x, pts[2].y, pts[3].x, pts[3].y, this._fill
            );
        }
        if (this._doStroke) this.batch.strip(pts, this._scaledWeight, this._stroke, true);
        return this;
    }

    // Cubic bezier: (x1,y1) and (x4,y4) are the anchors, the middle pair the
    // control points - p5's argument order.
    bezier(x1, y1, x2, y2, x3, y3, x4, y4) {
        if (!this._doStroke) return this;
        const pts = [];
        for (let i = 0; i <= BEZIER_DETAIL; i++) {
            const t = i / BEZIER_DETAIL, u = 1 - t;
            const bx = u * u * u * x1 + 3 * u * u * t * x2 + 3 * u * t * t * x3 + t * t * t * x4;
            const by = u * u * u * y1 + 3 * u * u * t * y2 + 3 * u * t * t * y3 + t * t * t * y4;
            pts.push(this._tx(bx, by));
        }
        this.batch.strip(pts, this._scaledWeight, this._stroke, false, false);
        return this;
    }

    beginShape() { this._shape = []; return this; }

    vertex(x, y) {
        if (this._shape) this._shape.push(this._tx(x, y));
        return this;
    }

    endShape(close = false) {
        const pts = this._shape;
        this._shape = null;
        if (!pts || pts.length < 2) return this;
        if (this._doFill && pts.length > 2) this.batch.fan(pts[0].x, pts[0].y, pts, this._fill, close);
        if (this._doStroke) this.batch.strip(pts, this._scaledWeight, this._stroke, close, false);
        return this;
    }

    // The regular-polygon helper the p5 reference ships and demo 5 copies verbatim.
    polygon(x, y, radius, npoints) {
        const step = this.TWO_PI / npoints;
        this.beginShape();
        for (let a = 0; a < this.TWO_PI; a += step) {
            this.vertex(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
        }
        return this.endShape(true);
    }

    // --- frame ------------------------------------------------------------

    update(audio, deltaTime, time) {
        if (!this.batch) return;

        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.windowWidth = this.width;
        this.windowHeight = this.height;

        // p5 bumps frameCount once per draw() at a nominal 60fps. Advancing it by
        // elapsed time keeps the originals' rotation rates intact at SPEED 3 while
        // staying frame-rate independent, and gives SPEED something to scale.
        this.frameCount += (deltaTime / 1000) * 60 * (this.params.speed / 3);
        this.deltaTime = deltaTime;
        this.elapsed += deltaTime / 1000;

        this._freq = audio.getFrequencyData();
        const wave = audio.getWaveformData();
        if (wave) {
            let sum = 0;
            for (let i = 0; i < wave.length; i++) {
                const v = (wave[i] - 128) / 128;
                sum += v * v;
            }
            this._level = Math.sqrt(sum / wave.length);
        } else {
            this._level = 0;
        }

        if (this._scene && this._scene.background && this._scene.background.isColor) {
            this._bg.copy(this._scene.background);
        }

        this.resetMatrix();
        this._weight = 1;
        this._doStroke = true;
        this._doFill = true;

        const b = this.batch.begin(this.width, this.height, ORTHO_SCALE);
        this.draw(audio);
        b.end();
    }

    // Subclass hook: the demo's draw(), in canvas pixels.
    draw(audio) {}
}
