import { toCss } from '../config.js';
import { byId, h, setPressed } from './dom.js';

/**
 * Bottom-right panel: category row, the visualizers of the open category, and
 * the SPEED / PALETTE / BACKGROUND selectors and the AUTO (auto-rotate) toggle.
 *
 * Callbacks: onSelect(id), onParamChange(key, value), onAutoToggle().
 */
export class VisualsPanel {
    constructor({ groups, palettes, backgrounds, speedSteps, params, onSelect, onParamChange, onAutoToggle, onShapeChange, onRemix, onText }) {
        this.groups = groups;
        this.onSelect = onSelect;
        this.onAutoToggle = onAutoToggle;
        this.onShapeChange = onShapeChange;
        this.onRemix = onRemix;
        this.onText = onText;
        this.onParamChange = onParamChange;
        this.activeId = null;
        this.openGroup = null;

        this.el = {
            row: byId('category-row'),
            items: byId('sub-visuals-area'),
            controls: byId('sub-controls-area'),
        };

        this._buildCategories();
        this._buildControls({ palettes, backgrounds, speedSteps });
        this.setParams(params);
    }

    /** Highlights the visualizer that is actually running. */
    setActive(id) {
        this.activeId = id;
        for (const item of this.el.items.querySelectorAll('.sub-item')) {
            setPressed(item, item.dataset.id === id);
        }
    }

    setParams(params) {
        for (const [key, buttons] of Object.entries(this.controlButtons)) {
            buttons.forEach((btn, i) => setPressed(btn, i === this._indexFor(key, params[key])));
        }
    }

    /** Reflects whether auto-rotate is on. */
    setAuto(on) {
        setPressed(this.autoButton, on);
        this.autoButton.textContent = on ? 'ON' : 'OFF';
    }

    /** Shows the SHAPE selector with these names (null hides it) and marks the active one. */
    setShapes(names, active) {
        this.shapeGroup.classList.toggle('hidden', !names);
        this.shapeButtons = (names ?? []).map((name) => h('button', {
            type: 'button',
            class: 'step-box toggle-box btn-reset',
            title: `Show on: ${name}`,
            text: name,
            onClick: () => this.onShapeChange?.(name),
        }));
        this.shapeRow.replaceChildren(...this.shapeButtons);
        this.shapeButtons.forEach((btn, i) => setPressed(btn, names[i] === active));
    }

    /** Shows the REMIX buttons when the visualizer supports it, and marks whether a remix is on. */
    setRemix(available, on) {
        this.remixGroup.classList.toggle('hidden', !available);
        setPressed(this.remixOff, !on);
    }

    /** Shows the TEXT box with this value; null hides it (the visualizer takes no text). */
    setText(value) {
        this.textGroup.classList.toggle('hidden', value === null);
        if (value !== null && document.activeElement !== this.textInput) this.textInput.value = value;
    }

    showControls() {
        this.el.controls.classList.add('expanded');
    }

    // --- Build -------------------------------------------------------------

    _buildCategories() {
        this.categoryButtons = this.groups.map((group, i) => {
            const btn = h('button', {
                type: 'button',
                class: 'category-item btn-reset',
                'aria-pressed': 'false',
                onClick: () => this._toggleGroup(group, btn),
            }, [
                h('span', { class: 'category-name', text: group.name }),
                h('span', { class: 'category-number', text: String(i + 1).padStart(2, '0') }),
            ]);
            return btn;
        });
        this.el.row.replaceChildren(...this.categoryButtons);
    }

