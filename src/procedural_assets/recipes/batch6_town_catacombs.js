import { ARCH_PALETTE, FacetCollector } from '../FacetFactory.js';

const TOWN_MAT = {
    stoneBase: ARCH_PALETTE.weatheredStone,
    stoneBrick: ARCH_PALETTE.stoneBrick,
    mudPlinth: ARCH_PALETTE.mudPlinth,
    basalt: ARCH_PALETTE.obsidian,
    obsidian: ARCH_PALETTE.obsidian,
    iron: ARCH_PALETTE.wroughtIron,
    steelBright: ARCH_PALETTE.stoneBrick,
    steelDark: ARCH_PALETTE.wroughtIron,
    goldTrim: ARCH_PALETTE.agedTimber,
    woodDark: ARCH_PALETTE.charredTimber,
    woodLight: ARCH_PALETTE.agedTimber,
    plaster: ARCH_PALETTE.dampPlaster,
    slateRoof: ARCH_PALETTE.mossSlate,
    tileRoof: ARCH_PALETTE.clayTile,
    bone: ARCH_PALETTE.bone,
    ember: ARCH_PALETTE.crimson,
    potionGreen: ARCH_PALETTE.eldritchTeal,
    amberGlass: ARCH_PALETTE.warmAmber,
    water: ARCH_PALETTE.eldritchTeal
};

/**
 * Architectural Stone Plinth Base extending from y = -0.8 to y = +0.6 (+0.3m wider on every side)
 * so corners never float on sloped terrain.
 */
function addTownPlinth(c, cx, cz, groundW, groundD) {
    c.addFacet('box', {
        pos: [cx, -0.1, cz],
        scale: [groundW + 0.6, 1.4, groundD + 0.6],
        ...TOWN_MAT.mudPlinth
    });
}

/**
 * 11. TIMBER APOTHECARY [Ideal]
 */
export function buildTimberApothecary(seed = 5011, opts = {}) {
    const c = new FacetCollector(seed, 'Town_11_TimberApothecary', { lod: opts.lod, architectureMode: true });

    // Stone Plinth Base (y = -0.8 to +0.6, +0.3m wider per side)
    addTownPlinth(c, 0, 0, 4.2, 3.6);

    // Recessed Stone Ground Floor Core + Proud Corner Timber Posts (+0.12m)
    c.addFacet('box', { pos: [0, 1.6, 0], scale: [4.0, 2.0, 3.4], ...TOWN_MAT.stoneBase });
    for (const sx of [-2.02, 2.02]) {
        for (const sz of [-1.72, 1.72]) {
            c.addFacet('box', { pos: [sx, 1.6, sz], scale: [0.24, 2.05, 0.24], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });
        }
    }
    c.addFacet('pentagon', { pos: [-0.95, 1.35, 1.78], scale: [1.05, 1.55, 0.45], ...TOWN_MAT.woodDark });
    // Glowing Emissive Stained-Glass Windows + Shutters
    for (const wx of [0.65, 1.45]) {
        c.addFacet('octahedron', { pos: [wx, 1.65, 1.76], scale: [0.52, 0.68, 0.14], lodMin: 'TACTICAL', ...TOWN_MAT.amberGlass });
        c.addFacet('box', { pos: [wx - 0.30, 1.65, 1.82], rot: [0, -25, 0], scale: [0.22, 0.55, 0.06], lodMin: 'HERO', ...TOWN_MAT.woodLight });
        c.addFacet('box', { pos: [wx + 0.30, 1.65, 1.82], rot: [0, 25, 0], scale: [0.22, 0.55, 0.06], lodMin: 'HERO', ...TOWN_MAT.woodLight });
    }

    // Section B: Jetty Upper Story (recessed plaster core + proud 0.12m timber framing)
    c.addFacet('trapezoid', { pos: [0, 3.55, 0], rot: [0, 0, 180], scale: [4.65, 2.05, 17.0], ...TOWN_MAT.plaster });
    for (const sx of [-2.28, 2.28]) {
        for (const sz of [-2.05, 2.05]) {
            c.addFacet('box', { pos: [sx, 3.55, sz], scale: [0.24, 2.1, 0.24], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });
        }
    }
    for (let i = 0; i < 14; i++) {
        const face = i < 7 ? 1 : -1;
        const idx = i % 7;
        c.addFacet('box', {
            pos: [-1.8 + idx * 0.6, 3.55, face * 2.14],
            rot: [0, 0, idx % 2 === 0 ? 32 : -32],
            scale: [0.14, 2.05, 0.16],
            lodMin: 'TACTICAL',
            ...TOWN_MAT.woodDark
        });
    }
    for (let t = 0; t < 16; t++) {
        const face = t < 8 ? 1 : -1;
        const idx = t % 8;
        c.addFacet('triangle', {
            pos: [-1.75 + idx * 0.5, 3.55 + (idx % 2 === 0 ? 0.20 : -0.20), face * 2.04],
            rot: [0, face < 0 ? 180 : 0, idx % 2 === 0 ? 0 : 180],
            scale: [0.56, 0.82, 0.16],
            lodMin: 'HERO',
            ...TOWN_MAT.plaster
        });
    }

    // Section C: Pitched Gothic Roof with Overhanging Eaves, Ridge Sag & Emissive Shop Sign
    for (const sz of [-1, 1]) {
        c.addFacet('trapezoid', {
            pos: [0, 5.45, sz * 1.18],
            rot: [sz * -34, 0, 0],
            scale: [5.5, 2.85, 1.1],
            ...TOWN_MAT.slateRoof
        });
        for (let sh = 0; sh < 12; sh++) {
            const col = sh % 4;
            const row = Math.floor(sh / 4);
            c.addFacet('octahedron', {
                pos: [-1.6 + col * 1.05, 4.82 + row * 0.56, sz * (1.76 - row * 0.36)],
                rot: [sz * -34, 0, 0],
                scale: [0.68, 0.56, 0.14],
                lodMin: 'HERO',
                allowCrystalRidge: true,
                normalIntensity: 0.16,
                ...TOWN_MAT.tileRoof
            });
        }
    }
    c.addFacet('box', { pos: [0, 6.46, 0], scale: [5.5, 0.14, 0.22], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });
    c.addFacet('triangle', { pos: [2.52, 3.35, 1.85], rot: [0, 0, -90], scale: [0.55, 0.72, 0.25], lodMin: 'TACTICAL', ...TOWN_MAT.iron });
    c.addFacet('hexagon', { pos: [2.75, 2.85, 1.85], scale: [0.44, 0.52, 0.28], lodMin: 'TACTICAL', ...TOWN_MAT.potionGreen });

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('entrance', [-0.95, 0, 2.05]);
    return c.compileToGroup('Town_11_TimberApothecary');
}


