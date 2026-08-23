import { WaveJS } from '../core/WaveJS.js';

// wave.js `Lines` (src/animations/Lines.ts) - discrete vertical strokes off the bottom edge.
export default class extends WaveJS {
    static options = { count: 64, frequencyBand: 'mids', lineWidth: 3 };

    static descriptor = {
        id: 'wjs_lines', name: 'Lines', group: 'WAVE.JS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    build(b) {
        const { count } = this.options;
        for (let i = 1; i <= count; i++) {
            const x = (this.w / count) * i;
            const value = this.at(i, count);
            b.segment(x, this.h, x, this.h - value, this.lineWidth, this.color(0));
        }
    }
}
