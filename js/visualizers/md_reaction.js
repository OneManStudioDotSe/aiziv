import { MilkdropBase } from '../core/MilkdropBase.js';

const TAU = Math.PI * 2;

/** Living coral and zebra patterns that grow by themselves and are stirred by the music. */
export default class MilkdropReaction extends MilkdropBase {
    static preset = {
        decay: 1,
        // Sharpen against the blurred copy (spots grow) while pulling wide areas back to
        // mid-grey (big regions break up). Together that makes self-organizing patterns.
        bake: `vec3 bake(vec3 col, vec2 uv, vec2 p) {
            float v = col.r;
            float soft = texture2D(uBlur, uv).r;
            v += (v - soft) * (0.5 + 0.2 * uBeat) - (soft - 0.5) * 0.09;
            v += (hash(uv * 731.0 + uTime) - 0.5) * 0.02;
            return vec3(clamp(v, 0.0, 1.0));
        }`,
        comp: `vec3 comp(vec2 uv, vec2 p) {
            float v = texture2D(uMain, uv).r;
            float edge = abs(v - texture2D(uBlur, uv).r);
            return uC0 * smoothstep(0.42, 0.58, v) + uC1 * edge * 2.5 * (0.6 + 0.4 * uBeat);
        }`,
    };

    setup() {
        this.seed = this.addWave({ points: 128, width: 5, additive: false });
    }

    frame({ time, bass, beat, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.003 + 0.004 * Math.min(bass, 2), speed);
        m.rot = 0.003 * Math.sin(time * 0.2) * speed;
        m.warp = 0.8;

        // A ring that flashes on beats, re-seeding the pattern from the center.
        const r = 0.25 + 0.5 * (1 - beat);
        for (let i = 0; i < this.seed.count; i++) {
            const t = i / (this.seed.count - 1);
            const rr = r + 0.08 * this.waveAt(t);
            this.seed.set(i, rr * Math.cos(t * TAU), rr * Math.sin(t * TAU));
        }
        this.seed.color.setRGB(1, 1, 1);
        this.seed.opacity = beat > 0.3 ? beat : 0;
    }
}
