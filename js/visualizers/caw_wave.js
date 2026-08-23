import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';
import {
    chartToWorld, pixelInWorld, unitCircleGeometry, LineBundle, BeatTracker,
} from '../core/PolarChart.js';

// Port of kelvinau/circular-audio-wave's default mode (CircularAudioWave with no
// `mode` option, demo/circular-wave.html). The original is an ECharts polar chart
// with three series, all three of which are reproduced here:
//
//   series[0] "line"     - 361 points, one per whole degree, radius driven by the
//                          matching FFT bin, drawn with a two-stop vertical gradient
//   series[1] "maxbar"   - a perfect circle parked at the loudest radius seen, with
//                          a fast attack and a slow crawl back down
//   series[2] "interior" - an effectScatter at the origin: a disc plus expanding
//                          ripple rings whose period is 150/BPM seconds
//
// Constants below are the original's verbatim (chart units, see core/PolarChart.js).
// Dropped in the port: the `shadowBlur` glow on all three series - blurred shadows
// are out under the project's neo-brutalist mandate.

const MIN_R = 100;               // minChartValue
const MAX_R = 240;               // maxChartValue
const AXIS_MAX = MAX_R + 50;     // radiusAxis.max
const POINTS = 361;              // i = 0..360 degrees
const CTW = chartToWorld(AXIS_MAX);

const PEAK_ATTACK = 4;           // _draw(): lastMaxR = maxR + 4
const PEAK_DECAY_PER_SEC = 80;   // _draw(): -2 per frame, debounced to 25ms => 40fps

const RIPPLE_R = 50;             // symbolSize 100 -> radius 50
const RIPPLE_SCALE = 3;          // rippleEffect.scale
const RIPPLE_COUNT = 3;          // echarts draws three concentric rings

// Gradient stops from lineStyle.color, which echarts resolves top-to-bottom over the
// chart's bounding box: 0.3 indigo, 0.7 pink. Palette index 1 takes the top stop.
const STOP_LO = 0.3;
const STOP_HI = 0.7;

