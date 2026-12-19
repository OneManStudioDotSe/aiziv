import { MilkdropBase } from '../core/MilkdropBase.js';

const TAU = Math.PI * 2;

/**
 * A gas cloud with no drawn lines: light seeps out of drifting noise filaments, the
 * warp carries it along a turbulent flow, stars twinkle with the treble and every
 * strong beat sets off a small supernova ring that gets torn into the cloud.
 */
export default class MilkdropNebula extends MilkdropBase {
    static preset = {
        decay: 0.972,
        warp: `
        float vnoise(vec2 x) {
            vec2 i = floor(x), f = fract(x);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                       mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 x) {
            float sum = 0.0, amp = 0.5;
            for (int i = 0; i < 4; i++) { sum += amp * vnoise(x); x = x * 2.03 + 17.0; amp *= 0.5; }
            return sum;
        }
        vec2 warp(vec2 src, vec2 p, float rad, float ang) {
            // Gas drifts along a slowly changing noise field.
            float a = fbm(p * 1.3 + uTime * 0.05) * 12.566;
            return src + 0.0035 * uDt * vec2(cos(a), sin(a));
        }`,
        bake: `vec3 bake(vec3 col, vec2 uv, vec2 p) {
            vec2 q = p * 1.1 + vec2(uTime * 0.03, -uTime * 0.02);
            float gas = fbm(q + 1.5 * fbm(q * 1.7 - uTime * 0.04)); // noise bent by noise: filaments
            float glow = smoothstep(0.36, 0.66, gas) * (0.022 + 0.03 * uBass);
            vec3 tint = mix(uC0, uC1, smoothstep(0.35, 0.65, fbm(q * 0.6 + 40.0)));
            tint = mix(tint, uC2, smoothstep(0.58, 0.76, gas));    // hot cores
            return col + tint * glow;
        }`,
        comp: `vec3 comp(vec2 uv, vec2 p) {
            vec3 c = texture2D(uMain, uv).rgb + 0.6 * texture2D(uBlur, uv).rgb;
            // Stars: at most one per grid cell, twinkling, brighter with the treble.
            vec2 g = p * 14.0;
            vec2 cell = floor(g);
            float h = hash(cell);
            vec2 offset = (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.7;
            float star = step(0.78, h) * smoothstep(0.1, 0.0, length(fract(g) - 0.5 - offset));
            star *= (0.5 + 0.5 * sin(uTime * 3.0 + h * 40.0)) * (0.3 + 0.5 * uTreb);
            return c + mix(vec3(1.0), uC2, 0.4) * star;
        }`,
    };

    setup() {
        this.ring = this.addWave({ points: 64, width: 2.5 });
        this.nova = { age: 1, x: 0, y: 0 };
        this.sinceNova = 0;
    }

    frame({ time, bass, isBeat, dt, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.004 + 0.006 * Math.min(bass, 2), speed);
        m.rot = 0.004 * Math.sin(time * 0.17) * speed;

        this.sinceNova += dt;
        if (isBeat && this.sinceNova > 90) {
            this.sinceNova = 0;
            this.nova = { age: 0, x: (Math.random() * 2 - 1) * this.aspect * 0.7, y: (Math.random() * 2 - 1) * 0.7 };
        }
        const nova = this.nova;
        nova.age = Math.min(1, nova.age + 0.02 * dt * speed);
        const radius = 0.02 + 0.35 * nova.age;
        this.ring.fill((i, t) => [nova.x + radius * Math.cos(t * TAU), nova.y + radius * Math.sin(t * TAU)]);
        this.ring.opacity = (1 - nova.age) * 0.9;
        this.paletteColor(2, this.ring.color);
    }
}