/**
 * 12. BLACKSMITH FORGE & SMELTER [Ideal]
 */
export function buildBlacksmithForgeSmelter(seed = 5012, opts = {}) {
    const c = new FacetCollector(seed, 'Town_12_BlacksmithForgeSmelter', { lod: opts.lod, architectureMode: true });

    // Stone Plinth Base (y = -0.8 to +0.6, +0.3m wider per side)
    addTownPlinth(c, 0, 0, 5.4, 4.4);
    // Recessed open-smithy back wall + proud timber posts & pitched gable roof
    c.addFacet('box', { pos: [0.45, 1.75, -1.95], scale: [4.3, 2.3, 0.28], ...TOWN_MAT.stoneBase });
    for (const px of [-2.45, 0.2, 2.45]) {
        c.addFacet('box', { pos: [px, 1.75, 1.98], scale: [0.24, 2.35, 0.24], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });
    }
    for (const sz of [-1, 1]) {
        c.addFacet('trapezoid', { pos: [0.35, 3.65, sz * 1.12], rot: [sz * -30, 0, 0], scale: [5.4, 2.6, 1.0], ...TOWN_MAT.slateRoof });
    }

    // Section A: Stone Hearth & Chimney (wide trapezoid base + glowing ember fire arch + 3 octagonal flues)
    c.addFacet('trapezoid', { pos: [-1.25, 1.25, -0.85], scale: [2.4, 1.35, 9.5], ...TOWN_MAT.stoneBase });
    c.addFacet('pentagon', { pos: [-1.25, 1.15, 0.08], scale: [1.15, 0.95, 1.2], ...TOWN_MAT.ember });
    for (let f = 0; f < 3; f++) {
        c.addFacet('octagon', {
            pos: [-1.25, 2.55 + f * 1.15, -0.85],
            rot: [90, 0, 0],
            scale: [1.55 - f * 0.25, 1.55 - f * 0.25, 5.2],
            ...TOWN_MAT.stoneBrick
        });
    }
    for (let v = 0; v < 4; v++) {
        const deg = v * 90;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [-1.25 + Math.sin(rad) * 0.45, 5.65, -0.85 + Math.cos(rad) * 0.45],
            rot: [20, deg, 0],
            scale: [0.42, 0.55, 0.4],
            lodMin: 'HERO',
            ...TOWN_MAT.iron
        });
    }

    // Section B: Matte Wrought-Iron Smoke Hood (inverted trapezoid + 8 riveted plates)
    c.addFacet('trapezoid', { pos: [-1.25, 2.25, 0.02], rot: [0, 0, 180], scale: [2.1, 0.95, 6.2], ...TOWN_MAT.iron });
    for (let d = 0; d < 8; d++) {
        c.addFacet('octahedron', {
            pos: [-2.05 + (d % 4) * 0.52, 2.05 + Math.floor(d / 4) * 0.42, 0.65],
            scale: [0.34, 0.28, 0.14],
            lodMin: 'HERO',
            ...TOWN_MAT.steelDark
        });
    }

    // Section C: Faceted Anvil & Hollowed Stone Quench Trough
    c.addFacet('hexagon', { pos: [0.75, 0.86, 0.55], rot: [90, 0, 0], scale: [0.68, 0.68, 2.2], ...TOWN_MAT.woodDark });
    c.addFacet('trapezoid', { pos: [0.75, 1.22, 0.55], scale: [0.45, 0.36, 1.6], lodMin: 'TACTICAL', ...TOWN_MAT.iron });
    c.addFacet('box', { pos: [0.70, 1.48, 0.55], scale: [0.64, 0.20, 0.32], ...TOWN_MAT.steelBright });
    c.addFacet('triangle', { pos: [1.18, 1.48, 0.55], rot: [0, 0, -90], scale: [0.22, 0.42, 0.38], lodMin: 'TACTICAL', ...TOWN_MAT.steelBright });
    c.addFacet('trapezoid', { pos: [1.85, 0.92, -0.35], rot: [0, 0, 180], scale: [1.25, 0.65, 5.2], ...TOWN_MAT.stoneBrick });
    c.addFacet('box', { pos: [1.85, 1.15, -0.35], scale: [0.95, 0.10, 0.72], lodMin: 'TACTICAL', ...TOWN_MAT.water });

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('anvil', [0.75, 0.6, 0.55]);
    return c.compileToGroup('Town_12_BlacksmithForgeSmelter');
}

