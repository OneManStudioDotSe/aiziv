import { MilkdropBase } from '../core/MilkdropBase.js';

const TAU = Math.PI * 2;

/** Four-way mirror with the colors pulled apart like light through a prism. */
export default class MilkdropPrism extends MilkdropBase {
    static preset = {
        decay: 0.95,
        comp: `vec3 comp(vec2 uv, vec2 p) {
            vec2 m = abs(p);                         // fold into one quadrant
            float split = 0.07 + 0.06 * uBeat;       // how far the channels drift apart
            vec3 a = texture2D(uMain, toUv(m * (1.0 + split))).rgb;
            vec3 b = texture2D(uMain, toUv(m)).rgb;
            vec3 c = texture2D(uMain, toUv(m * (1.0 - split))).rgb;
            float la = luma(a), lb = luma(b), lc = luma(c);
            return 0.85 * (uC0 * la + uC1 * lb + uC2 * lc) + 0.15 * uC1 * luma(texture2D(uBlur, toUv(m)).rgb);
        }`,
    };

    setup() {
        this.arc = this.addWave({ points: 160, width: 3 });
        this.ray = this.addWave({ points: 120, width: 2 });
    }

    frame({ time, bass, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.02 + 0.012 * Math.min(bass, 2), speed);
        m.rot = 0.012 * Math.sin(time * 0.27) * speed;
        m.warp = 1.2;

        for (let i = 0; i < this.arc.count; i++) {
            const t = i / (this.arc.count - 1);
            const r = 0.3 + 0.35 * this.specAt(t) + 0.05 * Math.sin(time + t * 9);
            this.arc.set(i, r * Math.cos(t * TAU * 0.25 + time * 0.2), r * Math.sin(t * TAU * 0.25 + time * 0.2));
        }
        for (let i = 0; i < this.ray.count; i++) {
            const t = i / (this.ray.count - 1);
            this.ray.set(i, 0.1 + t * this.aspect * 0.8, 0.5 * t + 0.2 * this.waveAt(t));
        }
        // Drawn in white: the composite splits it into the three palette colors.
        this.arc.color.setRGB(1, 1, 1);
        this.ray.color.setRGB(1, 1, 1);
        this.ray.opacity = 0.6;
    }
}
