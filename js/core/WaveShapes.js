import * as THREE from 'three';

// Three.js stand-in for wave.js's Canvas 2D `Shapes` helper (src/util/Shapes.ts).
//
// wave.js strokes and fills paths on a 2D context. We have no context, so every
// primitive here is tessellated into triangles written into one preallocated
// buffer, and "line width" becomes real geometry (a quad per segment) rather
// than a ctx.lineWidth the GPU would ignore.
//
// Coordinates come in as CANVAS PIXELS - origin top-left, y down - exactly the
// space wave.js's animations compute in, so their math ports over verbatim.
// `begin()` sets up the pixel -> world mapping for the ortho camera.

export class TriBatch {
    constructor(maxTris) {
        this.max = maxTris;
        this._pos = new Float32Array(maxTris * 9);
        this._col = new Float32Array(maxTris * 9);

        this.geometry = new THREE.BufferGeometry();
        this.geometry.setAttribute('position', new THREE.BufferAttribute(this._pos, 3));
        this.geometry.setAttribute('color', new THREE.BufferAttribute(this._col, 3));
        this.geometry.setDrawRange(0, 0);

        this.material = new THREE.MeshBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 1,
            side: THREE.DoubleSide,
            depthTest: false,
            depthWrite: false,
        });

        this.mesh = new THREE.Mesh(this.geometry, this.material);
        this.mesh.frustumCulled = false;

        this.n = 0;         // triangles written this frame
        this.overflow = 0;  // triangles dropped for lack of capacity
    }

    // w/h are the virtual canvas size in pixels; orthoScale matches the camera preset.
    begin(w, h, orthoScale) {
        this._w = w;
        this._h = h;
        this._px = orthoScale / (h / 2);   // one canvas pixel in world units
        this.n = 0;
        this.overflow = 0;
        return this;
    }

    end() {
        const verts = this.n * 3;
        this.geometry.attributes.position.needsUpdate = true;
        this.geometry.attributes.color.needsUpdate = true;
        this.geometry.setDrawRange(0, verts);
        if (this.overflow > 0) {
            console.warn(`[TriBatch] dropped ${this.overflow} triangles (capacity ${this.max})`);
        }
        return this;
    }

    // --- primitives (all in canvas-pixel space) ---------------------------

    tri(x1, y1, x2, y2, x3, y3, color) {
        if (this.n >= this.max) { this.overflow++; return this; }
        const i = this.n * 9;
        const p = this._pos, c = this._col;
        const hw = this._w / 2, hh = this._h / 2, px = this._px;

        p[i]     = (x1 - hw) * px; p[i + 1] = (hh - y1) * px; p[i + 2] = 0;
        p[i + 3] = (x2 - hw) * px; p[i + 4] = (hh - y2) * px; p[i + 5] = 0;
        p[i + 6] = (x3 - hw) * px; p[i + 7] = (hh - y3) * px; p[i + 8] = 0;

        const r = color.r, g = color.g, b = color.b;
        c[i]     = r; c[i + 1] = g; c[i + 2] = b;
        c[i + 3] = r; c[i + 4] = g; c[i + 5] = b;
        c[i + 6] = r; c[i + 7] = g; c[i + 8] = b;

        this.n++;
        return this;
    }

    quad(x1, y1, x2, y2, x3, y3, x4, y4, color) {
        this.tri(x1, y1, x2, y2, x3, y3, color);
        this.tri(x1, y1, x3, y3, x4, y4, color);
        return this;
    }

    rect(x, y, w, h, color) {
        return this.quad(x, y, x + w, y, x + w, y + h, x, y + h, color);
    }

    // A stroked line of `width` pixels, as a quad.
    segment(x1, y1, x2, y2, width, color) {
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 1e-6) return this;
        const hw = width / 2;
        const nx = (-dy / len) * hw, ny = (dx / len) * hw;
        return this.quad(
            x1 + nx, y1 + ny,
            x2 + nx, y2 + ny,
            x2 - nx, y2 - ny,
            x1 - nx, y1 - ny,
            color
        );
    }

    // A square stamp - stands in for lineCap/lineJoin "round".
    dot(x, y, width, color) {
        const h = width / 2;
        return this.rect(x - h, y - h, width, width, color);
    }

    // Stroked polyline. `close` joins last->first; `joints` stamps the corners so
    // sharp angles don't open up gaps between the segment quads.
    strip(points, width, color, close = false, joints = true) {
        const n = points.length;
        if (n < 2) return this;
        for (let i = 0; i < n - 1; i++) {
            this.segment(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y, width, color);
        }
        if (close) {
            this.segment(points[n - 1].x, points[n - 1].y, points[0].x, points[0].y, width, color);
        }
        if (joints && width > 1.5) {
            const from = close ? 0 : 1;
            const to = close ? n : n - 1;
            for (let i = from; i < to; i++) this.dot(points[i].x, points[i].y, width, color);
        }
        return this;
    }

    // Stroked circle outline (wave.js's Shapes.circle, stroke only).
    ring(cx, cy, diameter, width, color, segments = 72) {
        const r = diameter / 2;
        if (r <= 0) return this;
        let px0 = cx + r, py0 = cy;
        for (let i = 1; i <= segments; i++) {
            const a = (i / segments) * Math.PI * 2;
            const x = cx + r * Math.cos(a);
            const y = cy + r * Math.sin(a);
            this.segment(px0, py0, x, y, width, color);
            px0 = x; py0 = y;
        }
        return this;
    }

    // Stroked arc between two angles, in degrees (wave.js's Shapes.arc).
    arc(cx, cy, diameter, startDeg, endDeg, width, color, segments = 48) {
        const r = diameter / 2;
        if (r <= 0) return this;
        const a0 = (startDeg * Math.PI) / 180;
        const a1 = (endDeg * Math.PI) / 180;
        let px0 = cx + r * Math.cos(a0), py0 = cy + r * Math.sin(a0);
        for (let i = 1; i <= segments; i++) {
            const a = a0 + ((a1 - a0) * i) / segments;
            const x = cx + r * Math.cos(a);
            const y = cy + r * Math.sin(a);
            this.segment(px0, py0, x, y, width, color);
            px0 = x; py0 = y;
        }
        return this;
    }

    // Filled disc.
    disc(cx, cy, diameter, color, segments = 72) {
        const r = diameter / 2;
        if (r <= 0) return this;
        let px0 = cx + r, py0 = cy;
        for (let i = 1; i <= segments; i++) {
            const a = (i / segments) * Math.PI * 2;
            const x = cx + r * Math.cos(a);
            const y = cy + r * Math.sin(a);
            this.tri(cx, cy, px0, py0, x, y, color);
            px0 = x; py0 = y;
        }
        return this;
    }

    // Filled region between a polyline and a horizontal baseline, one quad per
    // segment. Exact for the axis-aligned waveform fills, which a triangle fan
    // over-fills: a fan edge from the anchor to a distant peak can pass above the
    // troughs in between, since those polygons aren't star-shaped about the anchor.
    bandY(points, baselineY, color) {
        for (let i = 0; i < points.length - 1; i++) {
            const a = points[i], b = points[i + 1];
            this.quad(a.x, baselineY, a.x, a.y, b.x, b.y, b.x, baselineY, color);
        }
        return this;
    }

    // Filled polygon as a triangle fan from (ax, ay). Valid for every wave.js
    // polygon, which are all star-shaped about their baseline midpoint or centre.
    fan(ax, ay, points, color, close = false) {
        for (let i = 0; i < points.length - 1; i++) {
            this.tri(ax, ay, points[i].x, points[i].y, points[i + 1].x, points[i + 1].y, color);
        }
        if (close && points.length > 1) {
            const last = points[points.length - 1], first = points[0];
            this.tri(ax, ay, last.x, last.y, first.x, first.y, color);
        }
        return this;
    }

    dispose() {
        this.geometry.dispose();
        this.material.dispose();
    }
}