/**
 * 13. PLAGUE INFIRMARY [Ideal]
 */
export function buildPlagueInfirmary(seed = 5013, opts = {}) {
    const c = new FacetCollector(seed, 'Town_13_PlagueInfirmary', { lod: opts.lod, architectureMode: true });

    // Stone Plinth Base (y = -0.8 to +0.6, +0.3m wider per side)
    addTownPlinth(c, 0, 0, 5.4, 4.4);

    // Section A: Recessed Plaster Core + Proud +0.12m Timber Corner & Bay Framing
    c.addFacet('box', { pos: [0, 2.25, 0], scale: [5.0, 3.3, 3.6], ...TOWN_MAT.plaster });
    for (let b = 0; b < 4; b++) {
        c.addFacet('box', {
            pos: [-2.42 + b * 1.61, 2.25, 1.88],
            rot: [3, 0, (b % 2 === 0 ? 3 : -4)],
            scale: [0.22, 3.35, 0.24],
            lodMin: 'TACTICAL',
            ...TOWN_MAT.woodDark
        });
    }
    c.addFacet('box', { pos: [0, 3.82, 1.88], scale: [5.25, 0.22, 0.26], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });

    // Section B: 6 Windows (emissive amber/crimson slits behind boarded planks)
    for (let i = 0; i < 6; i++) {
        const wx = -1.6 + (i % 3) * 1.6;
        const wy = 1.55 + Math.floor(i / 3) * 1.35;
        c.addFacet('octahedron', { pos: [wx, wy, 1.82], scale: [0.58, 0.72, 0.12], lodMin: 'TACTICAL', ...TOWN_MAT.amberGlass });
        for (let p = 0; p < 3; p++) {
            c.addFacet('box', {
                pos: [wx, wy + (p - 1) * 0.16, 1.94],
                rot: [0, 0, (p - 1) * 18],
                scale: [0.68, 0.11, 0.06],
                lodMin: 'HERO',
                ...TOWN_MAT.woodLight
            });
        }
    }

    // Section C: Sagging Slate Roof with Overhanging Eaves + Crooked Dormer
    for (const sz of [-1, 1]) {
        c.addFacet('trapezoid', {
            pos: [0, 4.55, sz * 1.12],
            rot: [sz * -32, 0, sz * 2],
            scale: [5.8, 2.75, 1.1],
            ...TOWN_MAT.slateRoof
        });
        for (let sl = 0; sl < 15; sl++) {
            const col = sl % 5;
            const row = Math.floor(sl / 5);
            c.addFacet('octahedron', {
                pos: [-1.8 + col * 0.9, 4.05 + row * 0.48, sz * (1.65 - row * 0.34)],
                rot: [sz * -32, 0, (col % 2 ? 4 : -4)],
                scale: [0.55, 0.48, 0.12],
                lodMin: 'HERO',
                allowCrystalRidge: true,
                normalIntensity: 0.16,
                ...TOWN_MAT.basalt
            });
        }
    }
    c.addFacet('box', { pos: [0, 5.42, 0], scale: [5.8, 0.14, 0.22], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });
    c.addFacet('pentagon', { pos: [0.85, 4.85, 1.38], rot: [0, 0, -6], scale: [1.05, 1.15, 2.2], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('entrance', [0, 0.6, 1.95]);
    return c.compileToGroup('Town_13_PlagueInfirmary');
}


/**
 * 14. SUNKEN TOWNHOUSE FACADE [Ideal]
 */
export function buildSunkenTownhouseFacade(seed = 5014, opts = {}) {
    const c = new FacetCollector(seed, 'Town_14_SunkenTownhouseFacade', { lod: opts.lod, architectureMode: true });

    // Stone Plinth Base (y = -0.8 to +0.6, +0.3m wider per side)
    addTownPlinth(c, 0, 0, 4.6, 3.0);

    // Section A: Ground Masonry Core + Proud Corner Posts & Subsidence Cracks
    c.addFacet('box', { pos: [0, 1.55, 0], scale: [4.3, 1.9, 2.8], ...TOWN_MAT.stoneBase });
    for (const sx of [-2.12, 2.12]) {
        for (const sz of [-1.38, 1.38]) {
            c.addFacet('box', { pos: [sx, 1.55, sz], scale: [0.22, 1.95, 0.22], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });
        }
    }
    for (let cr = 0; cr < 3; cr++) {
        c.addFacet('triangle', {
            pos: [-1.15 + cr * 1.15, 1.35 + cr * 0.25, 1.44],
            rot: [0, 0, (cr % 2 === 0 ? 18 : -16)],
            scale: [0.28, 1.15, 0.14],
            lodMin: 'HERO',
            ...TOWN_MAT.obsidian
        });
    }

    // Section B: Jetty Upper Timber Story (+0.12m proud framing) & Recessed Entry Steps
    c.addFacet('box', { pos: [0, 3.35, 0.08], scale: [4.55, 1.75, 3.05], ...TOWN_MAT.plaster });
    for (const sx of [-2.24, 0, 2.24]) {
        c.addFacet('box', { pos: [sx, 3.35, 1.62], scale: [0.20, 1.78, 0.18], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });
    }
    c.addFacet('box', { pos: [0, 2.52, 1.62], scale: [4.68, 0.18, 0.20], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });
    c.addFacet('hexagon', { pos: [0, 1.18, 1.44], scale: [1.25, 1.35, 0.45], ...TOWN_MAT.stoneBrick });
    c.addFacet('box', { pos: [0, 1.05, 1.48], scale: [0.80, 1.05, 0.16], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });
    for (let st = 0; st < 3; st++) {
        c.addFacet('trapezoid', {
            pos: [0, 0.52 - st * 0.14, 1.62 + st * 0.28],
            scale: [1.45 + st * 0.12, 0.16, 1.4],
            lodMin: st === 2 ? 'HERO' : 'TACTICAL',
            ...TOWN_MAT.stoneBrick
        });
    }

    // Section C: Emissive Glowing Stained-Glass Windows & Pitched Overhanging Roof with Ridge Sag
    for (const wx of [-1.05, 1.05]) {
        c.addFacet('trapezoid', { pos: [wx, 3.35, 1.60], scale: [0.88, 1.05, 0.45], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });
        for (let p = 0; p < 4; p++) {
            c.addFacet('octahedron', {
                pos: [wx + (p % 2 === 0 ? -0.14 : 0.14), 3.22 + Math.floor(p / 2) * 0.30, 1.66],
                scale: [0.20, 0.26, 0.08],
                lodMin: p >= 2 ? 'HERO' : 'TACTICAL',
                ...TOWN_MAT.amberGlass
            });
        }
    }
    for (const sz of [-1, 1]) {
        c.addFacet('trapezoid', {
            pos: [0, 4.95, sz * 0.92],
            rot: [sz * -34, 0, 0],
            scale: [5.1, 2.35, 0.9],
            ...TOWN_MAT.slateRoof
        });
        for (let s = 0; s < 3; s++) {
            c.addFacet('octahedron', {
                pos: [-1.4 + s * 1.4, 4.78, sz * 1.15],
                rot: [sz * -34, 0, 0],
                scale: [1.1, 1.4, 0.12],
                lodMin: 'HERO',
                allowCrystalRidge: true,
                normalIntensity: 0.16,
                ...TOWN_MAT.tileRoof
            });
        }
    }
    c.addFacet('box', { pos: [0, 5.72, 0.04], scale: [5.1, 0.14, 0.22], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('entrance', [0, 0.6, 1.85]);
    return c.compileToGroup('Town_14_SunkenTownhouseFacade');
}

/**
 * 15. WEATHERED STONE WATERMILL [Setup]
 */
export function buildWeatheredStoneWatermill(seed = 5015, opts = {}) {
    const c = new FacetCollector(seed, 'Town_15_WeatheredStoneWatermill', { lod: opts.lod, architectureMode: true });

    // Stone Plinth Base (y = -0.8 to +0.6, +0.3m wider per side)
    addTownPlinth(c, -0.4, 0, 4.2, 4.2);

    // Section A: Recessed Stone & Timber Core + Proud Corner Framing + Pitched Overhanging Roof
    c.addFacet('octagon', { pos: [-0.4, 1.65, 0], rot: [90, 0, 0], scale: [4.0, 4.0, 12.0], ...TOWN_MAT.stoneBase });
    c.addFacet('trapezoid', { pos: [-0.4, 3.25, 0], scale: [3.8, 1.4, 16.0], ...TOWN_MAT.plaster });
    for (const sx of [-2.25, 1.45]) {
        for (const sz of [-1.85, 1.85]) {
            c.addFacet('box', { pos: [sx, 3.25, sz], scale: [0.22, 1.45, 0.22], lodMin: 'TACTICAL', ...TOWN_MAT.woodDark });
        }
    }
    c.addFacet('octahedron', { pos: [-0.4, 3.25, 1.92], scale: [0.52, 0.62, 0.12], lodMin: 'TACTICAL', ...TOWN_MAT.amberGlass });
    for (const sz of [-1, 1]) {
        c.addFacet('trapezoid', { pos: [-0.4, 4.65, sz * 1.05], rot: [sz * -34, 0, 0], scale: [4.6, 2.3, 0.9], ...TOWN_MAT.slateRoof });
    }

    // Section C: Mill Race Flume (elevated trapezoid trough + 3 A-frame triangle trestles)
    c.addFacet('trapezoid', { pos: [2.25, 3.35, -1.65], rot: [90, 0, 0], scale: [0.95, 3.8, 2.2], ...TOWN_MAT.woodLight });
    c.addFacet('box', { pos: [2.25, 3.48, -1.65], scale: [0.65, 0.12, 3.7], lodMin: 'TACTICAL', ...TOWN_MAT.water });
    for (let tr = 0; tr < 3; tr++) {
        c.addFacet('triangle', {
            pos: [2.25, 1.65, -0.4 - tr * 1.25],
            scale: [1.35, 3.2, 0.85],
            lodMin: tr === 1 ? 'HERO' : 'TACTICAL',
            ...TOWN_MAT.woodDark
        });
    }

    const millGrp = c.compileToGroup('Town_15_WeatheredStoneWatermill');

    // Section B: Overshot Waterwheel (kinematic child group: hex axle + 2 octagons + 8 spokes + 16 paddles)
    const wheelC = new FacetCollector(seed + 15, 'Watermill_OvershotWheel', { lod: opts.lod });
    wheelC.addFacet('hexagon', { pos: [0, 0, 0], rot: [0, 90, 0], scale: [0.58, 0.58, 3.2], ...TOWN_MAT.iron });
    for (const wx of [-0.36, 0.36]) {
        wheelC.addFacet('octagon', { pos: [wx, 0, 0], rot: [0, 90, 0], scale: [3.2, 3.2, 0.65], ...TOWN_MAT.woodDark });
        for (let sp = 0; sp < 4; sp++) {
            wheelC.addFacet('box', {
                pos: [wx, 0, 0],
                rot: [sp * 45, 0, 0],
                scale: [0.08, 3.1, 0.12],
                lodMin: 'TACTICAL',
                ...TOWN_MAT.woodLight
            });
        }
    }
    for (let p = 0; p < 16; p++) {
        const deg = p * 22.5;
        const rad = (deg * Math.PI) / 180;
        wheelC.addFacet('trapezoid', {
            pos: [0, Math.sin(rad) * 1.62, Math.cos(rad) * 1.62],
            rot: [-deg + 75, 90, 0],
            scale: [0.42, 0.28, 3.6],
            lodMin: p % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...TOWN_MAT.woodLight
        });
    }
    const wheelGrp = wheelC.compileToGroup('Watermill_OvershotWheel');
    wheelGrp.position.set(2.15, 1.85, 0.35);
    wheelGrp.userData.kinematic = { type: 'rotate', axis: 'x', speed: 0.75 };
    millGrp.add(wheelGrp);

    millGrp.userData.stats.facetCount += wheelGrp.userData.stats.facetCount;
    millGrp.userData.stats.meshCount += wheelGrp.userData.stats.meshCount;
    millGrp.userData.stats.triangleCount += wheelGrp.userData.stats.triangleCount;
    millGrp.userData.sockets = {
        base: { position: millGrp.position.clone() },
        waterwheel: { position: wheelGrp.position.clone() }
    };
    return millGrp;
}


/**
 * 16. WALL NICHE BURIAL ARCH [Setup]
 */
export function buildWallNicheBurialArch(seed = 5016, opts = {}) {
    const c = new FacetCollector(seed, 'Catacomb_16_WallNicheBurialArch', { lod: opts.lod });

    c.addFacet('box', { pos: [0, 1.85, -0.24], scale: [2.8, 3.7, 0.35], ...TOWN_MAT.stoneBase });
    for (const sx of [-1.08, 1.08]) {
        c.addFacet('trapezoid', { pos: [sx, 1.65, 0.04], rot: [0, 0, sx < 0 ? -90 : 90], scale: [3.2, 0.38, 1.8], ...TOWN_MAT.stoneBrick });
    }
    c.addFacet('trapezoid', { pos: [0, 0.16, 0.04], scale: [2.3, 0.32, 1.8], lodMin: 'TACTICAL', ...TOWN_MAT.stoneBrick });
    c.addFacet('trapezoid', { pos: [0, 3.45, 0.04], rot: [0, 0, 180], scale: [2.3, 0.32, 1.8], lodMin: 'TACTICAL', ...TOWN_MAT.stoneBrick });

    for (let v = 0; v < 5; v++) {
        const t = (v + 0.5) / 5;
        const ang = Math.PI * (1 - t);
        c.addFacet('trapezoid', {
            pos: [Math.cos(ang) * 0.92, 2.55 + Math.sin(ang) * 0.72, 0.10],
            rot: [0, 0, (ang * 180) / Math.PI - 90],
            scale: [0.46, 0.44, 1.4],
            lodMin: 'TACTICAL',
            ...TOWN_MAT.stoneBrick
        });
    }
    c.addFacet('octahedron', { pos: [0, 3.32, 0.16], scale: [0.28, 0.44, 0.24], lodMin: 'HERO', ...TOWN_MAT.goldTrim });

    for (let s = 0; s < 3; s++) {
        const sy = 0.65 + s * 0.68;
        c.addFacet('pentagon', { pos: [0, sy, -0.02], scale: [1.55, 0.54, 0.45], ...TOWN_MAT.obsidian });
        c.addFacet('hexagon', { pos: [0, sy - 0.06, 0.06], rot: [0, 90, 0], scale: [0.28, 0.28, 3.8], lodMin: s === 1 ? 'HERO' : 'TACTICAL', ...TOWN_MAT.bone });
        if (s < 2) {
            c.addFacet('box', { pos: [0, sy + 0.34, 0.02], scale: [1.75, 0.10, 0.32], lodMin: 'TACTICAL', ...TOWN_MAT.stoneBrick });
        }
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Catacomb_16_WallNicheBurialArch');
}

/**
 * 17. VAULTED CRYPT CORNER [Setup]
 */
export function buildVaultedCryptCorner(seed = 5017, opts = {}) {
    const c = new FacetCollector(seed, 'Catacomb_17_VaultedCryptCorner', { lod: opts.lod });

    c.addFacet('octagon', { pos: [0, 0.24, 0], rot: [90, 0, 0], scale: [1.45, 1.45, 2.2], ...TOWN_MAT.stoneBase });
    c.addFacet('hexagon', { pos: [0, 1.75, 0], rot: [90, 0, 0], scale: [0.95, 0.95, 13.5], ...TOWN_MAT.stoneBrick });
    c.addFacet('trapezoid', { pos: [0.68, 1.75, 0], scale: [0.55, 2.8, 2.4], lodMin: 'TACTICAL', ...TOWN_MAT.stoneBase });
    c.addFacet('trapezoid', { pos: [0, 1.75, 0.68], rot: [0, 90, 0], scale: [0.55, 2.8, 2.4], lodMin: 'TACTICAL', ...TOWN_MAT.stoneBase });

    c.addFacet('pentagon', { pos: [0, 3.25, 0], rot: [0, 45, 180], scale: [1.35, 0.65, 5.2], ...TOWN_MAT.stoneBrick });
    c.addFacet('octagon', { pos: [1.35, 4.45, 1.35], rot: [90, 0, 0], scale: [0.75, 0.75, 1.8], ...TOWN_MAT.goldTrim });
    for (let r = 0; r < 4; r++) {
        const ang = (r / 3) * (Math.PI * 0.5);
        const rx = Math.cos(ang) * 0.95;
        const rz = Math.sin(ang) * 0.95;
        c.addFacet('trapezoid', {
            pos: [rx, 3.85, rz],
            rot: [-38, (ang * 180) / Math.PI, 0],
            scale: [0.28, 2.1, 1.4],
            lodMin: 'TACTICAL',
            ...TOWN_MAT.stoneBrick
        });
    }
    for (let t = 0; t < 12; t++) {
        const u = (t % 4) * 0.62 + 0.35;
        const v = Math.floor(t / 4) * 0.68 + 0.35;
        c.addFacet('triangle', {
            pos: [u, 4.18 + (t % 2) * 0.14, v],
            rot: [-78, 45, t * 30],
            scale: [0.95, 0.95, 0.4],
            lodMin: t >= 6 ? 'HERO' : 'TACTICAL',
            ...TOWN_MAT.stoneBase
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('vault_boss', [1.35, 4.45, 1.35]);
    return c.compileToGroup('Catacomb_17_VaultedCryptCorner');
}


/**
 * 18. STATUE CRYPT PILLAR [Ideal]
 */
export function buildStatueCryptPillar(seed = 5018, opts = {}) {
    const c = new FacetCollector(seed, 'Catacomb_18_StatueCryptPillar', { lod: opts.lod });

    c.addFacet('octagon', { pos: [0, 0.25, 0], rot: [90, 0, 0], scale: [1.65, 1.65, 2.2], ...TOWN_MAT.stoneBase });
    c.addFacet('octagon', { pos: [0, 0.65, 0], rot: [90, 0, 0], scale: [1.35, 1.35, 1.8], ...TOWN_MAT.stoneBrick });
    for (let ch = 0; ch < 8; ch++) {
        const deg = ch * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 0.72, 0.45, Math.cos(rad) * 0.72],
            rot: [-25, deg, 0],
            scale: [0.34, 0.42, 0.55],
            lodMin: 'HERO',
            ...TOWN_MAT.basalt
        });
    }
    c.addFacet('trapezoid', { pos: [0, 2.45, -0.28], scale: [1.05, 3.2, 3.4], ...TOWN_MAT.stoneBase });

    for (let p = 0; p < 4; p++) {
        c.addFacet('trapezoid', {
            pos: [-0.22 + p * 0.145, 1.75, 0.22 + (p === 1 || p === 2 ? 0.08 : 0)],
            scale: [0.34, 1.65, 1.2],
            lodMin: p === 0 || p === 3 ? 'TACTICAL' : 'LOW',
            ...TOWN_MAT.stoneBrick
        });
    }
    for (const hx of [-0.14, 0.14]) {
        c.addFacet('octahedron', { pos: [hx, 1.92, 0.44], rot: [0, 0, hx < 0 ? -35 : 35], scale: [0.16, 0.24, 0.12], lodMin: 'HERO', ...TOWN_MAT.bone });
    }
    c.addFacet('pentagon', { pos: [0, 2.82, 0.26], scale: [0.56, 0.62, 1.65], ...TOWN_MAT.stoneBrick });
    c.addFacet('triangle', { pos: [0, 2.78, 0.42], rot: [0, 0, 180], scale: [0.28, 0.34, 0.35], lodMin: 'TACTICAL', ...TOWN_MAT.obsidian });

    c.addFacet('hexagon', { pos: [0, 3.72, 0.12], rot: [90, 0, 0], scale: [1.15, 1.15, 3.2], ...TOWN_MAT.stoneBrick });
    for (let g = 0; g < 6; g++) {
        const deg = g * 60;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 0.42, 4.35, 0.12 + Math.cos(rad) * 0.42],
            rot: [-22, deg, 0],
            scale: [0.52, 0.95, 0.42],
            lodMin: 'TACTICAL',
            ...TOWN_MAT.goldTrim
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Catacomb_18_StatueCryptPillar');
}

/**
 * 19. SPIRAL STONE STAIRCASE [Ideal]
 */
export function buildSpiralStoneStaircase(seed = 5019, opts = {}) {
    const c = new FacetCollector(seed, 'Catacomb_19_SpiralStoneStaircase', { lod: opts.lod });

    // Section A: Central Newel Post (continuous octagonal column + faceted diamond finial)
    c.addFacet('octagon', { pos: [0, 2.15, 0], rot: [90, 0, 0], scale: [0.78, 0.78, 22.0], ...TOWN_MAT.stoneBase });
    c.addFacet('octahedron', { pos: [0, 4.45, 0], scale: [0.36, 0.56, 0.36], lodMin: 'HERO', ...TOWN_MAT.goldTrim });

    // Section B: 16 Helical Treads + 2 soffit bevel triangles per tread
    for (let st = 0; st < 16; st++) {
        const ang = (st / 16) * Math.PI * 2;
        const deg = (ang * 180) / Math.PI;
        const ty = 0.25 + st * 0.24;
        const rx = Math.cos(ang) * 1.15;
        const rz = Math.sin(ang) * 1.15;
        c.addFacet('trapezoid', {
            pos: [rx, ty, rz],
            rot: [90, 0, -deg + 90],
            scale: [0.72, 1.55, 1.1],
            ...(st % 2 === 0 ? TOWN_MAT.stoneBrick : TOWN_MAT.stoneBase)
        });
        c.addFacet('triangle', {
            pos: [rx, ty - 0.14, rz],
            rot: [-110, -deg, 0],
            scale: [0.42, 0.65, 0.3],
            lodMin: 'HERO',
            ...TOWN_MAT.basalt
        });
    }

    // Section C: Outer Balustrade (8 diamond balusters + 8 angled handrail segments)
    for (let b = 0; b < 8; b++) {
        const ang = (b / 8) * Math.PI * 2;
        const deg = (ang * 180) / Math.PI;
        const by = 0.85 + b * 0.48;
        const bx = Math.cos(ang) * 1.82;
        const bz = Math.sin(ang) * 1.82;
        c.addFacet('octahedron', { pos: [bx, by, bz], scale: [0.16, 0.88, 0.16], lodMin: 'TACTICAL', ...TOWN_MAT.stoneBrick });
        c.addFacet('box', {
            pos: [Math.cos(ang + 0.35) * 1.82, by + 0.52, Math.sin(ang + 0.35) * 1.82],
            rot: [0, -deg - 12, -22],
            scale: [0.14, 0.14, 1.48],
            lodMin: 'TACTICAL',
            ...TOWN_MAT.goldTrim
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('top_landing', [1.2, 4.0, 0]);
    return c.compileToGroup('Catacomb_19_SpiralStoneStaircase');
}


/**
 * 20. SARCOPHAGUS CHAMBER ALCOVE [Ideal]
 */
export function buildSarcophagusChamberAlcove(seed = 5020, opts = {}) {
    const c = new FacetCollector(seed, 'Catacomb_20_SarcophagusChamberAlcove', { lod: opts.lod });

    c.addFacet('pentagon', { pos: [0, 0.14, 0], rot: [90, 0, 0], scale: [4.6, 3.6, 1.5], ...TOWN_MAT.stoneBase });

    // Section A: Semi-Octagonal Apse (5 angled trapezoids forming recessed pentagonal chamber bay)
    const apseAngles = [-72, -36, 0, 36, 72];
    for (let i = 0; i < apseAngles.length; i++) {
        const deg = apseAngles[i];
        const rad = (deg * Math.PI) / 180;
        const wx = Math.sin(rad) * 1.95;
        const wz = -Math.cos(rad) * 1.65;
        c.addFacet('trapezoid', {
            pos: [wx, 1.85, wz],
            rot: [0, -deg, 0],
            scale: [1.35, 3.4, 1.8],
            ...(i % 2 === 0 ? TOWN_MAT.stoneBase : TOWN_MAT.stoneBrick)
        });
    }

    // Section B: Wall Relief Panels (3 tall diamond blind-arch panels + 6 narrow triangle lancets)
    for (let p = -1; p <= 1; p++) {
        const deg = p * 36;
        const rad = (deg * Math.PI) / 180;
        const px = Math.sin(rad) * 1.72;
        const pz = -Math.cos(rad) * 1.44;
        c.addFacet('octahedron', {
            pos: [px, 1.75, pz],
            rot: [0, -deg, 0],
            scale: [0.58, 1.65, 0.18],
            lodMin: 'TACTICAL',
            ...TOWN_MAT.basalt
        });
        for (const side of [-0.32, 0.32]) {
            c.addFacet('triangle', {
                pos: [px + Math.cos(rad) * side, 1.85, pz + Math.sin(rad) * side],
                rot: [0, -deg, 0],
                scale: [0.18, 1.25, 0.25],
                lodMin: 'HERO',
                ...TOWN_MAT.goldTrim
            });
        }
    }

    // Section C: Gothic Canopy (7 pointed isosceles triangles forming jagged coronet overhang)
    for (let k = 0; k < 7; k++) {
        const t = (k - 3) / 3;
        const deg = t * 65;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 1.55, 3.85, -Math.cos(rad) * 1.15 + 0.4],
            rot: [35, -deg, 0],
            scale: [0.75, 1.35, 0.65],
            lodMin: k % 2 === 1 ? 'HERO' : 'TACTICAL',
            ...TOWN_MAT.stoneBrick
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('sarcophagus_center', [0, 0.28, -0.35]);
    return c.compileToGroup('Catacomb_20_SarcophagusChamberAlcove');
}