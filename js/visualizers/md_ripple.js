import { MilkdropBase } from '../core/MilkdropBase.js';

const RINGS = 8;
const TAU = Math.PI * 2;

/** Raindrops on a pond: each beat drops a ring that spreads while the surface ripples. */
export default class MilkdropRipple extends MilkdropBase {
    static preset = {
        decay: 0.955,
        warp: `vec2 warp(vec2 src, vec2 p, float rad, float ang) {
            vec2 outward = p / max(rad, 0.001);
            return src + outward * 0.0045 * uDt * sin(rad * 16.0 - uTime * 4.0) * (0.6 + 0.6 * uBass);
        }`,
        comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb + 0.6 * texture2D(uBlur, uv).rgb; }`,
    };

    setup() {
        this.rings = Array.from({ length: RINGS }, () => ({ wave: this.addWave({ points: 96, width: 3 }), x: 0, y: 0, age: 1 }));
        this.next = 0;
        this.sinceDrop = 1e9;
        this.colorIndex = 0;
    }

    frame({ isBeat, vol, dt, speed }) {
        this.motion.zoom = Math.pow(1.004, speed);

        this.sinceDrop += dt;
        if (isBeat ? this.sinceDrop > 10 : this.sinceDrop > 45) {
            this.sinceDrop = 0;
            const ring = this.rings[this.next++ % RINGS];
            ring.age = 0;
            ring.x = (Math.random() * 2 - 1) * this.aspect * 0.7;
            ring.y = (Math.random() * 2 - 1) * 0.7;
            this.paletteColor(this.colorIndex++, ring.wave.color);
        }

        for (const ring of this.rings) {
            ring.age = Math.min(1, ring.age + 0.009 * dt * speed);
            const radius = 0.03 + ring.age * (0.9 + 0.4 * vol);
            const wave = ring.wave;
            for (let i = 0; i < wave.count; i++) {
                const t = i / (wave.count - 1);
                const r = radius * (1 + 0.06 * this.waveAt(t));
                wave.set(i, ring.x + r * Math.cos(t * TAU), ring.y + r * Math.sin(t * TAU));
            }
            wave.opacity = ring.age >= 1 ? 0 : (1 - ring.age) * 0.9;
        }
    }
}
