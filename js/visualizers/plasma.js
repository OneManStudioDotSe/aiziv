import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';

const PARTICLE_COUNT = 5000;

/** Additive particle cloud whose colors shift between two palette colors with the spectrum. */
export default class PlasmaVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-3d', position: [0, 0, 15] } };

    init() {
        const positions = new Float32Array(PARTICLE_COUNT * 3);
        for (let i = 0; i < positions.length; i++) positions[i] = (Math.random() - 0.5) * 20;

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(PARTICLE_COUNT * 3), 3));

        this.points = this.add(new THREE.Points(geometry, new THREE.PointsMaterial({
            size: 0.1,
            vertexColors: true,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
        })));
        this.points.frustumCulled = false;

        this.from = new THREE.Color();
        this.to = new THREE.Color();
    }

    onParamsChanged() {
        this.from.setHex(this.color(0));
        this.to.setHex(this.color(1));
    }

    update({ audio, dt, scaledTime }) {
        const data = audio.frequency;
        const { position, color } = this.points.geometry.attributes;
        const pos = position.array;
        const col = color.array;
        const { r: r0, g: g0, b: b0 } = this.from;
        const dr = this.to.r - r0;
        const dg = this.to.g - g0;
        const db = this.to.b - b0;
        const phase = scaledTime * 0.001;
        const drift = 0.01 * dt;

        for (let i = 0; i < PARTICLE_COUNT; i++) {
            const j = i * 3;
            const ratio = data[i % 128] / 255;
            pos[j + 1] += Math.sin(phase + i) * drift;
            col[j] = r0 + dr * ratio;
            col[j + 1] = g0 + dg * ratio;
            col[j + 2] = b0 + db * ratio;
        }
        position.needsUpdate = true;
        color.needsUpdate = true;
        this.points.rotation.y += this.params.speed * 0.001 * dt;
    }
}
