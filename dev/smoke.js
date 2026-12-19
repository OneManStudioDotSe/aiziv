import * as THREE from 'three';
import { AUDIO, BACKGROUNDS, DEFAULTS, FAMILY_DEFAULTS, PALETTES, SPEED_STEPS } from '../js/config.js';
import { AudioEngine, AudioFrame } from '../js/core/AudioEngine.js';
import { CameraManager } from '../js/core/CameraManager.js';
import { legiblePalette, mixHue, vividPair } from '../js/core/color.js';
import { SettingsStore } from '../js/core/SettingsStore.js';
import { VisualizerHost } from '../js/core/VisualizerHost.js';
import { getGroups, VISUALIZERS } from '../js/visualizers/registry.js';

const FRAMES = 120;
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setSize(320, 180, false);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf0f0f0);
scene.add(new THREE.AmbientLight(0xffffff, 0.5));
const cameraManager = new CameraManager(canvas);

// Visualizers that want a camera get "no camera" here, so the test never asks for permission.
if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Not available in the smoke test', 'NotAllowedError'));

// --- Helpers -------------------------------------------------------------

const logged = [];
for (const level of ['error', 'warn']) {
    const original = console[level].bind(console);
    console[level] = (...args) => {
        logged.push(`${level}: ${args.map((a) => (a instanceof Error ? a.message : String(a))).join(' ')}`);
        original(...args);
    };
}

function addRow(tableId, name, ok, details) {
    const row = document.createElement('tr');
    for (const [text, cls] of [[name], [ok ? 'PASS' : 'FAIL', ok ? 'pass' : 'fail'], [details]]) {
        const cell = document.createElement('td');
        cell.textContent = text;
        if (cls) cell.className = cls;
        row.append(cell);
    }
    document.querySelector(`#${tableId} tbody`).append(row);
}

const nextPaint = () => new Promise((r) => requestAnimationFrame(() => r()));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const binHz = 48000 / AUDIO.fftSize;
const bandRanges = Object.entries(AUDIO.bands).map(([name, [lo, hi]]) => [name, [Math.floor(lo / binHz), Math.ceil(hi / binHz)]]);

/** Silence, then a moving spectral peak with a sine waveform, then everything at full scale. */
function syntheticAudio(frame, i) {
    const n = frame.frequency.length;
    if (i < 30) {
        frame._reset();
        return frame;
    }
    if (i < 90) {
        const center = ((i - 30) / 60) * n * 0.5;
        for (let b = 0; b < n; b++) frame.frequency[b] = 255 * Math.exp(-((b - center) ** 2) / (2 * 40 ** 2));
        const w = frame.waveform;
        for (let b = 0; b < w.length; b++) w[b] = 128 + 100 * Math.sin((b / w.length) * Math.PI * 16 + i);
    } else {
        frame.frequency.fill(255);
        for (let b = 0; b < frame.waveform.length; b++) frame.waveform[b] = b % 2 ? 255 : 0;
    }
    frame._analyze(bandRanges);
    frame.active = true;
    return frame;
}

function findNonFinite(root) {
    let bad = null;
    root.traverse((obj) => {
        if (bad) return;
        const values = [...obj.position.toArray(), ...obj.scale.toArray(), ...obj.rotation.toArray().slice(0, 3)];
        if (values.some((v) => !Number.isFinite(v))) bad = obj.type;
    });
    return bad;
}

const memory = () => ({
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    children: scene.children.length,
});

// --- Visualizer lifecycle checks --------------------------------------------

