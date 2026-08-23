import { MilkWave } from '../core/MilkWave.js';

// MilkDrop wave mode 0. Geometry lives in core/MilkWave.js.
export default class extends MilkWave {
    static mode = 0;

    static descriptor = {
        id: 'milk_circle', name: 'Circular Wave', group: 'MILKDROP',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: true, frequencyFocus: 'full' },
    };
}
