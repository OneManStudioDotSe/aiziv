import * as THREE from 'three';
import { isDark, legiblePalette, luminance, mixHue, vividPair } from './color.js';

/**
 * Base class for every visualizer. See _docs/ADDING_VISUALIZERS.md.
 *
 * Subclasses override (all optional):
 *   static descriptor = { camera: { preset, ...overrides } }
 *   init(ctx)            build objects; add them with this.add(obj). ctx = { camera, renderer, viewport }
 *   update(frame)        every animation frame. frame = { audio, time, delta, dt, scaledTime }
 *   onParamsChanged()    speed, palette or background changed; also runs once right after init()
 *                        (read this.params, this.palette, this.background / this.isDarkBackground)
 *
 * this.palette is the chosen palette made legible on the current background: a color
 * that would vanish into it is replaced with black (light backgrounds) or white (dark).
 *   onResize(viewport)   window resized
 *   onDispose()          free anything that isn't under this.root (textures, render targets, listeners)
 *
 * Everything added under this.root is removed and disposed automatically.
 */
export class BaseVisualizer {
    static descriptor = { camera: { preset: 'front-3d' } };

    constructor() {
        this.root = new THREE.Group();
        this.params = { speed: 3 };
        this.palette = [0xff3e00, 0x00ffcc, 0xffffff];
        this.background = 0xf0f0f0;
        this.mounted = false;
    }

    // --- Hooks (override) --------------------------------------------------

    init(ctx) {}
    update(frame) {}
    onParamsChanged() {}
    onResize(viewport) {}
    onDispose() {}

    // --- Helpers -----------------------------------------------------------

    /** Adds objects under this.root and returns the first one. */
    add(...objects) {
        this.root.add(...objects);
        return objects[0];
    }

    /** Palette color as a hex number, wrapping around the palette. */
    color(index) {
        const p = this.palette;
        return p[((index % p.length) + p.length) % p.length];
    }

    /** True when the scene background is dark enough for glow (additive blending) to read well. */
    get isDarkBackground() {
        return isDark(this.background);
    }

    /**
     * [from, to] hex colors for a two-color blend that stays vivid: two saturated palette
     * colors, or dark-to-bright of the only one. Pair with mixHue() from core/color.js.
     */
    blendRange() {
        return vividPair(this.palette);
    }

    /** The palette color with the most contrast against the background, for small or thin marks. */
    standoutColor() {
        const bg = luminance(this.background);
        const contrast = (hex) => {
            const l = luminance(hex);
            return (Math.max(l, bg) + 0.05) / (Math.min(l, bg) + 0.05);
        };
        return this.palette.reduce((best, c) => (contrast(c) > contrast(best) ? c : best));
    }

    /** Writes a smooth gradient through the whole palette at t (0–1) into `target`, blending through hue. */
    gradient(t, target = new THREE.Color()) {
        const p = this.palette;
        const scaled = t * p.length;
        const from = Math.floor(scaled) % p.length;
        const to = (from + 1) % p.length;
        return mixHue(_tmpFrom.setHex(p[from]), _tmpTo.setHex(p[to]), scaled % 1, target);
    }

    // --- Host API (called by VisualizerHost, don't override) ---------------

    setParams(params, palette, background = this.background) {
        this.params = params;
        this.background = background;
        this.palette = legiblePalette(palette, background);
        if (this.mounted) this.onParamsChanged();
    }

    mount(scene, ctx) {
        scene.add(this.root);
        this.init(ctx);
        this.mounted = true;
        this.onParamsChanged();
    }

    resize(viewport) {
        if (this.mounted) this.onResize(viewport);
    }

    dispose(scene) {
        this.onDispose();
        scene.remove(this.root);
        disposeTree(this.root);
        this.root.clear();
        this.mounted = false;
    }
}

const _tmpFrom = new THREE.Color();
const _tmpTo = new THREE.Color();

/** Disposes every geometry, material and material texture under `root`, each once. */
export function disposeTree(root) {
    const seen = new Set();
    const free = (resource) => {
        if (resource && !seen.has(resource)) {
            seen.add(resource);
            resource.dispose();
        }
    };
    root.traverse((obj) => {
        free(obj.geometry);
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const material of materials) {
            if (!material) continue;
            for (const value of Object.values(material)) {
                if (value?.isTexture) free(value);
            }
            free(material);
        }
        if (obj.isInstancedMesh) obj.dispose();
    });
}
