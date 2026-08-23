import { WaveJS } from '../core/WaveJS.js';

// wave.js `Circles` (src/animations/Circles.ts) - concentric rings, one per band.
export default class extends WaveJS {
    // amp 2 is a deviation from the original: with wave.js's diameter 0 the rings
    // only ever reach a 126px radius, which reads as a smudge on a large canvas.
    static options = { count: 40, diameter: 0, amp: 2, frequencyBand: 'mids', lineWidth: 2 };

    static descriptor = {
        id: 'wjs_circles', name: 'Circles', group: 'WAVE.JS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    build(b) {
        const { count } = this.options;
        for (let i = 0; i < count; i++) {
            const value = this.at(i, count);
            b.ring(this.cx, this.cy, this.diameter + value, this.lineWidth, this.color(i % 2), 64);
        }
    }
}
