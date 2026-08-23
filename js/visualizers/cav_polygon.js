import { P5Sketch } from '../core/P5Sketch.js';

// Codrops "Creative Audio Visualizers" demo 5 (js/main5.js).
//
// Two hundred hairline polygons - triangles for bass and treble, heptagons for mid -
// laid down around twenty full revolutions, each one a little further out and a
// little larger than the last. The pointer scales the three families independently,
// which is what turns the pile into a readable spiral.
export default class extends P5Sketch {
    static descriptor = {
        id: 'cav_polygon', name: 'Polygon Swarm', group: 'CODROPS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        audio: { usesFrequency: true, usesWaveform: false, frequencyFocus: 'full' },
    };

    draw() {
        const bass   = this.energy(100, 150);   // all three are raw Hz in the original
        const treble = this.energy(150, 250);
        const mid    = this.energy('mid');

        const mapMid    = this.map(mid,    0, 255, -100, 200);
        const mapTreble = this.map(treble, 0, 255, 200, 350);
        const mapbass   = this.map(bass,   0, 255, 50, 200);
        // The original also derives scaleMid/scaleTreble/scalebass and a level
        // reading here, none of which it uses; dropped.

        const mapMouseX     = this.map(this.mouseX, 0, this.width,  1, 50);
        const mapMouseXbass = this.map(this.mouseX, 0, this.width,  1, 5);
        const mapMouseY     = this.map(this.mouseY, 0, this.height, 2, 6);

        const pieces = 20;

        this.translate(this.windowWidth / 2, this.windowHeight / 2);
        this.noFill();

        for (let i = 0; i < pieces; i += 0.1) {
            // Note the /2: a tenth of a turn per step over 200 steps, i.e. twenty
            // revolutions, so the polygons stack in a slowly widening spiral.
            this.rotate(this.TWO_PI / (pieces / 2));
            this.noFill();

            /* ----------  BASS  ---------- */
            this.push();
            this.stroke(this.bandColor(0));
            this.rotate(this.frameCount * 0.002);
            this.strokeWeight(0.5);
            this.polygon(mapbass + i, mapbass - i, mapMouseXbass * i, 3);
            this.pop();

            /* ----------  MID  ---------- */
            this.push();
            this.stroke(this.bandColor(1));
            this.strokeWeight(0.2);   // sub-pixel by design; MSAA carries it
            this.polygon(mapMid + i / 2, mapMid - i * 2, mapMouseX * i, 7);
            this.pop();

            /* ----------  TREBLE  ---------- */
            this.push();
            this.stroke(this.bandColor(2));
            this.strokeWeight(0.6);
            this.scale(this.mouseX * 0.0005);
            this.rotate(this.mouseX * 0.002);
            this.polygon(mapTreble + i / 2, mapTreble - i / 2, mapMouseY * i / 2, 3);
            this.pop();
        }
    }
}