export default class CircularWaveVisualizer extends BaseVisualizer {
    static descriptor = {
        id: 'caw_wave', name: 'Polar Wave', group: 'CIRCULAR AUDIO',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    constructor() {
        super();
        this.group = null;
        this.lastMaxR = MIN_R;
        this.beats = new BeatTracker();
        this.ripplePhase = 0;
        this.volPulse = 0;
        this._colorLo = new THREE.Color();
        this._colorHi = new THREE.Color();
    }

    init(scene, camera, renderer) {
        this.group = new THREE.Group();
        scene.add(this.group);

        // series[0]: the wave itself. One extra vertex closes the loop, matching the
        // original's trailing waveData.push([waveData[0][0], 360]).
        const waveGeo = new THREE.BufferGeometry();
        this._wavePos = new Float32Array((POINTS + 1) * 3);
        this._waveCol = new Float32Array((POINTS + 1) * 3);
        waveGeo.setAttribute('position', new THREE.BufferAttribute(this._wavePos, 3));
        waveGeo.setAttribute('color', new THREE.BufferAttribute(this._waveCol, 3));
        this.waveLine = new LineBundle(
            waveGeo,
            new THREE.LineBasicMaterial({
                vertexColors: true, transparent: true, opacity: 0.95,
                depthTest: false, depthWrite: false,
            }),
            this.group,
        );
        this.waveLine.setZ(0.3);

        // series[1]: the peak-hold ring.
        this.maxBar = new LineBundle(
            unitCircleGeometry(240),
            new THREE.LineBasicMaterial({
                transparent: true, opacity: 0.9, depthTest: false, depthWrite: false,
            }),
            this.group,
        );
        this.maxBar.setZ(0.2);

        // series[2]: the interior disc plus its ripple rings.
        this.discGeo = new THREE.CircleGeometry(RIPPLE_R * CTW, 96);
        this.discMat = new THREE.MeshBasicMaterial({
            transparent: true, opacity: 0.85, depthTest: false, depthWrite: false,
        });
        this.disc = new THREE.Mesh(this.discGeo, this.discMat);
        this.disc.position.z = 0.1;
        this.group.add(this.disc);

        this.ripples = [];
        for (let i = 0; i < RIPPLE_COUNT; i++) {
            const ring = new LineBundle(
                unitCircleGeometry(180),
                new THREE.LineBasicMaterial({
                    transparent: true, opacity: 0, depthTest: false, depthWrite: false,
                }),
                this.group,
                2,   // ripples are hairlines in the original; two copies is plenty
            );
            ring.setZ(0.05);
            this.ripples.push(ring);
        }

        this.onParamsChanged();
    }

    onParamsChanged() {
        if (!this.group) return;
        this._colorLo.setHex(this.palette[0]);   // bottom of the gradient
        this._colorHi.setHex(this.palette[1]);   // top of the gradient
        this.maxBar.material.color.copy(this._colorLo);
        this.discMat.color.copy(this._colorHi);
        this.ripples.forEach(r => r.material.color.copy(this._colorHi));
    }

    update(audio, deltaTime, time) {
        if (!this.group) return;

        const dt = deltaTime / 1000;
        const speedFactor = this.params.speed / 3;   // speed 3 reproduces the original
        const data = audio.getFrequencyData();

        // --- series[0] + the running maximum (_generateWaveData) ---
        let maxR = 0;
        for (let i = 0; i < POINTS; i++) {
            // (((OldValue - OldMin) * (NewMax - NewMin)) / (OldMax - OldMin)) + NewMin
            const freq = data ? data[i] : 0;
            const r = (freq * (MAX_R - MIN_R)) / 255 + MIN_R;
            if (r > maxR) maxR = r;

            const a = i * Math.PI / 180;
            const x = Math.cos(a) * r * CTW;
            const y = Math.sin(a) * r * CTW;
            this._wavePos[i * 3] = x;
            this._wavePos[i * 3 + 1] = y;
            this._writeGradient(i, Math.sin(a) * r);
        }
        // close the loop back onto the first point
        this._wavePos[POINTS * 3] = this._wavePos[0];
        this._wavePos[POINTS * 3 + 1] = this._wavePos[1];
        this._writeGradient(POINTS, this._wavePos[1] / CTW);

        this.waveLine.geometry.attributes.position.needsUpdate = true;
        this.waveLine.geometry.attributes.color.needsUpdate = true;

        // --- series[1]: fast attack, slow crawl down (_draw) ---
        if (maxR > this.lastMaxR) {
            this.lastMaxR = maxR + PEAK_ATTACK;
        } else {
            this.lastMaxR = Math.max(MIN_R, this.lastMaxR - PEAK_DECAY_PER_SEC * dt * speedFactor);
        }

        const px = pixelInWorld();
        this.waveLine.layout(px, 1);
        this.maxBar.layout(px, this.lastMaxR * CTW);

        // --- series[2]: ripples at 150/BPM seconds per cycle (presetOption) ---
        const bpm = this.beats.update(this.getFreqBand(audio, 'bass'), time);
        const period = (150 / bpm) / speedFactor;
        this.ripplePhase = (this.ripplePhase + dt / period) % 1;

        this.ripples.forEach((ring, i) => {
            const p = (this.ripplePhase + i / RIPPLE_COUNT) % 1;
            ring.layout(px, RIPPLE_R * (1 + (RIPPLE_SCALE - 1) * p) * CTW);
            ring.material.opacity = 0.7 * (1 - p);
        });

        // Audio drives alpha rather than colour, same call as in MilkWave: lerping
        // between two palette accents in RGB lands on a muddy mid-tone.
        const vol = audio.getVolume();
        this.volPulse += (vol - this.volPulse) * 0.2;
        this.discMat.opacity = 0.55 + 0.4 * Math.min(1, this.volPulse * 1.6);
    }

    // Two-stop vertical gradient over the chart's bounding box, in chart units.
    _writeGradient(i, chartY) {
        const t = (1 - chartY / AXIS_MAX) / 2;                              // 0 top, 1 bottom
        const u = Math.min(1, Math.max(0, (t - STOP_LO) / (STOP_HI - STOP_LO)));
        this._waveCol[i * 3]     = this._colorHi.r + (this._colorLo.r - this._colorHi.r) * u;
        this._waveCol[i * 3 + 1] = this._colorHi.g + (this._colorLo.g - this._colorHi.g) * u;
        this._waveCol[i * 3 + 2] = this._colorHi.b + (this._colorLo.b - this._colorHi.b) * u;
    }

    dispose(scene) {
        if (!this.group) return;
        scene.remove(this.group);
        this.waveLine.dispose();
        this.maxBar.dispose();
        this.ripples.forEach(r => r.dispose());
        this.discGeo.dispose();
        this.discMat.dispose();
        this.group = null;
    }
}
