import { CHARACTER_PALETTE, FacetCollector } from '../FacetFactory.js';

const P = CHARACTER_PALETTE;

const ARCH_MAT = {
    stoneBase: { color: P.STONE_BASE, metalness: 0.10, roughness: 0.86 },
    stoneBrick: { color: P.STONE_BRICK, metalness: 0.12, roughness: 0.82 },
    basalt: { color: P.BASALT, metalness: 0.18, roughness: 0.72 },
    obsidian: { color: P.OBSIDIAN, metalness: 0.22, roughness: 0.78 },
    iron: { color: P.IRON_METAL, metalness: 0.78, roughness: 0.42 },
    steelBright: { color: P.STEEL_BRIGHT, metalness: 0.80, roughness: 0.25 },
    steelDark: { color: P.STEEL_DARK, metalness: 0.68, roughness: 0.40 },
    goldTrim: { color: P.GOLD_TRIM, metalness: 0.86, roughness: 0.22 },
    woodDark: { color: P.WOOD_DARK, metalness: 0.06, roughness: 0.88 },
    woodLight: { color: P.WOOD_LIGHT, metalness: 0.05, roughness: 0.85 },
    bone: { color: P.PALE_CAP, metalness: 0.08, roughness: 0.56 },
    sapphireGlass: { color: P.SAPPHIRE_GLASS, metalness: 0.25, roughness: 0.16, stainedGlass: true },
    crimsonGlass: { color: P.CRIMSON_GLASS, metalness: 0.22, roughness: 0.20, stainedGlass: true },
    amberGlass: { color: P.AMBER_GLASS, metalness: 0.45, roughness: 0.24, stainedGlass: true },
    skyGlass: { color: P.SKY_GLASS, metalness: 0.28, roughness: 0.15, stainedGlass: true },
    tealGlass: { color: P.TEAL_GLASS, metalness: 0.25, roughness: 0.18, stainedGlass: true }
};

/**
 * 1. RUINED GOTHIC BASILICA SPIRE [Ideal]
 */
export function buildRuinedBasilicaSpire(seed = 5001, opts = {}) {
    const c = new FacetCollector(seed, 'Arch_01_RuinedBasilicaSpire', { lod: opts.lod });

    c.addFacet('octagon', { pos: [0, 0.45, 0], rot: [90, 0, 0], scale: [4.2, 4.2, 3.6], ...ARCH_MAT.stoneBase });
    for (let i = 0; i < 8; i++) {
        const deg = i * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 1.92, 0.72, Math.cos(rad) * 1.92],
            rot: [-14, deg, 0],
            scale: [1.52, 1.35, 1.4],
            ...ARCH_MAT.stoneBrick
        });
    }
    for (let b = 0; b < 4; b++) {
        const deg = b * 90 + 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('pentagon', {
            pos: [Math.sin(rad) * 2.15, 1.85, Math.cos(rad) * 2.15],
            rot: [0, deg, 0],
            scale: [0.85, 2.2, 1.4],
            ...ARCH_MAT.stoneBase
        });
        for (const off of [-0.28, 0.28]) {
            c.addFacet('triangle', {
                pos: [Math.sin(rad) * 2.25 + Math.cos(rad) * off, 3.05, Math.cos(rad) * 2.25 - Math.sin(rad) * off],
                rot: [-18, deg, 0],
                scale: [0.45, 0.65, 0.8],
                lodMin: 'TACTICAL',
                ...ARCH_MAT.goldTrim
            });
        }
    }

    for (let i = 0; i < 8; i++) {
        const deg = i * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 1.56, 3.45, Math.cos(rad) * 1.56],
            rot: [-3, deg, 0],
            scale: [1.26, 3.8, 1.15],
            ...ARCH_MAT.stoneBase
        });
        if (i % 2 === 0) {
            c.addFacet('octahedron', {
                pos: [Math.sin(rad) * 1.66, 3.55, Math.cos(rad) * 1.66],
                rot: [0, deg, 0],
                scale: [0.68, 1.85, 0.28],
                lodMin: 'TACTICAL',
                ...ARCH_MAT.obsidian
            });
            for (const lx of [-0.14, 0.14]) {
                c.addFacet('box', {
                    pos: [Math.sin(rad) * 1.72 + Math.cos(rad) * lx, 3.55, Math.cos(rad) * 1.72 - Math.sin(rad) * lx],
                    rot: [0, deg, 0],
                    scale: [0.08, 1.45, 0.12],
                    lodMin: 'HERO',
                    ...ARCH_MAT.steelDark
                });
            }
        }
    }

    for (let s = 0; s < 3; s++) {
        const deg = s * 120 + 25;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 1.38, 5.75 + s * 0.22, Math.cos(rad) * 1.38],
            rot: [0, deg, (s - 1) * 11],
            scale: [1.1, 1.35, 1.1],
            ...ARCH_MAT.stoneBrick
        });
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 1.42, 7.15 + s * 0.25, Math.cos(rad) * 1.42],
            rot: [-6, deg, (s - 1) * 6],
            scale: [0.72, 1.85, 0.9],
            ...ARCH_MAT.stoneBase
        });
        c.addFacet('octahedron', {
            pos: [Math.sin(rad) * 1.36, 8.15 + s * 0.25, Math.cos(rad) * 1.36],
            scale: [0.22, 0.36, 0.22],
            lodMin: 'HERO',
            ...ARCH_MAT.goldTrim
        });
    }
    for (let j = 0; j < 6; j++) {
        const deg = j * 60 + 10;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 1.45, 5.45 + (j % 3) * 0.32, Math.cos(rad) * 1.45],
            rot: [8, deg, (j % 2 === 0 ? 18 : -22)],
            scale: [0.64, 1.1, 0.75],
            lodMin: 'TACTICAL',
            ...ARCH_MAT.basalt
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('spire_top', [0, 8.4, 0]);
    return c.compileToGroup('Arch_01_RuinedBasilicaSpire');
}


