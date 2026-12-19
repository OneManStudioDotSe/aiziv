import { MilkdropBase } from '../core/MilkdropBase.js';

const TAU = Math.PI * 2;
const SIDES = [3, 4, 6];

/**
 * Screen-print look: the feedback image is cut into three flat palette colors with
 * black outlines, and a halftone dot screen shades each band into the next. Bold
 * rotating shapes and a fat waveform give the print something graphic to chew on.
 */
export default class Poster extends MilkdropBase {
    static preset = {
        decay: 0.95,
        comp4: `
        float level(vec3 c) {
            float l = max(c.r, max(c.g, c.b));
            return step(0.10, l) + step(0.38, l) + step(0.72, l);
        }
        vec3 ink(float lv) {
            return lv < 1.5 ? uC0 : (lv < 2.5 ? uC1 : uC2);
        }
        vec4 comp4(vec2 uv, vec2 p) {
            vec3 c = texture2D(uMain, uv).rgb + 0.2 * texture2D(uBlur, uv).rgb;
            float l = max(c.r, max(c.g, c.b));
            float lv = level(c);

            // Outline wherever a neighbor sits in a different band.
            vec2 e = uTexel * 2.0;
            float differs = abs(level(texture2D(uMain, uv + vec2(e.x, 0.0)).rgb + 0.2 * texture2D(uBlur, uv + vec2(e.x, 0.0)).rgb) - lv)
                          + abs(level(texture2D(uMain, uv - vec2(e.x, 0.0)).rgb + 0.2 * texture2D(uBlur, uv - vec2(e.x, 0.0)).rgb) - lv)
                          + abs(level(texture2D(uMain, uv + vec2(0.0, e.y)).rgb + 0.2 * texture2D(uBlur, uv + vec2(0.0, e.y)).rgb) - lv)
                          + abs(level(texture2D(uMain, uv - vec2(0.0, e.y)).rgb + 0.2 * texture2D(uBlur, uv - vec2(0.0, e.y)).rgb) - lv);
            if (differs > 0.5) return vec4(0.0, 0.0, 0.0, 1.0);

            // Halftone: dots of the next band's color grow as brightness nears the band edge.
            float lo = lv < 0.5 ? 0.0 : (lv < 1.5 ? 0.10 : (lv < 2.5 ? 0.38 : 0.72));
            float hi = lv < 0.5 ? 0.10 : (lv < 1.5 ? 0.38 : (lv < 2.5 ? 0.72 : 1.3));
            float within = clamp((l - lo) / (hi - lo), 0.0, 1.0);
            vec2 g = rot2(0.785) * p * 46.0;
            float spot = step(length(fract(g) - 0.5), 0.48 * sqrt(within));
            if (lv < 0.5) return spot > 0.5 && within > 0.25 ? vec4(uC0, 1.0) : vec4(0.0);
            if (lv > 2.5) return vec4(uC2, 1.0);
            return vec4(spot > 0.5 ? ink(lv + 1.0) : ink(lv), 1.0);
        }`,
    };

    setup() {
        this.blocks = SIDES.map((sides) => this.addShape({ sides }));
        this.wave = this.addWave({ points: 200, width: 9 });
    }

    onParamsChanged() {
        super.onParamsChanged();
        // Flat ink can be any color, black included, so use the palette as it is.
        const u = this._u;
        u.uC0.value.setHex(this.color(0));
        u.uC1.value.setHex(this.color(1));
        u.uC2.value.setHex(this.color(2));
    }

    frame({ time, bass, mid, beat, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.035 + 0.02 * Math.min(bass, 2), speed);
        m.rot = 0.012 * speed;

        this.blocks.forEach((mesh, k) => {
            const orbit = time * (0.5 + k * 0.17) + k * 2.1;
            mesh.visible = true;
            mesh.position.set(0.55 * this.aspect * Math.cos(orbit) * 0.7, 0.5 * Math.sin(orbit * 1.3), 0);
            mesh.rotation.z = time * (k % 2 ? -0.8 : 0.6);
            mesh.scale.setScalar(0.1 + 0.07 * Math.min(bass, 2) + 0.06 * beat);
            mesh.material.color.setRGB(1, 1, 1);
            mesh.material.opacity = 0.55 + 0.2 * k; // different brightness → different band
        });

        const radius = 0.3 + 0.08 * Math.min(mid, 2);
        this.wave.fill((i, t) => {
            const r = radius * (1 + 0.6 * this.waveAt(t));
            return [r * Math.cos(t * TAU + time * 0.4), r * Math.sin(t * TAU + time * 0.4)];
        });
        this.wave.color.setRGB(1, 1, 1);
        this.wave.opacity = 0.6;
    }
}
