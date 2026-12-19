import { byId } from './dom.js';

/** FPS averaged over an interval, plus the audio context's output latency. */
export class StatsPanel {
    constructor({ audio, interval }) {
        this.audio = audio;
        this.interval = interval;
        this.fps = byId('fps');
        this.latency = byId('latency');
        this._frames = 0;
        this._elapsed = 0;
    }

    /** `delta` is the real (unclamped) frame time in ms. */
    tick(delta) {
        this._frames++;
        this._elapsed += delta;
        if (this._elapsed < this.interval) return;

        this.fps.textContent = `FPS: ${Math.round((this._frames * 1000) / this._elapsed)}`;
        const ms = this.audio.latencyMs;
        this.latency.textContent = ms == null ? 'LATENCY: --ms' : `LATENCY: ${Math.round(ms)}ms`;
        this._frames = 0;
        this._elapsed = 0;
    }
}
