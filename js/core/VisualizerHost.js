import { TIMINGS } from '../config.js';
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
 * - Morphing: if the next visualizer has morphFrom(previous) and it returns true,
 *   the previous one keeps running underneath while the two crossfade through
 *   setFade(0–1). MilkdropBase uses this to carry the old image into the new preset.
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
        this._outgoing = null; // previous visualizer, while a morph is running
        this._morph = 1;
    }

    setParams(params, palette, background) {
        this._params = params;
        this._palette = palette;
        this._background = background;
        this._safely('setParams', () => this.active?.setParams(params, palette, background));
        this._safely('setParams', () => this._outgoing?.setParams(params, palette, background));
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

        this._endMorph(); // at most two visualizers are ever alive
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

        let morphing = false;
        if (previous && !this._failed && typeof next.morphFrom === 'function') {
            this._safely('morphFrom', () => { morphing = next.morphFrom(previous) === true; });
        }
        if (morphing) {
            this._outgoing = previous;
            this._morph = 0;
            next.setFade(0);
        } else if (previous) {
            this._safely('dispose', () => previous.dispose(this.scene));
        }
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
            if (this._outgoing) this._stepMorph(frame);
        } catch (err) {
            this._failed = true;
            console.error(`[VisualizerHost] "${this.activeId}" threw in update() and was paused.`, err);
        }
    }

    resize() {
        const viewport = this.cameraManager.getViewport();
        this._safely('onResize', () => this.active?.resize(viewport));
        this._safely('onResize', () => this._outgoing?.resize(viewport));
    }

    _stepMorph(frame) {
        this._morph = Math.min(1, this._morph + frame.delta / TIMINGS.morph);
        const t = this._morph * this._morph * (3 - 2 * this._morph); // smoothstep
        this._outgoing.update(frame);
        this._outgoing.setFade(1 - t);
        this.active.setFade(t);
        if (this._morph >= 1) this._endMorph();
    }

    _endMorph() {
        const outgoing = this._outgoing;
        if (!outgoing) return;
        this._outgoing = null;
        this._morph = 1;
        this._safely('dispose', () => outgoing.dispose(this.scene));
        this._safely('setFade', () => this.active?.setFade?.(1));
    }

    _safely(label, fn) {
        try {
            fn();
        } catch (err) {
            console.error(`[VisualizerHost] "${this.activeId}" threw in ${label}().`, err);
        }
    }
}
