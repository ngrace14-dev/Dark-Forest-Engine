import { CHARACTER_PALETTE, FacetCollector } from '../FacetFactory.js';

const P = CHARACTER_PALETTE;

const PROP_MAT = {
    stoneBase: { color: P.STONE_BASE, metalness: 0.10, roughness: 0.86 },
    stoneBrick: { color: P.STONE_BRICK, metalness: 0.12, roughness: 0.82 },
    basalt: { color: P.BASALT, metalness: 0.18, roughness: 0.72 },
    obsidian: { color: P.OBSIDIAN, metalness: 0.25, roughness: 0.35 },
    iron: { color: P.IRON_METAL, metalness: 0.78, roughness: 0.42 },
    steelBright: { color: P.STEEL_BRIGHT, metalness: 0.80, roughness: 0.25 },
    steelDark: { color: P.STEEL_DARK, metalness: 0.68, roughness: 0.40 },
    goldTrim: { color: P.GOLD_TRIM, metalness: 0.86, roughness: 0.22 },
    woodDark: { color: P.WOOD_DARK, metalness: 0.06, roughness: 0.88 },
    woodLight: { color: P.WOOD_LIGHT, metalness: 0.05, roughness: 0.85 },
    bone: { color: P.PALE_CAP, metalness: 0.08, roughness: 0.56 },
    clay: { color: P.ROOF_TILE, metalness: 0.05, roughness: 0.82 },
    wax: { color: P.CLOTH, metalness: 0.04, roughness: 0.65 },
    flame: { color: P.SLAG_FLUID, metalness: 0.12, roughness: 0.12, stainedGlass: true },
    crystal: { color: P.SKY_GLASS, metalness: 0.25, roughness: 0.12, stainedGlass: true },
    amberGlass: { color: P.AMBER_GLASS, metalness: 0.30, roughness: 0.15, stainedGlass: true }
};

/**
 * 61. RUSTED IRON-BOUND CHEST [Setup]
 */
export function buildRustedIronBoundChest(seed = 5061, opts = {}) {
    const c = new FacetCollector(seed, 'Prop_61_RustedIronBoundChest', { lod: opts.lod });

    // Section A: Lower Chest Hull (beveled trapezoid oak body)
    c.addFacet('trapezoid', { pos: [0, 0.28, 0], rot: [0, 0, 180], scale: [1.35, 0.54, 4.2], ...PROP_MAT.woodDark });
    // Iron hull straps & rivets
    for (const sx of [-0.46, 0, 0.46]) {
        c.addFacet('box', { pos: [sx, 0.28, 0], scale: [0.09, 0.56, 0.86], lodMin: 'TACTICAL', ...PROP_MAT.iron });
        for (const sz of [-0.44, 0.44]) {
            c.addFacet('octahedron', { pos: [sx, 0.14, sz], scale: [0.05, 0.05, 0.05], lodMin: 'HERO', ...PROP_MAT.steelBright });
            c.addFacet('octahedron', { pos: [sx, 0.42, sz], scale: [0.05, 0.05, 0.05], lodMin: 'HERO', ...PROP_MAT.steelBright });
        }
    }
    c.addFacet('hexagon', { pos: [0, 0.46, 0.44], scale: [0.22, 0.22, 0.25], lodMin: 'TACTICAL', ...PROP_MAT.goldTrim });

    const chestGrp = c.compileToGroup('Prop_61_RustedIronBoundChest');

    // Section B: Hinged Vaulted Lid (kinematic child group)
    const lidC = new FacetCollector(seed + 61, 'Chest_VaultedLid', { lod: opts.lod });
    lidC.addFacet('pentagon', { pos: [0, 0.18, 0.40], rot: [0, 90, 0], scale: [0.85, 0.44, 6.2], ...PROP_MAT.woodLight });
    for (const sx of [-0.46, 0, 0.46]) {
        lidC.addFacet('box', { pos: [sx, 0.22, 0.40], scale: [0.09, 0.44, 0.84], lodMin: 'TACTICAL', ...PROP_MAT.iron });
    }
    const lidGrp = lidC.compileToGroup('Chest_VaultedLid');
    lidGrp.position.set(0, 0.52, -0.40);
    lidGrp.userData.kinematic = { type: 'rock', axis: 'x', speed: 0.7, amplitude: 0.35 };
    chestGrp.add(lidGrp);

    chestGrp.userData.stats.facetCount += lidGrp.userData.stats.facetCount;
    chestGrp.userData.stats.meshCount += lidGrp.userData.stats.meshCount;
    chestGrp.userData.stats.triangleCount += lidGrp.userData.stats.triangleCount;
    chestGrp.userData.sockets = {
        base: { position: chestGrp.position.clone() },
        lid_hinge: { position: lidGrp.position.clone() }
    };
    return chestGrp;
}

