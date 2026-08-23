import { MilkWave } from '../core/MilkWave.js';

// MilkDrop wave mode 3. Geometry lives in core/MilkWave.js.
export default class extends MilkWave {
    static mode = 3;

    static descriptor = {
        id: 'milk_spiro_pulse', name: 'Spiro Pulse', group: 'MILKDROP',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: true, frequencyFocus: 'high' },
    };
}
