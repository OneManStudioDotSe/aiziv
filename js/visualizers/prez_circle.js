import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';
import { damp } from '../core/math.js';

const LAYERS = 50;

/** Stacked translucent disks: low frequencies drive the big outer ones, highs the small inner ones. */
export default class PrezCircleVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-2d' } };

    init() {
        const geometry = new THREE.CircleGeometry(1, 64);
        this.circles = Array.from({ length: LAYERS }, (_, i) => {
            const circle = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
                transparent: true,
                opacity: 0.08 + (i / LAYERS) * 0.35, // outer faint, inner bold
                side: THREE.DoubleSide,
                depthWrite: false,
            }));
            circle.position.z = -i * 0.01;
            return this.add(circle);
        });
    }

    onParamsChanged() {
        this.circles.forEach((c, i) => this.gradient(i / LAYERS, c.material.color));
    }

    update({ audio, dt }) {
        const data = audio.frequency;
        const k = damp(0.1 * (this.params.speed / 3), dt);
        const spin = 0.001 * this.params.speed * dt;

        this.circles.forEach((circle, i) => {
            const value = data[Math.floor(i * (data.length / LAYERS) * 0.5)] / 255;
            const target = (LAYERS - i) * 0.2 + value * 10;
            const s = THREE.MathUtils.lerp(circle.scale.x, target, k);
            circle.scale.set(s, s, 1);
            circle.rotation.z += (i % 2 === 0 ? 1 : -1) * spin;
        });
    }
}
