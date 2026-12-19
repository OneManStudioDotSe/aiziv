import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';
import { isVivid } from '../core/color.js';

const SIZE = 512;       // pixels per cube face
const WAVE_SAMPLES = 128;
const SPOTS = 3;

const QUAD_VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// One pass per cube face. Everything works on directions from the cube's center, so the
// image has no edges: what leaves one face arrives on the next.
const FEEDBACK_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform samplerCube uPrev;
uniform sampler2D uWave;
uniform int uFace;
uniform float uDt, uTime, uDecay, uSpin, uBass, uMid;
uniform vec3 uAxis, uRingAxis, uC0, uC1, uC2;
uniform vec4 uSpots[${SPOTS}]; // direction, strength

// The direction a pixel of this face looks in (the standard cube map layout).
vec3 faceDirection(vec2 uv) {
    float u = uv.x * 2.0 - 1.0, v = uv.y * 2.0 - 1.0;
    if (uFace == 0) return vec3(1.0, -v, -u);
    if (uFace == 1) return vec3(-1.0, -v, u);
    if (uFace == 2) return vec3(u, 1.0, v);
    if (uFace == 3) return vec3(u, -1.0, -v);
    if (uFace == 4) return vec3(u, -v, 1.0);
    return vec3(-u, -v, -1.0);
}

vec3 rotateAround(vec3 p, vec3 axis, float angle) {
    return mix(dot(axis, p) * axis, p, cos(angle)) + cross(axis, p) * sin(angle);
}

