import * as THREE from 'three';
import { MilkdropBase } from '../core/MilkdropBase.js';

const STORAGE_KEY = 'vizia.seedText';
const W = 1024;
const H = 512;

const SEED_GLSL = /* glsl */ `
        uniform sampler2D uSeed;
        // The seed, centered, about 85% of the view wide, swelling on the beat.
        float seed(vec2 p) {
            float size = min(uAspect * 0.85, 1.7) * (1.0 + 0.06 * uBeat);
            vec2 uv = p / vec2(size, size * 0.5) * 0.5 + 0.5;
            vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
            return texture2D(uSeed, uv).r * inside.x * inside.y;
        }
`;

/**
 * A word or a logo is the seed. It is stamped into the feedback image every frame,
 * pulsing on the beat, and the warp streams copies of it outward. Type in the TEXT box
 * of the visuals panel, or drop an image or SVG file anywhere on the page.
 */
export default class TypeSeed extends MilkdropBase {
    static preset = {
        decay: 0.955,
        uniforms: () => ({ uSeed: { value: null } }),
        warp: `${SEED_GLSL}
        vec2 warp(vec2 src, vec2 p, float rad, float ang) { return src; }`,
        bake: `vec3 bake(vec3 col, vec2 uv, vec2 p) {
            vec3 tint = mix(uC0, uC1, 0.5 + 0.5 * sin(uTime * 0.7));
            tint = mix(tint, uC2, uBeat);
            return max(col, tint * seed(p) * (0.75 + 0.25 * uBeat));
        }`,
        comp: `${SEED_GLSL}
        vec3 comp(vec2 uv, vec2 p) {
            vec3 trails = texture2D(uMain, uv).rgb * 0.6 + 0.35 * texture2D(uBlur, uv).rgb;
            return mix(trails, vec3(1.0), seed(p)); // the word itself stays crisp on top of its echoes
        }`,
    };

    setup() {
        this._canvas = document.createElement('canvas');
        this._canvas.width = W;
        this._canvas.height = H;
        this._texture = new THREE.CanvasTexture(this._canvas);
        this._u.uSeed.value = this._texture;
        this.wave = this.addWave({ points: 200, width: 2.5 });

        let saved = null;
        try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* storage blocked */ }
        this.setText(saved || 'VIZIA');

        // Dropping an image or SVG replaces the word.
        this._onDragOver = (e) => e.preventDefault();
        this._onDrop = (e) => {
            e.preventDefault();
            const file = [...(e.dataTransfer?.files ?? [])].find((f) => f.type.startsWith('image/'));
            if (file) this._useImage(file);
        };
        window.addEventListener('dragover', this._onDragOver);
        window.addEventListener('drop', this._onDrop);
    }

    /** The word(s) to use as the seed. Called by the host when the TEXT box changes. */
    setText(text) {
        this.text = String(text ?? '').slice(0, 24);
        try { localStorage.setItem(STORAGE_KEY, this.text); } catch { /* storage blocked */ }
        const ctx = this._canvas.getContext('2d');
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, W, H);

        const words = this.text.toUpperCase().trim().split(/\s+/).filter(Boolean);
        if (words.length) {
            // Up to three lines; split long text so the letters stay big.
            const lineCount = Math.min(3, this.text.length > 10 ? Math.min(words.length, 3) : 1);
            const lines = Array.from({ length: lineCount }, () => []);
            words.forEach((word, i) => lines[Math.min(lineCount - 1, Math.floor((i * lineCount) / words.length))].push(word));
            const rows = lines.map((line) => line.join(' '));

            ctx.fillStyle = '#fff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            let size = (H * 0.86) / rows.length;
            const font = (px) => `900 ${px}px Inter, "Helvetica Neue", Arial, sans-serif`;
            ctx.font = font(size);
            const widest = Math.max(...rows.map((row) => ctx.measureText(row).width));
            if (widest > W * 0.94) size *= (W * 0.94) / widest;
            ctx.font = font(size);
            rows.forEach((row, i) => ctx.fillText(row, W / 2, H / 2 + (i - (rows.length - 1) / 2) * size * 1.02));
        }
        this._texture.needsUpdate = true;
    }

    async _useImage(file) {
        const url = URL.createObjectURL(file);
        const image = new Image();
        image.src = url;
        try {
            await image.decode();
        } catch {
            console.info('[Type] That image could not be read.');
            return;
        } finally {
            URL.revokeObjectURL(url);
        }
        if (!this._canvas) return;
        const ctx = this._canvas.getContext('2d');
        // On a white card first, so a dark logo with a transparent background still reads; then inverted to light-on-black.
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, W, H);
        const iw = image.naturalWidth || W;
        const ih = image.naturalHeight || H;
        const scale = Math.min((W * 0.94) / iw, (H * 0.94) / ih);
        ctx.drawImage(image, (W - iw * scale) / 2, (H - ih * scale) / 2, iw * scale, ih * scale);
        const data = ctx.getImageData(0, 0, W, H);
        const px = data.data;
        let sum = 0;
        for (let i = 0; i < px.length; i += 4) sum += px[i] + px[i + 1] + px[i + 2];
        const mostlyLight = sum / (px.length * 0.75) > 127;
        for (let i = 0; i < px.length; i += 4) {
            const l = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114);
            const v = mostlyLight ? 255 - l : l; // the mark is whatever differs from the majority
            px[i] = px[i + 1] = px[i + 2] = v;
        }
        ctx.putImageData(data, 0, 0);
        this._texture.needsUpdate = true;
    }

    frame({ time, bass, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.012 + 0.022 * Math.min(bass, 2), speed);
        m.rot = 0.008 * Math.sin(time * 0.31) * speed;
        m.warp = 0.7;

        const span = this.aspect * 0.9;
        this.wave.fill((i, t) => [(t * 2 - 1) * span, -0.72 + 0.18 * this.waveAt(t)]);
        this.gradient((time * 0.05) % 1, this.wave.color);
        this.wave.opacity = 0.8;
    }

    onDispose() {
        window.removeEventListener('dragover', this._onDragOver);
        window.removeEventListener('drop', this._onDrop);
        this._texture.dispose();
        this._canvas = null;
        super.onDispose();
    }
}
