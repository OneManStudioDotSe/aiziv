import { MilkdropBase } from '../core/MilkdropBase.js';

const STROKE = 12;
const LOW_BIN = 4;    // about 90 Hz
const HIGH_BIN = 180; // about 4 kHz: covers singing and whistling

/**
 * Your sound is the brush. Made for the microphone: the note you sing or whistle sets
 * how far from the center the brush sits, loudness sets its width, and silence lifts
 * it. The brush circles the canvas, and the paint drifts and fades over about 15 s.
 */
export default class MilkdropVoice extends MilkdropBase {
    static preset = {
        decay: 1,
        warp: `vec2 warp(vec2 src, vec2 p, float rad, float ang) {
            // Ink drifting in still water.
            return src + 0.0012 * uDt * vec2(sin(p.y * 2.3 + uTime * 0.21), cos(p.x * 2.1 - uTime * 0.17));
        }`,
        bake: `vec3 bake(vec3 col, vec2 uv, vec2 p) {
            // A slow, dithered fade: 8-bit color can't fade this slowly any other way.
            return col - 0.004 * step(0.72, hash(uv * 613.0 + uTime));
        }`,
        comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb + 0.5 * texture2D(uBlur, uv).rgb; }`,
    };

    setup() {
        this.stroke = this.addWave({ points: STROKE, width: 6 });
        this.splat = this.addShape({ sides: 24 });
        this.angle = 0;
        this.pitch = 0.5;
        this.penDown = false;
        this.x = 0;
        this.y = 0;
    }

    frame({ vol, isBeat, dt, speed, audio }) {
        // The loudest frequency in the voice range is the note.
        const spectrum = audio.frequency;
        let peak = LOW_BIN;
        for (let i = LOW_BIN; i < HIGH_BIN; i++) if (spectrum[i] > spectrum[peak]) peak = i;
        const note = Math.log(peak / LOW_BIN) / Math.log(HIGH_BIN / LOW_BIN); // 0 low → 1 high
        const sounding = vol > 0.06 && spectrum[peak] > 90;

        this.pitch += (note - this.pitch) * Math.min(1, 0.25 * dt);
        this.angle += 0.02 * dt * speed;
        const radius = 0.12 + 0.8 * this.pitch;
        const nx = radius * Math.cos(this.angle) * this.aspect * 0.85;
        const ny = radius * Math.sin(this.angle);
        if (!this.penDown) { this.x = nx; this.y = ny; }

        if (sounding) {
            const { x, y } = this;
            this.stroke.fill((i, t) => [x + (nx - x) * t, y + (ny - y) * t]);
            this.stroke.opacity = 1;
            this.stroke.width = 3 + 22 * vol;
            this.gradient(this.pitch, this.stroke.color);
        } else {
            this.stroke.opacity = 0;
        }

        // Hard onsets leave a blot.
        this.splat.visible = sounding && isBeat;
        if (this.splat.visible) {
            this.splat.position.set(nx, ny, 0);
            this.splat.scale.setScalar(0.03 + 0.08 * vol);
            this.gradient(this.pitch, this.splat.material.color);
        }

        this.penDown = sounding;
        this.x = nx;
        this.y = ny;
    }
}
