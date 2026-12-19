import { byId, formatTime, setPressed } from './dom.js';

const FLASH_MS = 3000;

/** Source buttons, playback, progress and volume. Driven by AudioEngine events. */
export class SourcePanel {
    constructor({ audio }) {
        this.audio = audio;
        this.fileName = '';
        this._dragging = false;
        this._lastSecond = -1;
        this._lastPercent = -1;
        this._flashTimer = 0;

        this.el = {
            mic: byId('btn-mic'),
            file: byId('btn-file'),
            input: byId('file-input'),
            play: byId('btn-toggle-play'),
            track: byId('track-name'),
            current: byId('current-time'),
            total: byId('total-duration'),
            fill: byId('progress-bar-fill'),
            slider: byId('progress-slider'),
            segments: [...document.querySelectorAll('.vol-segment')],
        };

        this._bindSource();
        this._bindTransport();
        this._bindVolume();

        audio.addEventListener('statechange', () => this.render());
        audio.addEventListener('error', (e) => this.flash(e.detail.message));
        this.render();
    }

    /** Per-frame progress update. Only touches the DOM when something visible changes. */
    tick() {
        if (this.audio.sourceType !== 'file') return;
        const duration = this.audio.duration;
        if (!duration) return;

        const current = this.audio.currentTime;
        const percent = Math.round((current / duration) * 1000) / 10;
        if (percent !== this._lastPercent) {
            this._lastPercent = percent;
            this.el.fill.style.width = `${percent}%`;
            if (!this._dragging) this.el.slider.value = percent;
        }
        const second = Math.floor(current);
        if (second !== this._lastSecond) {
            this._lastSecond = second;
            this.el.current.textContent = formatTime(current);
        }
    }

    /** Shows a message in the track box for a few seconds, then restores the normal label. */
    flash(message) {
        clearTimeout(this._flashTimer);
        this.el.track.textContent = message;
        this.el.track.classList.add('is-error');
        this._flashTimer = setTimeout(() => this.render(), FLASH_MS);
    }

    render() {
        const { audio, el } = this;
        const type = audio.sourceType;

        clearTimeout(this._flashTimer);
        el.track.classList.remove('is-error');
        setPressed(el.mic, type === 'mic');
        setPressed(el.file, type === 'file');

        el.play.disabled = type !== 'file';
        el.slider.disabled = type !== 'file';
        el.segments.forEach((seg) => { seg.disabled = type === 'mic'; });
        this._renderPlayIcon(type === 'file' && audio.isPlaying);

        el.fill.classList.toggle('mic-active', type === 'mic');
        el.track.title = type === 'file' ? this.fileName : '';
        this._lastPercent = this._lastSecond = -1;

        if (type === 'mic') {
            el.track.textContent = 'Microphone Input';
            el.current.textContent = el.total.textContent = '∞';
            el.fill.style.width = '100%';
        } else if (type === 'file') {
            el.track.textContent = this.fileName;
            el.total.textContent = formatTime(audio.duration);
            this.tick();
        } else {
            el.track.textContent = 'No source selected';
            el.current.textContent = el.total.textContent = '0:00';
            el.fill.style.width = '0%';
        }
    }

    _bindSource() {
        const { audio, el } = this;

        el.mic.addEventListener('click', async () => {
            try {
                const result = await audio.useMic();
                if (!result.ok) this.flash(result.reason);
            } catch (err) {
                console.error('[SourcePanel] Could not start the microphone.', err);
                this.flash('Audio is not supported here');
            }
        });

        el.file.addEventListener('click', () => el.input.click());
        el.input.addEventListener('change', async () => {
            const file = el.input.files[0];
            el.input.value = ''; // so picking the same file again still fires 'change'
            if (!file) return;
            this.fileName = file.name;
            try {
                await audio.useFile(file);
            } catch (err) {
                console.error('[SourcePanel] Could not play file.', err);
                this.flash('Could not play this file');
            }
        });
    }

    _bindTransport() {
        const { audio, el } = this;
        el.play.addEventListener('click', () => audio.toggle());

        el.slider.addEventListener('pointerdown', () => { this._dragging = true; });
        const endDrag = () => { this._dragging = false; };
        window.addEventListener('pointerup', endDrag);
        window.addEventListener('pointercancel', endDrag);
        el.slider.addEventListener('change', endDrag);

        el.slider.addEventListener('input', () => {
            const percent = Number(el.slider.value);
            el.fill.style.width = `${percent}%`;
            audio.seek((percent / 100) * audio.duration);
        });
    }

    _bindVolume() {
        const { audio, el } = this;
        const n = el.segments.length;
        el.segments.forEach((seg, i) => {
            seg.setAttribute('aria-label', `Volume ${i + 1} of ${n}`);
            seg.addEventListener('click', () => {
                audio.setVolume((i + 1) / n);
                this._renderVolume(i);
            });
        });
        this._renderVolume(Math.round(audio.volume * n) - 1);
    }

    _renderVolume(activeIndex) {
        this.el.segments.forEach((seg, i) => setPressed(seg, i <= activeIndex));
    }

    _renderPlayIcon(playing) {
        const btn = this.el.play;
        btn.querySelector('.icon-play')?.classList.toggle('hidden', playing);
        btn.querySelector('.icon-pause')?.classList.toggle('hidden', !playing);
        btn.title = playing ? 'Pause' : 'Play';
    }
}