/**
 * 2. DEFILED STAINED-GLASS ARCHWAY [Ideal]
 */
export function buildDefiledStainedGlassArchway(seed = 5002, opts = {}) {
    const c = new FacetCollector(seed, 'Arch_02_DefiledStainedGlassArchway', { lod: opts.lod });

    for (const sx of [-2.1, 2.1]) {
        c.addFacet('octagon', { pos: [sx, 0.22, 0], rot: [90, 0, 0], scale: [1.35, 1.35, 1.8], ...ARCH_MAT.stoneBase });
        c.addFacet('octagon', { pos: [sx, 0.56, 0], rot: [90, 0, 0], scale: [1.10, 1.10, 1.5], ...ARCH_MAT.stoneBrick });
        c.addFacet('trapezoid', { pos: [sx, 2.05, 0], scale: [0.92, 2.65, 2.2], ...ARCH_MAT.stoneBase });
        c.addFacet('pentagon', { pos: [sx, 3.58, 0], rot: [0, 0, 180], scale: [1.22, 0.72, 2.4], ...ARCH_MAT.stoneBrick });
        for (let lf = -1; lf <= 1; lf++) {
            c.addFacet('triangle', {
                pos: [sx + lf * 0.28, 3.55, 0.24],
                rot: [-12, 0, lf * -18],
                scale: [0.24, 0.42, 0.45],
                lodMin: 'HERO',
                ...ARCH_MAT.goldTrim
            });
        }
    }

    const archR = 2.15;
    const archCenterY = 3.85;
    for (let i = 0; i < 12; i++) {
        const t = (i + 0.5) / 12;
        const ang = Math.PI * (1 - t);
        const px = Math.cos(ang) * archR;
        const py = archCenterY + Math.sin(ang) * (archR * 1.18);
        const rotZ = (ang * 180) / Math.PI - 90;
        c.addFacet('trapezoid', {
            pos: [px, py, 0],
            rot: [0, 0, rotZ],
            scale: [0.58, 0.62, 2.1],
            ...(i % 2 === 0 ? ARCH_MAT.stoneBrick : ARCH_MAT.stoneBase)
        });
    }
    c.addFacet('octahedron', {
        pos: [0, archCenterY + archR * 1.18 + 0.12, 0.04],
        scale: [0.46, 0.72, 0.52],
        ...ARCH_MAT.goldTrim
    });
    for (let ch = 0; ch < 14; ch++) {
        const t = (ch + 0.5) / 14;
        const ang = Math.PI * (1 - t);
        const px = Math.cos(ang) * (archR + 0.42);
        const py = archCenterY + Math.sin(ang) * (archR * 1.18 + 0.42);
        const rotZ = (ang * 180) / Math.PI - 90;
        c.addFacet('chevron', {
            pos: [px, py, 0.05],
            rot: [0, 0, rotZ],
            scale: [0.48, 0.42, 1.5],
            lodMin: 'TACTICAL',
            ...ARCH_MAT.basalt
        });
    }

    const roseY = archCenterY + 0.95;
    c.addFacet('hexagon', { pos: [0, roseY, 0.02], scale: [0.68, 0.68, 0.85], ...ARCH_MAT.goldTrim });
    for (let r = 0; r < 12; r++) {
        const deg = r * 30;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [-Math.sin(rad) * 0.56, roseY + Math.cos(rad) * 0.56, 0.02],
            rot: [0, 0, deg],
            scale: [0.22, 0.52, 0.45],
            lodMin: 'TACTICAL',
            ...(r % 2 === 0 ? ARCH_MAT.crimsonGlass : ARCH_MAT.sapphireGlass)
        });
    }
    const glassPalette = [ARCH_MAT.sapphireGlass, ARCH_MAT.crimsonGlass, ARCH_MAT.amberGlass, ARCH_MAT.tealGlass, ARCH_MAT.skyGlass];
    let shardIdx = 0;
    for (let ring = 0; ring < 3; ring++) {
        const rr = 0.92 + ring * 0.38;
        const count = 14 + ring * 2;
        for (let k = 0; k < count; k++) {
            shardIdx++;
            if (shardIdx % 6 === 0 && k < 12) continue;
            const ang = (k / count) * Math.PI;
            const px = Math.cos(ang) * rr;
            const py = archCenterY + Math.sin(ang) * (rr * 1.15);
            const gMat = glassPalette[(ring + k) % glassPalette.length];
            c.addFacet(k % 2 === 0 ? 'octahedron' : 'triangle', {
                pos: [px, py, 0],
                rot: [0, 0, (ang * 180) / Math.PI - 90],
                scale: [0.28, 0.34, 0.25],
                lodMin: ring === 2 ? 'HERO' : 'TACTICAL',
                ...gMat
            });
        }
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('portal_center', [0, 1.8, 0]);
    return c.compileToGroup('Arch_02_DefiledStainedGlassArchway');
}


