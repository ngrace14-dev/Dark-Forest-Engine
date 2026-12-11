import { CHARACTER_PALETTE, FacetCollector } from '../FacetFactory.js';

const P = CHARACTER_PALETTE;

const ENV_MAT = {
    barkDark: { color: P.WOOD_DARK, metalness: 0.05, roughness: 0.90 },
    barkLight: { color: P.WOOD_LIGHT, metalness: 0.05, roughness: 0.88 },
    ironbark: { color: P.IRONBARK, metalness: 0.08, roughness: 0.86 },
    moss: { color: P.HERB_GREEN, metalness: 0.04, roughness: 0.84 },
    lichen: { color: P.THATCH, metalness: 0.05, roughness: 0.82 },
    thorn: { color: P.BASALT, metalness: 0.16, roughness: 0.72 },
    charcoal: { color: P.OBSIDIAN, metalness: 0.15, roughness: 0.88 },
    ash: { color: P.STONE_BRICK, metalness: 0.04, roughness: 0.92 },
    ember: { color: P.SLAG_FLUID, metalness: 0.18, roughness: 0.16, stainedGlass: true },
    glowCyan: { color: P.SKY_GLASS, metalness: 0.20, roughness: 0.14, stainedGlass: true },
    glowTeal: { color: P.SIPHON_RESIN, metalness: 0.18, roughness: 0.15, stainedGlass: true },
    slate: { color: P.STEEL_DARK, metalness: 0.22, roughness: 0.68 },
    stoneBase: { color: P.STONE_BASE, metalness: 0.10, roughness: 0.86 },
    stoneBrick: { color: P.STONE_BRICK, metalness: 0.12, roughness: 0.82 },
    mud: { color: P.LEATHER_DARK, metalness: 0.04, roughness: 0.90 },
    sludge: { color: P.TEAL_GLASS, metalness: 0.28, roughness: 0.14, stainedGlass: true }
};

/**
 * 31. GNARLED DEAD OAK [Ideal]
 */
export function buildGnarledDeadOak(seed = 5031, opts = {}) {
    const c = new FacetCollector(seed, 'Env_31_GnarledDeadOak', { lod: opts.lod });

    for (let r = 0; r < 5; r++) {
        const deg = r * 72;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 0.82, 0.36, Math.cos(rad) * 0.82],
            rot: [38, deg, 0],
            scale: [0.46, 1.15, 2.2],
            ...ENV_MAT.barkDark
        });
    }

    for (let s = 0; s < 4; s++) {
        const sy = 0.72 + s * 0.85;
        const twist = (s - 1.5) * 14;
        const sx = Math.sin(s * 0.9) * 0.14;
        c.addFacet('octagon', {
            pos: [sx, sy, 0],
            rot: [90, twist, (s % 2 === 0 ? 5 : -5)],
            scale: [1.05 - s * 0.14, 1.05 - s * 0.14, 5.8],
            ...ENV_MAT.ironbark
        });
        for (let d = 0; d < 4; d++) {
            const dDeg = d * 90 + twist;
            const dRad = (dDeg * Math.PI) / 180;
            const rr = 0.52 - s * 0.06;
            c.addFacet('octahedron', {
                pos: [sx + Math.sin(dRad) * rr, sy, Math.cos(dRad) * rr],
                rot: [0, dDeg, 0],
                scale: [0.22, 0.72, 0.14],
                lodMin: 'HERO',
                ...ENV_MAT.barkLight
            });
        }
    }

    for (let b = 0; b < 7; b++) {
        const deg = b * 51.4;
        const rad = (deg * Math.PI) / 180;
        const bx = Math.sin(rad) * 0.85;
        const bz = Math.cos(rad) * 0.85;
        c.addFacet('trapezoid', {
            pos: [bx, 3.85 + (b % 2) * 0.35, bz],
            rot: [42, deg, 0],
            scale: [0.34, 1.55, 1.2],
            lodMin: b >= 5 ? 'TACTICAL' : 'LOW',
            ...ENV_MAT.barkDark
        });
        c.addFacet('trapezoid', {
            pos: [bx * 1.85, 4.75 + (b % 3) * 0.25, bz * 1.85],
            rot: [58, deg + 18, 0],
            scale: [0.22, 1.25, 0.85],
            lodMin: 'TACTICAL',
            ...ENV_MAT.ironbark
        });
        for (let tw = 0; tw < 3; tw++) {
            c.addFacet('triangle', {
                pos: [bx * (2.2 + tw * 0.25), 5.15 + tw * 0.28, bz * (2.2 + tw * 0.25)],
                rot: [45 + tw * 14, deg + (tw - 1) * 28, 0],
                scale: [0.16, 0.78, 0.25],
                lodMin: 'HERO',
                ...ENV_MAT.barkLight
            });
        }
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Env_31_GnarledDeadOak');
}


