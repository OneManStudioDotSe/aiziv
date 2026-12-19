import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';

const POINTS = 256;

/** Waveform line with a slow 3D ripple and sway. */
export default class OscilloscopeVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-3d', position: [0, 0, 10] } };

    init() {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3));
        this.line = this.add(new THREE.Line(geometry, new THREE.LineBasicMaterial()));
        this.line.frustumCulled = false; // vertices move every frame
    }

    onParamsChanged() {
        this.line.material.color.setHex(this.color(0));
    }

    update({ audio, scaledTime }) {
        const data = audio.waveform;
        const attr = this.line.geometry.attributes.position;
        const pos = attr.array;

        for (let i = 0; i < POINTS; i++) {
            const ratio = i / POINTS;
            const sample = data[Math.floor(ratio * data.length)] / 128 - 1;
            pos[i * 3] = (ratio - 0.5) * 15;
            pos[i * 3 + 1] = sample * 5;
            pos[i * 3 + 2] = Math.sin(scaledTime * 0.004 + ratio * 10) * 2;
        }
        attr.needsUpdate = true;
        this.line.rotation.y = Math.sin(scaledTime * 0.002) * 0.5;
    }
}
