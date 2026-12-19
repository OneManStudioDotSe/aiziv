export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// Converts a per-frame lerp factor tuned at 60 fps into the equivalent factor for
// a frame of length `dt` (where dt = 1 at 60 fps). Keeps smoothing frame-rate independent.
export const damp = (k, dt) => 1 - Math.pow(1 - clamp(k, 0, 1), dt);

export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
