import { P5Sketch } from '../core/P5Sketch.js';

// Codrops "Creative Audio Visualizers" demo 2 (js/main2.js).
//
// Same paired-line idiom as Kaleidoscope, but the loop steps by 0.01 instead of
// 0.5 over a fractional `pieces`, so the accumulated rotation winds through
// TWO_PI / 0.01 - a hundred revolutions - laying ~200 lines into a dense bloom.
// The pointer sets that winding (X) and the radius (Y).
export default class extends P5Sketch {
    static descriptor = {
        id: 'cav_bloom', name: 'Dense Bloom', group: 'CODROPS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    constructor() {
        super();
        // See the note in cav_kaleido: `radius` is read a frame before it is written.
        this.pieces = 4;
        this.radius = window.innerHeight / 4;
    }

    draw() {
        const bass   = this.energy('bass');
        const treble = this.energy(100, 150);   // raw Hz in the original, not the treble band
        const mid    = this.energy('mid');

        const mapbass     = this.map(bass,   0, 255, -100, 800);
        const scalebass   = this.map(bass,   0, 255, 0.5, 1.2);
        const mapMid      = this.map(mid,    0, 255, -this.radius / 4, this.radius * 4);
        const mapTreble   = this.map(treble, 0, 255, -this.radius / 4, this.radius * 4);
        const scaleTreble = this.map(treble, 0, 255, 1, 1.5);
        // The original also computes scaleMid here and never uses it; dropped.

        this.pieces = this.map(this.mouseX, 0, this.width,  2, 0.1);
        this.radius = this.map(this.mouseY, 0, this.height, this.windowHeight / 8, this.windowHeight / 6);

        const radius = this.radius;
        const pieces = this.pieces;

        this.translate(this.width / 2, this.height / 2);

        for (let i = 0; i < pieces; i += 0.01) {
            this.rotate(this.TWO_PI / pieces);

            /* ----------  BASS  ---------- */
            this.push();
            this.strokeWeight(1);
            this.stroke(this.bandColor(0));
            this.scale(scalebass);
            this.rotate(this.frameCount * -0.5);
            this.line(mapbass, radius / 2, radius, radius);
            this.line(-mapbass, -radius / 2, radius, radius);
            this.pop();

            /* ----------  MID  ---------- */
            // No scale or spin of its own - this layer rides the accumulated sweep only.
            this.push();
            this.strokeWeight(1);
            this.stroke(this.bandColor(1));
            this.line(mapMid, radius, radius * 2, radius * 2);
            this.pop();

            /* ----------  TREBLE  ---------- */
            this.push();
            this.stroke(this.bandColor(2));
            this.scale(scaleTreble);
            this.line(mapTreble, radius / 2, radius, radius);
            this.pop();
        }
    }
}
