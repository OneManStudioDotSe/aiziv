import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';
import { damp } from '../core/math.js';

const RADIUS = 2.4;
const ROWS = 4;
const COLS = 12;

/** Honeycomb of hexagons that grow and brighten with their frequency bin. */
export default class PrezHexGridVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-2d' } };

    init() {
        const geometry = new THREE.CircleGeometry(RADIUS, 6);
        geometry.rotateZ(Math.PI / 2);
        const spacingX = RADIUS * 1.5;
        const spacingY = RADIUS * Math.sqrt(3);

        this.hexagons = [];
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const hex = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
                    transparent: true,
                    opacity: 0.4,
                    side: THREE.DoubleSide,
                }));
                hex.position.set(
                    c * spacingX - (COLS * spacingX) / 2 + spacingX / 2,
                    r * spacingY - (ROWS * spacingY) / 2 + (c % 2 === 0 ? 0 : spacingY / 2),
                    -r * 0.01,
                );
                this.hexagons.push(this.add(hex));
            }
        }
    }

    onParamsChanged() {
        this.hexagons.forEach((hex) => hex.material.color.setHex(this.color(0)));
    }

    update({ audio, dt }) {
        const data = audio.frequency;
        const k = damp(0.1, dt);

        this.hexagons.forEach((hex, i) => {
            const ratio = data[i % data.length] / 255;
            hex.scale.setScalar(THREE.MathUtils.lerp(hex.scale.x, 0.1 + ratio * 1.5, k));
            hex.material.opacity = 0.2 + ratio * 0.6;
        });
    }
}
