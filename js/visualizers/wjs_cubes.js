import { WaveJS } from '../core/WaveJS.js';

// wave.js `Cubes` (src/animations/Cubes.ts) - stacked bricks per band, bottom edge.
export default class extends WaveJS {
    static options = { count: 20, gap: 5, frequencyBand: 'mids' };

    static descriptor = {
        id: 'wjs_cubes', name: 'Cubes', group: 'WAVE.JS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    build(b) {
        const { count, gap } = this.options;
        const cubeWidth = Math.floor((this.w - gap * count) / count);
        const cubeHeight = this.options.cubeHeight ?? cubeWidth;

        for (let i = 0; i < count; i++) {
            const value = this.at(i, count);
            const x = (gap + cubeWidth) * i;
            const cubeCount = Math.ceil(value / cubeWidth);

            for (let j = 0; j < cubeCount; j++) {
                // wave.js puts row j=0 at y=height, i.e. one cube below the viewport;
                // the extra -cubeHeight pulls the stack back inside the frame.
                const y = this.h - cubeHeight - j * (cubeHeight + gap);
                b.rect(x, y, cubeWidth, cubeHeight, this.color(j % 2));
            }
        }
    }
}
