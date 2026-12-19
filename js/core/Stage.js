import * as THREE from 'three';
import { TIMINGS } from '../config.js';
import { tween } from './tween.js';

/** Owns the WebGL renderer, the scene, its shared lights and the background color. */
export class Stage {
    constructor(canvas, { background }) {
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(background);

        // Three.js r155+ uses physical light units: the shader divides light by π, and a
        // PointLight's default falloff left it at ~1% strength over our scene distances.
        // A directional key light has no falloff, so every visualizer gets the same light
        // at any scale. Only lit materials (Standard/Phong) are affected; Basic ones ignore lights.
        const ambient = new THREE.AmbientLight(0xffffff, 1.0);
        const key = new THREE.DirectionalLight(0xffffff, 2.2);
        key.position.set(5, 10, 7);
        this.scene.add(ambient, key);

        this._cancelBackground = null;
    }

    setBackground(hex, { animate = true } = {}) {
        this._cancelBackground?.();
        const target = new THREE.Color(hex);
        if (!animate) {
            this.scene.background.copy(target);
            return;
        }
        const start = this.scene.background.clone();
        this._cancelBackground = tween({
            duration: TIMINGS.backgroundFade,
            onUpdate: (t) => this.scene.background.copy(start).lerp(target, t),
        });
    }

    resize() {
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    render(camera) {
        this.renderer.render(this.scene, camera);
    }
}
