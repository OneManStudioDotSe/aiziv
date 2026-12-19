import { MilkdropBase } from '../core/MilkdropBase.js';

const STROKE = 10;
const IDLE_FRAMES = 240; // after this long untouched, a ghost brush doodles to the music

/**
 * Drag on the canvas to paint. The stroke injects color, and the drag also pushes the
 * paint that's already there, like a finger through wet ink. The music stirs the canvas
 * and sets the brush width. Left alone, a ghost brush takes over.
 */
export default class FingerPaint extends MilkdropBase {
    static shapes = null;      // pointer positions only make sense on the flat canvas
    static remixable = false;
    static preset = {
        decay: 1,
        uniforms: () => ({ uPointer: { value: [0, 0, 0, 0] } }), // x, y, velocity x, velocity y
        warp: `
        uniform vec4 uPointer;
        vec2 warp(vec2 src, vec2 p, float rad, float ang) {
            // Paint near the finger is dragged along with it.
            vec2 d = p - uPointer.xy;
            src -= uPointer.zw * exp(-dot(d, d) / 0.05);
            // The music keeps the canvas gently moving.
            float stir = 0.0008 + 0.0012 * uBass;
            return src + stir * uDt * vec2(sin(p.y * 2.7 + uTime * 0.3), cos(p.x * 2.3 - uTime * 0.26));
        }`,
        bake: `vec3 bake(vec3 col, vec2 uv, vec2 p) {
            return col - 0.004 * step(0.8, hash(uv * 613.0 + uTime)); // slow dithered fade, about 20 s
        }`,
        comp: `vec3 comp(vec2 uv, vec2 p) {
            vec3 c = texture2D(uMain, uv).rgb;
            // A hint of relief so strokes look wet.
            float h = luma(texture2D(uMain, uv + uTexel * 2.0).rgb) - luma(texture2D(uMain, uv - uTexel * 2.0).rgb);
            return c * (1.0 + 1.5 * h) + 0.3 * texture2D(uBlur, uv).rgb;
        }`,
    };

    setup() {
        this.stroke = this.addWave({ points: STROKE, width: 10 });
        this.pen = { x: 0, y: 0, lastX: 0, lastY: 0, down: false, moved: false };
        this.idle = IDLE_FRAMES; // start with the ghost brush
        this.hue = 0;

        const canvas = this.renderer.domElement;
        this._listeners = {
            pointerdown: (e) => { Object.assign(this.pen, this.pointerToP(e), { down: true, moved: false }); this.pen.lastX = this.pen.x; this.pen.lastY = this.pen.y; this.idle = 0; },
            pointermove: (e) => { if (this.pen.down) { Object.assign(this.pen, this.pointerToP(e)); this.pen.moved = true; this.idle = 0; } },
            pointerup: () => { this.pen.down = false; },
            pointercancel: () => { this.pen.down = false; },
        };
        for (const [type, fn] of Object.entries(this._listeners)) canvas.addEventListener(type, fn);
        this._touchAction = canvas.style.touchAction;
        canvas.style.touchAction = 'none'; // dragging paints instead of scrolling
    }

    frame({ time, vol, bass, dt }) {
        const pen = this.pen;
        this.idle += dt;
        const ghost = this.idle >= IDLE_FRAMES;
        if (ghost) {
            // A wandering figure that swells with the bass.
            const reach = 0.45 + 0.25 * Math.min(bass, 2) * 0.5;
            pen.x = this.aspect * reach * Math.sin(time * 0.9) * Math.cos(time * 0.31);
            pen.y = reach * Math.sin(time * 1.3 + 1) * Math.cos(time * 0.23);
        }
        const painting = ghost || pen.down;
        const vx = painting ? pen.x - pen.lastX : 0;
        const vy = painting ? pen.y - pen.lastY : 0;

        const pointer = this._u.uPointer.value;
        pointer[0] = pen.x; pointer[1] = pen.y;
        pointer[2] = vx * 0.6; pointer[3] = vy * 0.6;

        if (painting) {
            const { lastX, lastY } = pen;
            this.stroke.fill((i, t) => [lastX + vx * t, lastY + vy * t]);
            this.stroke.opacity = 1;
            this.stroke.width = (ghost ? 5 : 9) + 26 * vol;
            this.hue = (this.hue + 0.002 * dt + 0.02 * Math.hypot(vx, vy)) % 1; // color moves along the stroke
            this.gradient(this.hue, this.stroke.color);
        } else {
            this.stroke.opacity = 0;
        }
        pen.lastX = pen.x;
        pen.lastY = pen.y;
    }

    onDispose() {
        const canvas = this.renderer.domElement;
        for (const [type, fn] of Object.entries(this._listeners)) canvas.removeEventListener(type, fn);
        canvas.style.touchAction = this._touchAction;
        super.onDispose();
    }
}