/**
 * 3. MONOLITHIC FLYING BUTTRESS [Ideal]
 */
export function buildMonolithicFlyingButtress(seed = 5003, opts = {}) {
    const c = new FacetCollector(seed, 'Arch_03_MonolithicFlyingButtress', { lod: opts.lod });

    const pierX = -2.2;
    c.addFacet('trapezoid', { pos: [pierX, 1.15, 0], scale: [1.55, 2.3, 4.2], ...ARCH_MAT.stoneBase });
    c.addFacet('hexagon', { pos: [pierX, 2.35, 0], rot: [90, 0, 0], scale: [1.45, 1.45, 1.2], lodMin: 'TACTICAL', ...ARCH_MAT.stoneBrick });
    c.addFacet('trapezoid', { pos: [pierX, 3.55, 0], scale: [1.22, 2.1, 3.6], ...ARCH_MAT.stoneBrick });
    c.addFacet('hexagon', { pos: [pierX, 4.65, 0], rot: [90, 0, 0], scale: [1.15, 1.15, 1.1], lodMin: 'TACTICAL', ...ARCH_MAT.goldTrim });
    c.addFacet('trapezoid', { pos: [pierX, 5.55, 0], scale: [0.95, 1.65, 3.0], ...ARCH_MAT.stoneBase });
    c.addFacet('pyramid', { pos: [pierX, 7.15, 0], rot: [0, 45, 0], scale: [1.05, 1.65, 1.05], ...ARCH_MAT.stoneBrick });
    for (const [cx, cz] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) {
        c.addFacet('octahedron', { pos: [pierX + cx, 6.55, cz], scale: [0.22, 0.36, 0.22], lodMin: 'HERO', ...ARCH_MAT.goldTrim });
    }

    for (let s = 0; s < 7; s++) {
        const t = (s + 0.5) / 7;
        const x = pierX + 0.5 + t * 3.8;
        const y = 3.55 + Math.sin(t * Math.PI * 0.5) * 2.35;
        const pitch = 38 - t * 24;
        c.addFacet('trapezoid', {
            pos: [x, y, 0],
            rot: [0, 0, pitch],
            scale: [0.68, 0.54, 2.1],
            ...(s % 2 === 0 ? ARCH_MAT.stoneBrick : ARCH_MAT.stoneBase)
        });
        if (s < 5) {
            c.addFacet('box', { pos: [x + 0.15, y + 0.65, 0], scale: [0.18, 0.95, 0.42], lodMin: 'TACTICAL', ...ARCH_MAT.stoneBase });
        }
        if (s < 6) {
            c.addFacet('triangle', {
                pos: [x + 0.25, y + 0.38, 0.12],
                rot: [0, 0, s % 2 === 0 ? 0 : 180],
                scale: [0.38, 0.44, 0.6],
                lodMin: 'HERO',
                ...ARCH_MAT.basalt
            });
        }
    }

    c.addFacet('pentagon', { pos: [2.1, 5.45, 0], rot: [0, 0, 180], scale: [0.95, 1.35, 2.4], ...ARCH_MAT.stoneBrick });
    for (let st = 0; st < 3; st++) {
        c.addFacet('trapezoid', {
            pos: [2.1, 4.65 - st * 0.32, 0],
            scale: [0.78 - st * 0.16, 0.32, 1.8 - st * 0.2],
            lodMin: 'TACTICAL',
            ...ARCH_MAT.stoneBase
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('wall_anchor', [2.1, 5.45, 0]);
    return c.compileToGroup('Arch_03_MonolithicFlyingButtress');
}


/**
 * 4. STONE OSSUARY VAULT ENTRANCE [Ideal]
 */
export function buildStoneOssuaryVault(seed = 5004, opts = {}) {
    const c = new FacetCollector(seed, 'Arch_04_StoneOssuaryVault', { lod: opts.lod });

    c.addFacet('box', { pos: [0, 2.2, -0.38], scale: [6.8, 4.4, 0.6], ...ARCH_MAT.stoneBase });
    c.addFacet('box', { pos: [0, 1.45, -0.04], scale: [1.85, 2.8, 0.25], ...ARCH_MAT.obsidian });

    for (const sx of [-1.25, 1.25]) {
        c.addFacet('trapezoid', { pos: [sx, 1.55, 0.15], scale: [0.85, 3.1, 2.4], ...ARCH_MAT.stoneBrick });
        for (let b = 0; b < 4; b++) {
            c.addFacet('box', { pos: [sx, 0.42 + b * 0.72, 0.34], scale: [0.78, 0.56, 0.16], lodMin: 'TACTICAL', ...ARCH_MAT.stoneBase });
        }
        for (let sk = 0; sk < 3; sk++) {
            const sy = 0.78 + sk * 0.86;
            c.addFacet('pentagon', { pos: [sx, sy, 0.46], rot: [0, 0, 180], scale: [0.34, 0.36, 0.55], lodMin: 'TACTICAL', ...ARCH_MAT.bone });
            for (const ex of [-0.07, 0.07]) {
                c.addFacet('triangle', { pos: [sx + ex, sy + 0.02, 0.54], scale: [0.09, 0.09, 0.18], lodMin: 'HERO', ...ARCH_MAT.obsidian });
            }
        }
    }

    c.addFacet('pentagon', { pos: [0, 3.38, 0.18], scale: [3.2, 1.05, 2.6], ...ARCH_MAT.stoneBrick });
    for (let v = 0; v < 5; v++) {
        const t = (v + 0.5) / 5;
        const ang = Math.PI * (1 - t);
        c.addFacet('trapezoid', {
            pos: [Math.cos(ang) * 1.42, 3.35 + Math.sin(ang) * 0.95, 0.28],
            rot: [0, 0, (ang * 180) / Math.PI - 90],
            scale: [0.58, 0.54, 1.4],
            ...ARCH_MAT.stoneBase
        });
    }
    c.addFacet('octagon', { pos: [0, 3.55, 0.38], scale: [0.74, 0.74, 0.55], lodMin: 'TACTICAL', ...ARCH_MAT.goldTrim });
    c.addFacet('box', { pos: [0, 3.52, 0.46], rot: [0, 0, 38], scale: [0.46, 0.08, 0.08], lodMin: 'HERO', ...ARCH_MAT.bone });
    c.addFacet('box', { pos: [0, 3.52, 0.46], rot: [0, 0, -38], scale: [0.46, 0.08, 0.08], lodMin: 'HERO', ...ARCH_MAT.bone });
    c.addFacet('octahedron', { pos: [0, 3.74, 0.48], scale: [0.16, 0.22, 0.14], lodMin: 'HERO', ...ARCH_MAT.crimsonGlass });

    for (const side of [-1, 1]) {
        for (let col = 0; col < 3; col++) {
            for (let row = 0; row < 3; row++) {
                const nx = side * (2.05 + col * 0.56);
                const ny = 0.85 + row * 0.78;
                c.addFacet('hexagon', { pos: [nx, ny, -0.02], scale: [0.48, 0.56, 0.65], lodMin: 'TACTICAL', ...ARCH_MAT.obsidian });
                for (let bt = 0; bt < 4; bt++) {
                    c.addFacet('triangle', {
                        pos: [nx - 0.10 + (bt % 2) * 0.20, ny - 0.08 + Math.floor(bt / 2) * 0.16, 0.06],
                        rot: [0, 0, bt * 90],
                        scale: [0.14, 0.14, 0.25],
                        lodMin: 'HERO',
                        ...ARCH_MAT.bone
                    });
                }
            }
        }
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('portal_center', [0, 1.4, 0.1]);
    return c.compileToGroup('Arch_04_StoneOssuaryVault');
}


/**
 * 5. DOMED MAUSOLEUM TOMB [Ideal]
 */
export function buildDomedMausoleumTomb(seed = 5005, opts = {}) {
    const c = new FacetCollector(seed, 'Arch_05_DomedMausoleumTomb', { lod: opts.lod });

    c.addFacet('octagon', { pos: [0, 0.25, 0], rot: [90, 0, 0], scale: [6.4, 6.4, 2.2], ...ARCH_MAT.stoneBase });

    // Section A: Rotunda Drum (8 wide trapezoids + 8 pilasters + pentagonal portico + 2 diamond columns)
    for (let i = 0; i < 8; i++) {
        const deg = i * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 2.55, 1.85, Math.cos(rad) * 2.55],
            rot: [-4, deg, 0],
            scale: [2.05, 2.9, 1.8],
            ...ARCH_MAT.stoneBase
        });
        const pDeg = deg + 22.5;
        const pRad = (pDeg * Math.PI) / 180;
        c.addFacet('box', {
            pos: [Math.sin(pRad) * 2.75, 1.85, Math.cos(pRad) * 2.75],
            rot: [0, pDeg, 0],
            scale: [0.34, 2.95, 0.34],
            lodMin: 'TACTICAL',
            ...ARCH_MAT.stoneBrick
        });
    }
    // Projecting pentagonal portico on +Z
    c.addFacet('pentagon', { pos: [0, 2.25, 3.15], scale: [2.45, 2.5, 4.8], ...ARCH_MAT.stoneBrick });
    c.addFacet('box', { pos: [0, 1.35, 3.38], scale: [1.22, 2.15, 0.45], ...ARCH_MAT.obsidian });
    for (const cx of [-0.95, 0.95]) {
        c.addFacet('octahedron', { pos: [cx, 1.45, 3.58], scale: [0.42, 2.3, 0.42], lodMin: 'TACTICAL', ...ARCH_MAT.goldTrim });
    }

    // Section B: Geodesic Dome (16 angled lower trapezoids + 24 interlocking upper triangles in 2 rings)
    for (let i = 0; i < 16; i++) {
        const deg = i * 22.5;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 2.28, 3.72, Math.cos(rad) * 2.28],
            rot: [-36, deg, 0],
            scale: [1.02, 1.25, 0.85],
            ...(i % 2 === 0 ? ARCH_MAT.stoneBrick : ARCH_MAT.basalt)
        });
    }
    for (let ring = 0; ring < 2; ring++) {
        const count = 12;
        const rr = ring === 0 ? 1.52 : 0.82;
        const yy = ring === 0 ? 4.48 : 5.02;
        const pitch = ring === 0 ? -54 : -72;
        for (let t = 0; t < count; t++) {
            const deg = t * 30 + ring * 15;
            const rad = (deg * Math.PI) / 180;
            c.addFacet('triangle', {
                pos: [Math.sin(rad) * rr, yy, Math.cos(rad) * rr],
                rot: [pitch, deg, 0],
                scale: [ring === 0 ? 0.92 : 0.56, 0.98, 0.65],
                lodMin: ring === 1 ? 'TACTICAL' : 'LOW',
                ...(t % 3 === 0 ? ARCH_MAT.goldTrim : ARCH_MAT.stoneBase)
            });
        }
    }

    // Section C: Lantern & Finial (octagonal lantern + 8 triangle vents + acute diamond spire)
    c.addFacet('octagon', { pos: [0, 5.55, 0], rot: [90, 0, 0], scale: [1.1, 1.1, 3.2], ...ARCH_MAT.stoneBrick });
    for (let v = 0; v < 8; v++) {
        const deg = v * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 0.56, 5.55, Math.cos(rad) * 0.56],
            rot: [0, deg, 0],
            scale: [0.22, 0.52, 0.28],
            lodMin: 'HERO',
            ...ARCH_MAT.amberGlass
        });
    }
    c.addFacet('octahedron', { pos: [0, 6.45, 0], scale: [0.36, 1.15, 0.36], ...ARCH_MAT.goldTrim });

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('entrance', [0, 0.5, 3.7]);
    return c.compileToGroup('Arch_05_DomedMausoleumTomb');
}


