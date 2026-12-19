import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';

const ARCS = 15;

/** Concentric arcs of random length spinning in alternating directions. */
export default class PrezSpinVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-2d' } };

    init() {
        this.arcs = Array.from({ length: ARCS }, (_, i) => {
            const inner = 1 + i * 0.6;
            const arcLength = Math.PI * 2 * (0.1 + Math.random() * 0.5);
            const arc = new THREE.Mesh(
                new THREE.RingGeometry(inner, inner + 0.3, 64, 1, 0, arcLength),
                new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
            );
            arc.rotation.z = Math.random() * Math.PI * 2;
            return this.add(arc);
        });
    }

    onParamsChanged() {
        this.arcs.forEach((arc, i) => arc.material.color.setHex(this.color(i)));
    }

    update({ audio, dt }) {
        const data = audio.frequency;
        const peak = audio.peak || 1;
        const step = this.params.speed * 0.005 * dt;

        this.arcs.forEach((arc, i) => {
            const ratio = data[i % data.length] / peak;
            arc.rotation.z += (i % 2 === 0 ? 1 : -1) * step * (1 + ratio * 2);
            const s = 1 + ratio * 0.2;
            arc.scale.set(s, s, 1);
        });
    }
}
