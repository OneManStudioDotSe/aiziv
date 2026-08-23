import { WaveJS } from '../core/WaveJS.js';

// wave.js `Arcs` (src/animations/Arcs.ts) - a row of arcs whose sweep and radius
// track amplitude, with a pulsing disc at the centre.
export default class extends WaveJS {
    static options = { count: 30, frequencyBand: 'mids', lineWidth: 3 };

    static descriptor = {
        id: 'wjs_arcs', name: 'Arcs', group: 'WAVE.JS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    build(b) {
        const { count } = this.options;
        const d = this.diameter;
        const spacing = (this.w - d) / count;

        // wave.js writes the sweep as 45 / ((255 / v) / 2), which reduces to 90 * (v / 255)
        const sweep = (i) => 90 * this.norm(i, count);

        for (let i = 0; i <= count / 2; i++) {
            const value = this.at(i, count);
            const centerPoint = spacing * i;
            const s = sweep(i);
            b.arc(centerPoint + value, this.cy, value * 2, 180 - s, 180 + s, this.lineWidth, this.color(0));
        }

        b.disc(this.cx, this.cy, d * this.norm(Math.floor(count / 2), count), this.color(1));

        for (let i = count / 2; i <= count; i++) {
            const value = this.at(i, count);
            const centerPoint = spacing * i + d;
            const s = sweep(i);
            b.arc(centerPoint - value, this.cy, value * 2, 360 - s, 360 + s, this.lineWidth, this.color(0));
        }
    }
}
