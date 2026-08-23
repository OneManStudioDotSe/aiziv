import { P5Sketch } from '../core/P5Sketch.js';

// Codrops "Creative Audio Visualizers" demo 4 (js/main4.js).
//
// The loudest of the set. A fan of bezier curves - one per unit of bass energy,
// so the fan literally grows and shrinks with the kick - over two layers of huge
// scattered rectangles scaled by the amplitude envelope. When nothing is playing
// it falls back to a static 70-curve poster driven by the pointer alone.
export default class extends P5Sketch {
    static descriptor = {
        id: 'cav_bezier', name: 'Bezier Storm', group: 'CODROPS',
        perspective: '2d',
        camera: { preset: 'front-2d', orbitEnabled: false },
        // getLevel() needs the time-domain buffer, not just the FFT.
        audio: { usesFrequency: true, usesWaveform: true, frequencyFocus: 'full' },
    };

    constructor() {
        super();
        this._micTime = 0;
    }

    // The original gates its mid and treble layers on audio.currentTime() passing 5s
    // and 7s - it knows its own demo track and holds them back until the drop. With
    // mic input there is no currentTime at all (it sits at 0 forever), which would
    // strand two of the three layers permanently. Fall back to time spent playing.
    _trackTime(audio) {
        const duration = audio.getDuration();
        if (duration) return audio.getCurrentTime();
        if (audio.isPlaying()) this._micTime += this.deltaTime / 1000;
        return this._micTime;
    }

    draw(audio) {
        const level  = this.level;
        const bass   = this.energy('bass');
        const treble = this.energy(2, 250);   // raw Hz; both of these sit under the
        const mid    = this.energy(1, 250);   // bass band in the original, by design

        this.translate(this.windowWidth / 2, this.windowHeight / 2);

        if (!audio.isPlaying()) {
            /* ----------  IDLE POSTER  ---------- */
            const mapBassX = this.map(this.mouseX, 0, this.width, 400, 1200);
            for (let b = 0; b < 70; b++) {
                this.push();
                this.noFill();
                this.stroke(this.bandColor(0));
                this.rotate(b);   // b as radians, so the fan wraps ~11 times
                this.strokeWeight(1);
                this.bezier(mapBassX - b, 20, 10, 20, 100, 50, this.mouseY, this.mouseY);
                this.pop();
            }
            return;
        }

        const t = this._trackTime(audio);

        /* ----------  BASS  ---------- */
        const mapBassX = this.map(this.mouseX, 0, this.width, 400, 1200);
        for (let b = 0; b < bass; b++) {
            const mapScale = this.map(b, 0, bass, 0, 3);
            this.push();
            this.noFill();
            this.stroke(this.bandColor(0));
            this.rotate(b * this.frameCount);   // enormous angles - effectively a scatter
            this.strokeWeight(mapScale);
            this.bezier(mapBassX - b, 20, 10, 20, 100, 50, this.mouseY, this.mouseY);
            this.pop();
        }

        /* ----------  MID  ---------- */
        for (let m = 0; m < mid; m += 20) {
            const angle = m * 3 * this.random();
            this.push();
            this.strokeWeight(1);
            // The original sets a random fill here and overwrites it on the very next
            // line with the palette colour; only the palette one ever shows.
            this.fill(this.bandColor(1));
            this.noStroke();
            this.rotate(angle * 5);
            this.scale(level / 2);
            if (t > 5) this.rect(this.mouseX + m * 10, this.mouseY + m * 50, m * 7, m * 7);
            this.pop();
        }

        /* ----------  TREBLE  ---------- */
        for (let j = 5; j < treble; j += 20) {
            const angleT = j * 3 * this.random();
            this.push();
            this.strokeWeight(1);
            this.fill(this.bandColor(2));
            this.noStroke();
            this.rotate(angleT * 5);
            this.scale(level / 4);
            // Deliberately oversized: 200 * j reaches ~50000px, cut back down by the
            // amplitude scale. The clipping is the effect.
            if (t > 7) this.rect(this.mouseX * j + 10, this.mouseY * j, 200 * j, j * 5);
            this.pop();
        }
    }
}
