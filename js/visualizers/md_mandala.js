import { MilkdropBase } from '../core/MilkdropBase.js';

/** Kaleidoscope: a small slice of the feedback image is mirrored into a turning mandala. */
export default class MilkdropMandala extends MilkdropBase {
    static preset = {
        decay: 0.955,
        comp: `vec3 comp(vec2 uv, vec2 p) {
            float segment = 6.2831853 / uQ[0];
            float a = abs(mod(atan(p.y, p.x) + uTime * 0.08, segment) - segment * 0.5);
            vec2 k = toUv(length(p) * 0.85 * vec2(cos(a), sin(a)));
            return 0.8 * texture2D(uMain, k).rgb + 0.3 * texture2D(uBlur, k).rgb;
        }`,
    };

    setup() {
        this.strand = this.addWave({ points: 160, width: 4 });
        this.echo = this.addWave({ points: 160, width: 3 });
        this.gem = this.addShape({ sides: 5 });
        this.segments = 6;
    }

    frame({ time, bass, treb, isBeat, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.022 + 0.012 * Math.min(bass, 2), speed);
        m.rot = 0.012 * Math.sin(time * 0.23) * speed;
        m.warp = 1.4;

        if (isBeat && Math.random() < 0.15) this.segments = 4 + 2 * Math.floor(Math.random() * 4); // 4, 6, 8 or 10
        this.q[0] = this.segments;

        // Keep the drawing inside the slice near the +x axis: that's the part the kaleidoscope mirrors.
        const tilt = 0.22 + 0.18 * Math.sin(time * 0.3);
        const cos = Math.cos(tilt), sin = Math.sin(tilt);
        for (let i = 0; i < this.strand.count; i++) {
            const t = i / (this.strand.count - 1);
            const x = 0.02 + t * 1.3;
            const y = 0.3 * this.waveAt(t) * (0.3 + t);
            this.strand.set(i, x * cos - y * sin, x * sin + y * cos);
            this.echo.set(i, 0.05 + t * 1.2, 0.12 * t + 0.1 * this.waveAt(1 - t) + 0.06 * Math.sin(time + t * 6));
        }
        this.paletteColor(0, this.strand.color);
        this.paletteColor(2, this.echo.color);

        const gem = this.gem;
        gem.visible = true;
        gem.position.set(0.5 + 0.3 * Math.sin(time * 0.7), 0.12 + 0.1 * Math.cos(time * 0.9), 0);
        gem.scale.setScalar(0.05 + 0.04 * Math.min(treb, 2));
        gem.rotation.z = time * 2;
        this.paletteColor(1, gem.material.color);
        gem.material.opacity = 0.8;
    }
}
