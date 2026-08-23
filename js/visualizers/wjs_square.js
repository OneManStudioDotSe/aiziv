import { WaveJS } from '../core/WaveJS.js';

// wave.js `Square` (src/animations/Square.ts) - four sides of a square, strokes
// extending outward. Each side walks the band array at a different stride.
export default class extends WaveJS {
    static options = { count: 40, frequencyBand: 'mids', lineWidth: 3 };

    static descriptor = {
        id: 'wjs_square', name: 'Square', group: 'WAVE.JS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    build(b) {
        const { count } = this.options;
        const side = count / 4;
        const d = this.diameter;
        const step = d / side;
        const left = this.cx - d / 2;
        const top = this.cy - d / 2;

        for (let i = 0; i < side; i++) {
            // top edge, growing up
            let v = this.at(i, count);
            let x = left + step * i;
            b.segment(x, top, x, top - v, this.lineWidth, this.color(0));

            // right edge, growing right
            v = this.at(i * 2, count);
            let y = top + step * i;
            b.segment(this.cx + d / 2, y, this.cx + d / 2 + v, y, this.lineWidth, this.color(0));

            // bottom edge, growing down
            v = this.at(i * 3, count);
            x = left + step * i;
            b.segment(x, this.cy + d / 2, x, this.cy + d / 2 + v, this.lineWidth, this.color(0));

            // left edge, growing left
            v = this.at(i * 4, count);
            y = top + step * i;
            b.segment(left, y, left - v, y, this.lineWidth, this.color(0));
        }
    }
}