/**
 * 62. ORNATE STONE SARCOPHAGUS [Setup]
 */
export function buildOrnateStoneSarcophagus(seed = 5062, opts = {}) {
    const c = new FacetCollector(seed, 'Prop_62_OrnateStoneSarcophagus', { lod: opts.lod });

    c.addFacet('hexagon', { pos: [0, 0.36, 0], rot: [90, 0, 0], scale: [1.15, 2.35, 3.2], ...PROP_MAT.stoneBase });
    for (let d = 0; d < 6; d++) {
        c.addFacet('octahedron', {
            pos: [d < 3 ? -0.56 : 0.56, 0.38, -0.68 + (d % 3) * 0.68],
            scale: [0.10, 0.28, 0.36],
            lodMin: 'HERO',
            ...PROP_MAT.basalt
        });
    }
    c.addFacet('trapezoid', { pos: [0, 0.82, 0], rot: [90, 0, 0], scale: [1.22, 2.42, 1.2], ...PROP_MAT.stoneBrick });
    c.addFacet('box', { pos: [0, 0.94, 0], scale: [0.22, 0.08, 1.65], lodMin: 'TACTICAL', ...PROP_MAT.goldTrim });
    c.addFacet('box', { pos: [0, 0.94, -0.35], scale: [0.76, 0.08, 0.20], lodMin: 'TACTICAL', ...PROP_MAT.goldTrim });
    for (const [cx, cz] of [[-0.52, -1.05], [0.52, -1.05], [-0.52, 1.05], [0.52, 1.05]]) {
        c.addFacet('triangle', { pos: [cx, 0.96, cz], scale: [0.22, 0.28, 0.24], lodMin: 'HERO', ...PROP_MAT.stoneBrick });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Prop_62_OrnateStoneSarcophagus');
}


/**
 * 63. ROTTEN WOODEN STORAGE CASK [Ideal]
 */
export function buildRottenWoodenStorageCask(seed = 5063, opts = {}) {
    const c = new FacetCollector(seed, 'Prop_63_RottenWoodenStorageCask', { lod: opts.lod });

    c.addFacet('octagon', { pos: [0, 0.48, 0], rot: [90, 0, 0], scale: [0.68, 0.68, 4.2], ...PROP_MAT.woodDark });
    // 10 staves (skipping 2 snapped staves at i=1,2 for jagged breach void)
    for (let i = 0; i < 10; i++) {
        if (i === 1 || i === 2) continue;
        const deg = i * 36;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 0.36, 0.48, Math.cos(rad) * 0.36],
            rot: [0, deg, 0],
            scale: [0.22, 0.92, 0.45],
            lodMin: 'TACTICAL',
            ...PROP_MAT.woodLight
        });
    }
    c.addFacet('triangle', { pos: [0.22, 0.48, 0.36], rot: [0, 28, 180], scale: [0.24, 0.42, 0.14], lodMin: 'HERO', ...PROP_MAT.obsidian });
    for (const hy of [0.22, 0.74]) {
        c.addFacet('torus', { pos: [0, hy, 0], rot: [90, 0, 0], scale: [0.85, 0.85, 0.35], lodMin: 'TACTICAL', ...PROP_MAT.iron });
        for (let r = 0; r < 5; r++) {
            const a = (r / 5) * Math.PI * 2;
            c.addFacet('triangle', { pos: [Math.sin(a) * 0.40, hy, Math.cos(a) * 0.40], rot: [0, r * 72, 0], scale: [0.06, 0.06, 0.08], lodMin: 'HERO', ...PROP_MAT.steelBright });
        }
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Prop_63_RottenWoodenStorageCask');
}

