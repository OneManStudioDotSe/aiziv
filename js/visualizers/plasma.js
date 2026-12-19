import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';

const PARTICLE_COUNT = 5000;

/**
 * Particle cloud whose colors shift between two palette colors with the spectrum.
 * Glows (additive blending) on dark backgrounds; on light ones additive blending
 * can only push pixels toward white, so it switches to normal blending.
 */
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
        })));
        this.points.frustumCulled = false;

        // Frequency values are bytes, so every possible color fits in a 256-entry table.
        this.colorTable = new Float32Array(256 * 3);
    }

    onParamsChanged() {
        const from = new THREE.Color(this.color(0));
        const to = new THREE.Color(this.color(1));
        const c = new THREE.Color();
        for (let v = 0; v < 256; v++) {
            // Blend through hue so complementary palette colors don't meet in grey.
            c.copy(from).lerpHSL(to, v / 255).toArray(this.colorTable, v * 3);
        }

        const material = this.points.material;
        if (this.isDarkBackground) {
            material.blending = THREE.AdditiveBlending;
            material.opacity = 0.8;
            material.size = 0.1;
        } else {
            material.blending = THREE.NormalBlending;
            material.opacity = 0.9;
            material.size = 0.12;
        }
    }

    update({ audio, dt, scaledTime }) {
        const data = audio.frequency;
        const { position, color } = this.points.geometry.attributes;
        const pos = position.array;
        const col = color.array;
        const table = this.colorTable;
        const phase = scaledTime * 0.001;
        const drift = 0.01 * dt;

        for (let i = 0; i < PARTICLE_COUNT; i++) {
            const j = i * 3;
            const t = data[i % 128] * 3;
            pos[j + 1] += Math.sin(phase + i) * drift;
            col[j] = table[t];
            col[j + 1] = table[t + 1];
            col[j + 2] = table[t + 2];
        }
        position.needsUpdate = true;
        color.needsUpdate = true;
        this.points.rotation.y += this.params.speed * 0.001 * dt;
    }
}
