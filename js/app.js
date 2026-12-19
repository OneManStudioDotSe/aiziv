import { BACKGROUNDS, DEFAULTS, FAMILY_DEFAULTS, PALETTES, SPEED_STEPS, TIMINGS } from './config.js';
import { AudioEngine } from './core/AudioEngine.js';
import { AutoRotate } from './core/AutoRotate.js';
import { CameraManager } from './core/CameraManager.js';
import { SettingsStore } from './core/SettingsStore.js';
import { Stage } from './core/Stage.js';
import { VisualizerHost } from './core/VisualizerHost.js';
import { getGroups, getVisualizer } from './visualizers/registry.js';
import { byId, renderIcons } from './ui/dom.js';
import { FullscreenToggle } from './ui/Fullscreen.js';
import { PanelFit } from './ui/PanelFit.js';
import { SceneControls } from './ui/SceneControls.js';
import { SourcePanel } from './ui/SourcePanel.js';
import { StatsPanel } from './ui/StatsPanel.js';
import { VisualsPanel } from './ui/VisualsPanel.js';
import { ZenMode } from './ui/ZenMode.js';

const FRAME_60 = 1000 / 60;

/** Composition root: builds the pieces, wires them together and runs the render loop. */
class App {
    constructor() {
        // Speed / palette / background belong to the active visualizer's family.
        this.settings = new SettingsStore({
            defaults: DEFAULTS.params,
            familyDefaults: FAMILY_DEFAULTS,
            palettes: PALETTES,
            backgrounds: BACKGROUNDS,
            speedSteps: SPEED_STEPS,
        });
        this.family = getVisualizer(DEFAULTS.visualizer)?.group;
        this.params = this.settings.get(this.family);

        this.audio = new AudioEngine({ volume: DEFAULTS.volume });
        this.stage = new Stage(byId('main-canvas'), { background: BACKGROUNDS[this.params.background].color });
        this.camera = new CameraManager(this.stage.renderer.domElement);
        this.host = new VisualizerHost({
            scene: this.stage.scene,
            renderer: this.stage.renderer,
            cameraManager: this.camera,
        });
        this.host.setParams(this.params, this.palette, this.background);

        renderIcons();
        this.sourcePanel = new SourcePanel({ audio: this.audio });
        this.visualsPanel = new VisualsPanel({
            groups: getGroups(),
            palettes: PALETTES,
            backgrounds: BACKGROUNDS,
            speedSteps: SPEED_STEPS,
            params: this.params,
            onSelect: (id) => this.selectVisualizer(id),
            onParamChange: (key, value) => this.setParam(key, value),
            onAutoToggle: () => this.toggleAuto(),
            onShapeChange: (name) => this.setShape(name),
            onRemix: (on) => this.remix(on),
            onText: (text) => this.host.setText(text),
        });
        this.auto = new AutoRotate({ min: TIMINGS.autoRotateMin, max: TIMINGS.autoRotateMax });
        window.addEventListener('keydown', (e) => {
            if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.target.closest?.('textarea, [contenteditable], input:not([type="range"])')) return; // typing, not a shortcut
            if (e.key === 'r' || e.key === 'R') this.toggleAuto();
            if (e.key === 'm' || e.key === 'M') this.remix(true);
        });
        this.sceneControls = new SceneControls({ camera: this.camera });
        this.fullscreen = new FullscreenToggle({ button: byId('btn-fullscreen') });
        this.stats = new StatsPanel({ audio: this.audio, interval: TIMINGS.statsInterval });
        this.zen = new ZenMode({ timeout: TIMINGS.zenTimeout });
        this.panelFit = new PanelFit({ main: document.querySelector('.main-panel .panel-content'), visuals: byId('visuals-panel') });

        window.addEventListener('resize', () => this.onResize());

        // Reused every frame; visualizers read it during update() only.
        this.frame = { audio: this.audio.frame, time: 0, delta: 0, dt: 1, scaledTime: 0 };
        this._lastNow = null;

        this.selectVisualizer(DEFAULTS.visualizer);
        requestAnimationFrame((now) => this.tick(now));
    }

    get palette() {
        return PALETTES[this.params.palette].colors;
    }

    get background() {
        return BACKGROUNDS[this.params.background].color;
    }

    setShape(name) {
        this.host.setShape(name);
        this.visualsPanel.setShapes(this.host.shapes, this.host.active?.shape);
    }

    remix(on) {
        this.host.remix(on);
        this.visualsPanel.setRemix(this.host.canRemix, this.host.remixed);
    }

    toggleAuto() {
        this.auto.enabled = !this.auto.enabled;
        this.auto.reset();
        this.visualsPanel.setAuto(this.auto.enabled);
    }

    /** Auto-rotate: another visualizer from the current family, never the same one twice in a row. */
    rotate() {
        const family = getGroups().find((g) => g.name === this.family);
        const others = family?.visualizers.filter((v) => v.id !== this.host.activeId) ?? [];
        if (others.length) this.selectVisualizer(others[Math.floor(Math.random() * others.length)].id);
    }

    async selectVisualizer(id) {
        this.auto.reset();
        const loaded = await this.host.load(id);
        this.visualsPanel.setActive(this.host.activeId);
        if (!loaded) return;
        this.visualsPanel.showControls();
        this.visualsPanel.setShapes(this.host.shapes, this.host.active?.shape);
        this.visualsPanel.setRemix(this.host.canRemix, this.host.remixed);
        this.visualsPanel.setText(this.host.text);
        this.family = getVisualizer(id).group;
        this.applyParams(this.settings.get(this.family));
    }

    setParam(key, value) {
        const next = { ...this.params, [key]: value };
        this.settings.set(this.family, next);
        this.applyParams(next);
    }

    applyParams(next) {
        const prev = this.params;
        if (next.speed === prev.speed && next.palette === prev.palette && next.background === prev.background) return;
        this.params = next;
        if (next.background !== prev.background) this.stage.setBackground(this.background);
        this.host.setParams(this.params, this.palette, this.background);
        this.visualsPanel.setParams(this.params);
    }

    onResize() {
        this.stage.resize();
        this.camera.onResize();
        this.host.resize();
    }

    tick(now) {
        requestAnimationFrame((t) => this.tick(t));

        const rawDelta = this._lastNow == null ? FRAME_60 : now - this._lastNow;
        this._lastNow = now;
        const delta = Math.min(rawDelta, TIMINGS.maxFrameDelta);

        const frame = this.frame;
        frame.audio = this.audio.sample();
        frame.delta = delta;
        frame.dt = delta / FRAME_60;
        frame.time += delta;
        frame.scaledTime += delta * this.params.speed;

        if (this.auto.tick(delta, frame.audio)) this.rotate();
        this.host.update(frame);
        this.camera.update();
        this.stage.render(this.camera.activeCamera);
        this.sourcePanel.tick();
        this.stats.tick(rawDelta);
    }
}

new App();