void main() {
    vec3 d = normalize(faceDirection(vUv));

    // WARP: the whole image turns around a tumbling axis and slides along a swirling field.
    vec3 src = rotateAround(d, uAxis, -uSpin * uDt);
    vec3 field = vec3(sin(d.y * 4.0 + uTime), sin(d.z * 4.0 - uTime * 0.8), sin(d.x * 4.0 + uTime * 0.6));
    src = normalize(src + 0.012 * uDt * (0.5 + 0.5 * uMid) * cross(d, field));
    vec3 col = textureCube(uPrev, src).rgb * pow(uDecay, uDt) - 0.0025;

    // DRAW: the waveform as a belt around the cube...
    vec3 side = normalize(cross(uRingAxis, vec3(0.3, 1.0, 0.2)));
    float around = atan(dot(d, cross(uRingAxis, side)), dot(d, side)) / 6.2831853 + 0.5;
    float wave = texture2D(uWave, vec2(abs(around * 2.0 - 1.0), 0.5)).r * 2.0 - 1.0; // mirrored, so it closes
    float belt = smoothstep(0.035, 0.0, abs(dot(d, uRingAxis) - 0.4 * wave * (0.5 + 0.3 * uBass)));
    col += mix(uC0, uC1, 0.5 + 0.5 * sin(around * 12.566 + uTime)) * belt * 0.9;

    // ...and a flare wherever a beat landed.
    for (int i = 0; i < ${SPOTS}; i++) {
        col += uC2 * uSpots[i].w * exp(-90.0 * (1.0 - dot(d, uSpots[i].xyz)));
    }
    gl_FragColor = vec4(max(col, 0.0), 1.0);
}`;

// Same look rules as the MILKDROP engine: glow on dark backgrounds, ink on light ones.
const CUBE_FRAGMENT = /* glsl */ `
uniform samplerCube uMap;
uniform float uInk;
uniform vec3 uBackground;
varying vec3 vDirection;
void main() {
    vec3 col = textureCube(uMap, normalize(vDirection)).rgb;
    float top = max(col.r, max(col.g, col.b));
    float coverage = clamp(top, 0.0, 1.0);
    if (uInk > 0.5) {
        float saturation = (top - min(col.r, min(col.g, col.b))) / max(top, 1e-4);
        vec3 shown = linearToOutputTexel(vec4(col / max(top, 1e-4) * smoothstep(0.0, 0.55, saturation), 1.0)).rgb;
        shown *= mix(0.3, 1.0, smoothstep(0.25, 0.75, distance(shown, uBackground)));
        coverage = pow(coverage, 0.55);
        gl_FragColor = vec4(shown * coverage, coverage);
    } else {
        gl_FragColor = linearToOutputTexel(vec4(min(col, 1.0), coverage));
    }
}`;

/**
 * A feedback loop wrapped around a cube. The image lives on all six faces at once and
 * flows across the edges and around the corners without a seam: a waveform belt circles
 * the cube, beats leave flares, and the warp smears both over every face. Orbit to look
 * around it; the far faces show through the near ones.
 */
export default class CubeFlow extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-3d', position: [3.5, 2.6, 4.4], lookAt: [0, 0, 0] } };

    init({ renderer }) {
        this.renderer = renderer;
        const makeTarget = () => {
            const target = new THREE.WebGLCubeRenderTarget(SIZE, { depthBuffer: false, generateMipmaps: false });
            target.texture.minFilter = THREE.LinearFilter;
            return target;
        };
        this._targets = [makeTarget(), makeTarget()];
        this._needsClear = true;

        this._waveData = new Uint8Array(WAVE_SAMPLES).fill(128);
        this._wave = new THREE.DataTexture(this._waveData, WAVE_SAMPLES, 1, THREE.RedFormat);
        this._wave.minFilter = this._wave.magFilter = THREE.LinearFilter;
        this._wave.needsUpdate = true;

        this._spots = Array.from({ length: SPOTS }, () => new THREE.Vector4(0, 1, 0, 0));
        this._nextSpot = 0;
        this._bassAverage = 0;
        this._sinceBeat = 100;

        this._feedback = new THREE.ShaderMaterial({
            uniforms: {
                uPrev: { value: null }, uWave: { value: this._wave }, uFace: { value: 0 },
                uDt: { value: 1 }, uTime: { value: 0 }, uDecay: { value: 0.965 }, uSpin: { value: 0 },
                uBass: { value: 0 }, uMid: { value: 0 },
                uAxis: { value: new THREE.Vector3(0, 1, 0) }, uRingAxis: { value: new THREE.Vector3(0, 1, 0) },
                uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() },
                uSpots: { value: this._spots },
            },
            vertexShader: QUAD_VERTEX,
            fragmentShader: FEEDBACK_FRAGMENT,
            depthTest: false,
        });
        this._passScene = new THREE.Scene();
        this._passQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this._feedback);
        this._passQuad.frustumCulled = false;
        this._passScene.add(this._passQuad);
        this._passCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

        const box = new THREE.BoxGeometry(4, 4, 4);
        this._display = new THREE.ShaderMaterial({
            uniforms: { uMap: { value: null }, uInk: { value: 0 }, uBackground: { value: new THREE.Vector3() } },
            vertexShader: 'varying vec3 vDirection; void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: CUBE_FRAGMENT,
            transparent: true,
            depthTest: false,        // far faces show through the near ones
            side: THREE.DoubleSide,
            blending: THREE.CustomBlending, // premultiplied: color carries its own coverage
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
        });
        this.cube = this.add(new THREE.Group());
        this.cube.add(new THREE.Mesh(box, this._display));
        this.edges = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial());
        this.cube.add(this.edges);
    }

    onParamsChanged() {
        // The image is made of light, so on light backgrounds (ink) a black or grey is drawn as white, which prints black.
        const drawable = (hex) => (!this.isDarkBackground && !isVivid(hex) ? 0xffffff : hex);
        const u = this._feedback.uniforms;
        u.uC0.value.setHex(drawable(this.color(0)));
        u.uC1.value.setHex(drawable(this.color(1)));
        u.uC2.value.setHex(drawable(this.color(2)));
        const bg = this.background;
        this._display.uniforms.uInk.value = this.isDarkBackground ? 0 : 1;
        this._display.uniforms.uBackground.value.set(((bg >> 16) & 255) / 255, ((bg >> 8) & 255) / 255, (bg & 255) / 255);
        this.edges.material.color.setHex(this.standoutColor());
    }

    update({ audio, dt, scaledTime }) {
        const renderer = this.renderer;
        const time = scaledTime / 3000;
        const speed = this.params.speed / 3;
        const u = this._feedback.uniforms;

        // Waveform → texture.
        const source = audio.waveform;
        for (let i = 0; i < WAVE_SAMPLES; i++) this._waveData[i] = source[Math.floor((i / WAVE_SAMPLES) * source.length)];
        this._wave.needsUpdate = true;

        // A beat is bass well above its recent average.
        this._bassAverage += (audio.bass - this._bassAverage) * 0.02 * dt;
        this._sinceBeat += dt;
        for (const spot of this._spots) spot.w *= Math.pow(0.9, dt);
        if (audio.bass > 0.08 && audio.bass > this._bassAverage * 1.25 && this._sinceBeat > 12) {
            this._sinceBeat = 0;
            const spot = this._spots[this._nextSpot++ % SPOTS];
            const z = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - z * z);
            spot.set(r * Math.cos(a), r * Math.sin(a), z, 1.2);
        }

        u.uDt.value = dt;
        u.uTime.value = time;
        u.uSpin.value = (0.012 + 0.02 * audio.bass) * speed;
        u.uBass.value = audio.bass;
        u.uMid.value = audio.mid;
        u.uAxis.value.set(Math.sin(time * 0.31), Math.cos(time * 0.23), Math.sin(time * 0.17 + 1)).normalize();
        u.uRingAxis.value.set(Math.sin(time * 0.13 + 2), Math.cos(time * 0.19), Math.sin(time * 0.11)).normalize();

        const [prev, next] = this._targets;
        const keepTarget = renderer.getRenderTarget();
        const keepAutoClear = renderer.autoClear;
        renderer.autoClear = false;
        if (this._needsClear) {
            this._needsClear = false;
            renderer.setClearColor(0x000000, 1);
            for (const target of this._targets) {
                for (let face = 0; face < 6; face++) { renderer.setRenderTarget(target, face); renderer.clear(); }
            }
        }
        u.uPrev.value = prev.texture;
        for (let face = 0; face < 6; face++) {
            u.uFace.value = face;
            renderer.setRenderTarget(next, face);
            renderer.render(this._passScene, this._passCamera);
        }
        renderer.setRenderTarget(keepTarget);
        renderer.autoClear = keepAutoClear;
        this._display.uniforms.uMap.value = next.texture;
        this._targets.reverse();

        this.cube.rotation.y += 0.003 * dt * speed;
        this.cube.rotation.x = 0.15 * Math.sin(time * 0.2);
    }

    onDispose() {
        for (const target of this._targets) target.dispose();
        this._wave.dispose();
        this._passQuad.geometry.dispose();
        this._feedback.dispose();
    }
}
