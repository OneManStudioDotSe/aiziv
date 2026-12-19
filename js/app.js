import { BACKGROUNDS, DEFAULTS, PALETTES, SPEED_STEPS, TIMINGS } from './config.js';
import { AudioEngine } from './core/AudioEngine.js';
import { CameraManager } from './core/CameraManager.js';
import { Stage } from './core/Stage.js';
import { VisualizerHost } from './core/VisualizerHost.js';
import { getGroups } from './visualizers/registry.js';
import { byId, renderIcons } from './ui/dom.js';
import { SceneControls } from './ui/SceneControls.js';
import { SourcePanel } from './ui/SourcePanel.js';
import { StatsPanel } from './ui/StatsPanel.js';
import { VisualsPanel } from './ui/VisualsPanel.js';
import { ZenMode } from './ui/ZenMode.js';

const FRAME_60 = 1000 / 60;

/** Composition root: builds the pieces, wires them together and runs the render loop. */
class App {
    constructor() {
        this.params = { ...DEFAULTS.params };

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
        });
        this.sceneControls = new SceneControls({ camera: this.camera });
        this.stats = new StatsPanel({ audio: this.audio, interval: TIMINGS.statsInterval });
        this.zen = new ZenMode({ timeout: TIMINGS.zenTimeout });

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

    async selectVisualizer(id) {
        const loaded = await this.host.load(id);
        this.visualsPanel.setActive(this.host.activeId);
        if (loaded) this.visualsPanel.showControls();
    }

    setParam(key, value) {
        this.params = { ...this.params, [key]: value };
        if (key === 'background') this.stage.setBackground(this.background);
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

        this.host.update(frame);
        this.camera.update();
        this.stage.render(this.camera.activeCamera);
        this.sourcePanel.tick();
        this.stats.tick(rawDelta);
    }
}

new App();
