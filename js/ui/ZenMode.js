const ACTIVITY_EVENTS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'];

/** Adds `zen-active` to <body> after `timeout` ms without mouse, touch or keyboard activity. */
export class ZenMode {
    constructor({ timeout }) {
        this.timeout = timeout;
        this._timer = 0;
        this._active = false;

        const wake = () => this.wake();
        for (const type of ACTIVITY_EVENTS) {
            window.addEventListener(type, wake, { passive: true });
        }
        this.wake();
    }

    wake() {
        if (this._active) {
            this._active = false;
            document.body.classList.remove('zen-active');
        }
        clearTimeout(this._timer);
        this._timer = setTimeout(() => {
            this._active = true;
            document.body.classList.add('zen-active');
        }, this.timeout);
    }
}
