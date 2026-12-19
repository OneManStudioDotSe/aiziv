import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';

/** Icosphere whose vertices are pushed out by the spectrum. */
export default class SphereVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'close-up-3d' } };

    init() {
        const geometry = new THREE.IcosahedronGeometry(2, 4);
        const material = new THREE.MeshStandardMaterial({ wireframe: true, emissiveIntensity: 0.5 });
        this.mesh = this.add(new THREE.Mesh(geometry, material));
        this.basePositions = geometry.attributes.position.array.slice();
    }

    onParamsChanged() {
        const c = this.color(0);
        this.mesh.material.color.setHex(c);
        this.mesh.material.emissive.setHex(c);
    }

    update({ audio, dt }) {
        const step = this.params.speed * 0.002 * dt;
        this.mesh.rotation.y += step;
        this.mesh.rotation.x += step * 0.5;

        const data = audio.frequency;
        const half = data.length / 2;
        const attr = this.mesh.geometry.attributes.position;
        const pos = attr.array;
        const base = this.basePositions;
        for (let i = 0; i < attr.count; i++) {
            const mag = 1 + (data[i % half] / 255) * 1.5;
            const j = i * 3;
            pos[j] = base[j] * mag;
            pos[j + 1] = base[j + 1] * mag;
            pos[j + 2] = base[j + 2] * mag;
        }
        attr.needsUpdate = true;

        this.mesh.material.emissiveIntensity = audio.volume * 2;
        this.mesh.scale.setScalar(1 + audio.volume * 0.2);
    }
}