/**
 * 64. CARVED BONE URN [Ideal]
 */
export function buildCarvedBoneUrn(seed = 5064, opts = {}) {
    const c = new FacetCollector(seed, 'Prop_64_CarvedBoneUrn', { lod: opts.lod });

    c.addFacet('octagon', { pos: [0, 0.08, 0], rot: [90, 0, 0], scale: [0.46, 0.46, 0.75], ...PROP_MAT.stoneBase });
    for (let i = 0; i < 8; i++) {
        const deg = i * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', { pos: [Math.sin(rad) * 0.24, 0.32, Math.cos(rad) * 0.24], rot: [-18, deg, 0], scale: [0.22, 0.34, 0.35], lodMin: 'TACTICAL', ...PROP_MAT.bone });
        c.addFacet('trapezoid', { pos: [Math.sin(rad) * 0.24, 0.58, Math.cos(rad) * 0.24], rot: [18, deg, 180], scale: [0.22, 0.34, 0.35], lodMin: i % 2 === 0 ? 'TACTICAL' : 'HERO', ...PROP_MAT.bone });
    }
    c.addFacet('hexagon', { pos: [0, 0.46, 0], rot: [90, 0, 0], scale: [0.56, 0.56, 2.2], ...PROP_MAT.bone });
    c.addFacet('hexagon', { pos: [0, 0.78, 0], rot: [90, 0, 0], scale: [0.28, 0.28, 1.2], lodMin: 'TACTICAL', ...PROP_MAT.goldTrim });
    c.addFacet('trapezoid', { pos: [0, 0.94, 0], scale: [0.32, 0.16, 1.1], lodMin: 'TACTICAL', ...PROP_MAT.bone });
    c.addFacet('octahedron', { pos: [0, 1.12, 0], scale: [0.12, 0.22, 0.12], lodMin: 'HERO', ...PROP_MAT.goldTrim });

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Prop_64_CarvedBoneUrn');
}

/**
 * 65. IRON VAULT LOCKER [Setup]
 */
export function buildIronVaultLocker(seed = 5065, opts = {}) {
    const c = new FacetCollector(seed, 'Prop_65_IronVaultLocker', { lod: opts.lod });

    c.addFacet('box', { pos: [0, 0.95, 0], scale: [1.35, 1.9, 1.05], ...PROP_MAT.steelDark });
    for (const [gx, gy] of [[-0.58, 0.12], [0.58, 0.12], [-0.58, 1.78], [0.58, 1.78]]) {
        c.addFacet('triangle', { pos: [gx, gy, 0.52], scale: [0.22, 0.22, 0.35], lodMin: 'HERO', ...PROP_MAT.iron });
    }

    const lockerGrp = c.compileToGroup('Prop_65_IronVaultLocker');

    const doorC = new FacetCollector(seed + 65, 'VaultDoor_Leaf', { lod: opts.lod });
    doorC.addFacet('pentagon', { pos: [0.55, 0.95, 0], scale: [1.05, 1.55, 0.65], ...PROP_MAT.iron });
    for (const hy of [0.42, 1.48]) {
        doorC.addFacet('hexagon', { pos: [0.02, hy, 0.06], scale: [0.18, 0.18, 0.45], lodMin: 'TACTICAL', ...PROP_MAT.goldTrim });
    }
    doorC.addFacet('octagon', { pos: [0.68, 0.95, 0.10], scale: [0.42, 0.42, 0.35], lodMin: 'TACTICAL', ...PROP_MAT.goldTrim });
    for (let b = 0; b < 4; b++) {
        doorC.addFacet('box', {
            pos: [0.68 + (b % 2 === 0 ? -0.32 : 0.32), 0.95 + (b < 2 ? -0.22 : 0.22), 0.06],
            scale: [0.24, 0.07, 0.07],
            lodMin: 'HERO',
            ...PROP_MAT.steelBright
        });
    }
    const doorGrp = doorC.compileToGroup('VaultDoor_Leaf');
    doorGrp.position.set(-0.55, 0, 0.54);
    doorGrp.userData.kinematic = { type: 'rock', axis: 'y', speed: 0.45, amplitude: 0.3 };
    lockerGrp.add(doorGrp);

    lockerGrp.userData.stats.facetCount += doorGrp.userData.stats.facetCount;
    lockerGrp.userData.stats.meshCount += doorGrp.userData.stats.meshCount;
    lockerGrp.userData.stats.triangleCount += doorGrp.userData.stats.triangleCount;
    lockerGrp.userData.sockets = {
        base: { position: lockerGrp.position.clone() },
        door_hinge: { position: doorGrp.position.clone() }
    };
    return lockerGrp;
}


