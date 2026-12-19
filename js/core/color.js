import * as THREE from 'three';

// Color helpers shared by BaseVisualizer and visualizers. Colors are hex numbers
// (0xff3e00) unless a THREE.Color is named. HSL math runs in sRGB so "lightness"
// matches what you see.

const SRGB = THREE.SRGBColorSpace;
const LEGIBLE_DISTANCE = 80; // sRGB 0–255 distance; closer than this blends into the background
const _hslA = { h: 0, s: 0, l: 0 };
const _hslB = { h: 0, s: 0, l: 0 };
const _color = new THREE.Color();

/** Relative luminance in linear light, 0 (black) to 1 (white). */
export function luminance(hex) {
    const { r, g, b } = _color.setHex(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** True when a background is dark enough for light and glowing content. */
export const isDark = (hex) => luminance(hex) < 0.18;

function distance(a, b) {
    const dr = ((a >> 16) & 255) - ((b >> 16) & 255);
    const dg = ((a >> 8) & 255) - ((b >> 8) & 255);
    const db = (a & 255) - (b & 255);
    return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * The palette with any color that would vanish into the background (yellow on
 * Safety Yellow, white on Light, black on Dark) swapped for ink: black on light
 * backgrounds, white on dark ones.
 */
export function legiblePalette(palette, background) {
    const ink = isDark(background) ? 0xffffff : 0x000000;
    return palette.map((c) => (distance(c, background) < LEGIBLE_DISTANCE ? ink : c));
}

/** True for colors with a clear hue; false for black, white and greys. */
export function isVivid(hex) {
    _color.setHex(hex).getHSL(_hslA, SRGB);
    return _hslA.s > 0.25 && _hslA.l > 0.15 && _hslA.l < 0.9;
}

/**
 * Two colors to blend between for a single gradient: the palette's first two
 * vivid colors, or dark-to-bright of its only vivid one. Blending into black or
 * grey (Construction, Terminal) would otherwise turn everything brown or grey.
 */
export function vividPair(palette) {
    const vivid = palette.filter(isVivid);
    if (vivid.length >= 2) return [vivid[0], vivid[1]];
    if (vivid.length === 0) return [palette[0], palette[1] ?? palette[0]];
    const dark = _color.setHex(vivid[0]).offsetHSL(0, 0, -0.3).getHex();
    return [dark, vivid[0]];
}

/**
 * Blends two THREE.Colors through hue, the short way round the color wheel, and
 * writes the result into `target`. Unlike RGB lerp, the middle stays saturated;
 * unlike Color.lerpHSL, it never detours through unrelated hues.
 */
export function mixHue(from, to, t, target) {
    from.getHSL(_hslA, SRGB);
    to.getHSL(_hslB, SRGB);
    // A grey has no meaningful hue: borrow the other end's so the blend doesn't pass through red.
    if (_hslA.s < 0.05) _hslA.h = _hslB.h;
    if (_hslB.s < 0.05) _hslB.h = _hslA.h;

    let dh = _hslB.h - _hslA.h;
    if (dh > 0.5) dh -= 1;
    else if (dh < -0.5) dh += 1;

    return target.setHSL(
        (_hslA.h + dh * t + 1) % 1,
        _hslA.s + (_hslB.s - _hslA.s) * t,
        _hslA.l + (_hslB.l - _hslA.l) * t,
        SRGB,
    );
}
