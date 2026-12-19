import { easeOutCubic } from './math.js';

/**
 * Runs `onUpdate(progress)` every animation frame for `duration` ms, with eased
 * progress from 0 to 1. Returns a cancel function.
 */
export function tween({ duration, onUpdate, ease = easeOutCubic }) {
    const start = performance.now();
    let rafId = 0;
    let cancelled = false;

    const step = (now) => {
        if (cancelled) return;
        const t = Math.min((now - start) / duration, 1);
        onUpdate(ease(t));
        if (t < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);

    return () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
    };
}

/**
 * Holds one running tween per key, cancelling the previous one when a new one
 * starts on the same key, so repeated clicks never fight each other.
 */
export class TweenChannel {
    constructor() {
        this._running = new Map();
    }

    start(key, options) {
        this.cancel(key);
        const cancel = tween({
            ...options,
            onUpdate: (t) => {
                options.onUpdate(t);
                if (t >= 1) this._running.delete(key);
            },
        });
        this._running.set(key, cancel);
    }

    cancel(key) {
        this._running.get(key)?.();
        this._running.delete(key);
    }

    cancelAll() {
        for (const cancel of this._running.values()) cancel();
        this._running.clear();
    }
}