/**
 * 6. BARBICAN GATEHOUSE [Ideal]
 */
export function buildBarbicanGatehouse(seed = 5006, opts = {}) {
    const c = new FacetCollector(seed, 'Arch_06_BarbicanGatehouse', { lod: opts.lod });

    for (const tx of [-2.45, 2.45]) {
        const tiers = [
            { y: 1.0, h: 2.0, r: 1.38, w: 1.15, mat: ARCH_MAT.stoneBase },
            { y: 2.85, h: 1.7, r: 1.24, w: 1.02, mat: ARCH_MAT.stoneBrick },
            { y: 4.5, h: 1.6, r: 1.12, w: 0.92, mat: ARCH_MAT.stoneBase }
        ];
        for (const t of tiers) {
            c.addFacet('octagon', { pos: [tx, t.y, 0], rot: [90, 0, 0], scale: [t.r * 1.9, t.r * 1.9, t.h * 4.2], ...t.mat });
            for (let s = 0; s < 8; s++) {
                const deg = s * 45;
                const rad = (deg * Math.PI) / 180;
                c.addFacet('trapezoid', {
                    pos: [tx + Math.sin(rad) * t.r, t.y, Math.cos(rad) * t.r],
                    rot: [-4, deg, 0],
                    scale: [t.w, t.h, 0.9],
                    lodMin: 'TACTICAL',
                    ...t.mat
                });
            }
        }
        for (let m = 0; m < 4; m++) {
            const deg = m * 90 + 45;
            const rad = (deg * Math.PI) / 180;
            c.addFacet('box', { pos: [tx + Math.sin(rad) * 1.05, 5.55, Math.cos(rad) * 1.05], rot: [0, deg, 0], scale: [0.55, 0.55, 0.35], ...ARCH_MAT.stoneBrick });
        }
        for (let a = 0; a < 3; a++) {
            const ay = 1.35 + a * 1.55;
            c.addFacet('box', { pos: [tx, ay, 1.36 - a * 0.12], scale: [0.11, 0.85, 0.12], lodMin: 'TACTICAL', ...ARCH_MAT.obsidian });
            c.addFacet('octahedron', { pos: [tx, ay, 1.40 - a * 0.12], scale: [0.22, 0.22, 0.12], lodMin: 'HERO', ...ARCH_MAT.obsidian });
        }
    }

    c.addFacet('box', { pos: [0, 3.85, 0], scale: [3.2, 1.75, 2.2], ...ARCH_MAT.stoneBase });
    c.addFacet('pentagon', { pos: [0, 2.45, 0.92], scale: [2.6, 1.5, 1.4], ...ARCH_MAT.stoneBrick });
    for (let v = 0; v < 9; v++) {
        const t = (v + 0.5) / 9;
        const ang = Math.PI * (1 - t);
        c.addFacet('trapezoid', {
            pos: [Math.cos(ang) * 1.18, 1.85 + Math.sin(ang) * 1.12, 1.08],
            rot: [0, 0, (ang * 180) / Math.PI - 90],
            scale: [0.42, 0.48, 1.3],
            ...ARCH_MAT.stoneBrick
        });
    }
    for (let m = 0; m < 7; m++) {
        const mx = -1.35 + m * 0.45;
        c.addFacet('trapezoid', { pos: [mx, 4.78, 1.15], rot: [0, 0, 180], scale: [0.34, 0.44, 0.95], lodMin: 'TACTICAL', ...ARCH_MAT.stoneBrick });
        if (m < 6) {
            c.addFacet('triangle', { pos: [mx + 0.225, 4.78, 1.15], rot: [0, 0, 180], scale: [0.22, 0.34, 0.45], lodMin: 'HERO', ...ARCH_MAT.obsidian });
        }
    }

    for (let b = 0; b < 6; b++) {
        const bx = -0.78 + b * 0.31;
        c.addFacet('box', { pos: [bx, 1.85, 0.65], rot: [0, 0, 28], scale: [0.09, 2.1, 0.10], lodMin: 'TACTICAL', ...ARCH_MAT.iron });
        c.addFacet('box', { pos: [bx, 1.85, 0.65], rot: [0, 0, -28], scale: [0.09, 2.1, 0.10], lodMin: 'TACTICAL', ...ARCH_MAT.iron });
    }
    for (let sp = 0; sp < 7; sp++) {
        c.addFacet('triangle', {
            pos: [-0.90 + sp * 0.30, 0.72, 0.65],
            rot: [0, 0, 180],
            scale: [0.20, 0.42, 0.35],
            lodMin: 'TACTICAL',
            ...ARCH_MAT.steelBright
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('gate_passage', [0, 0, 0]);
    c.addSocket('wall_L', [-3.8, 0, 0]);
    c.addSocket('wall_R', [3.8, 0, 0]);
    return c.compileToGroup('Arch_06_BarbicanGatehouse');
}


/**
 * 7. SPIKED CURTAIN WALL SEGMENT [Setup]
 */
export function buildSpikedCurtainWall(seed = 5007, opts = {}) {
    const c = new FacetCollector(seed, 'Arch_07_SpikedCurtainWall', { lod: opts.lod });

    c.addFacet('trapezoid', { pos: [0, 0.85, 0.18], scale: [6.0, 1.7, 6.2], ...ARCH_MAT.stoneBase });
    c.addFacet('box', { pos: [0, 2.45, -0.15], scale: [5.9, 1.8, 1.25], ...ARCH_MAT.stoneBase });
    for (const rx of [-2.2, 0, 2.2]) {
        c.addFacet('triangle', { pos: [rx, 1.15, 0.88], rot: [-18, 0, 0], scale: [0.65, 2.1, 1.8], ...ARCH_MAT.stoneBrick });
    }
    for (let m = 0; m < 12; m++) {
        const mx = -2.4 + (m % 6) * 0.96;
        const my = 1.95 + Math.floor(m / 6) * 0.88;
        c.addFacet(m % 2 === 0 ? 'box' : 'octahedron', {
            pos: [mx, my, 0.50],
            scale: m % 2 === 0 ? [0.78, 0.56, 0.18] : [0.65, 0.56, 0.22],
            lodMin: 'TACTICAL',
            ...ARCH_MAT.stoneBrick
        });
    }

    c.addFacet('trapezoid', { pos: [0, 3.45, 0], rot: [0, 0, 180], scale: [6.1, 0.42, 6.2], ...ARCH_MAT.stoneBrick });
    for (let m = 0; m < 4; m++) {
        const mx = -2.15 + m * 1.43;
        c.addFacet('box', { pos: [mx, 4.05, 0.36], scale: [0.92, 0.85, 0.42], ...ARCH_MAT.stoneBase });
        c.addFacet('triangle', { pos: [mx, 4.66, 0.36], scale: [0.98, 0.42, 1.8], ...ARCH_MAT.stoneBrick });
    }

    for (let sp = 0; sp < 6; sp++) {
        const sx = -2.3 + sp * 0.92;
        c.addFacet('hexagon', { pos: [sx, 2.65, 0.62], scale: [0.34, 0.34, 0.38], lodMin: 'HERO', ...ARCH_MAT.iron });
        c.addFacet('octahedron', { pos: [sx, 2.85, 1.15], rot: [58, 0, 0], scale: [0.16, 1.25, 0.16], ...ARCH_MAT.steelBright });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('link_L', [-3.0, 0, 0]);
    c.addSocket('link_R', [3.0, 0, 0]);
    return c.compileToGroup('Arch_07_SpikedCurtainWall');
}

/**
 * 8. GARRISON WATCHTOWER [Ideal]
 */
export function buildGarrisonWatchtower(seed = 5008, opts = {}) {
    const c = new FacetCollector(seed, 'Arch_08_GarrisonWatchtower', { lod: opts.lod });

    // Section A: Stone Shaft (4 tall tapering tiers square -> octagon + 3 stepped diagonal stair slits)
    c.addFacet('box', { pos: [0, 0.85, 0], scale: [3.2, 1.7, 3.2], ...ARCH_MAT.stoneBase });
    c.addFacet('trapezoid', { pos: [0, 2.35, 0], scale: [3.05, 1.4, 12.5], ...ARCH_MAT.stoneBrick });
    c.addFacet('octagon', { pos: [0, 3.85, 0], rot: [90, 0, 0], scale: [2.85, 2.85, 7.2], ...ARCH_MAT.stoneBase });
    c.addFacet('octagon', { pos: [0, 5.15, 0], rot: [90, 0, 0], scale: [2.55, 2.55, 4.8], ...ARCH_MAT.stoneBrick });
    for (let st = 0; st < 3; st++) {
        c.addFacet('octahedron', {
            pos: [-0.55 + st * 0.55, 1.75 + st * 1.15, 1.38 - st * 0.08],
            scale: [0.22, 0.48, 0.16],
            lodMin: 'TACTICAL',
            ...ARCH_MAT.obsidian
        });
    }

    // Section B: Timber Hoarding Gallery (inverted trapezoid overhang + 12 angled struts + 8 shutters + 8 diamond hinges)
    c.addFacet('trapezoid', { pos: [0, 6.25, 0], rot: [0, 0, 180], scale: [3.4, 1.15, 14.5], ...ARCH_MAT.woodDark });
    for (let i = 0; i < 12; i++) {
        const deg = i * 30;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 1.38, 5.55, Math.cos(rad) * 1.38],
            rot: [-22, deg, 180],
            scale: [0.22, 0.68, 0.65],
            lodMin: 'TACTICAL',
            ...ARCH_MAT.woodLight
        });
    }
    for (let sh = 0; sh < 8; sh++) {
        const deg = sh * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('box', {
            pos: [Math.sin(rad) * 1.62, 6.32, Math.cos(rad) * 1.62],
            rot: [0, deg, 0],
            scale: [0.68, 0.85, 0.09],
            lodMin: 'TACTICAL',
            ...ARCH_MAT.woodLight
        });
        c.addFacet('octahedron', {
            pos: [Math.sin(rad) * 1.68, 6.32, Math.cos(rad) * 1.68],
            rot: [0, deg, 0],
            scale: [0.16, 0.18, 0.08],
            lodMin: 'HERO',
            ...ARCH_MAT.iron
        });
    }

    // Section C: Steep Roof (4 steep isosceles triangles + octagon weathervane finial)
    for (let r = 0; r < 4; r++) {
        const deg = r * 90;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 0.92, 7.95, Math.cos(rad) * 0.92],
            rot: [-24, deg, 0],
            scale: [3.4, 2.65, 1.1],
            ...ARCH_MAT.basalt
        });
    }
    c.addFacet('octagon', { pos: [0, 9.35, 0], scale: [0.36, 0.36, 0.42], lodMin: 'HERO', ...ARCH_MAT.goldTrim });

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('watch_deck', [0, 5.8, 0]);
    return c.compileToGroup('Arch_08_GarrisonWatchtower');
}


