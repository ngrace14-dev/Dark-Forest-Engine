import { CHARACTER_PALETTE, FacetCollector } from '../FacetFactory.js';

const P = CHARACTER_PALETTE;

const REL_MAT = {
    stoneBase: { color: P.STONE_BASE, metalness: 0.10, roughness: 0.86 },
    stoneBrick: { color: P.STONE_BRICK, metalness: 0.12, roughness: 0.82 },
    basalt: { color: P.BASALT, metalness: 0.18, roughness: 0.72 },
    obsidian: { color: P.OBSIDIAN, metalness: 0.25, roughness: 0.35 },
    iron: { color: P.IRON_METAL, metalness: 0.78, roughness: 0.42 },
    steelBright: { color: P.STEEL_BRIGHT, metalness: 0.80, roughness: 0.25 },
    goldTrim: { color: P.GOLD_TRIM, metalness: 0.86, roughness: 0.22 },
    woodDark: { color: P.WOOD_DARK, metalness: 0.06, roughness: 0.88 },
    woodLight: { color: P.WOOD_LIGHT, metalness: 0.05, roughness: 0.85 },
    bone: { color: P.PALE_CAP, metalness: 0.08, roughness: 0.56 },
    crimsonRune: { color: P.CRIMSON_GLASS, metalness: 0.20, roughness: 0.14, stainedGlass: true },
    amberEmber: { color: P.SLAG_FLUID, metalness: 0.18, roughness: 0.14, stainedGlass: true },
    chitin: { color: P.RUBY_GLASS, metalness: 0.45, roughness: 0.18, stainedGlass: true },
    flesh: { color: P.BRICK, metalness: 0.08, roughness: 0.64 },
    sludge: { color: P.TEAL_GLASS, metalness: 0.28, roughness: 0.14, stainedGlass: true }
};

/**
 * 46. SPIKED KNEELING BENCH [Ideal]
 */
