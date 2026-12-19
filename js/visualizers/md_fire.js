import { MilkdropBase } from '../core/MilkdropBase.js';

/** The waveform burns along the bottom edge and the feedback carries it up as flames. */
export default class MilkdropLiquidFire extends MilkdropBase {
    static preset = {
        decay: 0.955,
        // Everything drifts upward and flickers sideways, more wildly on bass.
        warp: `vec2 warp(vec2 src, vec2 p, float rad, float ang) {
            src.y -= 0.013 * uDt * (1.0 + 0.4 * uBass);
            src.x += 0.004 * uDt * sin(p.y * 9.0 + uTime * 3.0 + p.x * 4.0);
            src.x += 0.006 * uDt * (hash(floor(p * 22.0) + floor(uTime * 9.0)) - 0.5);
            return src;
        }`,
        // Heat → color: black, then the three palette colors as it gets hotter.
        comp: `vec3 comp(vec2 uv, vec2 p) {
            float heat = texture2D(uMain, uv).r + 0.6 * texture2D(uBlur, uv).r;
            return ramp(heat * 0.85);
        }`,
    };

    setup() {
        this.ember = this.addWave({ points: 200, width: 12 });
        this.spark = this.addWave({ points: 200, width: 4 });
    }

    frame({ time, bass, vol }) {
        const reach = 0.12 + 0.35 * vol;
        for (let i = 0; i < this.ember.count; i++) {
            const t = i / (this.ember.count - 1);
            const x = (t * 2 - 1) * this.aspect;
            const w = this.waveAt(t);
            this.ember.set(i, x, -0.92 + reach * Math.abs(w));
            this.spark.set(i, x, -0.55 + 0.25 * w + 0.1 * Math.sin(time * 2 + t * 9));
        }
        this.ember.color.setRGB(1, 1, 1);
        this.ember.opacity = 0.55 + 0.25 * Math.min(bass, 1.5);
        this.spark.color.setRGB(1, 1, 1);
        this.spark.opacity = 0.12 * Math.min(bass, 2);
    }
}