/**
 * 66. FRAGILE CLAY AMPHORA [Setup]
 */
export function buildFragileClayAmphora(seed = 5066, opts = {}) {
    const c = new FacetCollector(seed, 'Destruct_66_FragileClayAmphora', { lod: opts.lod });

    c.addFacet('triangle', { pos: [0, 0.14, 0], rot: [0, 0, 180], scale: [0.16, 0.28, 0.45], ...PROP_MAT.clay });
    c.addFacet('hexagon', { pos: [0, 0.45, 0], rot: [90, 0, 0], scale: [0.58, 0.58, 2.2], ...PROP_MAT.clay });
    for (let t = 0; t < 12; t++) {
        const deg = t * 30;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 0.26, 0.46 + (t % 2 === 0 ? -0.06 : 0.08), Math.cos(rad) * 0.26],
            rot: [t % 2 === 0 ? -18 : 18, deg, t % 2 === 0 ? 0 : 180],
            scale: [0.22, 0.34, 0.18],
            lodMin: t % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...PROP_MAT.clay
        });
    }
    c.addFacet('trapezoid', { pos: [0, 0.78, 0], scale: [0.22, 0.26, 0.95], ...PROP_MAT.clay });
    c.addFacet('octagon', { pos: [0, 0.92, 0], rot: [90, 0, 0], scale: [0.32, 0.32, 0.35], lodMin: 'HERO', ...PROP_MAT.clay });
    for (const sx of [-0.24, 0.24]) {
        c.addFacet('trapezoid', { pos: [sx, 0.68, 0], rot: [0, 0, sx < 0 ? 18 : -18], scale: [0.14, 0.36, 0.25], lodMin: 'TACTICAL', ...PROP_MAT.clay });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Destruct_66_FragileClayAmphora');
}

/**
 * 67. STACKED WINE BARRELS [Setup]
 */
