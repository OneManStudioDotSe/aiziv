import { MilkdropBase } from '../core/MilkdropBase.js';

const TAU = Math.PI * 2;
const STORAGE_KEY = 'vizia.breeder';
const TILES = 4;

// One gene per number. `pick` genes choose from a list, the rest range between min and max.
const GENES = [
    { name: 'zoom',       min: 0.975, max: 1.04 },
    { name: 'rot',        min: -0.03, max: 0.03 },
    { name: 'swirl',      min: -0.03, max: 0.03 },   // extra spin near the center
    { name: 'rippleAmp',  min: 0, max: 0.012 },
    { name: 'rippleFreq', min: 3, max: 14 },
    { name: 'segments',   pick: [0, 0, 3, 4, 5, 6, 8] }, // kaleidoscope wedges, 0 = none
    { name: 'decay',      min: 0.93, max: 0.985 },
    { name: 'waveMode',   pick: [0, 1, 2, 3] },      // ring, line, lissajous, flower
    { name: 'waveFreq',   pick: [1, 2, 3, 4, 5, 6] },
    { name: 'waveRadius', min: 0.2, max: 0.7 },
    { name: 'hue',        min: 0, max: 1 },
    { name: 'stretch',    min: 0.985, max: 1.015 },
];

const randomGene = (g) => (g.pick ? g.pick[Math.floor(Math.random() * g.pick.length)] : g.min + Math.random() * (g.max - g.min));
const randomGenome = () => GENES.map(randomGene);

/** A child takes each gene from one parent (or blends them), then `rate` of its genes mutate. */
function breed(a, b, rate) {
    return GENES.map((g, i) => {
        let value = Math.random() < 0.5 ? a[i] : b[i];
        if (!g.pick && Math.random() < 0.3) value = (a[i] + b[i]) / 2;
        if (Math.random() < rate) {
            value = g.pick ? randomGene(g) : Math.min(g.max, Math.max(g.min, value + (Math.random() - 0.5) * 0.5 * (g.max - g.min)));
        }
        return value;
    });
}

const SHARED_GLSL = /* glsl */ `
uniform vec4 uG[12];   // three vec4 per tile: the genome
uniform float uSolo;   // tile shown full screen, or -1 for the 2×2 grid
uniform float uPicked; // tile chosen as the first parent, or -1
// Tiles: 0 top-left, 1 top-right, 2 bottom-left, 3 bottom-right. Each has the full -aspect..aspect space.
float tileOf(vec2 p) { return uSolo >= 0.0 ? uSolo : step(0.0, p.x) + 2.0 * step(p.y, 0.0); }
vec2 tileCenter(float i) { return vec2((mod(i, 2.0) - 0.5) * uAspect, 0.5 - floor(i / 2.0)); }
vec2 toLocal(vec2 p, float i) { return uSolo >= 0.0 ? p : (p - tileCenter(i)) * 2.0; }
vec2 toGlobal(vec2 l, float i) { return uSolo >= 0.0 ? l : l * 0.5 + tileCenter(i); }
`;

/**
 * Breed your own presets. Four variations run side by side, each built from twelve
 * numbers (its genome). Click one you like, then another: the next four are their
 * children. Click the same one twice to see it full screen; click again to go back.
 * The current four are remembered between visits.
 */
export default class Breeder extends MilkdropBase {
    static shapes = null;      // clicks pick tiles, so it stays flat
    static remixable = false;  // it is its own remix
    static preset = {
        decay: 0.999,
        uniforms: () => ({ uG: { value: new Float32Array(TILES * 12) }, uSolo: { value: -1 }, uPicked: { value: -1 } }),
        warp: `${SHARED_GLSL}
        vec2 warp(vec2 src, vec2 p, float rad, float ang) {
            float i = tileOf(p);
            int k = int(i) * 3;
            vec4 a = uG[k], b = uG[k + 1], c = uG[k + 2];
            vec2 l = toLocal(p, i);
            l = rot2((a.y + a.z / (length(l) + 0.3)) * uDt) * l;
            l /= pow(a.x + 0.008 * (uBass - 1.0), uDt) * vec2(c.w, 1.0);
            l += a.w * uDt * vec2(sin(l.y * b.x + uTime), cos(l.x * b.x - uTime));
            if (abs(l.x) > uAspect || abs(l.y) > 1.0) return vec2(99.0); // nothing leaks in from the neighbors
            return toGlobal(l, i);
        }`,
        bake: `vec3 bake(vec3 col, vec2 uv, vec2 p) {
            return col * pow(uG[int(tileOf(p)) * 3 + 1].z, uDt); // each genome's own decay
        }`,
        comp: `${SHARED_GLSL}
        vec3 comp(vec2 uv, vec2 p) {
            float i = tileOf(p);
            vec2 l = toLocal(p, i);
            float segments = uG[int(i) * 3 + 1].y;
            if (segments > 0.5) {
                float wedge = 3.14159265 / segments;
                float a = abs(mod(atan(l.y, l.x), 2.0 * wedge) - wedge);
                l = length(l) * vec2(cos(a), sin(a));
            }
            l = clamp(l, vec2(-uAspect, -1.0) * 0.985, vec2(uAspect, 1.0) * 0.985);
            vec2 g = toUv(toGlobal(l, i));
            vec3 c = texture2D(uMain, g).rgb + 0.35 * texture2D(uBlur, g).rgb;
            if (uSolo < 0.0) {
                // Gaps between tiles, and a frame around the chosen parent.
                vec2 edge = abs(toLocal(p, i)) / vec2(uAspect, 1.0);
                float rim = max(edge.x, edge.y);
                if (rim > 0.975) c = vec3(0.0);
                if (abs(i - uPicked) < 0.5 && rim > 0.93 && rim <= 0.975) c = vec3(1.0);
            }
            return c;
        }`,
    };

