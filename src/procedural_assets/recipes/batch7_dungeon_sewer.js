import { CHARACTER_PALETTE, FacetCollector } from '../FacetFactory.js';

const P = CHARACTER_PALETTE;

const DUNG_MAT = {
    stoneBase: { color: P.STONE_BASE, metalness: 0.10, roughness: 0.86 },
    stoneBrick: { color: P.STONE_BRICK, metalness: 0.12, roughness: 0.82 },
    basalt: { color: P.BASALT, metalness: 0.18, roughness: 0.72 },
    obsidian: { color: P.OBSIDIAN, metalness: 0.22, roughness: 0.78 },
    iron: { color: P.IRON_METAL, metalness: 0.78, roughness: 0.42 },
    steelBright: { color: P.STEEL_BRIGHT, metalness: 0.80, roughness: 0.25 },
    steelDark: { color: P.STEEL_DARK, metalness: 0.68, roughness: 0.40 },
    copper: { color: P.COPPER, metalness: 0.72, roughness: 0.36 },
    brick: { color: P.BRICK, metalness: 0.06, roughness: 0.86 },
    goldTrim: { color: P.GOLD_TRIM, metalness: 0.86, roughness: 0.22 },
    woodDark: { color: P.WOOD_DARK, metalness: 0.06, roughness: 0.88 },
    woodLight: { color: P.WOOD_LIGHT, metalness: 0.05, roughness: 0.85 },
    slimeGreen: { color: P.TEAL_GLASS, metalness: 0.18, roughness: 0.16, stainedGlass: true },
    water: { color: P.WATER, metalness: 0.05, roughness: 0.22, stainedGlass: true }
};

/**
 * 21. IRON CELL DOOR FRAME [Setup]
 */
export function buildIronCellDoorFrame(seed = 5021, opts = {}) {
    const c = new FacetCollector(seed, 'Dungeon_21_IronCellDoorFrame', { lod: opts.lod });

    for (const sx of [-1.05, 1.05]) {
        c.addFacet('trapezoid', { pos: [sx, 1.45, 0], scale: [0.68, 2.9, 2.8], ...DUNG_MAT.stoneBase });
    }
    c.addFacet('pentagon', { pos: [0, 3.15, 0], scale: [2.8, 0.95, 2.9], ...DUNG_MAT.stoneBrick });
    c.addFacet('octahedron', { pos: [0, 3.18, 0.36], scale: [0.34, 0.42, 0.22], lodMin: 'TACTICAL', ...DUNG_MAT.iron });

    const frameGrp = c.compileToGroup('Dungeon_21_IronCellDoorFrame');

    const doorC = new FacetCollector(seed + 21, 'CellDoor_Leaf', { lod: opts.lod });
    doorC.addFacet('box', { pos: [0.05, 1.4, 0], scale: [0.10, 2.65, 0.10], ...DUNG_MAT.iron });
    doorC.addFacet('box', { pos: [1.43, 1.4, 0], scale: [0.10, 2.65, 0.10], ...DUNG_MAT.iron });
    doorC.addFacet('box', { pos: [0.74, 2.68, 0], scale: [1.44, 0.10, 0.10], ...DUNG_MAT.iron });
    doorC.addFacet('box', { pos: [0.74, 0.12, 0], scale: [1.44, 0.10, 0.10], ...DUNG_MAT.iron });
    for (let p = 0; p < 3; p++) {
        doorC.addFacet('hexagon', { pos: [-0.02, 0.45 + p * 0.92, 0.04], scale: [0.18, 0.18, 0.45], lodMin: 'HERO', ...DUNG_MAT.steelDark });
    }
    for (let b = 0; b < 8; b++) {
        doorC.addFacet('octahedron', {
            pos: [0.19 + b * 0.155, 1.4, 0],
            scale: [0.07, 2.5, 0.07],
            lodMin: b % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...DUNG_MAT.steelDark
        });
    }
    for (let d = 0; d < 6; d++) {
        doorC.addFacet('box', {
            pos: [0.74, 0.65 + (d % 3) * 0.72, 0],
            rot: [0, 0, d < 3 ? 34 : -34],
            scale: [0.05, 1.45, 0.05],
            lodMin: 'TACTICAL',
            ...DUNG_MAT.iron
        });
    }
    doorC.addFacet('octagon', { pos: [1.26, 1.32, 0.06], scale: [0.34, 0.42, 0.35], lodMin: 'TACTICAL', ...DUNG_MAT.goldTrim });
    doorC.addFacet('triangle', { pos: [1.26, 1.30, 0.11], scale: [0.10, 0.16, 0.10], lodMin: 'HERO', ...DUNG_MAT.obsidian });

    const doorGrp = doorC.compileToGroup('CellDoor_Leaf');
    doorGrp.position.set(-0.74, 0, 0.04);
    doorGrp.userData.kinematic = { type: 'rock', axis: 'y', speed: 0.6, amplitude: 0.45 };
    frameGrp.add(doorGrp);

    frameGrp.userData.stats.facetCount += doorGrp.userData.stats.facetCount;
    frameGrp.userData.stats.meshCount += doorGrp.userData.stats.meshCount;
    frameGrp.userData.stats.triangleCount += doorGrp.userData.stats.triangleCount;
    frameGrp.userData.sockets = {
        base: { position: frameGrp.position.clone() },
        door_hinge: { position: doorGrp.position.clone() }
    };
    return frameGrp;
}