async function testVisualizer(entry) {
    const problems = [];
    logged.length = 0;
    const before = memory();
    const audio = new AudioFrame(AUDIO.fftSize / 2);
    let viz = null;

    try {
        const Visualizer = (await entry.load()).default;
        if (typeof Visualizer !== 'function') throw new Error('module has no default export class');

        cameraManager.apply(Visualizer.descriptor?.camera);
        viz = new Visualizer();
        let params = { speed: 3, palette: 0, background: 0 };
        viz.setParams(params, PALETTES[0].colors);
        viz.mount(scene, { camera: cameraManager.activeCamera, renderer, viewport: cameraManager.getViewport() });

        const frame = { audio, time: 0, delta: 0, dt: 1, scaledTime: 0 };
        for (let i = 0; i < FRAMES; i++) {
            if (i >= 40 && i < 40 + SPEED_STEPS * PALETTES.length) {
                const k = i - 40;
                params = { speed: (k % SPEED_STEPS) + 1, palette: k % PALETTES.length, background: k % BACKGROUNDS.length };
                viz.setParams(params, PALETTES[params.palette].colors, BACKGROUNDS[params.background].color);
            }
            if (i === 80) viz.resize(cameraManager.getViewport());

            frame.delta = i % 25 === 24 ? 50 : 1000 / 60; // include some long frames
            frame.dt = frame.delta / (1000 / 60);
            frame.time += frame.delta;
            frame.scaledTime += frame.delta * params.speed;
            frame.audio = syntheticAudio(audio, i);
            viz.update(frame);
            cameraManager.update();
            renderer.render(scene, cameraManager.activeCamera);
            if (i % 30 === 0) await nextPaint();
        }

        const bad = findNonFinite(viz.root);
        if (bad) problems.push(`non-finite transform on a ${bad}`);
    } catch (err) {
        problems.push(`threw: ${err.message}`);
        console.error(err);
    }

    try {
        viz?.dispose(scene);
        renderer.render(scene, cameraManager.activeCamera);
    } catch (err) {
        problems.push(`dispose threw: ${err.message}`);
    }

    const after = memory();
    for (const key of Object.keys(before)) {
        if (after[key] !== before[key]) problems.push(`${key} ${before[key]} → ${after[key]}`);
    }
    problems.push(...logged.filter((l) => !l.includes('Lucide')));
    return problems;
}

// --- Host checks --------------------------------------------------------------

async function testHost() {
    const problems = [];
    logged.length = 0;
    const before = scene.children.length;
    const host = new VisualizerHost({ scene, renderer, cameraManager });
    host.setParams({ speed: 3, palette: 0, background: 0 }, PALETTES[0].colors);

    // Fire three loads without waiting: only the last may end up mounted.
    const ids = VISUALIZERS.slice(0, 3).map((v) => v.id);
    await Promise.all(ids.map((id) => host.load(id)));
    if (host.activeId !== ids[2]) problems.push(`race: active is "${host.activeId}", expected "${ids[2]}"`);
    if (scene.children.length !== before + 1) problems.push(`race: ${scene.children.length - before} visualizer roots in scene, expected 1`);

    logged.length = 0;
    const ok = await host.load('does-not-exist');
    if (ok || host.activeId !== ids[2]) problems.push('unknown id replaced the active visualizer');
    if (!logged.some((l) => l.includes('does-not-exist'))) problems.push('unknown id was not reported');

    host.active?.dispose(scene);
    return problems;
}

// --- Settings and color checks ----------------------------------------------

