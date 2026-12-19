import { MilkdropBase } from '../core/MilkdropBase.js';

const FLIES = 28;

/** A swarm of small lights wandering on their own paths; the warp turns their trails into smoke. */
export default class MilkdropFireflies extends MilkdropBase {
    static preset = {
        decay: 0.965,
        comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb + 0.9 * texture2D(uBlur, uv).rgb; }`,
    };

    setup() {
        this.flies = Array.from({ length: FLIES }, (_, i) => ({
            mesh: this.addShape({ sides: 12 }),
            a: Math.random() * 10, b: Math.random() * 10,
            fx: 0.3 + Math.random() * 0.9, fy: 0.3 + Math.random() * 0.9,
            band: i / FLIES,
        }));
    }

    frame({ time, bass, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.006 + 0.006 * Math.min(bass, 2), speed);
        m.warp = 2.5;

        this.flies.forEach((fly, i) => {
            const mesh = fly.mesh;
            const loud = this.specAt(fly.band); // each fly listens to its own slice of the spectrum
            mesh.visible = true;
            mesh.position.set(
                this.aspect * 0.85 * Math.sin(time * fly.fx + fly.a) * Math.cos(time * 0.21 + fly.b),
                0.85 * Math.sin(time * fly.fy + fly.b) * Math.cos(time * 0.17 + fly.a),
                0);
            mesh.scale.setScalar(0.008 + 0.035 * loud);
            mesh.material.opacity = 0.35 + 0.65 * loud;
            this.paletteColor(i, mesh.material.color);
        });
    }
}
