import { MilkdropBase } from '../core/MilkdropBase.js';

const TAU = Math.PI * 2;

/** A spiky ball of waveform whose spikes are swirled into liquid ribbons. */
export default class MilkdropSpikeball extends MilkdropBase {
    static preset = {
        decay: 0.955,
        // Rings of alternating twist: the image shears into ribbons as it flows outward.
        warp: `vec2 warp(vec2 src, vec2 p, float rad, float ang) {
            return rot2(0.03 * uDt * sin(rad * 5.0 - uTime * 1.5)) * src;
        }`,
    };

    setup() {
        this.spikes = this.addWave({ points: 256, width: 2.5 });
        this.inner = this.addWave({ points: 128, width: 3 });
    }

    frame({ time, bass, vol, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.02 + 0.012 * Math.min(bass, 2), speed);
        m.rot = 0.006 * speed;
        m.warp = 1;

        const spin = time * 0.25;
        const reach = 0.25 + 0.6 * vol;
        for (let i = 0; i < this.spikes.count; i++) {
            const t = i / (this.spikes.count - 1);
            const r = 0.1 + reach * Math.abs(this.waveAt(t));
            this.spikes.set(i, r * Math.cos(t * TAU + spin), r * Math.sin(t * TAU + spin));
        }
        for (let i = 0; i < this.inner.count; i++) {
            const t = i / (this.inner.count - 1);
            const r = 0.08 + 0.03 * this.waveAt(t);
            this.inner.set(i, r * Math.cos(t * TAU), r * Math.sin(t * TAU));
        }
        this.paletteColor(0, this.spikes.color);
        this.paletteColor(1, this.inner.color);
    }
}
