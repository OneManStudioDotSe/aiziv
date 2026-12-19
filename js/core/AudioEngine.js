import { AUDIO } from '../config.js';
import { clamp } from './math.js';

/**
 * One frame of analysed audio. AudioEngine reuses a single instance and
 * overwrites it every frame, so read from it during update() and don't keep
 * references to its arrays.
 */
export class AudioFrame {
    constructor(binCount, sampleCount = binCount * 2) {
        /** Byte magnitudes 0–255, one per FFT bin (low → high frequency). */
        this.frequency = new Uint8Array(binCount);
        /** Byte time-domain samples (the full FFT window), 128 = silence. */
        this.waveform = new Uint8Array(sampleCount).fill(128);
        /** Loudest bin, 0–1. */
        this.volume = 0;
        /** Loudest bin, raw 0–255. Handy for normalizing (value / peak). */
        this.peak = 0;
        /** Mean of all bins, 0–1. */
        this.energy = 0;
        /** Mean energy of named bands, 0–1 (ranges in config.AUDIO.bands). */
        this.bass = 0;
        this.mid = 0;
        this.treble = 0;
        /** True while a source is producing sound (file playing or mic live). */
        this.active = false;
    }

    /** Normalized (0–1) frequency value at relative position t (0–1) across the first `range` of the spectrum. */
    bin(t, range = 1) {
        const n = this.frequency.length;
        const i = Math.min(n - 1, Math.max(0, Math.floor(t * n * range)));
        return this.frequency[i] / 255;
    }

    _analyze(bandRanges) {
        const f = this.frequency;
        let max = 0;
        let sum = 0;
        for (let i = 0; i < f.length; i++) {
            const v = f[i];
            sum += v;
            if (v > max) max = v;
        }
        this.peak = max;
        this.volume = max / 255;
        this.energy = sum / (f.length * 255);

        for (const [name, [start, end]] of bandRanges) {
            let s = 0;
            for (let i = start; i < end; i++) s += f[i];
            this[name] = end > start ? s / ((end - start) * 255) : 0;
        }
    }

    _reset() {
        this.frequency.fill(0);
        this.waveform.fill(128);
        this.volume = this.peak = this.energy = 0;
        this.bass = this.mid = this.treble = 0;
        this.active = false;
    }
}

/**
 * Single source of truth for audio. Routing graph:
 *
 *   file:  <audio> → elementSource ─┬→ analyser            (tap for visuals)
 *                                    └→ gain → destination  (what you hear)
 *   mic:   micSource → analyser                             (never audible, so no feedback)
 *
 * The analyser sits before the volume gain, so visuals react the same at any volume.
 *
 * Events (EventTarget): 'statechange' when source, play state or duration changes,
 * 'error' with `event.detail.message`.
 */
export class AudioEngine extends EventTarget {
    constructor({ volume = 1 } = {}) {
        super();
        this.ctx = null;
        this.analyser = null;
        this.gain = null;
        this.elementSource = null;
        this.micSource = null;
        this.stream = null;
        this.sourceType = 'none'; // 'none' | 'file' | 'mic'

        this._volume = volume;
        this._elementTapped = false;
        this._objectUrl = null;
        this._bandRanges = [];
        this.frame = new AudioFrame(AUDIO.fftSize / 2, AUDIO.fftSize);

        this.element = new Audio();
        this.element.preload = 'auto';
        for (const type of ['play', 'pause', 'ended', 'durationchange', 'loadedmetadata']) {
            this.element.addEventListener(type, () => this._emit('statechange'));
        }
        this.element.addEventListener('error', () => {
            if (this.sourceType === 'file') this._emitError('This file could not be decoded');
        });
    }

    // --- Sources -----------------------------------------------------------

    async useFile(file) {
        await this._ensureContext();
        this._stopMic();

        if (!this.elementSource) {
            // A media element can only ever have one source node, so create it once.
            this.elementSource = this.ctx.createMediaElementSource(this.element);
            this.elementSource.connect(this.gain);
        }
        if (!this._elementTapped) {
            this.elementSource.connect(this.analyser);
            this._elementTapped = true;
        }

        if (this._objectUrl) URL.revokeObjectURL(this._objectUrl);
        this._objectUrl = URL.createObjectURL(file);
        this.element.src = this._objectUrl;
        this.sourceType = 'file';
        this._emit('statechange');
        await this.play();
    }

