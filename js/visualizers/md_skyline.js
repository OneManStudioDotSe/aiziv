import { MilkdropBase } from '../core/MilkdropBase.js';

const BARS = 48;

/** The spectrum drawn as a city skyline whose past recedes into the distance behind it. */
export default class MilkdropSkyline extends MilkdropBase {
    static preset = {
        decay: 0.985,
        comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb + 0.5 * texture2D(uBlur, uv).rgb; }`,
    };

    setup() {
        this.roofs = this.addWave({ points: BARS * 2, width: 3 });
        this.mirror = this.addWave({ points: BARS * 2, width: 2 });
        this.heights = new Float32Array(BARS);
    }

    frame({ time, bass, dt, speed }) {
        const m = this.motion;
        m.dy = 0.003 * speed;           // history climbs, so old skylines stack up behind
        m.zoom = Math.pow(0.994, speed); // and shrinks into the distance

        const span = this.aspect * 2.1;
        for (let b = 0; b < BARS; b++) {
            const target = this.specAt(b / BARS) * (0.9 + 0.2 * Math.min(bass, 2));
            this.heights[b] += (target - this.heights[b]) * Math.min(1, 0.35 * dt);
            const x0 = (b / BARS - 0.5) * span;
            const x1 = ((b + 1) / BARS - 0.5) * span;
            const y = -0.55 + this.heights[b];
            // Two points per bar make flat roofs with vertical walls.
            this.roofs.set(b * 2, x0, y);
            this.roofs.set(b * 2 + 1, x1, y);
            this.mirror.set(b * 2, x0, -0.62 - this.heights[b] * 0.35);
            this.mirror.set(b * 2 + 1, x1, -0.62 - this.heights[b] * 0.35);
        }
        this.gradient((time * 0.03) % 1, this.roofs.color);
        this.paletteColor(1, this.mirror.color);
        this.mirror.opacity = 0.45;
    }
}
