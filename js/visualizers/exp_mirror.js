import * as THREE from 'three';
import { MilkdropBase } from '../core/MilkdropBase.js';

const TAU = Math.PI * 2;

/**
 * Your webcam feeds the feedback loop: the outlines of whatever the camera sees are
 * drawn in palette colors every frame and the warp streams them outward. The video
 * never leaves the page. Without a camera (or permission) it falls back to a ring.
 */
export default class MirrorMe extends MilkdropBase {
    static preset = {
        decay: 0.955,
        uniforms: () => ({ uCam: { value: null }, uCamOn: { value: 0 }, uCamAspect: { value: 4 / 3 } }),
        warp: `
        uniform sampler2D uCam;
        uniform float uCamOn, uCamAspect;
        // The camera image, mirrored like a mirror and cropped to cover the view.
        float camLuma(vec2 uv) {
            vec2 c = uv - 0.5;
            c.x = -c.x;
            float r = uAspect / uCamAspect;
            if (r > 1.0) c.y /= r; else c.x *= r;
            return luma(texture2D(uCam, c + 0.5).rgb);
        }
        vec2 warp(vec2 src, vec2 p, float rad, float ang) { return src; }`,
        bake: `vec3 bake(vec3 col, vec2 uv, vec2 p) {
            if (uCamOn < 0.5) return col;
            vec2 here = toUv(p);
            vec2 e = uTexel * 2.5;
            float l = camLuma(here);
            float gx = camLuma(here + vec2(e.x, 0.0)) - camLuma(here - vec2(e.x, 0.0));
            float gy = camLuma(here + vec2(0.0, e.y)) - camLuma(here - vec2(0.0, e.y));
            float edge = smoothstep(0.05, 0.22, length(vec2(gx, gy)) * 2.5);
            vec3 tint = mix(mix(uC0, uC1, l), uC2, 0.6 * uBeat);
            return col + tint * edge * (0.22 + 0.12 * uBass);
        }`,
        comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb + 0.45 * texture2D(uBlur, uv).rgb; }`,
    };

    setup() {
        this.ring = this.addWave({ points: 128, width: 3 });
        this._startCamera();
    }

    async _startCamera() {
        if (!navigator.mediaDevices?.getUserMedia) return;
        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
        } catch (err) {
            console.info('[Mirror Me] No camera, showing the fallback ring.', err.name);
            return;
        }
        if (this._gone) { // switched away while the permission prompt was open
            stream.getTracks().forEach((track) => track.stop());
            return;
        }
        this._stream = stream;
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.srcObject = stream;
        await video.play().catch(() => {});
        if (this._gone) return;
        this._video = video;
        this._texture = new THREE.VideoTexture(video);
        this._texture.colorSpace = THREE.SRGBColorSpace;
        this._u.uCam.value = this._texture;
        this._u.uCamAspect.value = (video.videoWidth || 4) / (video.videoHeight || 3);
        this._u.uCamOn.value = 1;
    }

    frame({ time, bass, vol, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.018 + 0.014 * Math.min(bass, 2), speed);
        m.rot = 0.006 * Math.sin(time * 0.23) * speed;
        m.warp = 0.8;

        // The ring is the whole show without a camera, and a quiet accent with one.
        const live = this._u.uCamOn.value > 0.5;
        const radius = live ? 0.12 : 0.45;
        this.ring.fill((i, t) => {
            const r = radius * (1 + 0.5 * this.waveAt(t) * (0.4 + vol));
            return [r * Math.cos(t * TAU), r * Math.sin(t * TAU)];
        });
        this.ring.opacity = live ? 0.5 : 1;
        this.gradient((time * 0.05) % 1, this.ring.color);
    }

    onDispose() {
        this._gone = true;
        this._stream?.getTracks().forEach((track) => track.stop());
        if (this._video) this._video.srcObject = null;
        this._texture?.dispose();
        super.onDispose();
    }
}
