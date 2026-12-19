import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TIMINGS } from '../config.js';
import { clamp } from './math.js';
import { TweenChannel } from './tween.js';

/**
 * Named camera setups. A visualizer picks one with `static descriptor = { camera: { preset } }`
 * and may override any field (type, position, lookAt, fov, orthoScale, orbit).
 * Ortho presets sit far back on z so deep wireframes are never clipped; z does not
 * change ortho framing.
 */
const PRESETS = {
    'front-3d':     { type: 'perspective', position: [0, 5, 12],     lookAt: [0, 0, 0], fov: 75 },
    'close-up-3d':  { type: 'perspective', position: [0, 0, 8],      lookAt: [0, 0, 0], fov: 75 },
    'elevated-3d':  { type: 'perspective', position: [0, 8, 12],     lookAt: [0, 0, 0], fov: 75 },
    'isometric-3d': { type: 'perspective', position: [10, 10, 10],   lookAt: [0, 0, 0], fov: 75 },
    'diagonal-3d':  { type: 'perspective', position: [4, 4, 8],      lookAt: [0, 0, 0], fov: 75 },
    'top-down':     { type: 'perspective', position: [0, 20, 0.001], lookAt: [0, 0, 0], fov: 60 },
    'wide-3d':      { type: 'perspective', position: [0, 0, 25],     lookAt: [0, 0, 0], fov: 75 },
    'front-2d':     { type: 'ortho',       position: [0, 0, 50],     lookAt: [0, 0, 0], orthoScale: 10 },
};

const DEFAULT_PRESET = 'front-3d';
const ZOOM_FACTOR = 0.7;       // distance multiplier per zoom-in click
const PAN_FRACTION = 0.25;     // of the view distance (3D) or half-height (2D) per click
const PERSP_DISTANCE = [1, 200];
const ORTHO_ZOOM = [0.25, 8];

const tmpRight = new THREE.Vector3();
const tmpUp = new THREE.Vector3();

export class CameraManager {
    constructor(domElement) {
        const aspect = window.innerWidth / window.innerHeight;

        this._persp = new THREE.PerspectiveCamera(75, aspect, 0.1, 1000);
        this._ortho = new THREE.OrthographicCamera(-10 * aspect, 10 * aspect, 10, -10, 0.1, 1000);
        this._active = this._persp;
        this._orthoScale = 10;

        this._controls = new OrbitControls(this._persp, domElement);
        this._controls.enableDamping = true;
        this._controls.dampingFactor = 0.05;
        this._controls.screenSpacePanning = true;

        this._config = CameraManager.resolve({ preset: DEFAULT_PRESET });
        this._tweens = new TweenChannel();
        this._goal = null; // where the running move tween will end, so rapid clicks accumulate
    }

    static registerPreset(name, config) {
        PRESETS[name] = config;
    }

    /** Merges a visualizer's camera descriptor over its preset. */
    static resolve(desc = {}) {
        let preset = PRESETS[desc.preset ?? DEFAULT_PRESET];
        if (!preset) {
            console.warn(`[CameraManager] Unknown preset "${desc.preset}", using "${DEFAULT_PRESET}".`);
            preset = PRESETS[DEFAULT_PRESET];
        }
        const type = desc.type ?? preset.type;
        return {
            type,
            position: desc.position ?? preset.position,
            lookAt: desc.lookAt ?? preset.lookAt ?? [0, 0, 0],
            fov: desc.fov ?? preset.fov ?? 75,
            orthoScale: desc.orthoScale ?? preset.orthoScale ?? 10,
            orbit: desc.orbit ?? preset.orbit ?? type !== 'ortho',
        };
    }

    get activeCamera() { return this._active; }
    get controls() { return this._controls; }
    get isOrtho() { return this._active === this._ortho; }

    /** Switches to a visualizer's camera and fully resets position, target and zoom. */
    apply(cameraDesc) {
        this._config = CameraManager.resolve(cameraDesc);
        this._tweens.cancelAll();
        this._goal = null;
        this._flushOrbitMomentum();

        const c = this._config;
        if (c.type === 'ortho') {
            this._active = this._ortho;
            this._orthoScale = c.orthoScale;
            this._ortho.zoom = 1;
            this._updateOrthoFrustum();
        } else {
            this._active = this._persp;
            this._persp.fov = c.fov;
            this._persp.updateProjectionMatrix();
        }

        this._active.position.fromArray(c.position);
        this._controls.target.fromArray(c.lookAt);
        this._active.lookAt(this._controls.target);
        this._controls.enabled = c.orbit && !this.isOrtho;
        if (!this.isOrtho) this._controls.update();
    }

