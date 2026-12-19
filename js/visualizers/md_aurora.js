import { MilkdropBase } from '../core/MilkdropBase.js';

/** Northern lights: the spectrum is drawn low on the screen and stretched upward into curtains. */
export default class MilkdropAurora extends MilkdropBase {
    static preset = {
        decay: 0.962,
        // Curtains sway sideways as they rise.
        warp: `vec2 warp(vec2 src, vec2 p, float rad, float ang) {
            src.x += 0.0035 * uDt * sin(p.y * 3.0 + uTime * 0.9 + p.x * 2.0);
            return src;
        }`,
        // Brightness is stored as grey; height picks the color.
        comp: `vec3 comp(vec2 uv, vec2 p) {
            float v = texture2D(uMain, uv).r + 0.8 * texture2D(uBlur, uv).r;
            vec3 tint = mix(uC0, uC1, smoothstep(0.15, 0.7, uv.y));
            return mix(tint, uC2, smoothstep(0.75, 1.0, uv.y) * 0.6) * v * 1.15;
        }`,
    };

    setup() {
        this.band = this.addWave({ points: 180, width: 5 });
        this.haze = this.addWave({ points: 180, width: 2 });
    }

    frame({ time, bass }) {
        const m = this.motion;
        m.cy = -1;           // stretch away from the bottom edge
        m.sy = 1.03 + 0.012 * Math.min(bass, 2);

        for (let i = 0; i < this.band.count; i++) {
            const t = i / (this.band.count - 1);
            const x = (t * 2 - 1) * this.aspect;
            const sway = 0.08 * Math.sin(time * 0.6 + t * 7);
            this.band.set(i, x, -0.75 + sway + 0.55 * this.specAt(Math.abs(t * 2 - 1)));
            this.haze.set(i, x, -0.35 + sway * 2 + 0.2 * this.waveAt(t));
        }
        this.band.color.setRGB(1, 1, 1);
        this.band.opacity = 0.5;
        this.haze.color.setRGB(1, 1, 1);
        this.haze.opacity = 0.18;
    }
}
