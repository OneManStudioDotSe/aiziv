import { MilkdropBase } from '../core/MilkdropBase.js';

/** No lines at all: color seeps out of slow interference patterns and the warp stirs it into clouds. */
export default class MilkdropNebula extends MilkdropBase {
    static preset = {
        decay: 0.975,
        bake: `vec3 bake(vec3 col, vec2 uv, vec2 p) {
            float n = sin(p.x * 3.0 + uTime) + sin(p.y * 4.0 - uTime * 1.3) + sin((p.x + p.y) * 2.5 + uTime * 0.7);
            float glow = smoothstep(1.2, 2.6, n + 0.6 * uBass);
            vec3 tint = mix(uC0, uC1, 0.5 + 0.5 * sin(n * 1.7 + uTime * 0.4));
            return col + mix(tint, uC2, 0.3 * uBeat) * glow * 0.035;
        }`,
        comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb + 0.7 * texture2D(uBlur, uv).rgb; }`,
    };

    frame({ time, bass, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.012 + 0.01 * Math.min(bass, 2), speed);
        m.rot = 0.008 * Math.sin(time * 0.17) * speed;
        m.warp = 3;
        m.cx = 0.3 * Math.sin(time * 0.13);
        m.cy = 0.2 * Math.cos(time * 0.11);
    }
}
