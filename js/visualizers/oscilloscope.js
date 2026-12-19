import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { BaseVisualizer } from '../core/BaseVisualizer.js';

const POINTS = 256;
const LINE_WIDTH = 4; // CSS px; WebGL ignores linewidth on plain lines, so this uses the fat-line addon

/**
 * Triggered waveform line with a slow 3D ripple and sway. Like a real scope, each
 * frame starts at a rising zero crossing so the wave holds still instead of jittering.
 */
export default class OscilloscopeVisualizer extends BaseVisualizer {
    static descriptor = { camera: { preset: 'front-3d', position: [0, 0, 10] } };

    init({ viewport }) {
        const geometry = new LineGeometry();
        geometry.setPositions(new Float32Array(POINTS * 3)); // allocates once; update() writes in place
        this.material = new LineMaterial({ linewidth: LINE_WIDTH });
        this.line = this.add(new Line2(geometry, this.material));
        this.line.frustumCulled = false; // vertices move every frame

        this.points = new Float32Array(POINTS * 3);
        this.segments = geometry.attributes.instanceStart.data; // [start xyz, end xyz] per segment
        this.onResize(viewport);
    }

    onResize({ width, height }) {
        this.material.resolution.set(width, height);
    }

    onParamsChanged() {
        this.material.color.setHex(this.color(0));
    }

    update({ audio, scaledTime }) {
        const data = audio.waveform;
        const span = data.length / 2; // show half the buffer so any trigger point has a full span after it
        const start = risingZeroCrossing(data, span);
        const p = this.points;

        for (let i = 0; i < POINTS; i++) {
            const ratio = i / POINTS;
            const sample = data[start + Math.floor(ratio * span)] / 128 - 1;
            p[i * 3] = (ratio - 0.5) * 15;
            p[i * 3 + 1] = sample * 5;
            p[i * 3 + 2] = Math.sin(scaledTime * 0.004 + ratio * 10) * 2;
        }

        // Line2 draws N-1 segments, each storing its start and end point.
        const seg = this.segments.array;
        for (let i = 0; i < POINTS - 1; i++) {
            const a = i * 3;
            const s = i * 6;
            seg[s] = p[a];         seg[s + 1] = p[a + 1]; seg[s + 2] = p[a + 2];
            seg[s + 3] = p[a + 3]; seg[s + 4] = p[a + 4]; seg[s + 5] = p[a + 5];
        }
        this.segments.needsUpdate = true;
        this.line.rotation.y = Math.sin(scaledTime * 0.002) * 0.5;
    }
}

/**
 * First index below `limit` where the signal rises through the center line after
 * dipping below half of its negative peak. The adaptive arm level means small
 * wiggles from noise or harmonics can't fire the trigger, so the same point of
 * each cycle lands at the left edge every frame. 0 if none, e.g. silence.
 */
function risingZeroCrossing(data, limit) {
    let min = 255;
    for (let i = 0; i < data.length; i++) if (data[i] < min) min = data[i];
    const armLevel = 128 - Math.max(4, (128 - min) * 0.5);

    let armed = false;
    for (let i = 0; i < limit; i++) {
        if (data[i] < armLevel) armed = true;
        else if (armed && data[i] >= 128) return i;
    }
    return 0;
}
