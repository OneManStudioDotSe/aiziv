import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { BaseVisualizer, disposeTree } from './BaseVisualizer.js';
import { isVivid, mixHue } from './color.js';
import { clamp } from './math.js';

const _from = new THREE.Color();
const _to = new THREE.Color();

/**
 * MilkDrop-style feedback engine. Every frame it:
 *
 *   1. WARP      redraws the previous frame, bent a little (zoom, rotate, shift, plus the
 *                preset's own GLSL) and faded by `decay`. Motion comes from this loop.
 *   2. DRAW      renders the preset's waves and shapes on top of the warped image.
 *   3. BLUR      makes a soft quarter-size copy, for glow and reaction effects.
 *   4. COMPOSITE shows the result on a full-view quad through the preset's color GLSL.
 *
 * The image lives on black: brightness doubles as opacity, so the scene background
 * shows through wherever the image is dark. On dark backgrounds it glows as-is. On
 * light ones glow would wash out, so the composite switches to "ink": colors are
 * drawn at full saturation and white-hot areas turn black.
 *
 * A preset extends this class and provides:
 *
 *   static preset = {
 *     decay: 0.96,                 // how much of the last frame survives, per frame at 60 fps
 *     warp: `vec2 warp(vec2 src, vec2 p, float rad, float ang) { return src; }`,
 *     bake: `vec3 bake(vec3 col, vec2 uv, vec2 p) { return col; }`,   // baked into the feedback
 *     comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb; }`,
 *     comp4: `vec4 comp4(vec2 uv, vec2 p) { ... }`,  // instead of comp: exact color + coverage, no glow/ink rules
 *     uniforms: () => ({ uMine: { value: 0 } }),   // extra uniforms, declared in the GLSL above
 *   }
 *   setup()        create waves and shapes with this.addWave() / this.addShape()
 *   frame(s)       every frame: set this.motion and move the waves/shapes.
 *                  s = { time, dt, speed, bass, mid, treb, vol, beat, isBeat, audio }
 *
 * Coordinates (`p`, wave points, shape positions): y runs -1..1 bottom to top, x runs
 * -aspect..aspect. GLSL can read uTime, uBass, uMid, uTreb, uVol, uBeat, uAspect, uQ[8]
 * (set this.q[i] in frame()), uC0/uC1/uC2 (palette) and sample uMain, uBlur, uPrev.
 */
