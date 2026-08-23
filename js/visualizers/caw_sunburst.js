import * as THREE from 'three';
import { BaseVisualizer } from '../core/BaseVisualizer.js';
import { chartToWorld, polarXY } from '../core/PolarChart.js';

// Port of kelvinau/circular-audio-wave's `mode: 'sunburst'`
// (demo/sunburst.html). The original builds an ECharts sunburst whose tree is fixed:
// two top-level nodes, each with one child, each of those with five children, each of
// those with one leaf - ten leaves in total. Node *values* never change, so the rings
// are static furniture. What animates is the outermost leaf label: _generateWaveData
// rewrites its text as a run of `r` spaces (r = freq mapped to 0-40) and the level-4
// label style gives that text a solid background, so each leaf reads as a radial bar
// growing outward from the disc.
//
// Ring radii below are the `levels` r0/r values verbatim, in chart units:
//   depth 1   0 -  40   two half-discs
//   depth 2  40 - 105   two half-rings
//   depth 3 115 - 140   ten segments, `color: 'transparent'` + a shadow glow
//   depth 4 140 - 145   ten solid segments
//   bars    145 - ...   the ten animated labels
//
// Two deliberate deviations, both noted at their site below: the frequency bins the
// ten bars read, and a slow speed-driven rotation (the original disc is static, and
// SPEED has to drive something).

const R1_IN = 0,   R1_OUT = 40;
const R2_IN = 40,  R2_OUT = 105;
const R3_IN = 115, R3_OUT = 140;
const R4_IN = 140, R4_OUT = 145;
const BAR_IN = R4_OUT;
const BAR_MAX = 50;              // the label's `r` of 0-40 spaces, read as chart units
const BAR_HEIGHT = 13;           // label font size + padding
const AXIS_MAX = BAR_IN + BAR_MAX + 5;
const CTW = chartToWorld(AXIS_MAX);

const HALVES = 2;                // the two top-level nodes
const LEAVES = 10;               // five children under each
const GAP_DEG = 1.4;             // stands in for itemStyle.borderWidth: 2
const START_DEG = 90;            // echarts sunburst startAngle, then clockwise

const BASE_SPIN = 0.05;          // rad/sec at speed 3

export default class SunburstVisualizer extends BaseVisualizer {
    static descriptor = {
        id: 'caw_sunburst', name: 'Sunburst', group: 'CIRCULAR AUDIO',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    constructor() {
        super();
        this.group = null;
        this.bars = [];
        this.barLen = new Float32Array(LEAVES);
        this.segments = [];              // { mesh, colorIndex } for palette updates
        this._mid = new THREE.Color();
    }

    init(scene, camera, renderer) {
        this.group = new THREE.Group();
        scene.add(this.group);

        // Depth 1 and 2: one wedge per top-level node, 180 degrees each. Both inherit
        // their subtree's colour, which is why the two halves differ.
        for (let h = 0; h < HALVES; h++) {
            const start = START_DEG - (h + 1) * (360 / HALVES);
            this._addSegment(R1_IN, R1_OUT, start, 360 / HALVES, h, 1.0);
            this._addSegment(R2_IN, R2_OUT, start, 360 / HALVES, h, 1.0);
        }

        // Depth 3: `color: 'transparent'` with only a shadow left behind. With blurred
        // shadows off the table, these become faint mid-tone segments.
        // Depth 4: solid, all ten forced to the first colour by the level override.
        for (let i = 0; i < LEAVES; i++) {
            const start = START_DEG - (i + 1) * (360 / LEAVES);
            const span = 360 / LEAVES;
            this._addSegment(R3_IN, R3_OUT, start, span, 2, 0.18);
            this._addSegment(R4_IN, R4_OUT, start, span, 0, 1.0);
        }

        // The ten label bars. Each is a unit quad whose pivot sits on its inner edge,
        // so scale.x is the bar length and the bar grows outward.
        const barGeo = new THREE.PlaneGeometry(1, BAR_HEIGHT * CTW);
        barGeo.translate(0.5, 0, 0);
        this.barGeo = barGeo;

        for (let i = 0; i < LEAVES; i++) {
            const mat = new THREE.MeshBasicMaterial({
                transparent: true, opacity: 0.95, side: THREE.DoubleSide,
                depthTest: false, depthWrite: false,
            });
            const mesh = new THREE.Mesh(barGeo, mat);
            const midDeg = START_DEG - (i + 0.5) * (360 / LEAVES);
            const p = polarXY(BAR_IN * CTW, midDeg);
            mesh.position.set(p.x, p.y, 0.2);
            mesh.rotation.z = midDeg * Math.PI / 180;
            mesh.scale.x = 0.0001;
            this.group.add(mesh);
            this.bars.push({ mesh, mat });
        }

        this.onParamsChanged();
    }

    // colorIndex 0/1 are palette accents; 2 means "halfway between them" - palette
    // index 2 itself is white in two of the four palettes and would vanish.
    _addSegment(r0, r1, startDeg, spanDeg, colorIndex, opacity) {
        const inset = GAP_DEG / 2;
        const geo = new THREE.RingGeometry(
            r0 * CTW, r1 * CTW, 64, 1,
            (startDeg + inset) * Math.PI / 180,
            (spanDeg - GAP_DEG) * Math.PI / 180,
        );
        const mat = new THREE.MeshBasicMaterial({
            transparent: true, opacity, side: THREE.DoubleSide,
            depthTest: false, depthWrite: false,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.z = 0.1;
        this.group.add(mesh);
        this.segments.push({ mesh, geo, mat, colorIndex });
        return mesh;
    }

    _colorFor(index) {
        if (index === 2) {
            return this._mid
                .setHex(this.palette[0])
                .lerp(new THREE.Color(this.palette[1]), 0.5);
        }
        return this._mid.setHex(this.palette[index]);
    }

    onParamsChanged() {
        if (!this.group) return;
        this.segments.forEach(s => s.mat.color.copy(this._colorFor(s.colorIndex)));
        this.bars.forEach(b => b.mat.color.copy(this._colorFor(0)));
    }

    update(audio, deltaTime, time) {
        if (!this.group) return;

        const dt = deltaTime / 1000;
        const speedFactor = this.params.speed / 3;
        const data = audio.getFrequencyData();

        for (let i = 0; i < LEAVES; i++) {
            // The original reads data[0..9] - the first ten FFT bins, all of them under
            // 215 Hz, so the ten bars move in near-unison. We keep the ten-bar layout
            // but spread the taps logarithmically across the musical range instead.
            let freq = 0;
            if (data) {
                const bin = Math.min(data.length - 1, Math.round(2 * Math.pow(400 / 2, i / (LEAVES - 1))));
                freq = data[bin];
            }
            const target = (freq * BAR_MAX) / 255;

            // Fast attack, slow release - echarts' own update animation reads the same
            // way when the label text jumps.
            const rate = (target > this.barLen[i] ? 18 : 6) * speedFactor;
            this.barLen[i] += (target - this.barLen[i]) * Math.min(1, rate * dt);
            this.bars[i].mesh.scale.x = Math.max(0.0001, this.barLen[i] * CTW);
        }

        // Not in the original, which never rotates: SPEED needs a target.
        this.group.rotation.z += BASE_SPIN * speedFactor * dt;
    }

    dispose(scene) {
        if (!this.group) return;
        scene.remove(this.group);
        this.segments.forEach(s => { s.geo.dispose(); s.mat.dispose(); });
        this.bars.forEach(b => b.mat.dispose());
        this.barGeo.dispose();
        this.segments = [];
        this.bars = [];
        this.group = null;
    }
}
