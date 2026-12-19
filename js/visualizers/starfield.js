import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';

const STAR_COUNT = 1000;
const SPREAD = 50;
const NEAR_Z = 10;
const FAR_Z = -90;

/** Stars rushing toward the camera; volume boosts the speed. One instanced draw call. */
export default class StarfieldVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-3d', position: [0, 0, 5] } };

    init() {
        this.stars = this.add(new THREE.InstancedMesh(
            new THREE.SphereGeometry(0.05, 8, 8),
            new THREE.MeshBasicMaterial(),
            STAR_COUNT,
        ));
        this.stars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.stars.frustumCulled = false;

        this.positions = new Float32Array(STAR_COUNT * 3);
        this.speeds = new Float32Array(STAR_COUNT);
        for (let i = 0; i < STAR_COUNT; i++) {
            this.positions[i * 3] = (Math.random() - 0.5) * SPREAD;
            this.positions[i * 3 + 1] = (Math.random() - 0.5) * SPREAD;
            this.positions[i * 3 + 2] = (Math.random() - 0.5) * 100;
            this.speeds[i] = Math.random() * 0.2 + 0.1;
        }
        this.matrix = new THREE.Matrix4();
    }

    onParamsChanged() {
        // Stars are tiny, so use whichever palette color stands out most on this background.
        this.stars.material.color.setHex(this.standoutColor());
    }

    update({ audio, dt }) {
        const data = audio.frequency;
        const velocity = this.params.speed * 0.5 * (1 + audio.volume * 10) * dt;
        const p = this.positions;
        const m = this.matrix;

        for (let i = 0; i < STAR_COUNT; i++) {
            const j = i * 3;
            p[j + 2] += this.speeds[i] * velocity;
            if (p[j + 2] > NEAR_Z) {
                p[j] = (Math.random() - 0.5) * SPREAD;
                p[j + 1] = (Math.random() - 0.5) * SPREAD;
                p[j + 2] = FAR_Z;
            }
            const s = 0.5 + (data[i % 32] / 255) * 2;
            m.makeScale(s, s, s).setPosition(p[j], p[j + 1], p[j + 2]);
            this.stars.setMatrixAt(i, m);
        }
        this.stars.instanceMatrix.needsUpdate = true;
    }
}
