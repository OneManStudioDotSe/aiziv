import { WaveJS } from '../core/WaveJS.js';

// wave.js `Shine` (src/animations/Shine.ts) - radial spokes off a ring.
// `offset: true` is wave.js's option, not its default - it pulls the inner end of
// each spoke inward as well, which reads better than a fixed inner ring.
export default class extends WaveJS {
    static options = { count: 30, frequencyBand: 'mids', lineWidth: 4, offset: true };

    static descriptor = {
        id: 'wjs_shine', name: 'Shine', group: 'WAVE.JS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    build(b) {
        const { count, offset } = this.options;
        const degrees = 360 / count;
        const spin = this.rotation(15);
        const base = this.diameter;

        for (let i = 0; i < count; i++) {
            const value = this.at(i, count);
            const radians = ((degrees * i + spin) * Math.PI) / 180;
            const inner = offset ? base - value / 2 : base;
            const outer = base + value;

            b.segment(
                (inner / 2) * Math.cos(radians) + this.cx,
                (inner / 2) * Math.sin(radians) + this.cy,
                (outer / 2) * Math.cos(radians) + this.cx,
                (outer / 2) * Math.sin(radians) + this.cy,
                this.lineWidth, this.color(0)
            );
        }
    }
}