export function buildStackedWineBarrels(seed = 5067, opts = {}) {
    const c = new FacetCollector(seed, 'Destruct_67_StackedWineBarrels', { lod: opts.lod });

    const barrelOffsets = [[-0.44, 0.40], [0.44, 0.40], [0, 1.05]];
    for (let b = 0; b < barrelOffsets.length; b++) {
        const [bx, by] = barrelOffsets[b];
        c.addFacet('octagon', { pos: [bx, by, 0], scale: [0.76, 0.76, 4.8], ...PROP_MAT.woodDark });
        for (let s = 0; s < 8; s++) {
            const deg = s * 45;
            const rad = (deg * Math.PI) / 180;
            c.addFacet('trapezoid', {
                pos: [bx + Math.sin(rad) * 0.38, by + Math.cos(rad) * 0.38, 0],
                rot: [90, 0, -deg],
                scale: [0.26, 0.98, 0.35],
                lodMin: s % 2 === 0 ? 'TACTICAL' : 'HERO',
                ...PROP_MAT.woodLight
            });
        }
        for (const hz of [-0.34, 0.34]) {
            c.addFacet('torus', { pos: [bx, by, hz], scale: [0.85, 0.85, 0.25], lodMin: 'TACTICAL', ...PROP_MAT.iron });
        }
    }
    for (const cx of [-0.74, -0.14, 0.14, 0.74]) {
        c.addFacet('triangle', { pos: [cx, 0.08, 0], rot: [0, 90, 0], scale: [0.55, 0.16, 0.45], lodMin: 'HERO', ...PROP_MAT.woodDark });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Destruct_67_StackedWineBarrels');
}

/**
 * 68. BRITTLE SKELETAL REMAINS [Setup]
 */
export function buildBrittleSkeletalRemains(seed = 5068, opts = {}) {
    const c = new FacetCollector(seed, 'Destruct_68_BrittleSkeletalRemains', { lod: opts.lod });

    c.addFacet('pentagon', { pos: [-0.32, 0.16, 0.35], rot: [-18, 25, 180], scale: [0.28, 0.32, 0.95], ...PROP_MAT.bone });
    for (const ex of [-0.06, 0.06]) {
        c.addFacet('triangle', { pos: [-0.32 + ex, 0.18, 0.46], rot: [-18, 25, 0], scale: [0.07, 0.07, 0.12], lodMin: 'HERO', ...PROP_MAT.obsidian });
    }
    c.addFacet('octahedron', { pos: [0.05, 0.08, -0.35], rot: [82, 0, 0], scale: [0.42, 0.28, 0.12], ...PROP_MAT.bone });
    c.addFacet('box', { pos: [0.02, 0.08, 0.05], scale: [0.08, 0.06, 0.56], ...PROP_MAT.bone });
    for (let r = 0; r < 6; r++) {
        const side = r < 3 ? -1 : 1;
        c.addFacet('trapezoid', {
            pos: [0.02 + side * 0.14, 0.10, -0.10 + (r % 3) * 0.14],
            rot: [75, side * 25, side * 40],
            scale: [0.09, 0.28, 0.22],
            lodMin: r % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...PROP_MAT.bone
        });
    }
    for (let lb = 0; lb < 4; lb++) {
        const lx = (lb % 2 === 0 ? -0.32 : 0.36);
        const lz = (lb < 2 ? -0.58 : 0.18);
        c.addFacet('box', { pos: [lx, 0.06, lz], rot: [0, lb * 38, 0], scale: [0.06, 0.06, 0.55], lodMin: 'TACTICAL', ...PROP_MAT.bone });
        for (const end of [-0.28, 0.28]) {
            c.addFacet('triangle', { pos: [lx, 0.06, lz + end], rot: [90, 0, lb * 38], scale: [0.10, 0.10, 0.12], lodMin: 'HERO', ...PROP_MAT.bone });
        }
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Destruct_68_BrittleSkeletalRemains');
}


/**
 * 69. ROTTEN CARGO CRATE [Setup]
 */
export function buildRottenCargoCrate(seed = 5069, opts = {}) {
    const c = new FacetCollector(seed, 'Destruct_69_RottenCargoCrate', { lod: opts.lod });

    c.addFacet('box', { pos: [0, 0.45, 0], scale: [0.84, 0.84, 0.84], ...PROP_MAT.woodLight });
    for (const sy of [-0.42, 0.42]) {
        c.addFacet('box', { pos: [0, 0.45 + sy, 0], scale: [0.92, 0.08, 0.92], lodMin: 'TACTICAL', ...PROP_MAT.woodDark });
    }
    for (const sx of [-0.42, 0.42]) {
        for (const sz of [-0.42, 0.42]) {
            c.addFacet('box', { pos: [sx, 0.45, sz], scale: [0.08, 0.92, 0.08], lodMin: 'TACTICAL', ...PROP_MAT.woodDark });
        }
    }
    for (let d = 0; d < 4; d++) {
        const deg = d * 90;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 0.44, 0.45, Math.cos(rad) * 0.44],
            rot: [0, deg, 45],
            scale: [0.10, 1.05, 0.25],
            lodMin: 'HERO',
            ...PROP_MAT.woodDark
        });
    }
    for (let sp = 0; sp < 3; sp++) {
        c.addFacet('triangle', {
            pos: [0.38, 0.72 - sp * 0.14, 0.44],
            rot: [18, 25, sp * 35],
            scale: [0.14, 0.28, 0.12],
            lodMin: 'HERO',
            ...PROP_MAT.woodLight
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Destruct_69_RottenCargoCrate');
}

/**
 * 70. DRY TIMBER BARRICADE [Setup]
 */
export function buildDryTimberBarricade(seed = 5070, opts = {}) {
    const c = new FacetCollector(seed, 'Destruct_70_DryTimberBarricade', { lod: opts.lod });

    c.addFacet('hexagon', { pos: [0, 0.56, 0], rot: [0, 90, 0], scale: [0.34, 0.34, 14.0], ...PROP_MAT.woodDark });
    for (const bx of [-1.05, 1.05]) {
        c.addFacet('hexagon', { pos: [bx, 0.56, 0], rot: [0, 90, 0], scale: [0.40, 0.40, 0.75], lodMin: 'HERO', ...PROP_MAT.iron });
    }
    for (let p = 0; p < 8; p++) {
        const px = -0.95 + (p % 4) * 0.62;
        const tilt = p < 4 ? 38 : -38;
        c.addFacet('octahedron', {
            pos: [px, 0.65, 0],
            rot: [tilt, 0, 0],
            scale: [0.12, 1.45, 0.12],
            lodMin: p % 2 === 0 ? 'LOW' : 'TACTICAL',
            ...PROP_MAT.woodLight
        });
        c.addFacet('triangle', {
            pos: [px, 1.15, p < 4 ? 0.36 : -0.36],
            rot: [tilt, 0, 0],
            scale: [0.12, 0.32, 0.16],
            lodMin: 'HERO',
            ...PROP_MAT.woodDark
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Destruct_70_DryTimberBarricade');
}

/**
 * 71. IRON BRAZIER [Setup]
 */
export function buildIronBrazier(seed = 5071, opts = {}) {
    const c = new FacetCollector(seed, 'Light_71_IronBrazier', { lod: opts.lod });

    for (let l = 0; l < 3; l++) {
        const deg = l * 120;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 0.32, 0.48, Math.cos(rad) * 0.32],
            rot: [-18, deg, 0],
            scale: [0.16, 1.05, 0.55],
            ...PROP_MAT.iron
        });
    }
    c.addFacet('hexagon', { pos: [0, 0.48, 0], rot: [90, 0, 0], scale: [0.58, 0.58, 0.35], lodMin: 'TACTICAL', ...PROP_MAT.steelDark });
    c.addFacet('octagon', { pos: [0, 0.92, 0], rot: [90, 0, 0], scale: [0.95, 0.95, 1.2], ...PROP_MAT.iron });
    for (let f = 0; f < 8; f++) {
        const deg = f * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 0.46, 1.05, Math.cos(rad) * 0.46],
            rot: [28, deg, 0],
            scale: [0.34, 0.32, 0.35],
            lodMin: 'TACTICAL',
            ...PROP_MAT.steelDark
        });
    }
    for (let fl = 0; fl < 9; fl++) {
        const deg = fl * 40;
        const rad = (deg * Math.PI) / 180;
        const rr = fl === 0 ? 0 : 0.22;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * rr, 1.28 + (fl % 3) * 0.10, Math.cos(rad) * rr],
            rot: [0, deg, 0],
            scale: [0.18, 0.46 + (fl % 2) * 0.14, 0.18],
            lodMin: fl < 3 ? 'TACTICAL' : 'HERO',
            ...PROP_MAT.flame
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('flame_light', [0, 1.35, 0]);
    return c.compileToGroup('Light_71_IronBrazier');
}