/**
 * 22. DAMP WALL WITH SHACKLES [Setup]
 */
export function buildDampWallWithShackles(seed = 5022, opts = {}) {
    const c = new FacetCollector(seed, 'Dungeon_22_DampWallWithShackles', { lod: opts.lod });

    c.addFacet('box', { pos: [0, 1.75, -0.18], scale: [3.6, 3.5, 0.35], ...DUNG_MAT.stoneBase });

    for (let i = 0; i < 14; i++) {
        const col = i % 4;
        const row = Math.floor(i / 4);
        const bx = -1.25 + col * 0.84 + (row % 2) * 0.18;
        const by = 0.48 + row * 0.84;
        c.addFacet(i % 3 === 0 ? 'trapezoid' : 'box', {
            pos: [bx, by, 0.04],
            scale: [0.76, 0.72, i % 3 === 0 ? 1.1 : 0.16],
            lodMin: 'TACTICAL',
            ...(i % 2 === 0 ? DUNG_MAT.stoneBrick : DUNG_MAT.basalt)
        });
    }
    for (let f = 0; f < 4; f++) {
        c.addFacet('triangle', {
            pos: [-0.95 + f * 0.64, 1.15 + (f % 2) * 1.1, 0.11],
            rot: [0, 0, f * 35],
            scale: [0.16, 0.65, 0.18],
            lodMin: 'HERO',
            ...DUNG_MAT.obsidian
        });
    }

    for (const sx of [-0.78, 0.78]) {
        c.addFacet('hexagon', { pos: [sx, 2.05, 0.18], scale: [0.46, 0.46, 0.42], lodMin: 'TACTICAL', ...DUNG_MAT.iron });
        for (let st = 0; st < 4; st++) {
            const a = (st * Math.PI) / 2 + Math.PI / 4;
            c.addFacet('octahedron', {
                pos: [sx + Math.cos(a) * 0.15, 2.05 + Math.sin(a) * 0.15, 0.24],
                scale: [0.06, 0.06, 0.06],
                lodMin: 'HERO',
                ...DUNG_MAT.steelBright
            });
        }
        c.addFacet('octagon', { pos: [sx, 1.98, 0.28], rot: [30, 0, 0], scale: [0.22, 0.22, 0.25], lodMin: 'TACTICAL', ...DUNG_MAT.steelDark });
        for (let l = 0; l < 6; l++) {
            c.addFacet('triangle', {
                pos: [sx, 1.76 - l * 0.13, 0.30 + (l % 2) * 0.02],
                rot: [0, l % 2 === 0 ? 0 : 90, 0],
                scale: [0.10, 0.14, 0.18],
                lodMin: 'HERO',
                ...DUNG_MAT.iron
            });
        }
        c.addFacet('pentagon', { pos: [sx, 0.92, 0.32], rot: [90, 0, 0], scale: [0.24, 0.24, 0.65], lodMin: 'TACTICAL', ...DUNG_MAT.steelDark });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Dungeon_22_DampWallWithShackles');
}

/**
 * 23. SUBTERRANEAN GUARD ALCOVE [Ideal]
 */
export function buildSubterraneanGuardAlcove(seed = 5023, opts = {}) {
    const c = new FacetCollector(seed, 'Dungeon_23_SubterraneanGuardAlcove', { lod: opts.lod });

    // Section A: Stone Booth (3 trapezoidal walls U-niche + cantilevered pentagon stone hood)
    c.addFacet('trapezoid', { pos: [0, 1.65, -0.95], scale: [3.2, 3.3, 2.2], ...DUNG_MAT.stoneBase });
    c.addFacet('trapezoid', { pos: [-1.45, 1.65, 0], rot: [0, 90, 0], scale: [2.1, 3.3, 2.2], ...DUNG_MAT.stoneBrick });
    c.addFacet('trapezoid', { pos: [1.45, 1.65, 0], rot: [0, -90, 0], scale: [2.1, 3.3, 2.2], ...DUNG_MAT.stoneBrick });
    c.addFacet('pentagon', { pos: [0, 3.45, 0.05], rot: [90, 0, 0], scale: [3.6, 2.5, 2.4], ...DUNG_MAT.stoneBase });

    // Section B: Integrated Weapon Rack (2 triangle iron hooks + 3 halberds with diamond/triangle axe heads)
    for (const hx of [-0.65, 0.65]) {
        c.addFacet('triangle', { pos: [hx, 1.85, -0.68], rot: [0, 90, 0], scale: [0.22, 0.24, 0.4], lodMin: 'HERO', ...DUNG_MAT.iron });
    }
    c.addFacet('box', { pos: [0, 1.85, -0.64], scale: [1.85, 0.10, 0.10], lodMin: 'TACTICAL', ...DUNG_MAT.woodDark });
    for (let h = 0; h < 3; h++) {
        const hx = -0.55 + h * 0.55;
        c.addFacet('box', { pos: [hx, 1.35, -0.52], scale: [0.07, 2.5, 0.07], lodMin: 'TACTICAL', ...TOWN_WOOD(h) });
        c.addFacet('octahedron', { pos: [hx, 2.75, -0.52], scale: [0.14, 0.34, 0.08], lodMin: 'TACTICAL', ...DUNG_MAT.steelBright });
        c.addFacet('triangle', { pos: [hx + 0.14, 2.42, -0.52], rot: [0, 0, 90], scale: [0.28, 0.26, 0.18], lodMin: 'HERO', ...DUNG_MAT.steelBright });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('weapon_rack', [0, 1.35, -0.52]);
    return c.compileToGroup('Dungeon_23_SubterraneanGuardAlcove');
}
function TOWN_WOOD(i) { return i % 2 === 0 ? DUNG_MAT.woodDark : DUNG_MAT.woodLight; }


/**
 * 24. DRAINAGE GRATE FLOOR TILE [Setup]
 */
export function buildDrainageGrateFloorTile(seed = 5024, opts = {}) {
    const c = new FacetCollector(seed, 'Dungeon_24_DrainageGrateFloorTile', { lod: opts.lod });

    c.addFacet('box', { pos: [0, 0.08, 0], scale: [2.4, 0.16, 2.4], ...DUNG_MAT.stoneBase });
    for (let i = 0; i < 4; i++) {
        const deg = i * 90;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('trapezoid', {
            pos: [Math.sin(rad) * 0.92, 0.20, Math.cos(rad) * 0.92],
            rot: [-65, deg, 0],
            scale: [2.2, 0.52, 0.55],
            lodMin: 'TACTICAL',
            ...DUNG_MAT.stoneBrick
        });
    }
    c.addFacet('octagon', { pos: [0, 0.18, 0], rot: [90, 0, 0], scale: [1.35, 1.35, 0.45], ...DUNG_MAT.obsidian });

    c.addFacet('hexagon', { pos: [0, 0.23, 0], rot: [90, 0, 0], scale: [0.42, 0.42, 0.45], lodMin: 'TACTICAL', ...DUNG_MAT.iron });
    for (let sp = 0; sp < 6; sp++) {
        const deg = sp * 60;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.sin(rad) * 0.42, 0.23, Math.cos(rad) * 0.42],
            rot: [90, 0, -deg],
            scale: [0.16, 0.58, 0.25],
            lodMin: 'TACTICAL',
            ...DUNG_MAT.steelDark
        });
    }
    for (let v = 0; v < 12; v++) {
        const deg = v * 30;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('octahedron', {
            pos: [Math.sin(rad) * 0.52, 0.22, Math.cos(rad) * 0.52],
            rot: [90, 0, -deg],
            scale: [0.14, 0.22, 0.06],
            lodMin: 'HERO',
            ...DUNG_MAT.slimeGreen
        });
    }

    c.addSocket('base', [0, 0, 0]);
    return c.compileToGroup('Dungeon_24_DrainageGrateFloorTile');
}

