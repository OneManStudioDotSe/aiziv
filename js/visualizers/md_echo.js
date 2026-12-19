import { MilkdropBase } from '../core/MilkdropBase.js';

/** Hall of mirrors: the waveform and its flipped, shrunken echoes, like MilkDrop's "video echo". */
export default class MilkdropEcho extends MilkdropBase {
    static preset = {
        decay: 0.95,
        comp: `vec3 comp(vec2 uv, vec2 p) {
            vec3 c = texture2D(uMain, uv).rgb + 0.4 * texture2D(uBlur, uv).rgb;
            float pulse = 1.0 + 0.08 * uBeat;
            c += 0.55 * texture2D(uMain, toUv(vec2(-p.x, p.y) * 1.6 * pulse)).rgb;   // mirrored, half size
            c += 0.4 * texture2D(uMain, toUv(vec2(p.y, -p.x) * 2.4 * pulse)).rgb;    // turned, smaller still
            c += 0.3 * texture2D(uMain, toUv(-p * 3.6 * pulse)).rgb;                 // flipped, tiny
            return c;
        }`,
    };

    setup() {
        this.top = this.addWave({ points: 220, width: 3 });
        this.bottom = this.addWave({ points: 220, width: 3 });
    }

    frame({ time, bass, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.012 + 0.008 * Math.min(bass, 2), speed);
        m.rot = 0.01 * Math.sin(time * 0.31) * speed;
        m.sx = 1.006;
        m.warp = 2;

        const gap = 0.18 + 0.1 * Math.sin(time * 0.5);
        for (let i = 0; i < this.top.count; i++) {
            const t = i / (this.top.count - 1);
            const x = (t * 2 - 1) * this.aspect * 0.9;
            const w = 0.3 * this.waveAt(t);
            this.top.set(i, x, gap + w);
            this.bottom.set(i, x, -gap - w);
        }
        this.paletteColor(0, this.top.color);
        this.paletteColor(1, this.bottom.color);
    }
}
