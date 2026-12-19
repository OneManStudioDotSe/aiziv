import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';
import { damp } from '../core/math.js';

const SHAPES = 6;

/** Nested wireframe icosahedrons, counter-rotating and pulsing with low frequencies. */
export default class PrezIcosaVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-2d' } };

    init() {
        const geometry = new THREE.IcosahedronGeometry(1, 0);
        this.shapes = Array.from({ length: SHAPES }, (_, i) => {
            const shape = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
                wireframe: true,
                transparent: true,
                opacity: 0.3,
                side: THREE.DoubleSide,
                depthWrite: false,
            }));
            shape.position.z = -i * 0.1;
            return this.add(shape);
        });
    }

    onParamsChanged() {
        this.shapes.forEach((shape, i) => shape.material.color.setHex(this.color(i)));
    }

    update({ audio, dt }) {
        const data = audio.frequency;
        const step = this.params.speed * 0.001 * dt;
        const k = damp(0.1, dt);

        this.shapes.forEach((shape, i) => {
            const target = (i + 1) * 2 + (data[i * 10] / 255) * 5;
            shape.scale.setScalar(THREE.MathUtils.lerp(shape.scale.x, target, k));
            shape.rotation.y += (i % 2 === 0 ? 1 : -1) * step * (i + 1);
            shape.rotation.x += step * 0.5;
        });
    }
}