    /** Resolves to { ok: true } or { ok: false, reason }. The current source keeps playing on failure. */
    async useMic() {
        await this._ensureContext();

        if (!navigator.mediaDevices?.getUserMedia) {
            return { ok: false, reason: 'Microphone needs HTTPS or localhost' };
        }

        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (err) {
            const reason = err.name === 'NotAllowedError' ? 'Microphone access denied' : 'Microphone unavailable';
            return { ok: false, reason };
        }

        this.element.pause();
        if (this._elementTapped) {
            this.elementSource.disconnect(this.analyser);
            this._elementTapped = false;
        }
        this._stopMic();

        this.stream = stream;
        this.micSource = this.ctx.createMediaStreamSource(stream);
        this.micSource.connect(this.analyser);
        stream.getAudioTracks().forEach((track) => {
            track.addEventListener('ended', () => {
                if (this.stream !== stream) return;
                this._stopMic();
                this.sourceType = 'none';
                this._emit('statechange');
            });
        });

        this.sourceType = 'mic';
        this._emit('statechange');
        return { ok: true };
    }

    // --- Transport (file source only) -------------------------------------

    async play() {
        if (this.sourceType !== 'file') return;
        try {
            await this.element.play();
        } catch (err) {
            // AbortError just means a newer load/pause interrupted this play().
            if (err.name !== 'AbortError') this._emitError('Playback failed');
        }
    }

    pause() {
        this.element.pause();
    }

    toggle() {
        if (this.sourceType !== 'file') return;
        if (this.element.paused) this.play();
        else this.pause();
    }

    seek(seconds) {
        const d = this.duration;
        if (d > 0) this.element.currentTime = clamp(seconds, 0, d);
    }

    setVolume(value) {
        this._volume = clamp(value, 0, 1);
        if (this.gain) this.gain.gain.setTargetAtTime(this._volume, this.ctx.currentTime, 0.015);
    }

    // --- State -------------------------------------------------------------

    get volume() { return this._volume; }

    get isPlaying() {
        if (this.sourceType === 'mic') return true;
        if (this.sourceType === 'file') return !this.element.paused && !this.element.ended;
        return false;
    }

    get currentTime() { return this.element.currentTime || 0; }

    get duration() {
        const d = this.element.duration;
        return Number.isFinite(d) ? d : 0;
    }

    /** Estimated output latency in ms, or null before the context exists. */
    get latencyMs() {
        if (!this.ctx) return null;
        return ((this.ctx.baseLatency || 0) + (this.ctx.outputLatency || 0)) * 1000;
    }

    /** Reads the analyser once and returns the shared AudioFrame. Call once per animation frame. */
    sample() {
        const frame = this.frame;
        if (!this.analyser) return frame;
        this.analyser.getByteFrequencyData(frame.frequency);
        this.analyser.getByteTimeDomainData(frame.waveform);
        frame._analyze(this._bandRanges);
        frame.active = this.isPlaying;
        return frame;
    }

    // --- Internals ---------------------------------------------------------

    async _ensureContext() {
        if (!this.ctx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            // Native sample rate on purpose: forcing one breaks mic input in Firefox.
            this.ctx = new Ctx({ latencyHint: 'interactive' });

            this.analyser = this.ctx.createAnalyser();
            this.analyser.fftSize = AUDIO.fftSize;
            this.analyser.smoothingTimeConstant = AUDIO.smoothing;

            this.gain = this.ctx.createGain();
            this.gain.gain.value = this._volume;
            this.gain.connect(this.ctx.destination);

            const binHz = this.ctx.sampleRate / AUDIO.fftSize;
            const binCount = this.analyser.frequencyBinCount;
            this._bandRanges = Object.entries(AUDIO.bands).map(([name, [lo, hi]]) => [
                name,
                [Math.min(binCount, Math.floor(lo / binHz)), Math.min(binCount, Math.ceil(hi / binHz))],
            ]);
        }
        if (this.ctx.state === 'suspended') await this.ctx.resume();
    }

    _stopMic() {
        if (this.micSource) {
            this.micSource.disconnect();
            this.micSource = null;
        }
        if (this.stream) {
            this.stream.getTracks().forEach((t) => t.stop());
            this.stream = null;
        }
        if (this.sourceType === 'mic') this.frame._reset();
    }

    _emit(type) {
        this.dispatchEvent(new Event(type));
    }

    _emitError(message) {
        this.dispatchEvent(new CustomEvent('error', { detail: { message } }));
    }
}
