import { MilkWave } from '../core/MilkWave.js';

// MilkDrop wave mode 1. Geometry lives in core/MilkWave.js.
export default class extends MilkWave {
    static mode = 1;

    static descriptor = {
        id: 'milk_spiral', name: 'Spiral Osc', group: 'MILKDROP',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: true, frequencyFocus: 'full' },
    };
}
