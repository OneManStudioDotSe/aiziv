import { WaveJS } from '../core/WaveJS.js';

// wave.js `Turntable` (src/animations/Turntable.ts) - Cubes bent around a circle.
export default class extends WaveJS {
    static options = { count: 20, cubeHeight: 20, gap: 5, frequencyBand: 'mids', rotate: 0 };

    static descriptor = {
        id: 'wjs_turntable', name: 'Turntable', group: 'WAVE.JS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    build(b) {
        const { count, cubeHeight, gap } = this.options;
        const degrees = 360 / count;
        const spin = this.rotation(10);
        const base = this.diameter;

        for (let i = 0; i < count; i++) {
            const value = this.at(i, count);
            const rings = value / cubeHeight;

            for (let j = 0; j < rings; j++) {
                const d1 = base + cubeHeight * j + gap;
                const d2 = base + cubeHeight * (j + 1);
                const r1 = ((degrees * i + spin + gap / 4) * Math.PI) / 180;
                const r2 = ((degrees * (i + 1) + spin) * Math.PI) / 180;

                b.quad(
                    (d1 / 2) * Math.cos(r1) + this.cx, (d1 / 2) * Math.sin(r1) + this.cy,
                    (d2 / 2) * Math.cos(r1) + this.cx, (d2 / 2) * Math.sin(r1) + this.cy,
                    (d2 / 2) * Math.cos(r2) + this.cx, (d2 / 2) * Math.sin(r2) + this.cy,
                    (d1 / 2) * Math.cos(r2) + this.cx, (d1 / 2) * Math.sin(r2) + this.cy,
                    this.color(j % 2)
                );
            }
        }
    }
}