    _toggleGroup(group, btn) {
        const opening = this.openGroup !== group;
        this.categoryButtons.forEach((b) => setPressed(b, false));
        this.el.items.classList.remove('expanded');
        this.el.controls.classList.remove('expanded');
        this.el.items.replaceChildren();
        this.openGroup = null;
        if (!opening) return;

        this.openGroup = group;
        setPressed(btn, true);
        this.el.items.classList.add('expanded');
        this.el.items.replaceChildren(...group.visualizers.map((viz, i) => {
            const item = h('button', {
                type: 'button',
                class: 'sub-item btn-reset',
                'data-id': viz.id,
                'aria-pressed': 'false',
                style: { animationDelay: `${i * 0.05}s` },
                onClick: () => {
                    this.setActive(viz.id);
                    this.onSelect(viz.id);
                },
            }, [
                h('span', { class: 'sub-name', text: viz.name }),
                h('span', { class: 'sub-letter', text: String.fromCharCode(65 + i) }),
            ]);
            return item;
        }));
        this.setActive(this.activeId);
    }

    _buildControls({ palettes, backgrounds, speedSteps }) {
        const speed = Array.from({ length: speedSteps }, (_, i) => h('button', {
            type: 'button',
            class: 'step-box btn-reset',
            title: `Speed ${i + 1}`,
            text: String(i + 1),
            onClick: () => this.onParamChange('speed', i + 1),
        }));

        const palette = palettes.map((p, i) => h('button', {
            type: 'button',
            class: 'palette-box btn-reset',
            title: p.name,
            'aria-label': `Palette: ${p.name}`,
            onClick: () => this.onParamChange('palette', i),
        }, p.colors.map((c) => h('span', { class: 'swatch', style: { backgroundColor: toCss(c) } }))));

        const background = backgrounds.map((b, i) => h('button', {
            type: 'button',
            class: 'bg-box btn-reset',
            title: b.name,
            'aria-label': `Background: ${b.name}`,
            style: { backgroundColor: toCss(b.color) },
            onClick: () => this.onParamChange('background', i),
        }));

        this.autoButton = h('button', {
            type: 'button',
            class: 'step-box toggle-box btn-reset',
            title: 'Auto-rotate: move to another visualizer of this family every 15–22 seconds, on the beat (R)',
            'aria-pressed': 'false',
            text: 'OFF',
            onClick: () => this.onAutoToggle?.(),
        });

        this.controlButtons = { speed, palette, background };

        const group = (label, cls, buttons) => h('div', { class: 'control-group' }, [
            h('span', { class: 'control-label', text: label }),
            h('div', { class: cls, role: 'group', 'aria-label': label }, buttons),
        ]);

        this.shapeGroup = group('SHAPE', 'step-selector', []);
        this.shapeGroup.classList.add('hidden');
        this.shapeRow = this.shapeGroup.lastChild;

        this.remixOff = h('button', {
            type: 'button',
            class: 'step-box toggle-box btn-reset',
            title: 'Back to the preset as designed',
            text: 'OFF',
            onClick: () => this.onRemix?.(false),
        });
        this.remixGroup = group('REMIX', 'step-selector', [
            h('button', {
                type: 'button',
                class: 'step-box toggle-box btn-reset',
                title: 'Remix: roll a random variation of this preset (M)',
                text: 'NEW',
                onClick: () => this.onRemix?.(true),
            }),
            this.remixOff,
        ]);
        this.remixGroup.classList.add('hidden');

        this.textInput = h('input', {
            type: 'text',
            class: 'text-box',
            maxLength: 24,
            spellcheck: false,
            autocomplete: 'off',
            'aria-label': 'Seed text',
            title: 'The word this visualizer is built from. You can also drop an image or SVG on the page.',
        });
        this.textInput.addEventListener('input', () => this.onText?.(this.textInput.value));
        this.textGroup = group('TEXT', 'step-selector', [this.textInput]);
        this.textGroup.classList.add('hidden');

        this.el.controls.replaceChildren(h('div', { class: 'controls-row' }, [
            group('SPEED', 'step-selector', speed),
            group('PALETTE', 'palette-selector', palette),
            group('BACKGROUND', 'background-selector', background),
            group('AUTO', 'step-selector', [this.autoButton]),
            this.shapeGroup,
            this.remixGroup,
            this.textGroup,
        ]));
    }

    _indexFor(key, value) {
        return key === 'speed' ? value - 1 : value;
    }
}
