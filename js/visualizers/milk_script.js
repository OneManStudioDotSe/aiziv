import { MilkWave } from '../core/MilkWave.js';

// MilkDrop wave mode 4. Geometry lives in core/MilkWave.js.
export default class extends MilkWave {
    static mode = 4;

    static descriptor = {
        id: 'milk_script', name: 'Script', group: 'MILKDROP',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: true, frequencyFocus: 'full' },
    };
}
