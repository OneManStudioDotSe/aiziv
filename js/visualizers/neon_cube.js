import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';

/** Glowing wireframe cube inside a counter-rotating outer cube. */
export default class NeonCubeVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'diagonal-3d' } };

    init() {
        this.group = this.add(new THREE.Group());

        this.cube = new THREE.Mesh(
            new THREE.BoxGeometry(2, 2, 2),
            new THREE.MeshStandardMaterial({ wireframe: true, emissiveIntensity: 1 }),
        );
        this.outerCube = new THREE.Mesh(
            new THREE.BoxGeometry(4, 4, 4),
            new THREE.MeshStandardMaterial({ wireframe: true, transparent: true, opacity: 0.3 }),
        );
        this.group.add(this.cube, this.outerCube);
    }

    onParamsChanged() {
        this.cube.material.color.setHex(this.color(1));
        this.cube.material.emissive.setHex(this.color(1));
        this.outerCube.material.color.setHex(this.color(0));
    }

    update({ audio, dt }) {
        const step = this.params.speed * 0.005 * dt;
        this.group.rotation.y += step;
        this.group.rotation.z += step * 0.5;

        this.cube.scale.setScalar(1 + audio.volume * 1.5);
        this.cube.material.emissiveIntensity = audio.volume * 5;

        this.outerCube.rotation.y -= step * 2;
        this.outerCube.scale.setScalar(1 + (audio.frequency[10] / 255) * 0.5);
    }
}
