export const byId = (id) => document.getElementById(id);

/**
 * Small element builder: h('button', { class: 'x', text: 'Hi', onClick }, [children]).
 * `on*` props become event listeners, `style` takes an object, `text` sets textContent,
 * null/false props are skipped and `true` becomes an empty attribute.
 */
export function h(tag, props = {}, children = []) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value == null || value === false) continue;
        if (key === 'class') el.className = value;
        else if (key === 'text') el.textContent = value;
        else if (key === 'style') Object.assign(el.style, value);
        else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
        else el.setAttribute(key, value === true ? '' : value);
    }
    for (const child of [].concat(children)) {
        if (child != null) el.append(child);
    }
    return el;
}

/** Marks one element of a set as pressed/active. */
export function setPressed(el, pressed) {
    el.classList.toggle('active', pressed);
    el.setAttribute('aria-pressed', String(pressed));
}

/** Swaps <i data-lucide> placeholders for SVGs. Safe if the icon CDN failed to load. */
export function renderIcons() {
    if (window.lucide?.createIcons) window.lucide.createIcons();
    else console.warn('[ui] Lucide icons unavailable; buttons fall back to their titles.');
}

export function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    return `${min}:${String(sec).padStart(2, '0')}`;
}
