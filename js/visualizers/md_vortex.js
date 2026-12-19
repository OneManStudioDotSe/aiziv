import { MilkdropBase } from '../core/MilkdropBase.js';

const TAU = Math.PI * 2;

/** A drain: waveform drawn around the rim is sucked into a spinning center. */
export default class MilkdropVortex extends MilkdropBase {
    static preset = {
        decay: 0.972,
        // Spin faster the closer you get to the middle, like water down a plughole.
        warp: `vec2 warp(vec2 src, vec2 p, float rad, float ang) {
            return rot2(0.022 * uDt * (1.0 + 0.5 * uBass) / (rad + 0.25)) * src;
        }`,
    };

    setup() {
        this.rim = this.addWave({ points: 256, width: 3 });
        this.inner = this.addWave({ points: 128, width: 2 });
    }

    frame({ time, bass, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(0.968 - 0.008 * Math.min(bass, 2), speed); // below 1: everything falls inward

        for (let i = 0; i < this.rim.count; i++) {
            const t = i / (this.rim.count - 1);
            const r = 0.95 + 0.18 * this.waveAt(t);
            this.rim.set(i, r * this.aspect * 0.62 * Math.cos(t * TAU), r * Math.sin(t * TAU));
        }
        for (let i = 0; i < this.inner.count; i++) {
            const t = i / (this.inner.count - 1);
            const r = 0.5 + 0.25 * this.specAt(t);
            this.inner.set(i, r * Math.cos(t * TAU - time), r * Math.sin(t * TAU - time));
        }
        this.gradient((time * 0.05) % 1, this.rim.color);
        this.paletteColor(1, this.inner.color);
        this.inner.opacity = 0.6;
    }
}
