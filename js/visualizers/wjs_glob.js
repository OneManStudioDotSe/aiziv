import { WaveJS } from '../core/WaveJS.js';

// wave.js `Glob` (src/animations/Glob.ts) - one closed polar polygon, filled.
// `mirroredX: true` is wave.js's option, not its default - it makes the blob
// symmetrical about the vertical axis.
export default class extends WaveJS {
    static options = { count: 100, frequencyBand: 'mids', lineWidth: 3, mirroredX: true };

    static descriptor = {
        id: 'wjs_glob', name: 'Glob', group: 'WAVE.JS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    build(b) {
        const { count } = this.options;
        const degrees = 360 / count;
        const spin = this.rotation(12);

        const points = [];
        for (let i = 0; i < count; i++) {
            const value = this.at(i, count);
            const radians = ((degrees * i + spin) * Math.PI) / 180;
            const d = this.diameter + value;
            points.push({
                x: this.cx + (d / 2) * Math.cos(radians),
                y: this.cy + (d / 2) * Math.sin(radians),
            });
        }

        b.fan(this.cx, this.cy, points, this.color(0), true);
        b.strip(points, this.lineWidth, this.color(1), true);
    }
}
