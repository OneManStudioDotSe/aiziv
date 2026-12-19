import * as THREE from 'three';
import { MilkdropBase } from '../core/MilkdropBase.js';

const TAU = Math.PI * 2;
const LAYERS = 22;
const EVERY = 3;       // frames between captured slices
const SPACING = 0.45;  // world units between slices
const WIDTH = 512;     // slice resolution

const LAYER_FRAGMENT = /* glsl */ `
uniform sampler2D uTex;
uniform float uAlpha, uInk;
uniform vec3 uBackground;
varying vec2 vUv;
void main() {
    vec3 col = texture2D(uTex, vUv).rgb;
    float top = max(col.r, max(col.g, col.b));
    float coverage = clamp(top, 0.0, 1.0);
    if (uInk > 0.5) {
        // Same ink rules as the engine's composite.
        float saturation = (top - min(col.r, min(col.g, col.b))) / max(top, 1e-4);
        vec3 shown = linearToOutputTexel(vec4(col / max(top, 1e-4) * smoothstep(0.0, 0.55, saturation), 1.0)).rgb;
        shown *= mix(0.3, 1.0, smoothstep(0.25, 0.75, distance(shown, uBackground)));
        coverage = pow(coverage, 0.55);
        gl_FragColor = vec4(shown * coverage, coverage) * uAlpha;
    } else {
        gl_FragColor = linearToOutputTexel(vec4(min(col, 1.0), coverage)) * uAlpha;
    }
}`;

/**
 * Feedback with depth: the last second or so of the image is kept as a stack of
 * see-through slices, newest in front. Orbit around it and the trails become a solid
 * you can look through from the side.
 */
export default class TimeStack extends MilkdropBase {
    static descriptor = { camera: { preset: 'front-3d', position: [9, 3, 6], lookAt: [0, 0, -4.5] } };
    static shapes = null;      // it is its own shape
    static preset = { decay: 0.9 };

    setup() {
        this.ring = this.addWave({ points: 200, width: 5 });
        this.star = this.addWave({ points: 7, width: 4 });

        this._screen.visible = false; // the slices replace the flat view
        const height = Math.round(WIDTH / 1.6);
        this._slices = Array.from({ length: LAYERS }, () => new THREE.WebGLRenderTarget(WIDTH, height, { depthBuffer: false }));
        this._head = 0;
        this._sinceCapture = EVERY; // capture on the first frame
        this._fade = 1;

        const geometry = new THREE.PlaneGeometry(1, 1);
        this._stack = this.add(new THREE.Group());
        this._layers = this._slices.map((_, j) => {
            const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
                uniforms: {
                    uTex: { value: null },
                    uAlpha: { value: 1 },
                    uInk: this._u.uInk,
                    uBackground: this._u.uBackground,
                },
                vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
                fragmentShader: LAYER_FRAGMENT,
                transparent: true,
                depthTest: false,
                side: THREE.DoubleSide,
                blending: THREE.CustomBlending,
                blendSrc: THREE.OneFactor,
                blendDst: THREE.OneMinusSrcAlphaFactor,
            }));
            mesh.position.z = -j * SPACING;
            mesh.renderOrder = LAYERS - j; // oldest (farthest) first
            mesh.frustumCulled = false;
            this._stack.add(mesh);
            return mesh;
        });
        this._assign();
    }

    // The flat image isn't shown, so there is nothing to crossfade from or into.
    morphFrom() { return false; }

    setFade(value) {
        this._fade = value;
        this._assign();
    }

    setShape() { /* always the stack */ }

    onResize(viewport) {
        super.onResize(viewport);
        const width = 17;
        for (const layer of this._layers ?? []) layer.scale.set(width, width / this.aspect, 1);
    }

    frame({ time, bass, mid, beat, speed }) {
        const m = this.motion;
        m.rot = 0.02 * speed; // the stack supplies the depth, so the image only turns

        const radius = 0.62 + 0.1 * Math.min(bass, 2);
        this.ring.fill((i, t) => {
            const r = radius * (1 + 0.45 * this.waveAt(t));
            return [r * Math.cos(t * TAU), r * Math.sin(t * TAU)];
        });
        this.gradient((time * 0.06) % 1, this.ring.color);

        const size = 0.24 + 0.14 * beat + 0.05 * Math.min(mid, 2);
        this.star.fill((i) => {
            const a = time * 1.2 + (i * TAU * 2) / 6; // every second corner: a triangle star
            return [size * Math.cos(a), size * Math.sin(a)];
        });
        this.paletteColor(2, this.star.color);

        this._stack.rotation.y = 0.12 * Math.sin(time * 0.2);
    }

    update(frame) {
        super.update(frame);
        this._sinceCapture += frame.dt;
        if (this._sinceCapture < EVERY) return;
        this._sinceCapture = 0;
        this._head = (this._head + 1) % LAYERS;
        this.copyFrameTo(this._slices[this._head]);
        this._assign();
    }

    // Layer j shows the slice captured j steps ago.
    _assign() {
        this._layers.forEach((layer, j) => {
            const uniforms = layer.material.uniforms;
            uniforms.uTex.value = this._slices[(this._head - j + LAYERS) % LAYERS].texture;
            uniforms.uAlpha.value = this._fade * (1 - j / LAYERS) * 0.9;
        });
    }

    onDispose() {
        for (const slice of this._slices) slice.dispose();
        super.onDispose();
    }
}