/**
 * 9. IRON DRAWBRIDGE RAMPART [Setup]
 */
export function buildIronDrawbridgeRampart(seed = 5009, opts = {}) {
    const c = new FacetCollector(seed, 'Arch_09_IronDrawbridgeRampart', { lod: opts.lod });

    for (const sx of [-1.85, 1.85]) {
        c.addFacet('trapezoid', { pos: [sx, 1.95, -0.35], scale: [1.35, 3.9, 6.2], ...ARCH_MAT.stoneBase });
    }
    c.addFacet('pentagon', { pos: [0, 3.45, -0.35], scale: [3.2, 1.45, 5.2], ...ARCH_MAT.stoneBrick });
    c.addFacet('box', { pos: [0, 1.45, -0.75], scale: [2.35, 2.8, 0.42], ...ARCH_MAT.obsidian });

    for (const sx of [-1.22, 1.22]) {
        for (let l = 0; l < 7; l++) {
            const t = (l + 0.5) / 7;
            const y = 3.15 - t * 2.55;
            const z = 0.25 + t * 3.15;
            c.addFacet('octagon', {
                pos: [sx, y, z],
                rot: [0, l % 2 === 0 ? 0 : 90, 0],
                scale: [0.16, 0.16, 0.45],
                lodMin: 'TACTICAL',
                ...ARCH_MAT.iron
            });
        }
        const gx = sx * 1.15;
        const gy = 3.18;
        const gz = -0.15;
        c.addFacet('octagon', { pos: [gx, gy, gz], rot: [0, 90, 0], scale: [0.68, 0.68, 0.65], lodMin: 'TACTICAL', ...ARCH_MAT.steelDark });
        for (let gt = 0; gt < 8; gt++) {
            const deg = gt * 45;
            const rad = (deg * Math.PI) / 180;
            c.addFacet('trapezoid', {
                pos: [gx, gy + Math.sin(rad) * 0.38, gz + Math.cos(rad) * 0.38],
                rot: [-deg + 90, 90, 0],
                scale: [0.14, 0.16, 0.55],
                lodMin: 'HERO',
                ...ARCH_MAT.iron
            });
        }
    }

    const rampartGroup = c.compileToGroup('Arch_09_IronDrawbridgeRampart');

    const deckC = new FacetCollector(seed + 7, 'Drawbridge_Deck', { lod: opts.lod });
    deckC.addFacet('box', { pos: [0, 0, 1.75], scale: [2.65, 0.22, 3.5], ...ARCH_MAT.woodDark });
    for (let i = 0; i < 16; i++) {
        const ix = -0.92 + (i % 4) * 0.61;
        const iz = 0.48 + Math.floor(i / 4) * 0.84;
        deckC.addFacet('octahedron', {
            pos: [ix, 0.14, iz],
            rot: [90, 0, 0],
            scale: [0.54, 0.72, 0.10],
            lodMin: 'TACTICAL',
            ...ARCH_MAT.steelDark
        });
    }
    for (const bz of [0.95, 2.65]) {
        deckC.addFacet('hexagon', { pos: [0, 0.17, bz], rot: [90, 0, 0], scale: [0.58, 0.58, 0.35], lodMin: 'TACTICAL', ...ARCH_MAT.goldTrim });
        for (let r = 0; r < 6; r++) {
            const a = (r / 6) * Math.PI * 2;
            deckC.addFacet('triangle', {
                pos: [Math.cos(a) * 0.24, 0.20, bz + Math.sin(a) * 0.24],
                rot: [90, 0, r * 60],
                scale: [0.09, 0.09, 0.20],
                lodMin: 'HERO',
                ...ARCH_MAT.steelBright
            });
        }
    }
    const deckGrp = deckC.compileToGroup('Drawbridge_Deck');
    deckGrp.position.set(0, 0.22, 0.2);
    deckGrp.userData.kinematic = { type: 'rock', axis: 'x', speed: 0.5, amplitude: 0.18 };
    rampartGroup.add(deckGrp);

    rampartGroup.userData.stats.facetCount += deckGrp.userData.stats.facetCount;
    rampartGroup.userData.stats.meshCount += deckGrp.userData.stats.meshCount;
    rampartGroup.userData.stats.triangleCount += deckGrp.userData.stats.triangleCount;
    rampartGroup.userData.sockets = {
        base: { position: rampartGroup.position.clone() },
        hinge_pivot: { position: deckGrp.position.clone() }
    };
    return rampartGroup;
}


