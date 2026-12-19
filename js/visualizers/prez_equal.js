import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';

const BARS = 23;

/** Equalizer columns that grow from the center line, shifting color with amplitude. */
export default class PrezEqualVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-2d' } };

    init({ viewport }) {
        const geometry = new THREE.PlaneGeometry(1, 1);
        this.bars = Array.from({ length: BARS }, () =>
            this.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.9,
            }))));
        this.low = new THREE.Color();
        this.high = new THREE.Color();
        this.onResize(viewport);
    }

    onResize({ worldWidth, worldHeight }) {
        this.height = worldHeight;
        const barWidth = worldWidth / BARS;
        this.bars.forEach((bar, i) => {
            bar.scale.x = barWidth * 0.8;
            bar.position.x = i * barWidth - worldWidth / 2 + barWidth / 2;
        });
    }

    onParamsChanged() {
        this.low.setHex(this.palette[0]);
        this.high.setHex(this.palette[this.palette.length - 1]);
    }

    update({ audio }) {
        const data = audio.frequency;
        const peak = audio.peak || 1;

        this.bars.forEach((bar, i) => {
            const ratio = data[i % data.length] / peak;
            bar.scale.y = Math.max(0.05, ratio * this.height);
            bar.material.color.copy(this.low).lerp(this.high, ratio);
        });
    }
}
