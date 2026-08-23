import { P5Sketch } from '../core/P5Sketch.js';

// Codrops "Creative Audio Visualizers" demo 1 (js/main1.js).
//
// A fan of paired lines swept twice around the centre. Each of the three audio
// layers draws the same two lines at its own scale, so bass/mid/treble separate
// into three concentric skeins. The pointer sets how many spokes (X) and how far
// out they reach (Y).
export default class extends P5Sketch {
    static descriptor = {
        id: 'cav_kaleido', name: 'Kaleidoscope', group: 'CODROPS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    constructor() {
        super();
        // The original reads `radius` while mapping mid/treble and only assigns it
        // further down, so every frame maps against the PREVIOUS frame's radius -
        // and frame 1 maps against `undefined`, i.e. NaN. Canvas 2D silently drops
        // NaN geometry; a BufferGeometry would not. Seeding it keeps the one-frame
        // lag (which is what the motion actually looks like) without the NaN.
        this.radius = window.innerHeight / 2;
        this.pieces = 4;
    }

    draw() {
        const bass   = this.energy('bass');
        const treble = this.energy('treble');
        const mid    = this.energy('mid');

        const mapMid      = this.map(mid,    0, 255, -this.radius, this.radius);
        const scaleMid    = this.map(mid,    0, 255, 1, 1.5);
        const mapTreble   = this.map(treble, 0, 255, -this.radius, this.radius);
        const scaleTreble = this.map(treble, 0, 255, 1, 1.5);
        const mapbass     = this.map(bass,   0, 255, -100, 800);
        const scalebass   = this.map(bass,   0, 255, 0, 0.8);

        this.pieces = this.map(this.mouseX, 0, this.width,  4, 10);
        this.radius = this.map(this.mouseY, 0, this.height, this.windowHeight / 4, this.windowHeight);

        const radius = this.radius;
        const pieces = this.pieces;

        this.translate(this.windowWidth / 2, this.windowHeight / 2);
        this.strokeWeight(1);

        for (let i = 0; i < pieces; i += 0.5) {
            // Not wrapped in push/pop in the original: the rotation accumulates, so
            // the loop sweeps a full (pieces / 0.5) * (TWO_PI / pieces) = 2 turns.
            this.rotate(this.TWO_PI / pieces);

            /* ----------  BASS  ---------- */
            this.push();
            this.strokeWeight(5);
            // rgba(22, 59, 72, 0.5) in the original - a translucent dark. Alpha is
            // baked against the background; the batch has one material opacity.
            this.stroke(this.fade(this.bandColor(0), 0.5));
            this.scale(scalebass);
            this.rotate(this.frameCount * -0.5);
            this.line(mapbass, radius / 2, radius, radius);
            this.line(-mapbass, -radius / 2, radius, radius);
            this.pop();

            /* ----------  MID  ---------- */
            this.push();
            this.strokeWeight(0.5);
            this.stroke(this.bandColor(1));
            this.scale(scaleMid);
            this.line(mapMid, radius / 2, radius, radius);
            this.line(-mapMid, -radius / 2, radius, radius);
            this.pop();

            /* ----------  TREBLE  ---------- */
            this.push();
            this.stroke(this.bandColor(2));
            this.scale(scaleTreble);
            this.line(mapTreble, radius / 2, radius, radius);
            this.line(-mapTreble, -radius / 2, radius, radius);
            this.pop();
        }
    }
}
