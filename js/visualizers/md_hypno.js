import { MilkdropBase } from '../core/MilkdropBase.js';

const SQUARES = 4;

/** Nested squares counter-rotate while the image spirals inward: a hypnotist's wheel. */
export default class MilkdropHypno extends MilkdropBase {
    static preset = {
        decay: 0.972,
        comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb + 0.4 * texture2D(uBlur, uv).rgb; }`,
    };

    setup() {
        this.squares = Array.from({ length: SQUARES }, () => this.addWave({ points: 5, width: 4 }));
    }

    frame({ time, bass, beat, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(0.975, speed);   // inward
        m.rot = 0.02 * speed;

        this.squares.forEach((square, k) => {
            const size = (0.95 - k * 0.2) * (1 + 0.12 * Math.min(bass, 2) + 0.1 * beat);
            const turn = time * (0.5 + k * 0.2) * (k % 2 ? -1 : 1);
            for (let i = 0; i < 5; i++) {
                const a = turn + (i * Math.PI) / 2 + Math.PI / 4;
                square.set(i, size * Math.cos(a), size * Math.sin(a));
            }
            this.paletteColor(k, square.color);
        });
    }
}
