import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';
import { damp } from '../core/math.js';

const BANDS = 40;

/** Translucent 45° bands that widen with the spectrum and drift diagonally. */
export default class PrezDiagonalVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-2d' } };

    init() {
        const geometry = new THREE.PlaneGeometry(80, 1);
        this.bands = Array.from({ length: BANDS }, (_, i) => {
            const band = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
                transparent: true,
                opacity: 0.25,
                side: THREE.DoubleSide,
                depthWrite: false,
            }));
            band.rotation.z = Math.PI / 4;
            band.position.set((i - BANDS / 2) * 1.2, (i - BANDS / 2) * -0.5, -i * 0.01);
            return this.add(band);
        });
    }

    onParamsChanged() {
        this.bands.forEach((band, i) => band.material.color.setHex(this.color(i)));
    }

    update({ audio, dt, scaledTime }) {
        const data = audio.frequency;
        const k = damp(0.15, dt);

        this.bands.forEach((band, i) => {
            const value = data[Math.floor(i * (data.length / BANDS) * 0.5)] / 255;
            band.scale.y = THREE.MathUtils.lerp(band.scale.y, 1 + value * 30, k);
            band.position.x += Math.sin(scaledTime * 0.001 + i * 0.7) * 0.05 * dt;
            band.position.y += Math.cos(scaledTime * 0.0005 + i * 0.3) * 0.02 * dt;
        });
    }
}
