import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';
import { damp } from '../core/math.js';

const MAX_SWELL = 0.45; // extra scale at full volume; keeps the torus inside the frame at any aspect

/** Spinning wireframe torus that swells and glows with volume. */
export default class TorusVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-3d', position: [0, 0, 10] } };

    init() {
        this.mesh = this.add(new THREE.Mesh(
            new THREE.TorusGeometry(3, 1, 16, 100),
            new THREE.MeshStandardMaterial({ wireframe: true, emissiveIntensity: 0.5 }),
        ));
    }

    onParamsChanged() {
        this.mesh.material.color.setHex(this.color(0));
        this.mesh.material.emissive.setHex(this.color(0));
    }

    update({ audio, dt }) {
        const step = this.params.speed * 0.005 * dt;
        this.mesh.rotation.x += step;
        this.mesh.rotation.y += step * 0.5;

        // Ease toward the target size so the swell follows the music without flicker.
        const scale = THREE.MathUtils.lerp(this.mesh.scale.x, 1 + audio.volume * MAX_SWELL, damp(0.25, dt));
        this.mesh.scale.setScalar(scale);
        this.mesh.material.emissiveIntensity = audio.volume * 4;
    }
}
