import { MilkdropBase } from '../core/MilkdropBase.js';

/** A spirograph pen that never lifts: the music changes the gears while the drawing slowly fades. */
export default class MilkdropSpiro extends MilkdropBase {
    static preset = {
        decay: 0.997,
        comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb + 0.45 * texture2D(uBlur, uv).rgb; }`,
    };

    setup() {
        this.pens = [this.addWave({ points: 48, width: 4 }), this.addWave({ points: 48, width: 3 })];
        this.phase = 0;
        this.gear = 0.38;
    }

    frame({ time, bass, mid, isBeat, dt, speed }) {
        const m = this.motion;
        m.rot = 0.0015 * speed;
        m.zoom = Math.pow(1.0008, speed);

        if (isBeat && Math.random() < 0.08) this.gear = 0.2 + Math.random() * 0.5; // swap gears now and then
        const step = 0.3 * dt * speed * (0.6 + 0.4 * Math.min(mid, 2));
        const arm = 0.6 + 0.25 * Math.min(bass, 2) * 0.5;

        this.pens.forEach((pen, k) => {
            const R = 0.8, r = R * (this.gear + k * 0.11);
            for (let i = 0; i < pen.count; i++) {
                // Each frame draws the short stretch of curve the pen covered since the last one.
                const a = this.phase + (i / (pen.count - 1)) * step + k * 2;
                const ratio = (R - r) / r;
                pen.set(i,
                    (R - r) * Math.cos(a) + arm * r * Math.cos(ratio * a),
                    (R - r) * Math.sin(a) - arm * r * Math.sin(ratio * a));
            }
            this.gradient(((time * 0.04 + k * 0.4) % 1 + 1) % 1, pen.color);
        });
        this.phase += step;
    }
}