function testSettings() {
    const problems = [];
    const check = (ok, message) => { if (!ok) problems.push(message); };
    const index = (list, name) => list.findIndex((x) => x.name === name);

    const data = new Map();
    const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
    const make = () => new SettingsStore({
        defaults: DEFAULTS.params, familyDefaults: FAMILY_DEFAULTS,
        palettes: PALETTES, backgrounds: BACKGROUNDS, speedSteps: SPEED_STEPS, storage,
    });

    // Every family in the registry has defaults, and they name real palettes/backgrounds.
    const families = getGroups().map((g) => g.name);
    for (const family of families) {
        const d = FAMILY_DEFAULTS[family];
        if (!d) { problems.push(`no FAMILY_DEFAULTS entry for "${family}"`); continue; }
        check(index(PALETTES, d.palette) >= 0, `${family}: unknown palette "${d.palette}"`);
        check(index(BACKGROUNDS, d.background) >= 0, `${family}: unknown background "${d.background}"`);
        const got = make().get(family);
        check(got.palette === index(PALETTES, d.palette) && got.background === index(BACKGROUNDS, d.background) && got.speed === d.speed,
            `${family}: defaults not applied`);
    }

    // A change sticks to its family only, and survives a reload.
    const [a, b] = families;
    const store = make();
    const bBefore = JSON.stringify(store.get(b));
    const changed = { ...store.get(a), speed: 1, palette: (store.get(a).palette + 1) % PALETTES.length };
    store.set(a, changed);
    check(store.get(a).palette === changed.palette && store.get(a).speed === 1, 'change not remembered');
    check(JSON.stringify(store.get(b)) === bBefore, 'change leaked into another family');
    check(make().get(a).palette === changed.palette, 'change not restored after reload');

    // Corrupt or stale storage falls back to defaults instead of breaking.
    data.set('vizia.settings.v1', '{not json');
    check(JSON.stringify(make().get(a)) === JSON.stringify(new SettingsStore({
        defaults: DEFAULTS.params, familyDefaults: FAMILY_DEFAULTS,
        palettes: PALETTES, backgrounds: BACKGROUNDS, speedSteps: SPEED_STEPS, storage: null,
    }).get(a)), 'corrupt storage not ignored');
    data.set('vizia.settings.v1', JSON.stringify({ [a]: { speed: 99, palette: 'Gone', background: 'Dark' } }));
    const stale = make().get(a);
    check(stale.speed === FAMILY_DEFAULTS[a].speed && stale.palette === index(PALETTES, FAMILY_DEFAULTS[a].palette),
        'stale values not dropped');
    check(stale.background === index(BACKGROUNDS, 'Dark'), 'valid saved value not kept');

    // Colors: nothing vanishes into the background, and blends stay vivid.
    const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
    const pal = (name) => PALETTES[index(PALETTES, name)].colors;
    const bg = (name) => BACKGROUNDS[index(BACKGROUNDS, name)].color;
    check(legiblePalette(pal('Construction'), bg('Safety Yellow'))[0] === 0x000000, 'yellow on Safety Yellow not swapped for black');
    check(legiblePalette(pal('Construction'), bg('Dark'))[1] === 0xffffff, 'black on Dark not swapped for white');
    check(legiblePalette(pal('Vizia Classic'), bg('Light'))[2] === 0x000000, 'white on Light not swapped for black');
    const kept = legiblePalette(pal('Vizia Classic'), bg('Light'));
    check(kept[0] === pal('Vizia Classic')[0] && kept[1] === pal('Vizia Classic')[1], 'legible colors were changed');

    const [from, to] = vividPair(pal('Construction'));
    check(from === 0xffcc00 && to === 0xff3300, `Construction blend should be yellow→red, got ${hex(from)}→${hex(to)}`);
    const [dark, bright] = vividPair(pal('Terminal'));
    check(bright === 0x00ff00 && new THREE.Color(dark).g < new THREE.Color(bright).g, 'Terminal blend should be dark→bright green');

    const mid = mixHue(new THREE.Color(0xffcc00), new THREE.Color(0xff3300), 0.5, new THREE.Color());
    check(mid.r > mid.g && mid.g > mid.b && mid.b < 0.05, `yellow→red midpoint should be orange, got #${mid.getHexString()}`);
    const greyMid = mixHue(new THREE.Color(0x00ff00), new THREE.Color(0x333333), 0.5, new THREE.Color());
    check(greyMid.g > greyMid.r * 2 && greyMid.g > greyMid.b * 2, `green→grey midpoint should stay green, got #${greyMid.getHexString()}`);

    return problems;
}

// --- Run --------------------------------------------------------------------

