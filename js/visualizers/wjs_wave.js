import { WaveJS } from '../core/WaveJS.js';

// wave.js `Wave` (src/animations/Wave.ts) - filled waveform polygon along the bottom edge.
export default class extends WaveJS {
    static options = { count: 64, frequencyBand: 'mids', lineWidth: 3 };

    static descriptor = {
        id: 'wjs_wave', name: 'Wave', group: 'WAVE.JS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    build(b) {
        const { count } = this.options;
        const step = Math.floor(this.w / count);

        const points = [];
        for (let i = 0; i <= count; i++) {
            points.push({ x: step * i, y: this.h - this.at(i, count) });
        }
        // wave.js closes the path down to the corners; the band fill does the same
        // without needing the two baseline vertices.
        points.push({ x: this.w, y: points[points.length - 1].y });

        b.bandY(points, this.h, this.color(0));
        b.strip(points, this.lineWidth, this.color(1));
    }
}
