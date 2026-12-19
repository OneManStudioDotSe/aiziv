import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';

/** Wireframe surface with radial waves; distance from center picks the frequency band. */
export default class LiquidVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-3d' } };

    init() {
        const geometry = new THREE.PlaneGeometry(20, 20, 64, 64);
        this.mesh = this.add(new THREE.Mesh(geometry, new THREE.MeshPhongMaterial({
            wireframe: true,
            side: THREE.DoubleSide,
            shininess: 100,
        })));
        this.mesh.rotation.x = -Math.PI / 2.5;
        this.mesh.frustumCulled = false;

        // Distance and frequency bin per vertex never change, so compute them once.
        const pos = geometry.attributes.position.array;
        const count = geometry.attributes.position.count;
        this.distances = new Float32Array(count);
        this.bins = new Uint16Array(count);
        for (let i = 0; i < count; i++) {
            const d = Math.hypot(pos[i * 3], pos[i * 3 + 1]);
            this.distances[i] = d;
            this.bins[i] = Math.floor((d / 15) * 128) % 128;
        }
        this.baseHsl = { h: 0, s: 0, l: 0 };
    }

    onParamsChanged() {
        new THREE.Color(this.color(0)).getHSL(this.baseHsl);
    }

    update({ audio, scaledTime }) {
        const data = audio.frequency;
        const attr = this.mesh.geometry.attributes.position;
        const pos = attr.array;
        const phase = scaledTime * 0.002;

        for (let i = 0; i < this.distances.length; i++) {
            const wave = Math.sin(this.distances[i] * 0.5 - phase) * 1.5;
            pos[i * 3 + 2] = wave * (1 + (data[this.bins[i]] / 255) * 3);
        }
        attr.needsUpdate = true;

        const { h, s, l } = this.baseHsl;
        this.mesh.material.color.setHSL(h + audio.volume * 0.1, s, l);
    }
}
