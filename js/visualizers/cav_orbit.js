import { P5Sketch } from '../core/P5Sketch.js';

// Codrops "Creative Audio Visualizers" demo 3 (js/main3.js).
//
// Nine fixed spokes, each carrying fat round points that orbit at three different
// rates plus one pointer-anchored line. The sparsest of the five, and the only one
// whose composition is constant - the pointer tunes the bass point's scale and
// drags the tether line's near end rather than changing the geometry.
export default class extends P5Sketch {
    static descriptor = {
        id: 'cav_orbit', name: 'Orbit Points', group: 'CODROPS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    constructor() {
        super();
        // Held at 200 by the original; seeded so frame 1's mapMid isn't NaN.
        this.radius = 200;
    }

    draw() {
        const bass   = this.energy('bass');
        const treble = this.energy(50, 110);   // raw Hz - overlaps bass, as in the original
        const mid    = this.energy('mid');

        const mapMid      = this.map(mid,    0, 255, -this.radius, this.radius);
        const mapTreble   = this.map(treble, 0, 255, -this.radius / 2, this.radius * 2);
        const scaleTreble = this.map(treble, 0, 255, 0.5, 2);
        const mapbass     = this.map(bass,   0, 255, 0, 200);
        const scalebass   = this.map(bass,   0, 255, 0, 0.8);

        const mapMouseX     = this.map(this.mouseX, 0, this.width, 100, 200);
        const mapMouseScale = this.map(this.mouseX, 0, this.width, 0.35, 0.2);
        // The original also derives mapMouseY here and never uses it; dropped.

        const pieces = 9;
        this.radius = 200;
        const radius = this.radius;

        this.translate(this.windowWidth / 2, this.windowHeight / 2);
        this.strokeWeight(1);

        for (let i = 0; i < pieces; i += 1) {
            this.rotate(this.TWO_PI / pieces);
            this.noFill();

            /* ----------  BASS  ---------- */
            this.push();
            this.strokeWeight(8);
            this.stroke(this.bandColor(0));
            this.scale(scalebass + mapMouseScale);
            this.rotate(-this.frameCount * 0.05);
            this.point(mapbass, radius / 2);
            // The original's second bass shade is a deeper cut of the same blue;
            // with a 3-entry palette that becomes the same accent, dimmed.
            this.stroke(this.fade(this.bandColor(0), 0.65));
            this.strokeWeight(2.2);
            // mouseY is used raw here, i.e. as an offset from the translated centre
            // rather than a screen coordinate. That is the original's behaviour.
            this.line(mapMouseX, this.mouseY, radius, radius);
            this.pop();

            /* ----------  MID  ---------- */
            this.push();
            this.stroke(this.bandColor(1));
            this.strokeWeight(4);
            this.rotate(-this.frameCount * 0.01);
            this.point(mapMid, radius);
            this.pop();

            /* ----------  TREBLE  ---------- */
            this.push();
            this.stroke(this.bandColor(2));
            this.strokeWeight(4);
            this.scale(scaleTreble);
            this.rotate(this.frameCount * 0.01);
            this.point(-100, radius / 2);
            this.point(100, radius / 2);
            this.pop();
        }
    }
}
