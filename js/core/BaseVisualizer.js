import * as THREE from 'three';

/**
 * Base class for every visualizer. See _docs/ADDING_VISUALIZERS.md.
 *
 * Subclasses override (all optional):
 *   static descriptor = { camera: { preset, ...overrides } }
 *   init(ctx)            build objects; add them with this.add(obj). ctx = { camera, renderer, viewport }
 *   update(frame)        every animation frame. frame = { audio, time, delta, dt, scaledTime }
 *   onParamsChanged()    speed, palette or background changed; also runs once right after init()
 *                        (read this.params, this.palette, this.background / this.isDarkBackground)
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
        const { r, g, b } = _tmpColor.setHex(this.background); // linear RGB
        return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.18;
    }

    /** Writes a smooth gradient through the whole palette at t (0–1) into `target`. */
    gradient(t, target = new THREE.Color()) {
        const p = this.palette;
        const scaled = t * p.length;
        const from = Math.floor(scaled) % p.length;
        const to = (from + 1) % p.length;
        return target.setHex(p[from]).lerp(_tmpColor.setHex(p[to]), scaled % 1);
    }

    // --- Host API (called by VisualizerHost, don't override) ---------------

    setParams(params, palette, background = this.background) {
        this.params = params;
        this.palette = palette;
        this.background = background;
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

const _tmpColor = new THREE.Color();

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