export class MilkdropBase extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-2d' } };
    static preset = {};

    /**
     * Surfaces the feedback image can be shown on, each with its own camera. The host
     * picks one (VisualizerHost.setShape) and it carries over between presets.
     */
    static shapes = [
        { name: '2D',     camera: { preset: 'front-2d' } },
        { name: 'TUBE',   camera: { preset: 'front-3d', position: [0, 0, 8], lookAt: [0, 0, 0] } },
        { name: 'GLOBE',  camera: { preset: 'front-3d', position: [0, 0, 9.5], lookAt: [0, 0, 0] } },
        { name: 'RELIEF', camera: { preset: 'front-3d', position: [0, 7, 12], lookAt: [0, -1, 0] } },
    ];

    // --- Preset hooks --------------------------------------------------------

    setup() {}
    frame(state) {}

    // --- Preset helpers ------------------------------------------------------

    /** A thick polyline drawn into the feedback image. Returns a handle: set(i, x, y), color, opacity, width. */
    addWave({ points = 256, width = 3, additive = true } = {}) {
        const geometry = new LineGeometry();
        geometry.setPositions(new Float32Array(points * 3)); // allocates once; commit() writes in place
        const material = new LineMaterial({
            linewidth: width,
            transparent: true,
            depthTest: false,
            blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        });
        material.resolution.copy(this._size);
        const line = new Line2(geometry, material);
        line.frustumCulled = false;
        this._drawScene.add(line);

        const xy = new Float32Array(points * 2);
        const segments = geometry.attributes.instanceStart.data;
        const wave = {
            count: points,
            line,
            color: material.color,
            set(i, x, y) { xy[i * 2] = x; xy[i * 2 + 1] = y; },
            /** Fills every point from fn(i, t) → [x, y], t running 0–1 along the wave. */
            fill(fn) {
                for (let i = 0; i < points; i++) {
                    const pt = fn(i, i / (points - 1));
                    xy[i * 2] = pt[0];
                    xy[i * 2 + 1] = pt[1];
                }
            },
            get opacity() { return material.opacity; },
            set opacity(v) { material.opacity = v; line.visible = v > 0.001; },
            get width() { return material.linewidth; },
            set width(v) { material.linewidth = v; },
            commit() {
                const seg = segments.array;
                for (let i = 0; i < points - 1; i++) {
                    const a = i * 2;
                    const s = i * 6;
                    seg[s] = xy[a];         seg[s + 1] = xy[a + 1]; seg[s + 2] = 0;
                    seg[s + 3] = xy[a + 2]; seg[s + 4] = xy[a + 3]; seg[s + 5] = 0;
                }
                segments.needsUpdate = true;
            },
        };
        this._waves.push(wave);
        return wave;
    }

    /** A filled polygon drawn into the feedback image. Returns the mesh: move/scale/rotate it, set material.color/opacity. */
    addShape({ sides = 32, additive = true } = {}) {
        const mesh = new THREE.Mesh(
            new THREE.CircleGeometry(1, sides),
            new THREE.MeshBasicMaterial({
                transparent: true,
                depthTest: false,
                blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
            }),
        );
        mesh.frustumCulled = false;
        mesh.visible = false;
        this._drawScene.add(mesh);
        return mesh;
    }

    /** The audio waveform at t (0–1 along the captured window), as -1..1. */
    waveAt(t) {
        const data = this._state.audio.waveform;
        return data[Math.min(data.length - 1, Math.floor(t * data.length * 0.5))] / 128 - 1;
    }

    /** The spectrum at t (0–1 across the lower half of the frequency range), as 0..1. */
    specAt(t) {
        return this._state.audio.bin(t, 0.5);
    }

    /** Linear-space THREE.Color for palette index i (wrapping), written into `target`. */
    paletteColor(i, target = new THREE.Color()) {
        return target.setHex(this._drawable(this.color(i + (this._remix?.palette ?? 0))));
    }

    /** A smooth gradient through the whole palette at t (0–1), using only colors that can be drawn. */
    gradient(t, target = new THREE.Color()) {
        const p = this.palette;
        const scaled = t * p.length;
        const from = Math.floor(scaled) % p.length;
        _from.setHex(this._drawable(p[from]));
        _to.setHex(this._drawable(p[(from + 1) % p.length]));
        return mixHue(_from, _to, scaled % 1, target);
    }

    // The image is made of light, so black and dark greys can't be drawn. In ink mode
    // white comes out black, so draw white wherever the palette asks for a non-color.
    _drawable(hex) {
        return !this.isDarkBackground && !isVivid(hex) ? 0xffffff : hex;
    }

    /** A pointer event's position in image coordinates ({ x, y }); only meaningful on the flat 2D shape. */
    pointerToP(event) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        return {
            x: (((event.clientX - rect.left) / rect.width) * 2 - 1) * this.aspect,
            y: 1 - ((event.clientY - rect.top) / rect.height) * 2,
        };
    }

    /** Copies the newest feedback frame into a render target (any size). */
    copyFrameTo(target) {
        const renderer = this.renderer;
        const keep = renderer.getRenderTarget();
        const b = this._blurMaterial.uniforms;
        b.uSource.value = this._targets[0].texture;
        b.uStep.value.set(0, 0); // zero step: the blur shader is a plain copy
        this._passQuad.material = this._blurMaterial;
        renderer.setRenderTarget(target);
        renderer.render(this._passScene, this._quadCamera);
        renderer.setRenderTarget(keep);
    }

    // --- Remix (called by VisualizerHost) ------------------------------------

    /**
     * Rolls a random variation of this preset: extra zoom, spin, wobble, an off-center
     * pivot, a mirror mode and a shuffled palette, layered on top of whatever frame()
     * sets. remix(false) restores the preset as written.
     */
    remix(on = true) {
        const range = (a, b) => a + Math.random() * (b - a);
        const pick = (list) => list[Math.floor(Math.random() * list.length)];
        this._remix = on ? {
            zoom: range(-0.012, 0.018),
            rot: range(-0.012, 0.012),
            warp: range(0, 1.6),
            cx: range(-0.3, 0.3),
            cy: range(-0.3, 0.3),
            mirror: pick([0, 1, 2, 2, 3, 3]), // none, left-right, four-way, kaleidoscope
            palette: pick([0, 1, 2]),
        } : null;
        this._u.uMirror.value = this._remix?.mirror ?? 0;
        this.onParamsChanged();
    }

    get remixed() {
        return !!this._remix;
    }

    // --- Morphing (called by VisualizerHost) ---------------------------------

    /**
     * Starts this preset from the previous preset's image instead of black, so the new
     * warp chews on the old picture while the host crossfades the two. True if it could.
     */
    morphFrom(previous) {
        if (!(previous instanceof MilkdropBase) || !previous._targets) return false;
        this._screen.renderOrder = 1; // draw over the outgoing preset
        // A preset that never fades would keep the old picture forever, so it only crossfades.
        if (this.decay >= 0.9995) return true;
        const renderer = this.renderer;
        const keep = renderer.getRenderTarget();
        const b = this._blurMaterial.uniforms;
        b.uSource.value = previous._targets[0].texture; // its newest frame
        b.uStep.value.set(0, 0);                        // zero step: the blur shader is a plain copy
        this._passQuad.material = this._blurMaterial;
        renderer.setRenderTarget(this._targets[0]);
        renderer.render(this._passScene, this._quadCamera);
        renderer.setRenderTarget(keep);
        this._needsClear = false;
        return true;
    }

    /** Overall opacity, 0–1. */
    setFade(value) {
        this._u.uFade.value = value;
    }

    // --- BaseVisualizer hooks ------------------------------------------------

    init({ renderer, viewport }) {
        const preset = { ...DEFAULT_PRESET, ...this.constructor.preset };
        this.renderer = renderer;
        this.decay = preset.decay;
        /** Per-frame motion of the whole image, MilkDrop style. Reset to these defaults before every frame(). */
        this.motion = { zoom: 1, rot: 0, dx: 0, dy: 0, cx: 0, cy: 0, sx: 1, sy: 1, warp: 0 };
        this.q = new Float32Array(8);
        this._size = new THREE.Vector2(16, 16);
        this._waves = [];
        this._levels = { bass: 0, mid: 0, treb: 0 }; // slow averages, for relative loudness
        this._beat = 0;
        this._state = { time: 0, dt: 1, speed: 3, bass: 0, mid: 0, treb: 0, vol: 0, beat: 0, isBeat: false, audio: null };

        const shared = {
            uTime: { value: 0 }, uDt: { value: 1 }, uAspect: { value: 1 },
            uBass: { value: 0 }, uMid: { value: 0 }, uTreb: { value: 0 }, uVol: { value: 0 }, uBeat: { value: 0 },
            uQ: { value: this.q },
            uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() },
            uPrev: { value: null }, uMain: { value: null }, uBlur: { value: null },
            uTexel: { value: new THREE.Vector2() },
            uInk: { value: 0 },
            uFade: { value: 1 },
            uTile: { value: new THREE.Vector2(1, 1) },
            uRelief: { value: 0 },
            uMirror: { value: 0 },
            uBackground: { value: new THREE.Vector3() },
        };
        Object.assign(shared, preset.uniforms?.()); // a preset's own uniforms; it declares them in its GLSL
        this._u = shared;

        // Offscreen pieces. They aren't under this.root, so onDispose() frees them.
        this._targets = [makeTarget(), makeTarget()];
        this._blurTargets = [makeTarget(), makeTarget()];
        this._quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this._drawCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
        this._drawScene = new THREE.Scene();

        this._warpMaterial = new THREE.ShaderMaterial({
            uniforms: {
                ...shared,
                uDecay: { value: 1 },
                uZoom: { value: 1 }, uRot: { value: 0 }, uWarp: { value: 0 },
                uShift: { value: new THREE.Vector2() }, uCenter: { value: new THREE.Vector2() }, uStretch: { value: new THREE.Vector2(1, 1) },
            },
            vertexShader: QUAD_VERTEX,
            fragmentShader: warpFragment(preset),
            depthTest: false,
        });
        this._blurMaterial = new THREE.ShaderMaterial({
            uniforms: { uSource: { value: null }, uStep: { value: new THREE.Vector2() } },
            vertexShader: QUAD_VERTEX,
            fragmentShader: BLUR_FRAGMENT,
            depthTest: false,
        });
        this._passQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this._warpMaterial);
        this._passQuad.frustumCulled = false;
        this._passScene = new THREE.Scene();
        this._passScene.add(this._passQuad);

        // The only object in the real scene: a quad showing the composite.
        this._screen = this.add(new THREE.Mesh(
            new THREE.PlaneGeometry(1, 1),
            new THREE.ShaderMaterial({
                uniforms: shared,
                vertexShader: SCREEN_VERTEX,
                fragmentShader: compFragment(preset),
                transparent: true,
                depthTest: false,
                // Premultiplied: color already carries its own coverage.
                blending: THREE.CustomBlending,
                blendSrc: THREE.OneFactor,
                blendDst: THREE.OneMinusSrcAlphaFactor,
            }),
        ));
        this._screen.frustumCulled = false;
        this._viewport = viewport;
        this.setShape(this.shape ?? '2D');

        this.setup();
        this.onResize(viewport);
    }

    /** Shows the image on another surface: '2D', 'TUBE' (seen from inside), 'GLOBE' or 'RELIEF' (height = brightness). */
    setShape(name) {
        const screen = this._screen;
        const material = screen.material;
        const u = this._u;
        this.shape = name;
        screen.geometry.dispose();
        screen.position.set(0, 0, 0);
        screen.rotation.set(0, 0, 0);
        screen.scale.set(1, 1, 1);
        u.uRelief.value = 0;
        u.uTile.value.set(1, 1);
        material.side = THREE.DoubleSide;
        material.depthTest = material.depthWrite = false;

        if (name === 'TUBE') {
            screen.geometry = new THREE.CylinderGeometry(6, 6, 90, 96, 1, true);
            screen.rotation.x = Math.PI / 2;
            screen.position.z = -33;
            u.uTile.value.set(2, 4); // mirrored repeats hide the seam and fill the length
        } else if (name === 'GLOBE') {
            screen.geometry = new THREE.SphereGeometry(5, 96, 64);
            u.uTile.value.set(2, 1);
        } else if (name === 'RELIEF') {
            screen.geometry = new THREE.PlaneGeometry(26, 26 / (this.aspect || 1.6), 280, 160);
            screen.rotation.x = -1.15;
            u.uRelief.value = 2.0;
            material.depthTest = material.depthWrite = true; // hills must hide what's behind them
        } else {
            this.shape = '2D';
            screen.geometry = new THREE.PlaneGeometry(1, 1);
            screen.scale.set(this._viewport.worldWidth, this._viewport.worldHeight, 1);
        }
        material.needsUpdate = true;
    }

    onResize({ width, height, worldWidth, worldHeight }) {
        this._viewport = { worldWidth, worldHeight };
        // Cap the feedback image so big windows stay fast; it's soft by nature.
        const scale = Math.min(1, MAX_WIDTH / width);
        const w = Math.max(16, Math.round(width * scale));
        const h = Math.max(16, Math.round(height * scale));
        const aspect = w / h;
        if (this.shape === '2D') this._screen.scale.set(worldWidth, worldHeight, 1);
        if (w === this._size.x && h === this._size.y) return; // e.g. a shape change: keep the image

        this._size.set(w, h);
        for (const target of this._targets) target.setSize(w, h);
        for (const target of this._blurTargets) target.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
        for (const wave of this._waves) wave.line.material.resolution.set(w, h);
        this._u.uAspect.value = aspect;
        this._u.uTexel.value.set(1 / w, 1 / h);
        this.aspect = aspect;

        this._drawCamera.left = -aspect;
        this._drawCamera.right = aspect;
        this._drawCamera.updateProjectionMatrix();
        this._needsClear = true;
    }

    onParamsChanged() {
        const u = this._u;
        this.paletteColor(0, u.uC0.value);
        this.paletteColor(1, u.uC1.value);
        this.paletteColor(2, u.uC2.value);
        u.uInk.value = this.isDarkBackground ? 0 : 1;
        const bg = this.background;
        u.uBackground.value.set(((bg >> 16) & 255) / 255, ((bg >> 8) & 255) / 255, (bg & 255) / 255); // as displayed (sRGB)
    }

    update({ audio, dt, scaledTime }) {
        const renderer = this.renderer;
        const u = this._u;
        const s = this._analyze(audio, dt, scaledTime);

        if (this.shape === 'GLOBE') this._screen.rotation.y += 0.0025 * dt * s.speed;

        const m = this.motion;
        m.zoom = 1; m.rot = 0; m.dx = 0; m.dy = 0; m.cx = 0; m.cy = 0; m.sx = 1; m.sy = 1; m.warp = 0;
        this.frame(s);
        const r = this._remix;
        if (r) {
            m.zoom *= Math.pow(1 + r.zoom, s.speed);
            m.rot += r.rot * s.speed;
            m.warp += r.warp;
            m.cx += r.cx;
            m.cy += r.cy;
        }
        for (const wave of this._waves) wave.commit();

        u.uTime.value = s.time;
        u.uDt.value = dt;
        u.uBass.value = s.bass; u.uMid.value = s.mid; u.uTreb.value = s.treb;
        u.uVol.value = s.vol; u.uBeat.value = s.beat;

        const [prev, next] = this._targets;
        const previousTarget = renderer.getRenderTarget();
        const previousAutoClear = renderer.autoClear;
        renderer.autoClear = false;

        if (this._needsClear) {
            this._needsClear = false;
            for (const target of [prev, next, ...this._blurTargets]) {
                renderer.setRenderTarget(target);
                renderer.setClearColor(0x000000, 1);
                renderer.clear();
            }
        }

        // 1. Warp the previous frame into the next one.
        const w = this._warpMaterial.uniforms;
        w.uDecay.value = this.decay;
        w.uZoom.value = m.zoom; w.uRot.value = m.rot; w.uWarp.value = m.warp;
        w.uShift.value.set(m.dx, m.dy); w.uCenter.value.set(m.cx, m.cy); w.uStretch.value.set(m.sx, m.sy);
        u.uPrev.value = prev.texture;
        u.uMain.value = prev.texture;
        u.uBlur.value = this._blurTargets[0].texture;
        this._passQuad.material = this._warpMaterial;
        renderer.setRenderTarget(next);
        renderer.render(this._passScene, this._quadCamera);

        // 2. Draw this frame's waves and shapes on top.
        renderer.render(this._drawScene, this._drawCamera);

        // 3. Blur a quarter-size copy (horizontal, then vertical).
        const b = this._blurMaterial.uniforms;
        const [blurA, blurB] = this._blurTargets;
        this._passQuad.material = this._blurMaterial;
        b.uSource.value = next.texture;
        b.uStep.value.set(1 / blurB.width, 0);
        renderer.setRenderTarget(blurB);
        renderer.render(this._passScene, this._quadCamera);
        b.uSource.value = blurB.texture;
        b.uStep.value.set(0, 1 / blurA.height);
        renderer.setRenderTarget(blurA);
        renderer.render(this._passScene, this._quadCamera);

        // 4. The on-screen quad composites the new frame when the stage renders the scene.
        u.uMain.value = next.texture;
        u.uPrev.value = null;
        this._targets.reverse();

        renderer.setRenderTarget(previousTarget);
        renderer.autoClear = previousAutoClear;
    }

    onDispose() {
        for (const target of [...this._targets, ...this._blurTargets]) target.dispose();
        disposeTree(this._drawScene);
        disposeTree(this._passScene);
        this._warpMaterial.dispose();
        this._blurMaterial.dispose();
    }

    // --- Internals -----------------------------------------------------------

    // MilkDrop-style levels: each band relative to its own recent average (about 1 at
    // normal loudness, above 1 on hits), so presets react the same to quiet and loud tracks.
    _analyze(audio, dt, scaledTime) {
        const s = this._state;
        const levels = this._levels;
        const follow = 1 - Math.pow(0.985, dt);
        const relative = (key, value) => {
            levels[key] += (value - levels[key]) * follow;
            return value < 0.004 ? 0 : clamp(value / (levels[key] + 0.02), 0, 3);
        };
        s.bass = relative('bass', audio.bass);
        s.mid = relative('mid', audio.mid);
        s.treb = relative('treb', audio.treble);
        s.vol = audio.volume;

        const hit = s.bass > 1.12 && this._beat < 0.45;
        this._beat = hit ? 1 : this._beat * Math.pow(0.9, dt);
        s.beat = this._beat;
        s.isBeat = hit;
        s.time = scaledTime / 3000; // seconds at the default speed 3
        s.dt = dt;
        s.speed = this.params.speed / 3;
        s.audio = audio;
        return s;
    }
}

