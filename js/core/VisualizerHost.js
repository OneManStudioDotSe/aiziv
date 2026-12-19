import { getVisualizer } from '../visualizers/registry.js';

/**
 * Loads, mounts, updates and disposes visualizers. One is active at a time.
 *
 * - Loading is race-safe: if another load starts while a module is still
 *   downloading, the older load is dropped and never mounted.
 * - The current visualizer keeps running until the next one mounts, so a
 *   failed load never leaves a blank screen.
 * - A visualizer that throws in update() is logged once and paused instead of
 *   spamming the console every frame.
 */
export class VisualizerHost extends EventTarget {
    constructor({ scene, renderer, cameraManager }) {
        super();
        this.scene = scene;
        this.renderer = renderer;
        this.cameraManager = cameraManager;
        this.active = null;
        this.activeId = null;
        this._params = null;
        this._palette = null;
        this._background = undefined;
        this._loadToken = 0;
        this._failed = false;
    }

    setParams(params, palette, background) {
        this._params = params;
        this._palette = palette;
        this._background = background;
        this._safely('setParams', () => this.active?.setParams(params, palette, background));
    }

    async load(id) {
        const token = ++this._loadToken;
        const entry = getVisualizer(id);
        if (!entry) {
            console.error(`[VisualizerHost] No visualizer registered with id "${id}".`);
            return false;
        }

        let VisualizerClass;
        try {
            VisualizerClass = (await entry.load()).default;
        } catch (err) {
            console.error(`[VisualizerHost] Failed to load "${id}".`, err);
            return false;
        }
        if (token !== this._loadToken) return false; // a newer load() superseded this one

        const next = new VisualizerClass();
        const previous = this.active;
        const previousCamera = previous?.constructor.descriptor?.camera;

        try {
            this.cameraManager.apply(VisualizerClass.descriptor?.camera);
            next.setParams(this._params, this._palette, this._background);
            next.mount(this.scene, {
                camera: this.cameraManager.activeCamera,
                renderer: this.renderer,
                viewport: this.cameraManager.getViewport(),
            });
        } catch (err) {
            console.error(`[VisualizerHost] "${id}" failed to initialize.`, err);
            try { next.dispose(this.scene); } catch { /* already broken */ }
            if (previous) this.cameraManager.apply(previousCamera);
            return false;
        }

        if (previous) this._safely('dispose', () => previous.dispose(this.scene));
        this.active = next;
        this.activeId = id;
        this._failed = false;
        this.dispatchEvent(new CustomEvent('change', { detail: { id } }));
        return true;
    }

    update(frame) {
        if (!this.active || this._failed) return;
        try {
            this.active.update(frame);
        } catch (err) {
            this._failed = true;
            console.error(`[VisualizerHost] "${this.activeId}" threw in update() and was paused.`, err);
        }
    }

    resize() {
        const viewport = this.cameraManager.getViewport();
        this._safely('onResize', () => this.active?.resize(viewport));
    }

    _safely(label, fn) {
        try {
            fn();
        } catch (err) {
            console.error(`[VisualizerHost] "${this.activeId}" threw in ${label}().`, err);
        }
    }
}