/**
 * 72. HANGING CAGE TORCH SCONCE [Setup]
 */
export function buildHangingCageTorchSconce(seed = 5072, opts = {}) {
    const c = new FacetCollector(seed, 'Light_72_HangingCageTorchSconce', { lod: opts.lod });

    c.addFacet('octahedron', { pos: [0, 1.45, -0.35], scale: [0.34, 0.44, 0.12], ...PROP_MAT.iron });
    c.addFacet('triangle', { pos: [0, 1.45, -0.05], rot: [0, 90, -90], scale: [0.24, 0.58, 0.25], ...PROP_MAT.steelDark });
    for (let l = 0; l < 3; l++) {
        c.addFacet('triangle', { pos: [0, 1.26 - l * 0.12, 0.22], rot: [0, (l % 2) * 90, 0], scale: [0.09, 0.12, 0.12], lodMin: 'HERO', ...PROP_MAT.iron });
    }
    for (const ry of [0.58, 0.92]) {
        c.addFacet('hexagon', { pos: [0, ry, 0.22], rot: [90, 0, 0], scale: [0.46, 0.46, 0.28], ...PROP_MAT.iron });
    }
    for (let b = 0; b < 6; b++) {
        const deg = b * 60;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('box', {
            pos: [Math.sin(rad) * 0.20, 0.75, 0.22 + Math.cos(rad) * 0.20],
            scale: [0.04, 0.36, 0.04],
            lodMin: b % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...PROP_MAT.steelDark
        });
    }
    c.addFacet('triangle', { pos: [0, 1.06, 0.22], scale: [0.52, 0.32, 0.52], ...PROP_MAT.steelDark });
    c.addFacet('octahedron', { pos: [0, 0.75, 0.22], scale: [0.18, 0.28, 0.18], lodMin: 'TACTICAL', ...PROP_MAT.flame });

    c.addSocket('wall_mount', [0, 1.45, -0.4]);
    c.addSocket('flame_light', [0, 0.75, 0.22]);
    return c.compileToGroup('Light_72_HangingCageTorchSconce');
}

