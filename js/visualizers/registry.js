/**
 * Every visualizer in the app. To add one: create a file in this folder that
 * extends BaseVisualizer, then add one line here. Groups appear in the menu in
 * order of first appearance; the 01–05 numbers and A–G letters are derived.
 *
 * Name and group live only here so the menu renders without loading any modules,
 * and a visualizer with a bug can't break the others.
 */
export const VISUALIZERS = [
    { id: 'sphere',        name: 'Spectrum Sphere', group: '3D GEOMETRY',  load: () => import('./sphere.js') },
    { id: 'neon_cube',     name: 'Neon Glow Cube',  group: '3D GEOMETRY',  load: () => import('./neon_cube.js') },
    { id: 'torus',         name: 'Wireframe Torus', group: '3D GEOMETRY',  load: () => import('./torus.js') },

    { id: 'bars',          name: 'Waveform Bars',   group: 'CLASSIC',      load: () => import('./bars.js') },
    { id: 'oscilloscope',  name: 'Oscilloscope',    group: 'CLASSIC',      load: () => import('./oscilloscope.js') },

    { id: 'starfield',     name: 'Hyper Speed',     group: 'PARTICLES',    load: () => import('./starfield.js') },
    { id: 'plasma',        name: 'Plasma Dust',     group: 'PARTICLES',    load: () => import('./plasma.js') },

    { id: 'liquid',        name: 'Liquid Surface',  group: 'EXPERIMENTAL', load: () => import('./liquid.js') },
    { id: 'voxels',        name: 'Voxel Pulse',     group: 'EXPERIMENTAL', load: () => import('./voxels.js') },
    { id: 'exp_mirror',    name: 'Mirror Me',       group: 'EXPERIMENTAL', load: () => import('./exp_mirror.js') },
    { id: 'exp_fingerpaint', name: 'Finger Paint',  group: 'EXPERIMENTAL', load: () => import('./exp_fingerpaint.js') },
    { id: 'exp_breeder',   name: 'Breeder',         group: 'EXPERIMENTAL', load: () => import('./exp_breeder.js') },
    { id: 'exp_timestack', name: 'Time Stack',      group: 'EXPERIMENTAL', load: () => import('./exp_timestack.js') },
    { id: 'exp_cube',      name: 'Cube Flow',       group: 'EXPERIMENTAL', load: () => import('./exp_cube.js') },
    { id: 'exp_poster',    name: 'Poster',          group: 'EXPERIMENTAL', load: () => import('./exp_poster.js') },
    { id: 'exp_type',      name: 'Type',            group: 'EXPERIMENTAL', load: () => import('./exp_type.js') },

    { id: 'prez_circle',   name: 'Circle',          group: 'PREZIOTTE',    load: () => import('./prez_circle.js') },
    { id: 'prez_chop',     name: 'Chop',            group: 'PREZIOTTE',    load: () => import('./prez_chop.js') },
    { id: 'prez_equal',    name: 'Equal',           group: 'PREZIOTTE',    load: () => import('./prez_equal.js') },
    { id: 'prez_spin',     name: 'Spin',            group: 'PREZIOTTE',    load: () => import('./prez_spin.js') },
    { id: 'prez_diagonal', name: 'Diagonal',        group: 'PREZIOTTE',    load: () => import('./prez_diagonal.js') },
    { id: 'prez_icosa',    name: 'Icosahedron',     group: 'PREZIOTTE',    load: () => import('./prez_icosa.js') },
    { id: 'prez_hexgrid',  name: 'Hex Grid',        group: 'PREZIOTTE',    load: () => import('./prez_hexgrid.js') },

    { id: 'md_tunnel',     name: 'Tunnel',          group: 'MILKDROP',     load: () => import('./md_tunnel.js') },
    { id: 'md_spikeball',  name: 'Spikeball',       group: 'MILKDROP',     load: () => import('./md_spikeball.js') },
    { id: 'md_mandala',    name: 'Mandala',         group: 'MILKDROP',     load: () => import('./md_mandala.js') },
    { id: 'md_glowsticks', name: 'Glowsticks',      group: 'MILKDROP',     load: () => import('./md_glowsticks.js') },
    { id: 'md_paint',      name: 'Paint Spill',     group: 'MILKDROP',     load: () => import('./md_paint.js') },
    { id: 'md_reaction',   name: 'Reaction',        group: 'MILKDROP',     load: () => import('./md_reaction.js') },
    { id: 'md_fire',       name: 'Liquid Fire',     group: 'MILKDROP',     load: () => import('./md_fire.js') },
    { id: 'md_starburst',  name: 'Starburst',       group: 'MILKDROP',     load: () => import('./md_starburst.js') },
    { id: 'md_vortex',     name: 'Vortex',          group: 'MILKDROP',     load: () => import('./md_vortex.js') },
    { id: 'md_echo',       name: 'Echo Hall',       group: 'MILKDROP',     load: () => import('./md_echo.js') },
    { id: 'md_julia',      name: 'Julia',           group: 'MILKDROP',     load: () => import('./md_julia.js') },
    { id: 'md_aurora',     name: 'Aurora',          group: 'MILKDROP',     load: () => import('./md_aurora.js') },
    { id: 'md_cells',      name: 'Cells',           group: 'MILKDROP',     load: () => import('./md_cells.js') },
    { id: 'md_ripple',     name: 'Ripple',          group: 'MILKDROP',     load: () => import('./md_ripple.js') },
    { id: 'md_nebula',     name: 'Nebula',          group: 'MILKDROP',     load: () => import('./md_nebula.js') },
    { id: 'md_scope',      name: 'Scope',           group: 'MILKDROP',     load: () => import('./md_scope.js') },
    { id: 'md_skyline',    name: 'Skyline',         group: 'MILKDROP',     load: () => import('./md_skyline.js') },
    { id: 'md_spiro',      name: 'Spiro',           group: 'MILKDROP',     load: () => import('./md_spiro.js') },
    { id: 'md_fireflies',  name: 'Fireflies',       group: 'MILKDROP',     load: () => import('./md_fireflies.js') },
    { id: 'md_hypno',      name: 'Hypno',           group: 'MILKDROP',     load: () => import('./md_hypno.js') },
    { id: 'md_prism',      name: 'Prism',           group: 'MILKDROP',     load: () => import('./md_prism.js') },
    { id: 'md_voice',      name: 'Voice Paint',     group: 'MILKDROP',     load: () => import('./md_voice.js') },
];

const byId = new Map();
for (const entry of VISUALIZERS) {
    if (byId.has(entry.id)) console.warn(`[registry] Duplicate visualizer id "${entry.id}".`);
    byId.set(entry.id, entry);
}

export const getVisualizer = (id) => byId.get(id);

/** [{ name, visualizers: [entry, ...] }] in menu order. */
export function getGroups() {
    const groups = new Map();
    for (const entry of VISUALIZERS) {
        if (!groups.has(entry.group)) groups.set(entry.group, []);
        groups.get(entry.group).push(entry);
    }
    return [...groups].map(([name, visualizers]) => ({ name, visualizers }));
}
