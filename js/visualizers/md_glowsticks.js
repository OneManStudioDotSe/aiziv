import { MilkdropBase } from '../core/MilkdropBase.js';

const STICKS = 5;

/** Neon sticks swung through 3D space, leaving long glowing trails. */
export default class MilkdropGlowsticks extends MilkdropBase {
    static preset = {
        decay: 0.965,
        comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb + 0.9 * texture2D(uBlur, uv).rgb; }`,
    };

    setup() {
        this.sticks = Array.from({ length: STICKS }, () => this.addWave({ points: 64, width: 5 }));
    }

    frame({ time, bass, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.008, speed);
        m.rot = 0.004 * speed;
        m.warp = 0.5;

        const turn = time * 0.35;
        const cos = Math.cos(turn), sin = Math.sin(turn);
        const swing = 0.75 + 0.2 * Math.min(bass, 2);
        this.sticks.forEach((stick, k) => {
            for (let i = 0; i < stick.count; i++) {
                const t = i / (stick.count - 1);
                // A point travelling along a 3D Lissajous curve; t stretches it into a stick.
                const phase = time * 1.3 + t * 1.3 + k * 2.1;
                const x = Math.sin(phase * (1.0 + k * 0.17) + k);
                const y = Math.sin(phase * 1.31 + k * 1.7) + 0.08 * this.waveAt(t);
                const z = Math.cos(phase * 0.83 + k * 0.5);
                const rx = x * cos + z * sin;
                const rz = z * cos - x * sin;
                const depth = swing / (2.2 + rz);
                stick.set(i, rx * depth * 1.4, y * depth);
            }
            this.paletteColor(k, stick.color);
        });
    }
}
