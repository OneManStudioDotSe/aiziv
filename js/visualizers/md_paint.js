import { MilkdropBase } from '../core/MilkdropBase.js';

const BLOBS = 6;

/** Thick paint that never dries: beats drop new blobs and a slow current marbles them together. */
export default class MilkdropPaintSpill extends MilkdropBase {
    static preset = {
        decay: 1, // paint doesn't fade
        warp: `vec2 warp(vec2 src, vec2 p, float rad, float ang) {
            float t = uTime * 0.25;
            vec2 flow = vec2(
                sin(p.y * 2.3 + t) + sin(p.y * 5.1 - t * 1.3 + p.x * 1.7),
                sin(p.x * 2.7 - t * 1.1) + sin(p.x * 4.3 + t * 0.7 + p.y * 2.1));
            return src - flow * (0.0012 + 0.004 * uBeat + 0.0012 * uBass) * uDt;
        }`,
        // A touch of blur keeps the marbling smooth instead of grainy.
        bake: `vec3 bake(vec3 col, vec2 uv, vec2 p) { return mix(col, texture2D(uBlur, uv).rgb, 0.012); }`,
        // Light the paint from the top-left so it looks thick.
        comp: `vec3 comp(vec2 uv, vec2 p) {
            vec3 c = texture2D(uMain, uv).rgb;
            float h = luma(c);
            float hx = luma(texture2D(uMain, uv + vec2(uTexel.x * 2.0, 0.0)).rgb);
            float hy = luma(texture2D(uMain, uv - vec2(0.0, uTexel.y * 2.0)).rgb);
            float light = (h - hx + h - hy) * 3.0;
            return c * (1.0 + light) + max(light, 0.0) * 0.25;
        }`,
    };

    setup() {
        this.blobs = Array.from({ length: BLOBS }, () => ({ mesh: this.addShape({ sides: 40, additive: false }), frames: 0 }));
        this.next = 0;
        this.sinceDrop = 1e9;
        this.colorIndex = 0;
    }

    frame({ isBeat, vol, dt }) {
        // Drop on beats; when it's quiet, still drop one now and then so the canvas never sits empty.
        this.sinceDrop += dt;
        const due = isBeat ? this.sinceDrop > 8 : this.sinceDrop > (vol > 0.05 ? 90 : 200);
        if (due) {
            this.sinceDrop = 0;
            const blob = this.blobs[this.next++ % BLOBS];
            blob.frames = 3;
            blob.mesh.position.set((Math.random() * 2 - 1) * this.aspect * 0.85, (Math.random() * 2 - 1) * 0.8, 0);
            blob.mesh.scale.setScalar(0.1 + Math.random() * 0.2 + 0.1 * vol);
            this.paletteColor(this.colorIndex++, blob.mesh.material.color);
        }
        for (const blob of this.blobs) {
            blob.mesh.visible = blob.frames > 0;
            blob.frames--;
        }
    }
}