async function run() {
    let failures = 0;
    for (const entry of VISUALIZERS) {
        const problems = await testVisualizer(entry);
        if (problems.length) failures++;
        addRow('results', `${entry.id} (${entry.name})`, problems.length === 0, problems.join('; ') || `${FRAMES} frames, clean dispose`);
    }

    const hostProblems = await testHost();
    if (hostProblems.length) failures++;
    addRow('results', 'VisualizerHost (race + unknown id)', hostProblems.length === 0, hostProblems.join('; ') || 'only the last load mounted');

    const settingsProblems = testSettings();
    if (settingsProblems.length) failures++;
    addRow('results', 'Family settings + palette colors', settingsProblems.length === 0, settingsProblems.join('; ') || 'defaults, memory, storage fallback, legibility, vivid blends');

    const summary = document.getElementById('summary');
    const total = VISUALIZERS.length + 2;
    summary.textContent = failures ? `${failures} of ${total} FAILED` : `ALL ${total} PASSED`;
    summary.className = failures ? 'fail' : 'pass';
    summary.dataset.status = failures ? 'fail' : 'pass';
}

run();

// --- Audio engine checks (needs a click) -------------------------------------

function toneFile(frequency, seconds = 2, sampleRate = 44100) {
    const samples = Math.floor(seconds * sampleRate);
    const buffer = new ArrayBuffer(44 + samples * 2);
    const v = new DataView(buffer);
    const text = (offset, s) => [...s].forEach((ch, i) => v.setUint8(offset + i, ch.charCodeAt(0)));
    text(0, 'RIFF'); v.setUint32(4, 36 + samples * 2, true); text(8, 'WAVE');
    text(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    text(36, 'data'); v.setUint32(40, samples * 2, true);
    for (let i = 0; i < samples; i++) {
        v.setInt16(44 + i * 2, Math.sin((2 * Math.PI * frequency * i) / sampleRate) * 0.8 * 32767, true);
    }
    return new File([buffer], `tone-${frequency}.wav`, { type: 'audio/wav' });
}

function dominantHz(engine) {
    const f = engine.sample().frequency;
    let best = 0;
    for (let i = 1; i < f.length; i++) if (f[i] > f[best]) best = i;
    return { hz: (best * engine.ctx.sampleRate) / AUDIO.fftSize, peak: f[best] };
}

document.getElementById('run-audio').addEventListener('click', async (event) => {
    event.target.disabled = true;
    const summary = document.getElementById('audio-summary');
    const engine = new AudioEngine({ volume: 0 });
    let failures = 0;
    const check = (name, ok, details) => {
        if (!ok) failures++;
        addRow('audio-results', name, ok, details);
    };
    const errors = [];
    engine.addEventListener('error', (e) => errors.push(e.detail.message));

    try {
        for (const hz of [440, 880]) {
            await engine.useFile(toneFile(hz));
            await wait(400);
            const { hz: measured, peak } = dominantHz(engine);
            check(`file ${hz} Hz reaches analyser`, peak > 100 && Math.abs(measured - hz) < 50,
                `peak ${peak}, dominant ≈ ${Math.round(measured)} Hz, playing: ${engine.isPlaying}`);
        }
        check('no engine errors', errors.length === 0, errors.join('; ') || 'none');
        check('volume 0 does not mute the analyser', engine.volume === 0, `gain ${engine.volume}`);
        engine.pause();
        await wait(100);
        check('pause stops playback', !engine.isPlaying, `isPlaying: ${engine.isPlaying}`);
        check('latency is reported', Number.isFinite(engine.latencyMs), `${Math.round(engine.latencyMs)} ms`);
    } catch (err) {
        check('audio checks ran', false, `threw: ${err.message}`);
    }

    summary.textContent = failures ? `${failures} AUDIO CHECK(S) FAILED` : 'ALL AUDIO CHECKS PASSED';
    summary.className = failures ? 'fail' : 'pass';
    summary.dataset.status = failures ? 'fail' : 'pass';
});
