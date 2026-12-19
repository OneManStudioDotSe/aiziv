import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';
import { damp } from '../core/math.js';

const BAR_COUNT = 64;
const RADIUS = 4;

/** Ring of spectrum bars that grow and glow with their frequency band. */
export default class BarsVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'elevated-3d' } };

    init() {
        this.group = this.add(new THREE.Group());
        const geometry = new THREE.BoxGeometry(0.2, 1, 0.2);

        this.bars = Array.from({ length: BAR_COUNT }, (_, i) => {
            const bar = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.2 }));
            const angle = (i / BAR_COUNT) * Math.PI * 2;
            bar.position.set(Math.cos(angle) * RADIUS, 0, Math.sin(angle) * RADIUS);
            bar.rotation.y = -angle;
            this.group.add(bar);
            return bar;
        });
    }

    onParamsChanged() {
        this.bars.forEach((bar, i) => {
            const c = this.color(i);
            bar.material.color.setHex(c);
            bar.material.emissive.setHex(c);
        });
    }

    update({ audio, dt }) {
        this.group.rotation.y += 0.002 * this.params.speed * dt;

        const data = audio.frequency;
        const k = damp(this.params.speed * 0.05, dt);
        for (let i = 0; i < BAR_COUNT; i++) {
            const ratio = data[Math.floor((i * (data.length / 4)) / BAR_COUNT)] / 255;
            const bar = this.bars[i];
            bar.scale.y = THREE.MathUtils.lerp(bar.scale.y, Math.max(0.1, ratio * 12), k);
            bar.position.y = bar.scale.y / 2;
            bar.material.emissiveIntensity = ratio * 2;
        }
    }
}