export function buildSpikedKneelingBench(seed = 5046, opts = {}) {
    const c = new FacetCollector(seed, 'Relic_46_SpikedKneelingBench', { lod: opts.lod });

    for (const sx of [-0.82, 0.82]) {
        c.addFacet('pentagon', { pos: [sx, 0.52, 0], rot: [0, 90, 0], scale: [0.95, 1.05, 0.85], ...REL_MAT.woodDark });
    }
    c.addFacet('box', { pos: [0, 0.52, -0.35], scale: [1.55, 0.92, 0.12], ...REL_MAT.woodDark });
    c.addFacet('trapezoid', { pos: [0, 1.02, -0.25], rot: [-68, 0, 0], scale: [1.65, 0.45, 0.65], ...REL_MAT.woodLight });
    c.addFacet('trapezoid', { pos: [0, 0.22, 0.28], rot: [-78, 0, 0], scale: [1.52, 0.48, 0.55], ...REL_MAT.woodLight });
    for (let sp = 0; sp < 10; sp++) {
        c.addFacet('triangle', {
            pos: [-0.63 + sp * 0.14, 0.34 + (sp % 2) * 0.02, 0.28 + (sp % 2) * 0.08],
            scale: [0.07, 0.16, 0.10],
            lodMin: sp % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...REL_MAT.steelBright
        });
    }
    for (const rx of [-0.45, 0, 0.45]) {
        c.addFacet('octahedron', { pos: [rx, 0.56, -0.42], scale: [0.18, 0.24, 0.08], lodMin: 'HERO', ...REL_MAT.iron });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Relic_46_SpikedKneelingBench');
}

/**
 * 47. BLINDFOLDED SAINT EFFIGY [Ideal]
 */
export function buildBlindfoldedSaintEffigy(seed = 5047, opts = {}) {
    const c = new FacetCollector(seed, 'Relic_47_BlindfoldedSaintEffigy', { lod: opts.lod });

    c.addFacet('trapezoid', { pos: [0, 1.35, 0], scale: [1.05, 2.7, 5.2], ...REL_MAT.stoneBase });
    for (let f = 0; f < 6; f++) {
        const deg = f * 60;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('octahedron', {
            pos: [Math.sin(rad) * 0.42, 1.25, Math.cos(rad) * 0.38],
            rot: [0, deg, 0],
            scale: [0.28, 2.25, 0.14],
            lodMin: f % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...REL_MAT.stoneBrick
        });
    }
    for (const sx of [-0.52, 0.52]) {
        c.addFacet('trapezoid', { pos: [sx, 2.48, 0], rot: [0, 0, sx < 0 ? 18 : -18], scale: [0.46, 0.56, 2.0], ...REL_MAT.stoneBrick });
    }
    c.addFacet('hexagon', { pos: [0, 3.05, 0.02], scale: [0.58, 0.65, 2.6], ...REL_MAT.stoneBrick });
    c.addFacet('box', { pos: [0, 3.10, 0.08], rot: [0, 0, 10], scale: [0.62, 0.14, 0.54], lodMin: 'TACTICAL', ...REL_MAT.bone });
    c.addFacet('box', { pos: [0, 3.06, 0.08], rot: [0, 0, -10], scale: [0.62, 0.14, 0.54], lodMin: 'HERO', ...REL_MAT.bone });

    c.addFacet('octagon', { pos: [0, 3.15, -0.26], scale: [1.05, 1.05, 0.45], lodMin: 'TACTICAL', ...REL_MAT.goldTrim });
    for (let r = 0; r < 12; r++) {
        const deg = r * 30;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [-Math.sin(rad) * 0.78, 3.15 + Math.cos(rad) * 0.78, -0.26],
            rot: [0, 0, deg],
            scale: [0.18, 0.68, 0.25],
            lodMin: r % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...REL_MAT.goldTrim
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Relic_47_BlindfoldedSaintEffigy');
}


/**
 * 48. PENITENTIAL PILLAR [Ideal]
 */
export function buildPenitentialPillar(seed = 5048, opts = {}) {
    const c = new FacetCollector(seed, 'Relic_48_PenitentialPillar', { lod: opts.lod });

    c.addFacet('hexagon', { pos: [0, 0.18, 0], rot: [90, 0, 0], scale: [1.55, 1.55, 1.8], ...REL_MAT.stoneBase });
    c.addFacet('hexagon', { pos: [0, 0.48, 0], rot: [90, 0, 0], scale: [1.22, 1.22, 1.6], ...REL_MAT.stoneBrick });
    c.addFacet('octagon', { pos: [0, 2.15, 0], rot: [90, 0, 0], scale: [0.85, 0.85, 16.0], ...REL_MAT.stoneBase });

    for (let b = 0; b < 4; b++) {
        c.addFacet('box', { pos: [0, 1.05 + b * 0.68, 0], rot: [8, b * 45, (b % 2 ? 12 : -12)], scale: [0.92, 0.12, 0.92], lodMin: 'TACTICAL', ...REL_MAT.iron });
        c.addFacet('octahedron', { pos: [0.44, 1.05 + b * 0.68, 0], scale: [0.09, 0.09, 0.09], lodMin: 'HERO', ...REL_MAT.steelBright });
        c.addFacet('octahedron', { pos: [-0.44, 1.05 + b * 0.68, 0], scale: [0.09, 0.09, 0.09], lodMin: 'HERO', ...REL_MAT.steelBright });
    }
    c.addFacet('trapezoid', { pos: [0, 3.85, 0], rot: [0, 0, 180], scale: [1.25, 0.62, 5.2], ...REL_MAT.stoneBrick });
    for (let sp = 0; sp < 8; sp++) {
        const deg = sp * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 0.68, 3.92, Math.cos(rad) * 0.68],
            rot: [58, deg, 0],
            scale: [0.16, 0.46, 0.25],
            lodMin: sp % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...REL_MAT.steelBright
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Relic_48_PenitentialPillar');
}

/**
 * 49. RUNIC OBSIDIAN ALTAR [Ideal]
 */
export function buildRunicObsidianAltar(seed = 5049, opts = {}) {
    const c = new FacetCollector(seed, 'Relic_49_RunicObsidianAltar', { lod: opts.lod });

    for (const sx of [-0.95, 0.95]) {
        c.addFacet('pentagon', { pos: [sx, 0.56, 0], rot: [0, 90, 0], scale: [1.15, 1.05, 2.2], ...REL_MAT.obsidian });
        for (const sz of [-0.52, 0.52]) {
            c.addFacet('triangle', { pos: [sx, 0.22, sz], rot: [sz > 0 ? 18 : -18, 0, 0], scale: [0.34, 0.42, 0.45], lodMin: 'HERO', ...REL_MAT.basalt });
        }
    }
    c.addFacet('trapezoid', { pos: [0, 1.18, 0], rot: [0, 0, 180], scale: [2.85, 0.34, 6.2], ...REL_MAT.obsidian });
    for (const [cx, cz] of [[-1.32, -0.58], [1.32, -0.58], [-1.32, 0.58], [1.32, 0.58]]) {
        c.addFacet('octahedron', { pos: [cx, 1.24, cz], scale: [0.22, 0.24, 0.22], lodMin: 'TACTICAL', ...REL_MAT.goldTrim });
    }
    // Emissive central diamond rune + 4 etched blood-channel triangles
    c.addFacet('octahedron', { pos: [0, 1.36, 0], rot: [90, 0, 0], scale: [0.46, 0.58, 0.08], ...REL_MAT.crimsonRune });
    for (let ch = 0; ch < 4; ch++) {
        const deg = ch * 90 + 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 0.65, 1.36, Math.cos(rad) * 0.38],
            rot: [90, 0, -deg],
            scale: [0.14, 0.58, 0.06],
            lodMin: 'HERO',
            ...REL_MAT.crimsonRune
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('altar_top', [0, 1.38, 0]);
    return c.compileToGroup('Relic_49_RunicObsidianAltar');
}

/**
 * 50. CHARCOAL SACRIFICE PIT [Ideal]
 */
export function buildCharcoalSacrificePit(seed = 5050, opts = {}) {
    const c = new FacetCollector(seed, 'Relic_50_CharcoalSacrificePit', { lod: opts.lod });

    for (let i = 0; i < 8; i++) {
        const deg = i * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 1.18, 0.28, Math.cos(rad) * 1.18],
            rot: [16, deg, 0],
            scale: [0.92, 0.56, 1.4],
            ...REL_MAT.stoneBase
        });
        c.addFacet('box', {
            pos: [Math.sin(rad) * 1.26, 0.34, Math.cos(rad) * 1.26],
            rot: [16, deg, 0],
            scale: [0.12, 0.48, 0.14],
            lodMin: 'HERO',
            ...REL_MAT.iron
        });
    }
    c.addFacet('pentagon', { pos: [0, 0.28, 0], rot: [90, 0, 0], scale: [1.85, 1.85, 1.4], ...REL_MAT.obsidian });
    for (let e = 0; e < 20; e++) {
        const deg = e * 54;
        const rad = (deg * Math.PI) / 180;
        const rr = (e % 4) * 0.22;
        c.addFacet(e % 2 === 0 ? 'triangle' : 'octahedron', {
            pos: [Math.sin(rad) * rr, 0.42 + (3 - (e % 4)) * 0.08, Math.cos(rad) * rr],
            rot: [e * 22, deg, 0],
            scale: [0.24, 0.22, 0.20],
            lodMin: e < 10 ? 'TACTICAL' : 'HERO',
            ...(e % 3 === 0 ? REL_MAT.amberEmber : REL_MAT.crimsonRune)
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Relic_50_CharcoalSacrificePit');
}


/**
 * 51. SKULL-FUSED PILLAR COLUMN [Ideal]
 */
export function buildSkullFusedPillarColumn(seed = 5051, opts = {}) {
    const c = new FacetCollector(seed, 'Necro_51_SkullFusedPillarColumn', { lod: opts.lod });

    c.addFacet('octagon', { pos: [0, 0.2, 0], rot: [90, 0, 0], scale: [1.35, 1.35, 1.8], ...REL_MAT.stoneBase });
    c.addFacet('hexagon', { pos: [0, 2.0, 0], rot: [90, 0, 0], scale: [0.95, 0.95, 16.0], ...REL_MAT.stoneBrick });
    c.addFacet('octagon', { pos: [0, 3.8, 0], rot: [90, 0, 0], scale: [1.35, 1.35, 1.8], ...REL_MAT.stoneBase });

    for (let k = 0; k < 12; k++) {
        const ring = Math.floor(k / 4);
        const deg = (k % 4) * 90 + ring * 45;
        const rad = (deg * Math.PI) / 180;
        const sy = 1.05 + ring * 0.92;
        const sx = Math.sin(rad) * 0.46;
        const sz = Math.cos(rad) * 0.46;
        const minLod = (k % 3 === 0) ? 'TACTICAL' : 'HERO';

        c.addFacet('pentagon', { pos: [sx, sy + 0.08, sz], rot: [0, deg, 180], scale: [0.34, 0.34, 0.55], lodMin: minLod, ...REL_MAT.bone });
        c.addFacet('trapezoid', { pos: [sx, sy - 0.10, sz], rot: [0, deg, 180], scale: [0.24, 0.16, 0.45], lodMin: 'HERO', ...REL_MAT.bone });
        for (const ex of [-0.07, 0.07]) {
            c.addFacet('triangle', {
                pos: [sx + Math.cos(rad) * ex + Math.sin(rad) * 0.08, sy + 0.08, sz - Math.sin(rad) * ex + Math.cos(rad) * 0.08],
                rot: [0, deg, 0],
                scale: [0.09, 0.09, 0.14],
                lodMin: 'HERO',
                ...REL_MAT.obsidian
            });
        }
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Necro_51_SkullFusedPillarColumn');
}

/**
 * 52. BONE VAULTING ARCHWAY [Ideal]
 */
export function buildBoneVaultingArchway(seed = 5052, opts = {}) {
    const c = new FacetCollector(seed, 'Necro_52_BoneVaultingArchway', { lod: opts.lod });

    for (const sx of [-1.85, 1.85]) {
        c.addFacet('octagon', { pos: [sx, 0.55, 0], rot: [90, 0, 0], scale: [1.25, 1.25, 4.8], ...REL_MAT.stoneBase });
        for (let m = 0; m < 4; m++) {
            const deg = m * 90;
            const rad = (deg * Math.PI) / 180;
            c.addFacet('octahedron', {
                pos: [sx + Math.sin(rad) * 0.62, 0.58, Math.cos(rad) * 0.62],
                scale: [0.22, 0.28, 0.16],
                lodMin: 'HERO',
                ...REL_MAT.bone
            });
        }
    }
    for (const side of [-1, 1]) {
        for (let r = 0; r < 5; r++) {
            const ang = ((r + 0.5) / 5) * (Math.PI * 0.46);
            const rx = side * (Math.cos(ang) * 1.85);
            const ry = 1.15 + Math.sin(ang) * 2.45;
            c.addFacet('trapezoid', {
                pos: [rx, ry, 0.18],
                rot: [0, 0, side * ((ang * 180) / Math.PI - 90)],
                scale: [0.36, 0.72, 1.2],
                ...REL_MAT.bone
            });
            c.addFacet('trapezoid', {
                pos: [rx, ry, -0.18],
                rot: [0, 0, side * ((ang * 180) / Math.PI - 90)],
                scale: [0.36, 0.72, 1.2],
                lodMin: 'TACTICAL',
                ...REL_MAT.bone
            });
        }
    }
    for (let v = 0; v < 5; v++) {
        c.addFacet('octahedron', {
            pos: [-0.48 + v * 0.24, 3.68 + (2 - Math.abs(v - 2)) * 0.12, 0],
            scale: [0.28, 0.36, 0.42],
            lodMin: v === 2 ? 'LOW' : 'TACTICAL',
            ...REL_MAT.bone
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('arch_passage', [0, 0, 0]);
    return c.compileToGroup('Necro_52_BoneVaultingArchway');
}

/**
 * 53. GARGOYLE SANGUINE SPOUT [Ideal]
 */
export function buildGargoyleSanguineSpout(seed = 5053, opts = {}) {
    const c = new FacetCollector(seed, 'Necro_53_GargoyleSanguineSpout', { lod: opts.lod });

    c.addFacet('trapezoid', { pos: [0, 0.55, -0.45], rot: [0, 0, 180], scale: [0.95, 0.85, 3.2], ...REL_MAT.stoneBase });
    for (const sx of [-0.42, 0.42]) {
        c.addFacet('triangle', { pos: [sx, 0.45, -0.35], rot: [0, 90, 180], scale: [0.55, 0.65, 0.3], lodMin: 'HERO', ...REL_MAT.stoneBrick });
    }
    c.addFacet('pentagon', { pos: [0, 1.25, -0.12], rot: [22, 0, 0], scale: [0.78, 0.92, 2.2], ...REL_MAT.basalt });
    for (const sx of [-1, 1]) {
        c.addFacet('triangle', { pos: [sx * 0.68, 1.58, -0.28], rot: [-18, sx * -32, sx * -24], scale: [0.85, 1.25, 0.35], ...REL_MAT.basalt });
        c.addFacet('triangle', { pos: [sx * 0.88, 1.42, -0.42], rot: [-12, sx * -42, sx * -38], scale: [0.55, 0.95, 0.25], lodMin: 'TACTICAL', ...REL_MAT.stoneBase });
    }
    c.addFacet('trapezoid', { pos: [0, 1.48, 0.48], rot: [88, 0, 0], scale: [0.42, 0.78, 1.4], ...REL_MAT.stoneBrick });
    c.addFacet('octahedron', { pos: [0, 1.44, 0.92], scale: [0.22, 0.20, 0.28], lodMin: 'TACTICAL', ...REL_MAT.crimsonRune });

    c.addSocket('wall_mount', [0, 0.55, -0.8]);
    return c.compileToGroup('Necro_53_GargoyleSanguineSpout');
}


/**
 * 54. INTERLOCKED JAW BALUSTRADE [Ideal]
 */
export function buildInterlockedJawBalustrade(seed = 5054, opts = {}) {
    const c = new FacetCollector(seed, 'Necro_54_InterlockedJawBalustrade', { lod: opts.lod });

    c.addFacet('box', { pos: [0, 0.14, 0], scale: [4.2, 0.24, 0.42], ...REL_MAT.stoneBase });
    c.addFacet('box', { pos: [0, 1.38, 0], scale: [4.2, 0.24, 0.42], ...REL_MAT.stoneBase });
    for (let p = 0; p < 8; p++) {
        c.addFacet('trapezoid', {
            pos: [-1.75 + p * 0.5, 0.76, 0],
            scale: [0.16, 1.15, 1.1],
            lodMin: p % 2 === 0 ? 'LOW' : 'TACTICAL',
            ...REL_MAT.bone
        });
    }
    // 32 interlocking opposing teeth triangles (HERO)
    for (let t = 0; t < 16; t++) {
        const tx = -1.65 + t * 0.22;
        c.addFacet('triangle', { pos: [tx, 0.36, 0], scale: [0.16, 0.34, 0.28], lodMin: 'HERO', ...REL_MAT.bone });
        c.addFacet('triangle', { pos: [tx + 0.11, 1.16, 0], rot: [0, 0, 180], scale: [0.16, 0.34, 0.28], lodMin: 'HERO', ...REL_MAT.bone });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('link_L', [-2.1, 0, 0]);
    c.addSocket('link_R', [2.1, 0, 0]);
    return c.compileToGroup('Necro_54_InterlockedJawBalustrade');
}

/**
 * 55. RELIC WALL PANEL [Ideal]
 */
export function buildRelicWallPanel(seed = 5055, opts = {}) {
    const c = new FacetCollector(seed, 'Necro_55_RelicWallPanel', { lod: opts.lod });

    c.addFacet('box', { pos: [0, 1.65, -0.14], scale: [2.4, 3.3, 0.28], ...REL_MAT.stoneBase });
    for (const [cx, cy] of [[-0.95, 0.35], [0.95, 0.35], [-0.95, 2.95], [0.95, 2.95]]) {
        c.addFacet('octahedron', { pos: [cx, cy, 0.04], scale: [0.22, 0.22, 0.12], lodMin: 'TACTICAL', ...REL_MAT.goldTrim });
    }
    c.addFacet('hexagon', { pos: [0, 1.65, -0.02], scale: [1.65, 1.95, 0.45], ...REL_MAT.obsidian });
    for (let f = 0; f < 6; f++) {
        const deg = f * 60;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 0.68, 1.65 + Math.cos(rad) * 0.78, 0.02],
            rot: [0, 0, -deg],
            scale: [0.55, 0.28, 0.45],
            lodMin: 'TACTICAL',
            ...REL_MAT.stoneBrick
        });
    }
    // Sunburst reliquary monstrance: central bone chamber + 16 acute gold rays
    c.addFacet('octagon', { pos: [0, 1.65, 0.08], scale: [0.46, 0.46, 0.35], ...REL_MAT.bone });
    for (let r = 0; r < 16; r++) {
        const deg = r * 22.5;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [-Math.sin(rad) * 0.46, 1.65 + Math.cos(rad) * 0.46, 0.08],
            rot: [0, 0, deg],
            scale: [0.10, 0.46, 0.18],
            lodMin: r % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...REL_MAT.goldTrim
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Necro_55_RelicWallPanel');
}

/**
 * 56. CHITINOUS DOOR OVERGROWTH [Ideal]
 */
export function buildChitinousDoorOvergrowth(seed = 5056, opts = {}) {
    const c = new FacetCollector(seed, 'Eldritch_56_ChitinousDoorOvergrowth', { lod: opts.lod });

    c.addFacet('trapezoid', { pos: [0, 1.65, -0.15], scale: [2.6, 3.3, 2.2], ...REL_MAT.stoneBase });
    c.addFacet('box', { pos: [0, 1.45, -0.02], scale: [1.55, 2.75, 0.18], ...REL_MAT.woodDark });

    // 18 overlapping glossy diamond/pentagon chitin carapace plates
    for (let i = 0; i < 18; i++) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const px = -0.62 + col * 0.62 + (row % 2) * 0.16;
        const py = 0.42 + row * 0.46;
        c.addFacet(i % 2 === 0 ? 'octahedron' : 'pentagon', {
            pos: [px, py, 0.14 + (i % 3) * 0.04],
            rot: [12, (col - 1) * 18, (row % 2 === 0 ? 18 : -18)],
            scale: [0.58, 0.56, i % 2 === 0 ? 0.24 : 0.75],
            lodMin: i % 3 === 0 ? 'LOW' : (i % 2 === 0 ? 'TACTICAL' : 'HERO'),
            allowCrystalRidge: true,
            normalIntensity: 0.20,
            ...REL_MAT.chitin
        });
    }
    // 8 jagged triangle gripping claw tendrils
    for (let cl = 0; cl < 8; cl++) {
        const side = cl < 4 ? -1 : 1;
        const cy = 0.55 + (cl % 4) * 0.72;
        c.addFacet('triangle', {
            pos: [side * 1.12, cy, 0.18],
            rot: [0, 0, side * -58],
            scale: [0.22, 0.68, 0.28],
            lodMin: 'HERO',
            ...REL_MAT.obsidian
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Eldritch_56_ChitinousDoorOvergrowth');
}


/**
 * 57. BLACK SLUDGE VEIN OVERLAY [Engine]
 */
export function buildBlackSludgeVeinOverlay(seed = 5057, opts = {}) {
    const c = new FacetCollector(seed, 'Eldritch_57_BlackSludgeVeinOverlay', { lod: opts.lod });

    c.addFacet('hexagon', { pos: [0, 0.08, 0], rot: [90, 0, 0], scale: [0.85, 0.85, 0.65], ...REL_MAT.obsidian });
    for (let v = 0; v < 14; v++) {
        const deg = v * 25.7;
        const rad = (deg * Math.PI) / 180;
        const len = 0.85 + (v % 3) * 0.42;
        c.addFacet(v % 2 === 0 ? 'trapezoid' : 'triangle', {
            pos: [Math.sin(rad) * (len * 0.65), 0.04, Math.cos(rad) * (len * 0.65)],
            rot: [90, 0, -deg],
            scale: [0.22, len, 0.14],
            lodMin: v >= 7 ? 'HERO' : 'TACTICAL',
            ...REL_MAT.sludge
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Eldritch_57_BlackSludgeVeinOverlay');
}

/**
 * 58. FLESHY SPORE POD CLUSTER [Ideal]
 */
export function buildFleshySporePodCluster(seed = 5058, opts = {}) {
    const c = new FacetCollector(seed, 'Eldritch_58_FleshySporePodCluster', { lod: opts.lod });

    for (let s = 0; s < 8; s++) {
        const deg = s * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 0.85, 0.22, Math.cos(rad) * 0.85],
            rot: [58, deg, 0],
            scale: [0.22, 0.95, 0.35],
            lodMin: s % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...REL_MAT.flesh
        });
    }
    const pods = [
        { x: 0, y: 0.65, z: 0, s: 1.05 },
        { x: -0.68, y: 0.45, z: 0.32, s: 0.72 },
        { x: 0.62, y: 0.48, z: -0.24, s: 0.78 },
        { x: 0.12, y: 0.38, z: 0.68, s: 0.64 }
    ];
    for (let p = 0; p < pods.length; p++) {
        const pd = pods[p];
        c.addFacet('icosahedron', {
            pos: [pd.x, pd.y, pd.z],
            rot: [p * 25, p * 45, 0],
            scale: [pd.s, pd.s * 1.15, pd.s],
            lodMin: p >= 2 ? 'TACTICAL' : 'LOW',
            ...REL_MAT.flesh
        });
        c.addFacet('pentagon', {
            pos: [pd.x, pd.y + pd.s * 0.56, pd.z],
            rot: [90, p * 30, 0],
            scale: [pd.s * 0.38, pd.s * 0.38, 0.35],
            lodMin: 'HERO',
            ...REL_MAT.amberEmber
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Eldritch_58_FleshySporePodCluster');
}

/**
 * 59. FLOATING OBSIDIAN MONOLITH [Ideal]
 */
export function buildFloatingObsidianMonolith(seed = 5059, opts = {}) {
    const c = new FacetCollector(seed, 'Eldritch_59_FloatingObsidianMonolith', {
        lod: opts.lod,
        enableOutlines: opts.enableOutlines ?? true
    });

    c.addFacet('octahedron', { pos: [0, 2.55, 0], scale: [1.15, 2.1, 1.15], allowCrystalRidge: true, normalIntensity: 0.20, ...REL_MAT.obsidian });
    c.addFacet('octahedron', { pos: [0, 1.05, 0], scale: [0.95, 1.45, 0.95], allowCrystalRidge: true, normalIntensity: 0.20, ...REL_MAT.obsidian });
    c.addFacet('octahedron', { pos: [0, 1.85, 0], scale: [0.34, 0.44, 0.34], lodMin: 'TACTICAL', allowCrystalRidge: true, normalIntensity: 0.22, ...REL_MAT.crimsonRune });

    const monoGrp = c.compileToGroup('Eldritch_59_FloatingObsidianMonolith');

    // Orbiting obsidian splinters ring (kinematic child group)
    const ringC = new FacetCollector(seed + 59, 'Monolith_OrbitingSplinters', { lod: opts.lod });
    for (let s = 0; s < 6; s++) {
        const ang = (s / 6) * Math.PI * 2;
        ringC.addFacet('octahedron', {
            pos: [Math.cos(ang) * 1.18, (s % 2 === 0 ? 0.14 : -0.14), Math.sin(ang) * 1.18],
            rot: [18, (s * 60), 12],
            scale: [0.22, 0.58, 0.18],
            lodMin: s % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...REL_MAT.obsidian
        });
    }
    const ringGrp = ringC.compileToGroup('Monolith_OrbitingSplinters');
    ringGrp.position.set(0, 1.85, 0);
    ringGrp.userData.kinematic = { type: 'rotate', axis: 'y', speed: 0.9 };
    monoGrp.add(ringGrp);

    monoGrp.userData.stats.facetCount += ringGrp.userData.stats.facetCount;
    monoGrp.userData.stats.meshCount += ringGrp.userData.stats.meshCount;
    monoGrp.userData.stats.triangleCount += ringGrp.userData.stats.triangleCount;
    monoGrp.userData.sockets = {
        base: { position: monoGrp.position.clone() },
        rift_core: { position: ringGrp.position.clone() }
    };
    return monoGrp;
}

/**
 * 60. CORRUPTED TENDRIL ROOT [Ideal]
 */
export function buildCorruptedTendrilRoot(seed = 5060, opts = {}) {
    const c = new FacetCollector(seed, 'Eldritch_60_CorruptedTendrilRoot', { lod: opts.lod });

    for (let s = 0; s < 7; s++) {
        const t = s / 6;
        const sx = Math.sin(t * Math.PI * 1.2) * 0.42;
        const sy = 0.25 + s * 0.34;
        const sz = t * 2.4 - 1.2;
        const w = 0.58 * (1 - t * 0.7);
        c.addFacet('trapezoid', {
            pos: [sx, sy * 0.45, sz],
            rot: [68 - s * 6, (s % 2 ? 12 : -12), 0],
            scale: [w, 0.52, w * 2.2],
            lodMin: s >= 5 ? 'TACTICAL' : 'LOW',
            ...REL_MAT.flesh
        });
        c.addFacet('octahedron', {
            pos: [sx, sy * 0.45 + w * 0.55, sz],
            rot: [-22, 0, 0],
            scale: [0.14, 0.32, 0.22],
            lodMin: s % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...REL_MAT.chitin
        });
    }
    c.addFacet('triangle', { pos: [0.12, 1.38, 1.38], rot: [42, 0, 0], scale: [0.22, 0.58, 0.25], ...REL_MAT.obsidian });

    c.addSocket('base', [0, 0, -1.2]);
    return c.compileToGroup('Eldritch_60_CorruptedTendrilRoot');
}