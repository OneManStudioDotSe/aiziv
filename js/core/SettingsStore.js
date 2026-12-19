const STORAGE_KEY = 'vizia.settings.v1';

/**
 * Speed, palette and background for each visualizer family (registry `group`).
 * A family starts from its own defaults, and changes made while one of its
 * visualizers is showing stick to that family. Choices are saved in localStorage
 * by palette and background *name*, so reordering config.js can't scramble them.
 *
 * Params handed out are the app's usual shape: { speed: 1–N, palette: index, background: index }.
 */
export class SettingsStore {
    constructor({ defaults, familyDefaults = {}, palettes, backgrounds, speedSteps, storage = browserStorage() }) {
        this.palettes = palettes;
        this.backgrounds = backgrounds;
        this.speedSteps = speedSteps;
        this.storage = storage;
        this.base = defaults;
        this.familyDefaults = familyDefaults;
        this.saved = this._load();
    }

    /** The family's current params: its saved choices over its defaults. */
    get(family) {
        const params = { ...this.base, ...this._resolve(this.familyDefaults[family]) };
        return { ...params, ...this._resolve(this.saved[family]) };
    }

    /** Remembers params for a family. */
    set(family, params) {
        this.saved[family] = {
            speed: params.speed,
            palette: this.palettes[params.palette]?.name,
            background: this.backgrounds[params.background]?.name,
        };
        this._save();
    }

    // Named settings → indices. Unknown names and out-of-range speeds are dropped,
    // so stale or hand-edited storage falls back to defaults instead of breaking.
    _resolve(named) {
        if (!named) return {};
        const out = {};
        if (Number.isInteger(named.speed) && named.speed >= 1 && named.speed <= this.speedSteps) out.speed = named.speed;
        const palette = this.palettes.findIndex((p) => p.name === named.palette);
        if (palette >= 0) out.palette = palette;
        const background = this.backgrounds.findIndex((b) => b.name === named.background);
        if (background >= 0) out.background = background;
        return out;
    }

    _load() {
        try {
            const data = JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? '{}');
            return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
        } catch {
            return {};
        }
    }

    _save() {
        try {
            this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.saved));
        } catch {
            // Storage full or blocked: settings still work for this session.
        }
    }
}

/** localStorage, or null where it's blocked (some private modes, sandboxed iframes). */
function browserStorage() {
    try {
        return window.localStorage;
    } catch {
        return null;
    }
}
