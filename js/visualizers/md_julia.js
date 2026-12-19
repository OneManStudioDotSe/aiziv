import { MilkdropBase } from '../core/MilkdropBase.js';

const TAU = Math.PI * 2;
const SCALE = 1.25;

/**
 * A Julia fractal grown by feedback: every frame each pixel takes the color found at
 * z² + c, so whatever is drawn folds into the fractal's shape. The music moves c.
 */
export default class MilkdropJulia extends MilkdropBase {
    static preset = {
        decay: 0.982,
        warp: `vec2 warp(vec2 src, vec2 p, float rad, float ang) {
            vec2 z = p * ${SCALE.toFixed(2)};
            z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + vec2(uQ[0], uQ[1]);
            return z / ${SCALE.toFixed(2)};
        }`,
        comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb + 0.5 * texture2D(uBlur, uv).rgb; }`,
    };

    setup() {
        this.seed = this.addWave({ points: 200, width: 5 });
        this.spark = this.addWave({ points: 120, width: 2 });
        this.angle = 0;
    }

    frame({ time, bass, mid, dt, speed }) {
        // c circles a region where the Julia set is connected and lacy.
        this.angle += 0.004 * dt * speed * (0.6 + 0.4 * Math.min(mid, 2));
        const reach = 0.76 + 0.03 * Math.min(bass, 2);
        this.q[0] = reach * Math.cos(this.angle) * 0.55 - 0.42;
        this.q[1] = reach * Math.sin(this.angle) * 0.6;

        for (let i = 0; i < this.seed.count; i++) {
            const t = i / (this.seed.count - 1);
            const r = 0.75 + 0.2 * this.waveAt(t);
            this.seed.set(i, r * Math.cos(t * TAU), r * Math.sin(t * TAU));
        }
        for (let i = 0; i < this.spark.count; i++) {
            const t = i / (this.spark.count - 1);
            this.spark.set(i, (t * 2 - 1) * 1.2, 0.35 * this.waveAt(t));
        }
        this.gradient((time * 0.04) % 1, this.seed.color);
        this.seed.opacity = 0.55;
        this.paletteColor(2, this.spark.color);
        this.spark.opacity = 0.4;
    }
}
