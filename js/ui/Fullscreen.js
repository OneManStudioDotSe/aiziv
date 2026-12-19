/**
 * Fullscreen toggle: a button plus the F key. Hidden where the browser can't go
 * fullscreen (e.g. iPhone Safari). Esc leaving fullscreen is handled by the browser;
 * the button follows along via the change event.
 */
export class FullscreenToggle {
    constructor({ button, target = document.documentElement }) {
        this.button = button;
        this.target = target;
        if (!button) return;
        if (!(document.fullscreenEnabled ?? document.webkitFullscreenEnabled)) {
            button.classList.add('hidden');
            return;
        }

        button.addEventListener('click', () => this.toggle());
        window.addEventListener('keydown', (e) => {
            if (e.key !== 'f' && e.key !== 'F') return;
            if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.target.closest?.('textarea, [contenteditable], input:not([type="range"])')) return;
            this.toggle();
        });
        for (const type of ['fullscreenchange', 'webkitfullscreenchange']) {
            document.addEventListener(type, () => this._sync());
        }
        this._sync();
    }

    get active() {
        return Boolean(document.fullscreenElement ?? document.webkitFullscreenElement);
    }

    toggle() {
        const [owner, method] = this.active
            ? [document, document.exitFullscreen ?? document.webkitExitFullscreen]
            : [this.target, this.target.requestFullscreen ?? this.target.webkitRequestFullscreen];
        Promise.resolve(method?.call(owner))
            .catch((err) => console.warn('[ui] Fullscreen request was refused:', err.message));
    }

    _sync() {
        const on = this.active;
        this.button.querySelector('.icon-maximize')?.classList.toggle('hidden', on);
        this.button.querySelector('.icon-minimize')?.classList.toggle('hidden', !on);
        this.button.title = on ? 'Exit Fullscreen (F)' : 'Fullscreen (F)';
        this.button.setAttribute('aria-pressed', String(on));
    }
}