/**
 * 73. RUNIC WAYPOINT OBELISK [Ideal]
 */
export function buildRunicWaypointObelisk(seed = 5073, opts = {}) {
    const c = new FacetCollector(seed, 'Light_73_RunicWaypointObelisk', {
        lod: opts.lod,
        enableOutlines: opts.enableOutlines ?? true
    });

    c.addFacet('octagon', { pos: [0, -0.1, 0], rot: [90, 0, 0], scale: [2.4, 2.4, 2.6], ...PROP_MAT.stoneBase });
    c.addFacet('octagon', { pos: [0, 0.52, 0], rot: [90, 0, 0], scale: [1.7, 1.7, 1.8], ...PROP_MAT.stoneBrick });
    for (let r = 0; r < 8; r++) {
        const deg = r * 45;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 0.88, 0.52, Math.cos(rad) * 0.88],
            rot: [0, deg, 180],
            scale: [0.16, 0.22, 0.16],
            lodMin: 'HERO',
            ...PROP_MAT.crystal
        });
    }
    c.addFacet('trapezoid', { pos: [0, 2.25, 0], scale: [1.15, 3.1, 4.8], ...PROP_MAT.basalt });
    c.addFacet('pyramid', { pos: [0, 4.25, 0], rot: [0, 45, 0], scale: [0.95, 0.92, 0.95], ...PROP_MAT.stoneBrick });
    c.addFacet('octahedron', { pos: [0, 2.35, 0.34], scale: [0.44, 0.72, 0.12], lodMin: 'TACTICAL', ...PROP_MAT.obsidian });

    const obeliskGrp = c.compileToGroup('Light_73_RunicWaypointObelisk');

    const crysC = new FacetCollector(seed + 73, 'Obelisk_FloatingCrystal', { lod: opts.lod });
    crysC.addFacet('octahedron', { pos: [0, 0, 0], scale: [0.28, 0.52, 0.28], allowCrystalRidge: true, normalIntensity: 0.22, ...PROP_MAT.crystal });
    const crysGrp = crysC.compileToGroup('Obelisk_FloatingCrystal');
    crysGrp.position.set(0, 2.35, 0.44);
    crysGrp.userData.kinematic = { type: 'rotate', axis: 'y', speed: 1.4 };
    obeliskGrp.add(crysGrp);

    obeliskGrp.userData.stats.facetCount += crysGrp.userData.stats.facetCount;
    obeliskGrp.userData.stats.meshCount += crysGrp.userData.stats.meshCount;
    obeliskGrp.userData.stats.triangleCount += crysGrp.userData.stats.triangleCount;
    obeliskGrp.userData.sockets = {
        base: { position: obeliskGrp.position.clone() },
        crystal_core: { position: crysGrp.position.clone() }
    };
    return obeliskGrp;
}


