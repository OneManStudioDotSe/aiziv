/**
 * Decides when to move on to another visualizer, Winamp style: after `min` ms it
 * waits for the next bass hit so the change lands on the beat, and after `max` ms
 * it stops waiting (quiet passages, silence).
 */
export class AutoRotate {
    constructor({ min, max }) {
        this.min = min;
        this.max = max;
        this.enabled = false;
        this._elapsed = 0;
        this._bassAverage = 0;
    }

    /** Restarts the countdown, e.g. after the user picks a visualizer by hand. */
    reset() {
        this._elapsed = 0;
    }

    /** Call every frame. Returns true on the frame a switch is due. */
    tick(delta, audio) {
        this._bassAverage += (audio.bass - this._bassAverage) * 0.02;
        if (!this.enabled) return false;
        this._elapsed += delta;
        if (this._elapsed < this.min) return false;
        const onBeat = audio.bass > 0.08 && audio.bass > this._bassAverage * 1.3;
        if (!onBeat && this._elapsed < this.max) return false;
        this._elapsed = 0;
        return true;
    }
}