    /** direction: +1 zooms in, -1 zooms out. */
    zoom(direction) {
        if (this.isOrtho) {
            const factor = direction > 0 ? 1 / ZOOM_FACTOR : ZOOM_FACTOR;
            const from = this._ortho.zoom;
            const to = clamp(from * factor, ...ORTHO_ZOOM);
            this._tweens.start('zoom', {
                duration: TIMINGS.cameraMove,
                onUpdate: (t) => {
                    this._ortho.zoom = from + (to - from) * t;
                    this._ortho.updateProjectionMatrix();
                },
            });
            return;
        }

        const goal = this._currentGoal();
        const offset = goal.position.clone().sub(goal.target);
        const distance = offset.length();
        const factor = direction > 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR;
        const next = clamp(distance * factor, Math.min(distance, PERSP_DISTANCE[0]), PERSP_DISTANCE[1]);
        offset.setLength(next);
        this._moveTo(goal.target.clone().add(offset), goal.target);
    }

    /** dx, dy in {-1, 0, 1}: moves the view in screen space. */
    pan(dx, dy) {
        const goal = this._currentGoal();
        const cam = this._active;
        tmpRight.set(1, 0, 0).applyQuaternion(cam.quaternion);
        tmpUp.set(0, 1, 0).applyQuaternion(cam.quaternion);

        const step = this.isOrtho
            ? (this._orthoScale * PAN_FRACTION * 1.2) / this._ortho.zoom
            : goal.position.distanceTo(goal.target) * PAN_FRACTION;

        const delta = tmpRight.multiplyScalar(dx * step).add(tmpUp.multiplyScalar(dy * step));
        this._moveTo(goal.position.clone().add(delta), goal.target.clone().add(delta));
    }

    /** Animates back to the active visualizer's own framing. */
    reset() {
        const c = this._config;
        this._moveTo(new THREE.Vector3().fromArray(c.position), new THREE.Vector3().fromArray(c.lookAt));
        if (this.isOrtho) {
            const from = this._ortho.zoom;
            this._tweens.start('zoom', {
                duration: TIMINGS.cameraMove,
                onUpdate: (t) => {
                    this._ortho.zoom = from + (1 - from) * t;
                    this._ortho.updateProjectionMatrix();
                },
            });
        }
    }

    /**
     * Screen size plus the world-space size visible at the focus plane
     * (ortho: the frustum at zoom 1; perspective: at the look-at distance).
     */
    getViewport() {
        const width = window.innerWidth;
        const height = window.innerHeight;
        const aspect = width / height;
        let worldHeight;
        if (this.isOrtho) {
            worldHeight = this._orthoScale * 2;
        } else {
            const distance = this._persp.position.distanceTo(this._controls.target);
            worldHeight = 2 * distance * Math.tan(THREE.MathUtils.degToRad(this._persp.fov) / 2);
        }
        return { width, height, aspect, worldWidth: worldHeight * aspect, worldHeight };
    }

    onResize() {
        this._persp.aspect = window.innerWidth / window.innerHeight;
        this._persp.updateProjectionMatrix();
        this._updateOrthoFrustum();
    }

    update() {
        if (!this.isOrtho) this._controls.update();
    }

    // --- Internals ---------------------------------------------------------

    _currentGoal() {
        if (this._goal) return { position: this._goal.position.clone(), target: this._goal.target.clone() };
        return {
            position: this._active.position.clone(),
            target: this.isOrtho
                ? new THREE.Vector3(this._ortho.position.x, this._ortho.position.y, 0)
                : this._controls.target.clone(),
        };
    }

    _moveTo(position, target) {
        const cam = this._active;
        const ortho = this.isOrtho;
        const fromPos = cam.position.clone();
        const fromTarget = this._controls.target.clone();
        this._goal = { position: position.clone(), target: target.clone() };

        this._tweens.start('move', {
            duration: TIMINGS.cameraMove,
            onUpdate: (t) => {
                cam.position.lerpVectors(fromPos, position, t);
                // In 2D the orbit target belongs to the 3D camera, so leave it alone.
                if (!ortho) {
                    this._controls.target.lerpVectors(fromTarget, target, t);
                    this._controls.update();
                }
                if (t >= 1) this._goal = null;
            },
        });
    }

    _updateOrthoFrustum() {
        const aspect = window.innerWidth / window.innerHeight;
        const d = this._orthoScale;
        this._ortho.left = -d * aspect;
        this._ortho.right = d * aspect;
        this._ortho.top = d;
        this._ortho.bottom = -d;
        this._ortho.updateProjectionMatrix();
    }

    // OrbitControls keeps private rotate/pan momentum while damping. Applying it
    // once with damping off clears it, so it can't drift the next visualizer's camera.
    _flushOrbitMomentum() {
        this._controls.enableDamping = false;
        this._controls.update();
        this._controls.enableDamping = true;
    }
}
