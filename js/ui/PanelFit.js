/**
 * Keeps the visuals panel (bottom right) clear of the main panel (top right) in short windows.
 * Publishes the main panel's content height as --main-content-height on the visuals panel, whose
 * max-height in style.css subtracts it; the visuals panel then scrolls instead of growing over it.
 * The content keeps its size in Zen Mode, so it can be measured at any time.
 */
export class PanelFit {
    constructor({ main, visuals }) {
        this.observer = new ResizeObserver(([entry]) => {
            const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.offsetHeight;
            visuals.style.setProperty('--main-content-height', `${Math.ceil(height)}px`);
        });
        this.observer.observe(main);
    }
}