/**
 * 25. RAISED INTERROGATION PLATFORM [Ideal]
 */
export function buildRaisedInterrogationPlatform(seed = 5025, opts = {}) {
    const c = new FacetCollector(seed, 'Dungeon_25_RaisedInterrogationPlatform', { lod: opts.lod });

    c.addFacet('octagon', { pos: [0, 0.22, 0], rot: [90, 0, 0], scale: [4.8, 4.8, 2.2], ...DUNG_MAT.stoneBase });
    c.addFacet('octagon', { pos: [0, 0.62, 0], rot: [90, 0, 0], scale: [4.0, 4.0, 2.2], ...DUNG_MAT.stoneBrick });
    for (let st = 0; st < 3; st++) {
        c.addFacet('trapezoid', {
            pos: [0, 0.14 + st * 0.22, 2.45 - st * 0.34],
            scale: [1.65 - st * 0.12, 0.22, 1.8],
            lodMin: st === 1 ? 'HERO' : 'TACTICAL',
            ...DUNG_MAT.stoneBrick
        });
    }

    const postPos = [[-1.45, -1.45], [1.45, -1.45], [1.45, 1.45], [-1.45, 1.45]];
    for (const [px, pz] of postPos) {
        c.addFacet('octahedron', { pos: [px, 1.35, pz], scale: [0.24, 1.15, 0.24], ...DUNG_MAT.iron });
        c.addFacet('pyramid', { pos: [px, 2.02, pz], rot: [0, 45, 0], scale: [0.28, 0.34, 0.28], lodMin: 'TACTICAL', ...DUNG_MAT.goldTrim });
    }

    const pairs = [
        [postPos[0], postPos[1]],
        [postPos[1], postPos[2]],
        [postPos[3], postPos[0]]
    ];
    for (const [a, b] of pairs) {
        for (let l = 0; l < 8; l++) {
            const t = (l + 0.5) / 8;
            const lx = a[0] + (b[0] - a[0]) * t;
            const lz = a[1] + (b[1] - a[1]) * t;
            const sag = 4 * 0.24 * t * (1 - t);
            c.addFacet('triangle', {
                pos: [lx, 1.72 - sag, lz],
                rot: [0, (l % 2) * 90, 0],
                scale: [0.16, 0.16, 0.25],
                lodMin: 'HERO',
                ...DUNG_MAT.steelDark
            });
        }
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('dais_center', [0, 0.85, 0]);
    return c.compileToGroup('Dungeon_25_RaisedInterrogationPlatform');
}


/**
 * 26. VAULTED BRICK DRAIN TUNNEL [Setup]
 */
export function buildVaultedBrickDrainTunnel(seed = 5026, opts = {}) {
    const c = new FacetCollector(seed, 'Sewer_26_VaultedBrickDrainTunnel', { lod: opts.lod });

    for (let i = 0; i < 9; i++) {
        const t = (i + 0.5) / 9;
        const ang = Math.PI * (1 - t);
        const vx = Math.cos(ang) * 2.15;
        const vy = 1.15 + Math.sin(ang) * 2.25;
        const rotZ = (ang * 180) / Math.PI - 90;
        c.addFacet('trapezoid', { pos: [vx, vy, 0], rot: [0, 0, rotZ], scale: [0.85, 0.48, 22.0], ...DUNG_MAT.brick });
        for (let z = -1; z <= 1; z++) {
            c.addFacet('box', {
                pos: [vx * 0.96, vy - 0.04, z * 1.25],
                rot: [0, 0, rotZ],
                scale: [0.72, 0.22, 1.05],
                lodMin: 'HERO',
                ...DUNG_MAT.stoneBrick
            });
        }
    }

    for (const sx of [-1.72, 1.72]) {
        c.addFacet('box', { pos: [sx, 0.45, 0], scale: [1.05, 0.9, 4.0], ...DUNG_MAT.stoneBase });
    }
    c.addFacet('trapezoid', { pos: [0, 0.14, 0], rot: [0, 0, 180], scale: [2.4, 0.28, 22.0], ...DUNG_MAT.basalt });
    c.addFacet('box', { pos: [0, 0.26, 0], scale: [1.65, 0.08, 3.95], lodMin: 'TACTICAL', ...DUNG_MAT.slimeGreen });
    for (let fl = 0; fl < 6; fl++) {
        c.addFacet('octahedron', {
            pos: [fl % 2 === 0 ? -0.45 : 0.45, 0.28, -1.35 + fl * 0.54],
            rot: [90, 0, fl * 20],
            scale: [0.55, 0.45, 0.08],
            lodMin: 'HERO',
            ...DUNG_MAT.stoneBrick
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('tunnel_north', [0, 0, -2.0]);
    c.addSocket('tunnel_south', [0, 0, 2.0]);
    return c.compileToGroup('Sewer_26_VaultedBrickDrainTunnel');
}

/**
 * 27. RUSTED PIPE MANIFOLD [Ideal]
 */
export function buildRustedPipeManifold(seed = 5027, opts = {}) {
    const c = new FacetCollector(seed, 'Sewer_27_RustedPipeManifold', { lod: opts.lod });

    c.addFacet('hexagon', { pos: [0, 1.15, 0], scale: [1.25, 1.25, 4.2], ...DUNG_MAT.iron });
    for (let g = 0; g < 6; g++) {
        const deg = g * 60;
        const rad = (deg * Math.PI) / 180;
        c.addFacet('triangle', {
            pos: [Math.cos(rad) * 0.68, 1.15 + Math.sin(rad) * 0.68, 0],
            rot: [0, 0, deg - 90],
            scale: [0.28, 0.34, 1.2],
            lodMin: 'HERO',
            ...DUNG_MAT.copper
        });
    }

    const pipeAxes = [
        { pos: [-1.15, 1.15, 0], rot: [0, 90, 0], fPos: [-1.85, 1.15, 0] },
        { pos: [1.15, 1.15, 0], rot: [0, 90, 0], fPos: [1.85, 1.15, 0] },
        { pos: [0, 2.15, 0], rot: [90, 0, 0], fPos: [0, 2.85, 0] }
    ];
    for (const p of pipeAxes) {
        c.addFacet('octagon', { pos: p.pos, rot: p.rot, scale: [0.58, 0.58, 7.2], ...DUNG_MAT.steelDark });
        c.addFacet('octagon', { pos: p.fPos, rot: p.rot, scale: [0.85, 0.85, 0.85], lodMin: 'TACTICAL', ...DUNG_MAT.copper });
        c.addFacet('octagon', { pos: [p.pos[0] * 0.65, p.pos[1], p.pos[2]], rot: p.rot, scale: [0.78, 0.78, 0.75], lodMin: 'HERO', ...DUNG_MAT.iron });
    }

    for (const vx of [-0.95, 0.95]) {
        c.addFacet('octagon', { pos: [vx, 1.15, 0.44], scale: [0.22, 0.22, 0.55], lodMin: 'TACTICAL', ...DUNG_MAT.goldTrim });
        for (let r = 0; r < 6; r++) {
            const deg = r * 60;
            const rad = (deg * Math.PI) / 180;
            c.addFacet('triangle', {
                pos: [vx - Math.sin(rad) * 0.22, 1.15 + Math.cos(rad) * 0.22, 0.46],
                rot: [0, 0, deg],
                scale: [0.12, 0.26, 0.25],
                lodMin: r % 2 === 0 ? 'TACTICAL' : 'HERO',
                ...DUNG_MAT.copper
            });
        }
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('pipe_L', [-2.0, 1.15, 0]);
    c.addSocket('pipe_R', [2.0, 1.15, 0]);
    return c.compileToGroup('Sewer_27_RustedPipeManifold');
}


/**
 * 28. AQUEDUCT PILLAR ARCH [Ideal]
 */
export function buildAqueductPillarArch(seed = 5028, opts = {}) {
    const c = new FacetCollector(seed, 'Sewer_28_AqueductPillarArch', { lod: opts.lod });

    for (let t = 0; t < 4; t++) {
        c.addFacet('trapezoid', {
            pos: [0, 0.55 + t * 0.95, 0],
            scale: [1.65 - t * 0.14, 0.96, 8.0 - t * 0.6],
            ...DUNG_MAT.stoneBase
        });
    }
    for (const sz of [-1, 1]) {
        c.addFacet('triangle', {
            pos: [0, 0.85, sz * 1.15],
            rot: [sz * 24, 0, 0],
            scale: [0.85, 1.65, 1.2],
            lodMin: 'TACTICAL',
            ...DUNG_MAT.stoneBrick
        });
    }

    for (const side of [-1, 1]) {
        for (let s = 0; s < 4; s++) {
            const ang = ((s + 0.5) / 4) * (Math.PI * 0.46);
            c.addFacet('trapezoid', {
                pos: [side * (0.45 + Math.cos(ang) * 1.25), 3.65 + Math.sin(ang) * 1.1, 0],
                rot: [0, 0, side * ((ang * 180) / Math.PI - 90)],
                scale: [0.64, 0.68, 3.8],
                ...(s === 3 ? DUNG_MAT.stoneBrick : DUNG_MAT.stoneBase)
            });
        }
    }
    c.addFacet('octahedron', { pos: [0, 4.92, 0.35], scale: [0.36, 0.52, 0.25], lodMin: 'TACTICAL', ...DUNG_MAT.goldTrim });

    c.addFacet('box', { pos: [0, 5.45, 0], scale: [4.6, 0.72, 1.35], ...DUNG_MAT.stoneBrick });
    c.addFacet('box', { pos: [0, 5.82, 0], scale: [4.5, 0.10, 0.95], lodMin: 'TACTICAL', ...DUNG_MAT.water });
    for (let d = 0; d < 8; d++) {
        c.addFacet('octahedron', {
            pos: [-1.75 + (d % 4) * 1.16, 5.45, d < 4 ? 0.68 : -0.68],
            scale: [0.32, 0.32, 0.10],
            lodMin: 'HERO',
            ...DUNG_MAT.basalt
        });
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('channel_L', [-2.3, 5.45, 0]);
    c.addSocket('channel_R', [2.3, 5.45, 0]);
    return c.compileToGroup('Sewer_28_AqueductPillarArch');
}

/**
 * 29. SLUICE GATE CONTROL FRAME [Setup]
 */
export function buildSluiceGateControlFrame(seed = 5029, opts = {}) {
    const c = new FacetCollector(seed, 'Sewer_29_SluiceGateControlFrame', { lod: opts.lod });

    // Section A: Stone Gantry (2 slotted trapezoid piers + crossbeam + 3 triangle braces)
    for (const sx of [-1.25, 1.25]) {
        c.addFacet('trapezoid', { pos: [sx, 1.75, 0], scale: [0.78, 3.5, 3.2], ...DUNG_MAT.stoneBase });
    }
    c.addFacet('box', { pos: [0, 3.35, 0], scale: [3.1, 0.42, 0.62], ...DUNG_MAT.stoneBrick });
    for (const bx of [-0.75, 0, 0.75]) {
        c.addFacet('triangle', { pos: [bx, 3.05, 0.18], rot: [0, 0, 180], scale: [0.34, 0.38, 0.45], lodMin: 'TACTICAL', ...DUNG_MAT.iron });
    }

    const gantryGrp = c.compileToGroup('Sewer_29_SluiceGateControlFrame');

    // Section B & C: Sliding Iron Sluice Plate (9 raised diamond bosses + 2 diagonal cross-bars) + Rack Bar + Cogwheel
    const gateC = new FacetCollector(seed + 29, 'SluiceGate_Leaf', { lod: opts.lod });
    gateC.addFacet('box', { pos: [0, 0, 0], scale: [1.85, 1.85, 0.14], ...DUNG_MAT.iron });
    for (let i = 0; i < 9; i++) {
        gateC.addFacet('octahedron', {
            pos: [-0.55 + (i % 3) * 0.55, -0.55 + Math.floor(i / 3) * 0.55, 0.08],
            scale: [0.24, 0.24, 0.10],
            lodMin: i % 2 === 0 ? 'TACTICAL' : 'HERO',
            ...DUNG_MAT.steelBright
        });
    }
    gateC.addFacet('trapezoid', { pos: [0, 0, 0.08], rot: [0, 0, 42], scale: [0.22, 2.25, 0.35], lodMin: 'TACTICAL', ...DUNG_MAT.steelDark });
    gateC.addFacet('trapezoid', { pos: [0, 0, 0.08], rot: [0, 0, -42], scale: [0.22, 2.25, 0.35], lodMin: 'TACTICAL', ...DUNG_MAT.steelDark });
    // Rack bar with triangle teeth + central octagon cogwheel
    gateC.addFacet('box', { pos: [0, 1.45, 0], scale: [0.16, 1.45, 0.12], ...DUNG_MAT.steelDark });
    for (let rt = 0; rt < 6; rt++) {
        gateC.addFacet('triangle', {
            pos: [0.12, 0.92 + rt * 0.22, 0],
            rot: [0, 0, -90],
            scale: [0.14, 0.14, 0.25],
            lodMin: 'HERO',
            ...DUNG_MAT.goldTrim
        });
    }

    const gateGrp = gateC.compileToGroup('SluiceGate_Leaf');
    gateGrp.position.set(0, 1.05, 0);
    gateGrp.userData.kinematic = { type: 'reciprocate', axis: 'y', speed: 1.2, amplitude: 0.45 };
    gantryGrp.add(gateGrp);

    gantryGrp.userData.stats.facetCount += gateGrp.userData.stats.facetCount;
    gantryGrp.userData.stats.meshCount += gateGrp.userData.stats.meshCount;
    gantryGrp.userData.stats.triangleCount += gateGrp.userData.stats.triangleCount;
    gantryGrp.userData.sockets = {
        base: { position: gantryGrp.position.clone() },
        gate_leaf: { position: gateGrp.position.clone() }
    };
    return gantryGrp;
}


/**
 * 30. SLIME INSPECTION WALKWAY [Ideal]
 */
export function buildSlimeInspectionWalkway(seed = 5030, opts = {}) {
    const c = new FacetCollector(seed, 'Sewer_30_SlimeInspectionWalkway', { lod: opts.lod });

    // Section A: Timber Decking (10 beveled wooden planks + 6 chipped triangle corners, 2 missing gaps)
    for (let p = 0; p < 12; p++) {
        if (p === 3 || p === 8) continue; // 2 missing boards
        const pz = -1.95 + p * 0.35;
        c.addFacet('box', { pos: [0, 0.92, pz], scale: [1.35, 0.08, 0.28], ...DUNG_MAT.woodLight });
        if (p < 6) {
            c.addFacet('triangle', {
                pos: [p % 2 === 0 ? -0.58 : 0.58, 0.95, pz],
                rot: [90, 0, p * 45],
                scale: [0.18, 0.18, 0.12],
                lodMin: 'HERO',
                ...DUNG_MAT.slimeGreen
            });
        }
    }

    // Section B: Truss Supports (2 longitudinal stringers + 4 X-shaped triangle timber trusses)
    for (const sx of [-0.62, 0.62]) {
        c.addFacet('box', { pos: [sx, 0.80, 0], scale: [0.14, 0.16, 4.2], ...DUNG_MAT.woodDark });
    }
    for (let t = 0; t < 4; t++) {
        const tz = -1.35 + t * 0.9;
        c.addFacet('triangle', { pos: [-0.45, 0.42, tz], rot: [0, 90, 35], scale: [0.22, 0.95, 0.45], lodMin: 'TACTICAL', ...DUNG_MAT.woodDark });
        c.addFacet('triangle', { pos: [0.45, 0.42, tz], rot: [0, -90, -35], scale: [0.22, 0.95, 0.45], lodMin: 'TACTICAL', ...DUNG_MAT.woodDark });
    }

    // Section C: 4 Hexagon Iron Bolt Plates securing struts
    for (const tz of [-1.5, 1.5]) {
        for (const sx of [-0.68, 0.68]) {
            c.addFacet('hexagon', { pos: [sx, 0.78, tz], rot: [0, 90, 0], scale: [0.26, 0.26, 0.35], lodMin: 'HERO', ...DUNG_MAT.iron });
        }
    }

    c.addSocket('base', [0, 0, 0]);
    c.addSocket('walk_north', [0, 0.92, -2.0]);
    c.addSocket('walk_south', [0, 0.92, 2.0]);
    return c.compileToGroup('Sewer_30_SlimeInspectionWalkway');
}