/**
 * 74. DRIPPING CANDLE CLUSTER [Ideal]
 */
export function buildDrippingCandleCluster(seed = 5074, opts = {}) {
    const c = new FacetCollector(seed, 'Light_74_DrippingCandleCluster', { lod: opts.lod });

    c.addFacet('octagon', { pos: [0, 0.04, 0], rot: [90, 0, 0], scale: [0.68, 0.68, 0.35], ...PROP_MAT.goldTrim });
    const candles = [
        [0, 0, 0.52],
        [-0.16, 0.12, 0.38],
        [0.18, 0.08, 0.42],
        [-0.12, -0.15, 0.32],
        [0.14, -0.14, 0.28]
    ];
    for (let i = 0; i < candles.length; i++) {
        const [cx, cz, ch] = candles[i];
        c.addFacet('hexagon', { pos: [cx, 0.08 + ch * 0.5, cz], rot: [90, 0, 0], scale: [0.14, 0.14, ch * 4.5], lodMin: i >= 3 ? 'TACTICAL' : 'LOW', ...PROP_MAT.wax });
        c.addFacet('octahedron', { pos: [cx, 0.14 + ch, cz], scale: [0.06, 0.12, 0.06], lodMin: i >= 3 ? 'TACTICAL' : 'LOW', ...PROP_MAT.flame });
        for (let d = 0; d < 2; d++) {
            c.addFacet('triangle', {
                pos: [cx + (d === 0 ? 0.06 : -0.06), 0.10 + ch * 0.65, cz],
                rot: [0, d * 180, 180],
                scale: [0.04, ch * 0.45, 0.06],
                lodMin: 'HERO',
                ...PROP_MAT.wax
            });
        }
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('flame_light', [0, 0.65, 0]);
    return c.compileToGroup('Light_74_DrippingCandleCluster');
}

/**
 * 75. WEATHERED STREET LAMP POST [Setup]
 */
export function buildWeatheredStreetLampPost(seed = 5075, opts = {}) {
    const c = new FacetCollector(seed, 'Light_75_WeatheredStreetLampPost', { lod: opts.lod });

    c.addFacet('octagon', { pos: [0, 0.25, 0], rot: [90, 0, 0], scale: [0.76, 0.76, 2.2], ...PROP_MAT.iron });
    c.addFacet('hexagon', { pos: [0, 1.85, 0], rot: [90, 0, 0], scale: [0.24, 0.24, 15.5], ...PROP_MAT.steelDark });
    for (const sx of [-0.32, 0.32]) {
        c.addFacet('triangle', { pos: [sx, 2.75, 0], rot: [0, 0, sx < 0 ? 90 : -90], scale: [0.14, 0.34, 0.22], lodMin: 'HERO', ...PROP_MAT.iron });
    }
    c.addFacet('trapezoid', { pos: [0, 3.28, 0], rot: [0, 0, 180], scale: [0.68, 0.56, 2.8], ...PROP_MAT.iron });
    for (let g = 0; g < 4; g++) {
        const deg = g * 90;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('octahedron', {
            pos: [Math.sin(rad) * 0.26, 3.28, Math.cos(rad) * 0.26],
            rot: [0, deg, 0],
            scale: [0.34, 0.44, 0.08],
            lodMin: 'TACTICAL',
            ...PROP_MAT.amberGlass
        });
    }
    c.addFacet('octagon', { pos: [0, 3.72, 0], rot: [90, 0, 0], scale: [0.78, 0.78, 1.8], ...PROP_MAT.steelDark });
    c.addFacet('triangle', { pos: [0, 4.08, 0], scale: [0.24, 0.42, 0.24], lodMin: 'HERO', ...PROP_MAT.goldTrim });

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('flame_light', [0, 3.28, 0]);
    return c.compileToGroup('Light_75_WeatheredStreetLampPost');
}