    setup() {
        this.waves = Array.from({ length: TILES }, () => this.addWave({ points: 160, width: 2.5 }));
        this.genomes = this._load() ?? Array.from({ length: TILES }, randomGenome);
        this.picked = -1;
        this.solo = -1;
        this._upload();

        this._onPointerDown = (e) => this._click(this.pointerToP(e));
        this.renderer.domElement.addEventListener('pointerdown', this._onPointerDown);
    }

    // No carried-over image: it would land in the wrong tiles.
    morphFrom() { return false; }

    _click({ x, y }) {
        if (this.solo >= 0) {
            this.solo = -1;
        } else {
            const tile = (x > 0 ? 1 : 0) + (y < 0 ? 2 : 0);
            if (this.picked === tile) {
                this.solo = tile;
                this.picked = -1;
            } else if (this.picked < 0) {
                this.picked = tile;
                this._upload();
                return; // nothing to redraw yet
            } else {
                const a = this.genomes[this.picked];
                const b = this.genomes[tile];
                // Two close to each parent, two freer mixes.
                this.genomes = [breed(a, a, 0.12), breed(b, b, 0.12), breed(a, b, 0.2), breed(a, b, 0.35)];
                this.picked = -1;
                this._save();
            }
        }
        this._upload();
        this._needsClear = true; // tiles and full screen don't share a layout
    }

    _upload() {
        const flat = this._u.uG.value;
        this.genomes.forEach((genome, tile) => flat.set(genome, tile * 12));
        this._u.uSolo.value = this.solo;
        this._u.uPicked.value = this.picked;
    }

    _load() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
            const valid = Array.isArray(saved) && saved.length === TILES
                && saved.every((g) => Array.isArray(g) && g.length === GENES.length && g.every(Number.isFinite));
            return valid ? saved : null;
        } catch {
            return null;
        }
    }

    _save() {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.genomes)); } catch { /* storage blocked */ }
    }

    frame({ time, vol }) {
        this.waves.forEach((wave, tile) => {
            const shown = this.solo < 0 || this.solo === tile;
            wave.opacity = shown ? 1 : 0;
            if (!shown) return;
            const genome = this.genomes[tile];
            const mode = genome[7], freq = genome[8], radius = genome[9], hue = genome[10];
            const scale = this.solo < 0 ? 0.5 : 1;
            const cx = this.solo < 0 ? ((tile % 2) - 0.5) * this.aspect : 0;
            const cy = this.solo < 0 ? 0.5 - Math.floor(tile / 2) : 0;
            const amp = 0.25 + 0.6 * vol;
            wave.width = this.solo < 0 ? 2.5 : 4;
            wave.fill((i, t) => {
                const w = this.waveAt(t) * amp;
                const a = t * TAU + time * 0.3;
                let x, y;
                if (mode === 0) {            // ring
                    const r = radius * (1 + w);
                    x = r * Math.cos(a); y = r * Math.sin(a);
                } else if (mode === 1) {     // line
                    x = (t * 2 - 1) * this.aspect * 0.8; y = w * radius * 1.5;
                } else if (mode === 2) {     // lissajous
                    x = radius * this.aspect * 0.8 * Math.sin(freq * a) * (1 + w);
                    y = radius * Math.sin((freq + 1) * a + time * 0.2) * (1 + w);
                } else {                     // flower
                    const r = radius * (0.55 + 0.45 * Math.cos(freq * a)) * (1 + w);
                    x = r * Math.cos(a); y = r * Math.sin(a);
                }
                return [cx + x * scale, cy + y * scale];
            });
            this.gradient((time * 0.04 + hue) % 1, wave.color);
        });
    }

    onDispose() {
        this.renderer.domElement.removeEventListener('pointerdown', this._onPointerDown);
        super.onDispose();
    }
}