/**
 * 32. WEEPING WILLOW WITH LICHEN [Ideal]
 */
export function buildWeepingWillowLichen(seed = 5032, opts = {}) {
    const c = new FacetCollector(seed, 'Env_32_WeepingWillowLichen', { lod: opts.lod });

    for (let t = 0; t < 6; t++) {
        const deg = t * 60;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 0.48, 1.65, Math.cos(rad) * 0.48],
            rot: [-6, deg, 0],
            scale: [0.58, 3.3, 1.2],
            ...ENV_MAT.barkDark
        });
    }
    c.addFacet('triangle', { pos: [0, 1.05, 0.56], rot: [0, 0, 180], scale: [0.44, 0.95, 0.35], lodMin: 'TACTICAL', ...ENV_MAT.charcoal });

    for (let b = 0; b < 7; b++) {
        const deg = b * 51.4;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 1.15, 3.45, Math.cos(rad) * 1.15],
            rot: [58, deg, 0],
            scale: [0.42, 1.85, 1.1],
            ...ENV_MAT.barkLight
        });
        for (let f = 0; f < 5; f++) {
            const fd = deg + (f - 2) * 8;
            const fr = (fd * Math.PI) / 180;
            const rr = 1.65 + (f % 2) * 0.35;
            c.addFacet('triangle', {
                pos: [Math.sin(fr) * rr, 2.55 - (f % 3) * 0.42, Math.cos(fr) * rr],
                rot: [8, fd, 180],
                scale: [f === 2 ? 0.65 : 0.24, 1.95, 0.14],
                lodMin: f === 2 ? 'TACTICAL' : 'HERO',
                ...ENV_MAT.moss
            });
        }
    }
    for (let l = 0; l < 12; l++) {
        const deg = l * 30;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('hexagon', {
            pos: [Math.sin(rad) * 0.68, 0.65 + (l % 4) * 0.58, Math.cos(rad) * 0.68],
            rot: [0, deg, 0],
            scale: [0.24, 0.24, 0.14],
            lodMin: 'HERO',
            ...ENV_MAT.lichen
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Env_32_WeepingWillowLichen');
}

/**
 * 33. TWISTED BRAMBLE THICKET [Ideal]
 * Sec A: 10-triangle pentagonal mound core (preserved at LOW LOD!)
 * Sec B: 25 weaving trapezoid briar canes (TACTICAL)
 * Sec C: 60 acute 45-deg scalene thorns (HERO only, stripped at TACTICAL & LOW to prevent pixel crawling!)
 */
export function buildTwistedBrambleThicket(seed = 5033, opts = {}) {
    const c = new FacetCollector(seed, 'Env_33_TwistedBrambleThicket', { lod: opts.lod });

    for (let m = 0; m < 10; m++) {
        const deg = m * 36;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 0.85, 0.38, Math.cos(rad) * 0.85],
            rot: [-48, deg, 0],
            scale: [0.85, 1.15, 0.65],
            ...ENV_MAT.barkDark
        });
    }

    for (let cane = 0; cane < 25; cane++) {
        const deg = cane * 29;
        const rad = (deg * Math.PI) / 180;
        const rr = 0.65 + (cane % 4) * 0.28;
        const cy = 0.45 + (cane % 3) * 0.34;
        const cx = Math.sin(rad) * rr;
        const cz = Math.cos(rad) * rr;
        c.addFacet('trapezoid', {
            pos: [cx, cy, cz],
            rot: [35 + (cane % 3) * 18, deg, (cane % 2 === 0 ? 28 : -28)],
            scale: [0.16, 1.35, 0.48],
            lodMin: 'TACTICAL',
            ...ENV_MAT.ironbark
        });
        for (let th = 0; th < 3; th++) {
            c.addFacet('triangle', {
                pos: [cx + (th - 1) * 0.14, cy + 0.12 + th * 0.08, cz + (th % 2) * 0.12],
                rot: [45, deg + th * 60, 0],
                scale: [0.09, 0.24, 0.14],
                lodMin: 'HERO',
                ...ENV_MAT.thorn
            });
        }
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Env_33_TwistedBrambleThicket');
}


