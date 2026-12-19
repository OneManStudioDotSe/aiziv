import { MilkdropBase } from '../core/MilkdropBase.js';

/** An X-Y scope: the waveform plotted against a delayed copy of itself, like a vector monitor. */
export default class MilkdropScope extends MilkdropBase {
    static preset = { decay: 0.94 };

    setup() {
        this.trace = this.addWave({ points: 256, width: 3 });
        this.ghost = this.addWave({ points: 256, width: 2 });
    }

    frame({ time, bass, vol, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.03 + 0.012 * Math.min(bass, 2), speed);
        m.rot = 0.01 * speed;
        m.warp = 0.8;

        const size = 0.35 + 0.5 * vol;
        const turn = time * 0.3;
        const cos = Math.cos(turn), sin = Math.sin(turn);
        for (let i = 0; i < this.trace.count; i++) {
            const t = (i / (this.trace.count - 1)) * 0.7;
            const x = this.waveAt(t) * size;
            const y = this.waveAt(t + 0.08) * size; // the delay turns tones into loops
            this.trace.set(i, x * cos - y * sin, x * sin + y * cos);
            this.ghost.set(i, -y * 0.5, x * 0.5);
        }
        this.gradient((time * 0.05) % 1, this.trace.color);
        this.paletteColor(2, this.ghost.color);
        this.ghost.opacity = 0.5;
    }
}
