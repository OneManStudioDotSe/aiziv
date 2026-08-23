import { MilkWave } from '../core/MilkWave.js';

// MilkDrop wave mode 5. Geometry lives in core/MilkWave.js.
export default class extends MilkWave {
    static mode = 5;

    static descriptor = {
        id: 'milk_complex', name: 'Complex Explosion', group: 'MILKDROP',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: true, frequencyFocus: 'full' },
    };
}