/**
 * 34. HOLLOW BURNT STUMP CLUSTER [Ideal]
 */
export function buildHollowBurntStumpCluster(seed = 5034, opts = {}) {
    const c = new FacetCollector(seed, 'Env_34_HollowBurntStumpCluster', { lod: opts.lod });

    for (let s = 0; s < 7; s++) {
        const deg = s * 51.4;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 0.56, 0.55, Math.cos(rad) * 0.56],
            rot: [-6, deg, 0],
            scale: [0.48, 1.15, 0.9],
            ...ENV_MAT.charcoal
        });
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 0.52, 1.28 + (s % 2) * 0.14, Math.cos(rad) * 0.52],
            rot: [8, deg, (s % 2 === 0 ? 12 : -12)],
            scale: [0.32, 0.52, 0.25],
            lodMin: 'TACTICAL',
            ...ENV_MAT.barkDark
        });
    }
    const satPos = [[-0.95, 0.55], [0.92, 0.48], [0.15, -1.05]];
    for (let k = 0; k < satPos.length; k++) {
        const [sx, sz] = satPos[k];
        c.addFacet('pentagon', { pos: [sx, 0.34, sz], rot: [90, k * 35, 0], scale: [0.64, 0.64, 3.2], ...ENV_MAT.charcoal });
        c.addFacet('octahedron', { pos: [sx, 0.42, sz + 0.26], scale: [0.22, 0.34, 0.14], lodMin: 'HERO', ...ENV_MAT.ember });
    }
    for (let a = 0; a < 8; a++) {
        const deg = a * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 1.15, 0.05, Math.cos(rad) * 1.15],
            rot: [90, 0, -deg],
            scale: [0.38, 0.52, 0.14],
            lodMin: 'HERO',
            ...ENV_MAT.ash
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Env_34_HollowBurntStumpCluster');
}

/**
 * 35. BIOLUMINESCENT MUSHROOMS [Ideal]
 */