const MAX_WIDTH = 1280;

const DEFAULT_PRESET = {
    decay: 0.96,
    warp: 'vec2 warp(vec2 src, vec2 p, float rad, float ang) { return src; }',
    bake: 'vec3 bake(vec3 col, vec2 uv, vec2 p) { return col; }',
    comp: 'vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb + 0.35 * texture2D(uBlur, uv).rgb; }',
};

function makeTarget() {
    return new THREE.WebGLRenderTarget(16, 16, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        depthBuffer: false,
    });
}

const QUAD_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const SCREEN_VERTEX = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uMain;
uniform float uRelief;
void main() {
    vUv = uv;
    vec3 pos = position;
    if (uRelief > 0.0) {
        // Relief: lift each vertex by how bright the image is there.
        vec3 c = texture2D(uMain, uv).rgb;
        pos.z += uRelief * max(c.r, max(c.g, c.b));
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}`;

const COMMON = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uPrev, uMain, uBlur;
uniform vec2 uTexel;
uniform float uTime, uDt, uAspect, uBass, uMid, uTreb, uVol, uBeat;
uniform float uQ[8];
uniform vec3 uC0, uC1, uC2;
uniform float uInk, uFade;

vec2 toP(vec2 uv) { return (uv - 0.5) * vec2(2.0 * uAspect, 2.0); }
vec2 toUv(vec2 p) { return p / vec2(2.0 * uAspect, 2.0) + 0.5; }
mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
/** Palette ramp: black → c0 → c1 → c2 as t goes 0 → 1. */
vec3 ramp(float t) {
    t = clamp(t, 0.0, 1.0) * 3.0;
    if (t < 1.0) return uC0 * t;
    if (t < 2.0) return mix(uC0, uC1, t - 1.0);
    return mix(uC1, uC2, t - 2.0);
}
`;

const warpFragment = (preset) => /* glsl */ `
${COMMON}
uniform float uDecay, uZoom, uRot, uWarp;
uniform vec2 uShift, uCenter, uStretch;

${preset.warp}
${preset.bake}

void main() {
    vec2 p = toP(vUv);
    float rad = length(p);
    float ang = atan(p.y, p.x);

    // Where this pixel's color comes from in the previous frame.
    vec2 src = p - uCenter;
    src = rot2(uRot * uDt) * src;
    src /= pow(uZoom, uDt) * uStretch;
    src += uCenter - uShift * uDt;
    // MilkDrop's classic "warp" wobble.
    src += uWarp * 0.012 * uDt * vec2(
        sin(uTime * 0.333 + p.y * 3.1) + cos(uTime * 0.375 - p.x * 2.3),
        cos(uTime * 0.353 - p.x * 3.3) - sin(uTime * 0.4 + p.y * 2.7));
    src = warp(src, p, rad, ang);

    vec2 uv = toUv(src);
    vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    vec3 col = texture2D(uPrev, uv).rgb * inside.x * inside.y;
    col = bake(col, uv, p);
    // The small subtraction lets 8-bit values fade all the way to black.
    col = col * pow(uDecay, uDt) - 0.0025 * step(uDecay, 0.9995);
    gl_FragColor = vec4(max(col, 0.0), 1.0);
}`;

const compFragment = (preset) => /* glsl */ `
${COMMON}
uniform vec2 uTile;
uniform float uRelief, uMirror;
uniform vec3 uBackground;
${preset.comp4 ?? preset.comp}

void main() {
    vec2 uv = 1.0 - abs(mod(vUv * uTile, 2.0) - 1.0); // mirrored tiling; identity when uTile is 1
    if (uMirror > 0.5) {
        // Remix mirrors: 1 left-right, 2 four-way, 3 six-fold kaleidoscope.
        vec2 q = toP(uv);
        if (uMirror < 1.5) {
            q.x = abs(q.x);
        } else if (uMirror < 2.5) {
            q = abs(q);
        } else {
            float wedge = 3.14159265 / 3.0;
            float a = abs(mod(atan(q.y, q.x), 2.0 * wedge) - wedge);
            q = 0.8 * length(q) * vec2(cos(a), sin(a));
        }
        uv = toUv(q);
    }
${preset.comp4 ? COMP4_MAIN : COMP_MAIN}
    if (uRelief > 0.0 && coverage < 0.03) discard; // empty relief shouldn't hide what's behind it
    gl_FragColor *= uFade;
}`;

// Light on black: brightness is coverage, with glow on dark backgrounds and ink on light ones.
const COMP_MAIN = /* glsl */ `
    vec3 col = max(comp(uv, toP(uv)), 0.0);
    float top = max(col.r, max(col.g, col.b));
    float coverage = clamp(top, 0.0, 1.0);
    if (uInk > 0.5) {
        // Ink for light backgrounds: full-strength hue, denser coverage, white → black.
        float saturation = (top - min(col.r, min(col.g, col.b))) / max(top, 1e-4);
        vec3 ink = col / max(top, 1e-4) * smoothstep(0.0, 0.55, saturation);
        coverage = pow(coverage, 0.55);
        // Encode the ink before multiplying by coverage, or thin ink turns pale.
        vec3 shown = linearToOutputTexel(vec4(ink, 1.0)).rgb;
        // Ink close to the background color (orange on yellow, red on pink) is darkened to stand out.
        shown *= mix(0.3, 1.0, smoothstep(0.25, 0.75, distance(shown, uBackground)));
        gl_FragColor = vec4(shown * coverage, coverage);
    } else {
        gl_FragColor = linearToOutputTexel(vec4(min(col, 1.0), coverage));
    }`;

// The preset decides the exact color and how much of the background it covers.
const COMP4_MAIN = /* glsl */ `
    vec4 flat4 = comp4(uv, toP(uv));
    float coverage = clamp(flat4.a, 0.0, 1.0);
    gl_FragColor = vec4(linearToOutputTexel(vec4(max(flat4.rgb, 0.0), 1.0)).rgb * coverage, coverage);`;

const BLUR_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uSource;
uniform vec2 uStep;
void main() {
    vec3 sum = texture2D(uSource, vUv).rgb * 0.227;
    sum += (texture2D(uSource, vUv + uStep * 1.385).rgb + texture2D(uSource, vUv - uStep * 1.385).rgb) * 0.316;
    sum += (texture2D(uSource, vUv + uStep * 3.231).rgb + texture2D(uSource, vUv - uStep * 3.231).rgb) * 0.070;
    gl_FragColor = vec4(sum, 1.0);
}`;
