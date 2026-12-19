import { byId } from './dom.js';

/** Zoom / pan / reset buttons. All camera math lives in CameraManager. */
export class SceneControls {
    constructor({ camera }) {
        const actions = {
            'btn-zoom-in':    () => camera.zoom(1),
            'btn-zoom-out':   () => camera.zoom(-1),
            'btn-pan-left':   () => camera.pan(-1, 0),
            'btn-pan-right':  () => camera.pan(1, 0),
            'btn-pan-up':     () => camera.pan(0, 1),
            'btn-pan-down':   () => camera.pan(0, -1),
            'btn-reset-view': () => camera.reset(),
        };
        for (const [id, action] of Object.entries(actions)) {
            byId(id)?.addEventListener('click', action);
        }
    }
}
