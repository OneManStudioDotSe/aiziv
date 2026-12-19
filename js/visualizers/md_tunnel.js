import { MilkdropBase } from '../core/MilkdropBase.js';

const TAU = Math.PI * 2;

/** Endless zoom tunnel: a ring of waveform at the center is pulled outward into walls of light. */
export default class MilkdropTunnel extends MilkdropBase {
    static preset = {
        decay: 0.95,
        // Zoom harder toward the edges, so the walls accelerate as they pass you.
        warp: `vec2 warp(vec2 src, vec2 p, float rad, float ang) { return src * (1.0 - 0.03 * rad * uDt); }`,
    };

    setup() {
        this.ring = this.addWave({ points: 192, width: 3 });
        this.core = this.addWave({ points: 96, width: 2 });
    }

    frame({ time, bass, beat, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.03 + 0.018 * Math.min(bass, 2), speed);
        m.rot = 0.014 * Math.sin(time * 0.3) * speed;
        m.cx = 0.18 * Math.sin(time * 0.21);
        m.cy = 0.12 * Math.cos(time * 0.17);
        m.warp = 0.6;

        const spin = time * 0.4;
        for (let i = 0; i < this.ring.count; i++) {
            const t = i / (this.ring.count - 1);
            const r = 0.2 + 0.14 * this.waveAt(t) + 0.06 * beat;
            this.ring.set(i, m.cx + r * Math.cos(t * TAU + spin), m.cy + r * Math.sin(t * TAU + spin));
        }
        for (let i = 0; i < this.core.count; i++) {
            const t = i / (this.core.count - 1);
            const r = 0.06 + 0.05 * this.waveAt(t * 0.5);
            this.core.set(i, m.cx + r * Math.cos(t * TAU - spin * 2), m.cy + r * Math.sin(t * TAU - spin * 2));
        }
        this.gradient((time * 0.06) % 1, this.ring.color);
        this.paletteColor(2, this.core.color);
    }
}
