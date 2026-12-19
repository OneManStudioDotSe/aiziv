import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';
import { mixHue } from '../core/color.js';
import { damp } from '../core/math.js';

const GRID = 10;
const SPACING = 1.2;

/** Grid of cubes that rise and change color with the spectrum. One instanced draw call. */
export default class VoxelVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'isometric-3d' } };

    init() {
        const count = GRID * GRID;
        this.voxels = this.add(new THREE.InstancedMesh(
            new THREE.BoxGeometry(0.8, 0.8, 0.8),
            new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.15, roughness: 0.2 }),
            count,
        ));
        this.voxels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.voxels.frustumCulled = false;

        this.cells = [];
        for (let x = -GRID / 2; x < GRID / 2; x++) {
            for (let z = -GRID / 2; z < GRID / 2; z++) {
                this.cells.push({ x: x * SPACING, z: z * SPACING, height: 1 });
            }
        }
        this.low = new THREE.Color();
        this.high = new THREE.Color();
        this.tmpColor = new THREE.Color();
        this.matrix = new THREE.Matrix4();
        this.cells.forEach((_, i) => this.voxels.setColorAt(i, this.tmpColor.setHex(0xffffff)));
    }

    onParamsChanged() {
        const [from, to] = this.blendRange();
        this.low.setHex(from);
        this.high.setHex(to);
    }

    update({ audio, dt }) {
        const data = audio.frequency;
        const k = damp(this.params.speed * 0.05, dt);

        this.cells.forEach((cell, i) => {
            const ratio = data[i % 128] / 255;
            cell.height = THREE.MathUtils.lerp(cell.height, 0.1 + ratio * 8, k);
            this.matrix.makeScale(1, cell.height, 1).setPosition(cell.x, cell.height / 2, cell.z);
            this.voxels.setMatrixAt(i, this.matrix);
            this.voxels.setColorAt(i, mixHue(this.low, this.high, ratio, this.tmpColor));
        });
        this.voxels.instanceMatrix.needsUpdate = true;
        this.voxels.instanceColor.needsUpdate = true;

        this.root.rotation.y += 0.001 * this.params.speed * dt;
    }
}