/**
 * 10. BATTLEMENT CORNER BASTION [Ideal]
 */
export function buildBattlementCornerBastion(seed = 5010, opts = {}) {
    const c = new FacetCollector(seed, 'Arch_10_BattlementCornerBastion', { lod: opts.lod });

    c.addFacet('pentagon', { pos: [0, 2.2, 0], rot: [90, 0, 0], scale: [4.8, 5.2, 22.0], ...ARCH_MAT.stoneBase });
    const wallAngles = [-55, -28, 0, 28, 55];
    for (let i = 0; i < wallAngles.length; i++) {
        const deg = wallAngles[i];
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 1.95, 2.2, Math.cos(rad) * 2.05],
            rot: [-8, deg, 0],
            scale: [1.45, 4.4, 1.2],
            ...(i % 2 === 0 ? ARCH_MAT.stoneBase : ARCH_MAT.stoneBrick)
        });
    }
    for (let q = 0; q < 10; q++) {
        c.addFacet(q % 2 === 0 ? 'octahedron' : 'trapezoid', {
            pos: [0, 0.42 + q * 0.40, 2.55 - q * 0.04],
            scale: q % 2 === 0 ? [0.46, 0.36, 0.38] : [0.54, 0.34, 1.2],
            lodMin: q % 2 === 0 ? 'HERO' : 'TACTICAL',
            ...ARCH_MAT.stoneBrick
        });
    }

    const bartY = 4.65;
    const bartZ = 2.05;
    for (let h = 0; h < 4; h++) {
        c.addFacet('hexagon', {
            pos: [0, bartY - 0.55 + h * 0.22, bartZ],
            rot: [90, 0, 0],
            scale: [0.55 + h * 0.24, 0.55 + h * 0.24, 1.2],
            lodMin: h < 2 ? 'TACTICAL' : 'LOW',
            ...ARCH_MAT.stoneBrick
        });
    }
    c.addFacet('octagon', { pos: [0, bartY + 1.05, bartZ], rot: [90, 0, 0], scale: [1.45, 1.45, 7.6], ...ARCH_MAT.stoneBase });
    for (const deg of [-40, 0, 40]) {
        const rad = (deg * Math.PI) / 180;
        c.addFacet('box', {
            pos: [Math.sin(rad) * 0.74, bartY + 1.1, bartZ + Math.cos(rad) * 0.74],
            rot: [0, deg, 0],
            scale: [0.11, 0.58, 0.14],
            lodMin: 'TACTICAL',
            ...ARCH_MAT.obsidian
        });
    }
    for (let r = 0; r < 8; r++) {
        const deg = r * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 0.42, bartY + 2.38, bartZ + Math.cos(rad) * 0.42],
            rot: [-24, deg, 0],
            scale: [0.78, 1.25, 0.45],
            ...ARCH_MAT.basalt
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('prow_bartizan', [0, bartY + 3.0, bartZ]);
    return c.compileToGroup('Arch_10_BattlementCornerBastion');
}