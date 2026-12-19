import { MilkdropBase } from '../core/MilkdropBase.js';

const TAU = Math.PI * 2;

/** A grid of small whirlpools shreds a spinning star into cells of curling smoke. */
export default class MilkdropCells extends MilkdropBase {
    static preset = {
        decay: 0.965,
        // Neighbouring cells spin in opposite directions.
        warp: `vec2 warp(vec2 src, vec2 p, float rad, float ang) {
            vec2 cell = sin(p * 5.5 + vec2(uTime * 0.3, -uTime * 0.23));
            vec2 curl = vec2(cos(p.y * 5.5 - uTime * 0.23) * cell.x, -cos(p.x * 5.5 + uTime * 0.3) * cell.y);
            return src + curl * 0.011 * uDt * (0.7 + 0.5 * uBass);
        }`,
        comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb + 0.55 * texture2D(uBlur, uv).rgb; }`,
    };

    setup() {
        this.star = this.addWave({ points: 240, width: 3 });
        this.moons = [this.addShape({ sides: 6 }), this.addShape({ sides: 4 })];
    }

    frame({ time, bass, treb, speed }) {
        this.motion.zoom = Math.pow(1.006, speed);
        this.motion.rot = 0.003 * speed;

        const points = 7;
        for (let i = 0; i < this.star.count; i++) {
            const t = i / (this.star.count - 1);
            const r = 0.45 + 0.2 * Math.cos(t * TAU * points) * (0.5 + 0.5 * Math.min(bass, 2)) + 0.12 * this.waveAt(t);
            this.star.set(i, r * Math.cos(t * TAU + time * 0.4), r * Math.sin(t * TAU + time * 0.4));
        }
        this.paletteColor(0, this.star.color);

        this.moons.forEach((moon, k) => {
            const a = time * (0.6 + k * 0.35) + k * Math.PI;
            moon.visible = true;
            moon.position.set(Math.cos(a) * this.aspect * 0.6, Math.sin(a * 1.3) * 0.65, 0);
            moon.scale.setScalar(0.035 + 0.03 * Math.min(treb, 2));
            moon.rotation.z = -time * 1.5;
            moon.material.opacity = 0.85;
            this.paletteColor(k + 1, moon.material.color);
        });
    }
}
