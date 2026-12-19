import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';

const BARS = 23;

/** Full-width horizontal bars that stretch and slide sideways with the spectrum. */
export default class PrezChopVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-2d' } };

    init({ viewport }) {
        const geometry = new THREE.PlaneGeometry(1, 1); // sized through scale, so resize is cheap
        this.bars = Array.from({ length: BARS }, () =>
            this.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))));
        this.onResize(viewport);
    }

    onResize({ worldWidth, worldHeight }) {
        this.width = worldWidth;
        const barHeight = worldHeight / BARS;
        this.bars.forEach((bar, i) => {
            bar.scale.y = barHeight * 0.8;
            bar.position.y = i * barHeight - worldHeight / 2 + barHeight / 2;
        });
    }

    onParamsChanged() {
        this.bars.forEach((bar, i) => bar.material.color.setHex(this.color(i)));
    }

    update({ audio, scaledTime }) {
        const data = audio.frequency;
        const peak = audio.peak || 1;

        this.bars.forEach((bar, i) => {
            const ratio = data[i % data.length] / peak;
            bar.scale.x = this.width * (0.05 + ratio * 1.2);
            const dir = i % 2 === 0 ? 1 : -1;
            bar.position.x = dir * Math.sin(scaledTime * 0.001 + i * 0.5) * ratio * 5;
        });
    }
}