export function buildBioluminescentMushrooms(seed = 5035, opts = {}) {
    const c = new FacetCollector(seed, 'Env_35_BioluminescentMushrooms', { lod: opts.lod });

    c.addFacet('hexagon', { pos: [0, 0.06, 0], rot: [90, 0, 0], scale: [1.45, 1.45, 0.55], lodMin: 'TACTICAL', ...ENV_MAT.moss });

    const mushSpecs = [
        { x: 0, z: 0, h: 1.35, r: 0.62, tilt: 6 },
        { x: -0.58, z: 0.35, h: 0.98, r: 0.46, tilt: -14 },
        { x: 0.54, z: 0.28, h: 1.08, r: 0.50, tilt: 12 },
        { x: -0.32, z: -0.52, h: 0.82, r: 0.38, tilt: -10 },
        { x: 0.38, z: -0.48, h: 0.72, r: 0.34, tilt: 15 }
    ];
    for (let m = 0; m < mushSpecs.length; m++) {
        const ms = mushSpecs[m];
        // 3-segment trapezoid stalk (segment 1 stripped at LOW, middle bend stripped at TACTICAL)
        for (let seg = 0; seg < 3; seg++) {
            c.addFacet('trapezoid', {
                pos: [ms.x + seg * ms.tilt * 0.008, (seg + 0.5) * (ms.h / 3), ms.z],
                rot: [0, m * 40, (seg - 1) * ms.tilt],
                scale: [0.18 - seg * 0.02, ms.h / 3 + 0.06, 0.9],
                lodMin: seg === 1 ? 'HERO' : 'TACTICAL',
                ...ENV_MAT.ash
            });
        }
        // Glowing cap dome: central hexagon + 6 glowing triangles (preserved at LOW as dark-cavern color anchor!)
        const capY = ms.h + 0.06;
        const capX = ms.x + ms.tilt * 0.016;
        c.addFacet('hexagon', { pos: [capX, capY + 0.14, ms.z], rot: [90, 0, 0], scale: [ms.r, ms.r, 0.45], ...ENV_MAT.glowCyan });
        for (let g = 0; g < 6; g++) {
            const deg = g * 60;
            const rad = (deg * Math.PI) / 180;
            c.addFacet('triangle', {
                pos: [capX + Math.sin(rad) * (ms.r * 0.42), capY + 0.06, ms.z + Math.cos(rad) * (ms.r * 0.42)],
                rot: [-48, deg, 0],
                scale: [ms.r * 0.62, ms.r * 0.72, 0.25],
                lodMin: g % 2 === 0 ? 'LOW' : 'TACTICAL',
                ...(m % 2 === 0 ? ENV_MAT.glowCyan : ENV_MAT.glowTeal)
            });
            // Underside gill facet (HERO only!)
            c.addFacet('trapezoid', {
                pos: [capX + Math.sin(rad) * (ms.r * 0.28), capY - 0.02, ms.z + Math.cos(rad) * (ms.r * 0.28)],
                rot: [72, deg, 0],
                scale: [ms.r * 0.38, ms.r * 0.45, 0.18],
                lodMin: 'HERO',
                ...ENV_MAT.glowTeal
            });
        }
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Env_35_BioluminescentMushrooms');
}

/**
 * 36. RAZOR-EDGED SLATE SPIRE [Ideal]
 */
export function buildRazorEdgedSlateSpire(seed = 5036, opts = {}) {
    const c = new FacetCollector(seed, 'Geo_36_RazorEdgedSlateSpire', { lod: opts.lod });

    c.addFacet('pentagon', { pos: [0, 2.25, 0], rot: [90, 0, 0], scale: [1.85, 1.85, 22.0], ...ENV_MAT.slate });
    c.addFacet('triangle', { pos: [0, 4.95, 0], scale: [1.55, 2.1, 1.45], ...ENV_MAT.stoneBase });
    for (let d = 0; d < 10; d++) {
        const deg = d * 36;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('octahedron', {
            pos: [Math.sin(rad) * 0.72, 1.15 + (d % 3) * 1.15, Math.cos(rad) * 0.72],
            rot: [-8, deg, 0],
            scale: [0.54, 1.25, 0.22],
            lodMin: d >= 5 ? 'HERO' : 'TACTICAL',
            ...ENV_MAT.stoneBrick
        });
    }
    for (let sp = 0; sp < 6; sp++) {
        const deg = sp * 60 + 18;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('octahedron', {
            pos: [Math.sin(rad) * 1.15, 0.78 + (sp % 2) * 0.25, Math.cos(rad) * 1.15],
            rot: [22, deg, 0],
            scale: [0.42, 1.65, 0.34],
            lodMin: sp >= 3 ? 'HERO' : 'TACTICAL',
            ...ENV_MAT.slate
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Geo_36_RazorEdgedSlateSpire');
}


/**
 * 37. MOSSY BOULDER CLUSTER [Ideal]
 */
export function buildMossyBoulderCluster(seed = 5037, opts = {}) {
    const c = new FacetCollector(seed, 'Geo_37_MossyBoulderCluster', { lod: opts.lod });

    c.addFacet('icosahedron', { pos: [0, 0.92, 0], rot: [12, 24, 8], scale: [2.2, 1.85, 2.0], ...ENV_MAT.stoneBase });
    const satRocks = [[-1.35, 0.55, 0.45, 0.95], [1.28, 0.48, -0.38, 0.85], [-0.35, 0.42, 1.25, 0.78]];
    for (let r = 0; r < satRocks.length; r++) {
        const [rx, ry, rz, rs] = satRocks[r];
        c.addFacet('icosahedron', { pos: [rx, ry, rz], rot: [r * 25, r * 40, 0], scale: [rs * 1.3, rs, rs * 1.2], lodMin: r === 2 ? 'TACTICAL' : 'LOW', ...ENV_MAT.stoneBrick });
    }
    for (let m = 0; m < 8; m++) {
        const deg = m * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet(m % 2 === 0 ? 'hexagon' : 'triangle', {
            pos: [Math.sin(rad) * 0.55, 1.72 - (m % 2) * 0.14, Math.cos(rad) * 0.52],
            rot: [-72, deg, 0],
            scale: [0.58, 0.54, 0.18],
            lodMin: 'HERO',
            ...ENV_MAT.moss
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Geo_37_MossyBoulderCluster');
}

/**
 * 38. OVERHANGING CLIFF FACADE [Ideal]
 */
export function buildOverhangingCliffFacade(seed = 5038, opts = {}) {
    const c = new FacetCollector(seed, 'Geo_38_OverhangingCliffFacade', { lod: opts.lod });

    for (let tier = 0; tier < 5; tier++) {
        const ty = 0.65 + tier * 0.92;
        const tz = tier * 0.34;
        c.addFacet('trapezoid', {
            pos: [0, ty, tz],
            rot: [0, 0, 180],
            scale: [5.4 + tier * 0.25, 0.98, 12.0],
            ...ENV_MAT.stoneBase
        });
        for (let f = 0; f < 6; f++) {
            c.addFacet(f % 2 === 0 ? 'octahedron' : 'trapezoid', {
                pos: [-2.1 + f * 0.84, ty, tz + 1.15],
                scale: [0.76, 0.88, 0.35],
                lodMin: f % 2 === 0 ? 'HERO' : 'TACTICAL',
                ...ENV_MAT.stoneBrick
            });
        }
    }
    for (let s = 0; s < 12; s++) {
        c.addFacet('triangle', {
            pos: [-2.2 + (s % 6) * 0.88, 2.85 + Math.floor(s / 6) * 1.2, 1.35 + Math.floor(s / 6) * 0.55],
            rot: [18, 0, 180],
            scale: [0.68, 0.85, 0.55],
            lodMin: s >= 6 ? 'HERO' : 'TACTICAL',
            ...ENV_MAT.slate
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Geo_38_OverhangingCliffFacade');
}


/**
 * 39. FRACTURED CAVE ARCH [Ideal]
 */
export function buildFracturedCaveArch(seed = 5039, opts = {}) {
    const c = new FacetCollector(seed, 'Geo_39_FracturedCaveArch', { lod: opts.lod });

    for (const sx of [-2.35, 2.35]) {
        c.addFacet('pentagon', { pos: [sx, 1.35, 0], scale: [1.95, 2.7, 9.5], ...ENV_MAT.stoneBase });
        for (let b = 0; b < 3; b++) {
            c.addFacet('trapezoid', {
                pos: [sx + Math.sign(sx) * -0.55, 0.55 + b * 0.72, (b - 1) * 0.45],
                scale: [0.95, 0.92, 3.2],
                lodMin: b === 2 ? 'HERO' : 'TACTICAL',
                ...ENV_MAT.stoneBrick
            });
        }
    }
    for (let i = 0; i < 14; i++) {
        const t = (i + 0.5) / 14;
        const ang = Math.PI * (1 - t);
        c.addFacet('trapezoid', {
            pos: [Math.cos(ang) * 2.35, 2.55 + Math.sin(ang) * 1.95, (i % 2) * 0.14],
            rot: [0, 0, (ang * 180) / Math.PI - 90],
            scale: [0.68, 0.75, 6.5],
            lodMin: i % 2 === 0 ? 'LOW' : 'TACTICAL',
            ...ENV_MAT.stoneBase
        });
    }
    for (let st = 0; st < 9; st++) {
        const sx = -1.6 + st * 0.4;
        const ang = Math.acos(Math.max(-0.95, Math.min(0.95, sx / 2.2)));
        const sy = 2.4 + Math.sin(ang) * 1.65;
        c.addFacet('triangle', {
            pos: [sx, sy, (st % 3 - 1) * 0.35],
            rot: [0, st * 40, 180],
            scale: [0.24, 0.78 + (st % 2) * 0.25, 0.45],
            lodMin: st % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...ENV_MAT.slate
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('arch_passage', [0, 0, 0]);
    return c.compileToGroup('Geo_39_FracturedCaveArch');
}

/**
 * 40. CRUMBLING LEDGE SHELF [Ideal]
 */
export function buildCrumblingLedgeShelf(seed = 5040, opts = {}) {
    const c = new FacetCollector(seed, 'Geo_40_CrumblingLedgeShelf', { lod: opts.lod });

    c.addFacet('hexagon', { pos: [0, 0, 0], rot: [90, 0, 0], scale: [4.2, 3.2, 2.2], ...ENV_MAT.stoneBase });
    for (let u = 0; u < 8; u++) {
        const deg = -60 + u * 18;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 1.15, -0.68, Math.cos(rad) * 0.92],
            rot: [28, deg, 180],
            scale: [0.68, 1.35, 0.85],
            lodMin: u % 2 === 0 ? 'LOW' : 'TACTICAL',
            ...ENV_MAT.stoneBrick
        });
    }
    for (let d = 0; d < 5; d++) {
        c.addFacet(d % 2 === 0 ? 'octahedron' : 'triangle', {
            pos: [-1.15 + d * 0.56, 0.24, 1.15 + (d % 2) * 0.14],
            rot: [18, d * 28, 10],
            scale: [0.28, 0.24, 0.24],
            lodMin: 'HERO',
            ...ENV_MAT.slate
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Geo_40_CrumblingLedgeShelf');
}

/**
 * 41. MUDDY CART TRACK SEGMENT [Setup]
 */
export function buildMuddyCartTrackSegment(seed = 5041, opts = {}) {
    const c = new FacetCollector(seed, 'Terrain_41_MuddyCartTrackSegment', { lod: opts.lod });

    c.addFacet('trapezoid', { pos: [0, 0.06, 0], rot: [90, 0, 0], scale: [3.8, 4.2, 0.8], ...ENV_MAT.mud });
    for (const rx of [-0.75, 0.75]) {
        c.addFacet('box', { pos: [rx, 0.12, 0], scale: [0.46, 0.04, 4.0], lodMin: 'TACTICAL', ...ENV_MAT.charcoal });
        for (let t = 0; t < 4; t++) {
            c.addFacet('triangle', {
                pos: [rx, 0.14, -1.45 + t * 0.96],
                rot: [90, 0, t * 90],
                scale: [0.34, 0.42, 0.12],
                lodMin: 'HERO',
                ...ENV_MAT.sludge
            });
        }
    }
    for (let m = 0; m < 12; m++) {
        c.addFacet(m % 2 === 0 ? 'octahedron' : 'triangle', {
            pos: [(m % 3 - 1) * 1.15, 0.16, -1.6 + Math.floor(m / 3) * 1.05],
            scale: [0.28, 0.16, 0.34],
            lodMin: m < 6 ? 'TACTICAL' : 'HERO',
            ...ENV_MAT.barkDark
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('road_north', [0, 0.12, -2.0]);
    c.addSocket('road_south', [0, 0.12, 2.0]);
    return c.compileToGroup('Terrain_41_MuddyCartTrackSegment');
}


/**
 * 42. CRACKED FLAGSTONE PAVING [Setup]
 */
export function buildCrackedFlagstonePaving(seed = 5042, opts = {}) {
    const c = new FacetCollector(seed, 'Terrain_42_CrackedFlagstonePaving', { lod: opts.lod });

    c.addFacet('box', { pos: [0, 0.04, 0], scale: [3.2, 0.08, 3.2], ...ENV_MAT.mud });
    for (let i = 0; i < 9; i++) {
        const sx = -1.0 + (i % 3) * 1.0;
        const sz = -1.0 + Math.floor(i / 3) * 1.0;
        if (i === 4) {
            c.addFacet('hexagon', { pos: [sx, 0.11, sz], rot: [90, 0, 0], scale: [0.92, 0.92, 0.45], ...ENV_MAT.slate });
        } else if (i < 6) {
            c.addFacet('triangle', { pos: [sx - 0.14, 0.11, sz - 0.12], rot: [90, 0, 0], scale: [0.76, 0.76, 0.35], lodMin: 'TACTICAL', ...ENV_MAT.stoneBrick });
            c.addFacet('triangle', { pos: [sx + 0.16, 0.11, sz + 0.14], rot: [90, 0, 180], scale: [0.76, 0.76, 0.35], lodMin: 'HERO', ...ENV_MAT.stoneBase });
        } else {
            c.addFacet('trapezoid', { pos: [sx, 0.11, sz], rot: [90, 0, 0], scale: [0.9, 0.9, 0.35], lodMin: 'TACTICAL', ...ENV_MAT.stoneBase });
        }
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Terrain_42_CrackedFlagstonePaving');
}

/**
 * 43. BROKEN COBBLESTONE JUNCTION [Setup]
 */
export function buildBrokenCobblestoneJunction(seed = 5043, opts = {}) {
    const c = new FacetCollector(seed, 'Terrain_43_BrokenCobblestoneJunction', { lod: opts.lod });

    c.addFacet('box', { pos: [0, 0.04, 0], scale: [4.2, 0.08, 4.2], ...ENV_MAT.mud });
    c.addFacet('octagon', { pos: [0, 0.11, 0], rot: [90, 0, 0], scale: [1.05, 1.05, 0.45], ...ENV_MAT.stoneBrick });
    for (let w = 0; w < 24; w++) {
        const deg = w * 15;
        const rad = (deg * Math.PI) / 180;
        const rr = w % 2 === 0 ? 0.95 : 1.38;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * rr, 0.10, Math.cos(rad) * rr],
            rot: [90, 0, -deg],
            scale: [0.34, 0.38, 0.3],
            lodMin: w >= 12 ? 'HERO' : 'TACTICAL',
            ...(w % 3 === 0 ? ENV_MAT.slate : ENV_MAT.stoneBase)
        });
    }
    for (let cb = 0; cb < 16; cb++) {
        const deg = cb * 22.5;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('octahedron', {
            pos: [Math.sin(rad) * 1.82, 0.11, Math.cos(rad) * 1.82],
            rot: [90, 0, -deg],
            scale: [0.34, 0.28, 0.10],
            lodMin: 'HERO',
            ...ENV_MAT.stoneBrick
        });
    }
    for (let p = 0; p < 6; p++) {
        const deg = p * 60 + 15;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('pentagon', {
            pos: [Math.sin(rad) * 1.55, 0.07, Math.cos(rad) * 1.55],
            rot: [90, 0, -deg],
            scale: [0.42, 0.42, 0.2],
            lodMin: 'TACTICAL',
            ...ENV_MAT.charcoal
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Terrain_43_BrokenCobblestoneJunction');
}

/**
 * 44. SLUDGE PUDDLE OVERLAY [Engine]
 */
export function buildSludgePuddleOverlay(seed = 5044, opts = {}) {
    const c = new FacetCollector(seed, 'Terrain_44_SludgePuddleOverlay', { lod: opts.lod });

    c.addFacet('octagon', { pos: [0, 0.04, 0], rot: [90, 0, 0], scale: [2.6, 2.2, 0.22], ...ENV_MAT.sludge });
    for (let rp = 0; rp < 12; rp++) {
        const deg = rp * 30;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 0.52, 0.06, Math.cos(rad) * 0.46],
            rot: [90, 0, -deg],
            scale: [0.45, 0.56, 0.08],
            lodMin: 'TACTICAL',
            ...ENV_MAT.glowTeal
        });
    }
    for (let dr = 0; dr < 5; dr++) {
        const deg = dr * 72;
        const rad = (deg * Math.PI) / 180;
        c.addFacet(dr % 2 === 0 ? 'triangle' : 'octahedron', {
            pos: [Math.sin(rad) * 1.48, 0.05, Math.cos(rad) * 1.32],
            rot: [90, 0, -deg],
            scale: [0.24, 0.28, 0.08],
            lodMin: 'HERO',
            ...ENV_MAT.sludge
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Terrain_44_SludgePuddleOverlay');
}

/**
 * 45. BLACKENED ASH SOIL PATCH [Setup]
 */
export function buildBlackenedAshSoilPatch(seed = 5045, opts = {}) {
    const c = new FacetCollector(seed, 'Terrain_45_BlackenedAshSoilPatch', { lod: opts.lod });

    c.addFacet('hexagon', { pos: [0, 0.06, 0], rot: [90, 0, 0], scale: [3.0, 2.8, 0.35], ...ENV_MAT.charcoal });
    for (let t = 0; t < 18; t++) {
        const deg = t * 20;
        const rad = (deg * Math.PI) / 180;
        const rr = t % 2 === 0 ? 0.65 : 1.05;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * rr, 0.11, Math.cos(rad) * rr],
            rot: [82, 0, -deg],
            scale: [0.46, 0.58, 0.14],
            lodMin: t >= 9 ? 'HERO' : 'TACTICAL',
            ...ENV_MAT.ash
        });
    }
    for (let ch = 0; ch < 10; ch++) {
        const deg = ch * 36;
        const rad = (deg * Math.PI) / 180;
        c.addFacet(ch % 2 === 0 ? 'octahedron' : 'pentagon', {
            pos: [Math.sin(rad) * 1.35, 0.12, Math.cos(rad) * 1.25],
            rot: [18, deg, 12],
            scale: [0.24, 0.22, 0.22],
            lodMin: ch >= 5 ? 'HERO' : 'TACTICAL',
            ...ENV_MAT.charcoal
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Terrain_45_BlackenedAshSoilPatch');
}