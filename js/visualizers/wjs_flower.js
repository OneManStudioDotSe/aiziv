import { WaveJS } from '../core/WaveJS.js';

// wave.js `Flower` (src/animations/Flower.ts) - petal quads between an inner ring
// and an audio-driven outer radius.
export default class extends WaveJS {
    static options = { count: 20, frequencyBand: 'mids', lineWidth: 3, rotate: 0 };

    static descriptor = {
        id: 'wjs_flower', name: 'Flower', group: 'WAVE.JS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    build(b) {
        const { count } = this.options;
        const degrees = 360 / count;
        const spin = this.rotation(20);
        const inner = this.diameter;

        for (let i = 0; i < count; i++) {
            const value = this.at(i, count);
            const r1 = ((degrees * i + spin) * Math.PI) / 180;
            const r2 = ((degrees * (i + 1) + spin) * Math.PI) / 180;
            const outer = inner + value;

            const p1x = (inner / 2) * Math.cos(r1) + this.cx;
            const p1y = (inner / 2) * Math.sin(r1) + this.cy;
            const p2x = (inner / 2) * Math.cos(r2) + this.cx;
            const p2y = (inner / 2) * Math.sin(r2) + this.cy;
            const p3x = (outer / 2) * Math.cos(r1) + this.cx;
            const p3y = (outer / 2) * Math.sin(r1) + this.cy;
            const p4x = (outer / 2) * Math.cos(r2) + this.cx;
            const p4y = (outer / 2) * Math.sin(r2) + this.cy;

            b.quad(p1x, p1y, p3x, p3y, p4x, p4y, p2x, p2y, this.color(0));
            b.strip([
                { x: p1x, y: p1y }, { x: p3x, y: p3y },
                { x: p4x, y: p4y }, { x: p2x, y: p2y },
            ], this.lineWidth, this.color(1), true);
        }
    }
}
