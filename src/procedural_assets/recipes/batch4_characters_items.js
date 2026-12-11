import { CHARACTER_PALETTE, FacetCollector } from '../FacetFactory.js';
import { ArticulatedCharacterBuilder, FacetAssembler } from '../CharacterAssembler.js';

const P = CHARACTER_PALETTE;

const MAT = {
    brightSteel: { color: P.STEEL_BRIGHT, metalness: 0.80, roughness: 0.22 },
    midSteel: { color: P.STEEL_MID, metalness: 0.76, roughness: 0.28 },
    darkChain: { color: P.STEEL_DARK, metalness: 0.65, roughness: 0.42 },
    obsidian: { color: P.OBSIDIAN, metalness: 0.20, roughness: 0.80 },
    goldTrim: { color: P.GOLD_TRIM, metalness: 0.86, roughness: 0.20 },
    warmAmber: { color: P.AMBER_GLASS, metalness: 0.55, roughness: 0.25, stainedGlass: true },
    sapphire: { color: P.SAPPHIRE_GLASS, metalness: 0.25, roughness: 0.16, stainedGlass: true },
    skyGlass: { color: P.SKY_GLASS, metalness: 0.30, roughness: 0.15, stainedGlass: true },
    crimson: { color: P.CRIMSON_GLASS, metalness: 0.22, roughness: 0.20, stainedGlass: true },
    deepRuby: { color: P.RUBY_GLASS, metalness: 0.25, roughness: 0.24, stainedGlass: true },
    tealGlass: { color: P.TEAL_GLASS, metalness: 0.25, roughness: 0.18, stainedGlass: true },
    leather: { color: P.LEATHER_DARK, metalness: 0.15, roughness: 0.65 },
    ironbark: { color: P.IRONBARK, metalness: 0.10, roughness: 0.78 },
    siphonResin: { color: P.SIPHON_RESIN, metalness: 0.20, roughness: 0.16, stainedGlass: true },
    slagFluid: { color: P.SLAG_FLUID, metalness: 0.22, roughness: 0.14, stainedGlass: true },
    paleCap: { color: P.PALE_CAP, metalness: 0.12, roughness: 0.48 },
    basalt: { color: P.BASALT, metalness: 0.18, roughness: 0.72 }
};

function resolveKnightMaterials(overrides = {}) {
    const pick = (token, fallback) => {
        if (!token) return fallback;
        if (typeof token === 'string' && token in P) {
            return { ...fallback, color: P[token] };
        }
        return { ...fallback, color: token };
    };
    const m = { ...MAT };
    if (overrides.primaryMetal) {
        m.brightSteel = pick(overrides.primaryMetal, MAT.brightSteel);
        m.midSteel = pick(overrides.primaryMetal, MAT.midSteel);
    }
    if (overrides.trimMetal) {
        m.goldTrim = pick(overrides.trimMetal, MAT.goldTrim);
    }
    if (overrides.accentGlass) {
        m.sapphire = pick(overrides.accentGlass, MAT.sapphire);
        m.skyGlass = pick(overrides.accentGlass, MAT.skyGlass);
    }
    if (overrides.cloakPrimary) {
        m.deepRuby = pick(overrides.cloakPrimary, MAT.deepRuby);
    }
    if (overrides.cloakSecondary) {
        m.crimson = pick(overrides.cloakSecondary, MAT.crimson);
        m.warmAmber = pick(overrides.cloakSecondary, MAT.warmAmber);
    }
    return m;
}

/**
 * Section G: HEATER SHIELD (Standalone or Socket-Equipped)
 * 1 primary inverted pentagon frame + concentric inner pentagon + 4 corner rhombuses
 * + 1 central hexagon boss + 12 radiating triangles forming a 6-pointed geometric star.
 */
export function buildHeaterShield(seed = 4101, opts = {}) {
    const M = resolveKnightMaterials(opts.materialOverrides);
    const c = new FacetCollector(seed, 'Item_HeaterShield');

    // Outer inverted pentagon frame + inner concentric field
    c.addFacet('pentagon', { pos: [0, 0, 0], rot: [0, 0, 180], scale: [1.34, 1.72, 0.65], ...M.goldTrim });
    c.addFacet('pentagon', { pos: [0, 0.01, 0.04], rot: [0, 0, 180], scale: [1.14, 1.48, 0.65], ...M.midSteel });

    // 4 decorative corner rhombuses
    for (const [cx, cy] of [[-0.40, 0.62], [0.40, 0.62], [-0.42, -0.02], [0.42, -0.02]]) {
        c.addFacet('octahedron', { pos: [cx, cy, 0.10], scale: [0.16, 0.20, 0.12], ...M.sapphire });
    }

    // Central hexagon boss + 12 radiating triangles forming 6-pointed geometric star
    c.addFacet('hexagon', { pos: [0, 0.08, 0.11], scale: [0.42, 0.42, 0.70], ...M.goldTrim });
    for (let r = 0; r < 12; r++) {
        const deg = r * 30;
        const rad = (deg * Math.PI) / 180;
        const isPrimary = r % 2 === 0;
        const dist = isPrimary ? 0.36 : 0.28;
        const rayLen = isPrimary ? 0.34 : 0.22;
        const style = isPrimary ? (r % 4 === 0 ? M.goldTrim : M.brightSteel) : (r % 4 === 1 ? M.sapphire : M.crimson);

        c.addFacet('triangle', {
            pos: [-Math.sin(rad) * dist, 0.08 + Math.cos(rad) * dist, 0.10],
            rot: [0, 0, deg],
            scale: [0.16, rayLen, 0.45],
            ...style
        });
    }

    // Rear arm-straps & grip bar
    c.addFacet('box', { pos: [0, 0.18, -0.10], scale: [0.42, 0.06, 0.06], ...M.leather });
    c.addFacet('box', { pos: [0, -0.16, -0.10], scale: [0.36, 0.06, 0.06], ...M.leather });

    const grp = c.compileToGroup('Item_HeaterShield');
    grp.userData.itemCategory = 'shield';
    return grp;
}

/**
 * Section H: PALADIN BROAD SWORD (Standalone or Socket-Equipped)
 * 2 long acute isosceles blade triangles + 1 narrow diamond tip,
 * 2 opposed crossguard trapezoids + 2 diamond terminals,
 * 1 segmented grip + 1 terminal octagon pommel.
 */
export function buildPaladinSword(seed = 4102, opts = {}) {
    const M = resolveKnightMaterials(opts.materialOverrides);
    const c = new FacetCollector(seed, 'Item_PaladinSword');

    // Grip & Octagon Pommel
    c.addFacet('box', { pos: [0, 0.18, 0], scale: [0.09, 0.38, 0.09], ...M.leather });
    c.addFacet('octagon', { pos: [0, 0.44, 0], scale: [0.20, 0.20, 0.55], ...M.goldTrim });

    // Crossguard: 2 opposed trapezoids + 2 diamond terminals
    c.addFacet('trapezoid', { pos: [-0.20, -0.04, 0], rot: [0, 0, 90], scale: [0.14, 0.34, 0.55], ...M.goldTrim });
    c.addFacet('trapezoid', { pos: [0.20, -0.04, 0], rot: [0, 0, -90], scale: [0.14, 0.34, 0.55], ...M.goldTrim });
    c.addFacet('octahedron', { pos: [-0.42, -0.04, 0], scale: [0.13, 0.13, 0.11], ...M.sapphire });
    c.addFacet('octahedron', { pos: [0.42, -0.04, 0], scale: [0.13, 0.13, 0.11], ...M.sapphire });

    // Blade: 2 acute isosceles triangles meeting at ridge + narrow diamond tip
    c.addFacet('triangle', { pos: [-0.045, -0.88, 0], rot: [0, -14, 180], scale: [0.13, 1.55, 0.28], ...M.brightSteel });
    c.addFacet('triangle', { pos: [0.045, -0.88, 0], rot: [0, 14, 180], scale: [0.13, 1.55, 0.28], ...M.midSteel });
    c.addFacet('octahedron', { pos: [0, -1.72, 0], scale: [0.11, 0.26, 0.07], ...M.skyGlass });

    const grp = c.compileToGroup('Item_PaladinSword');
    grp.userData.itemCategory = 'weapon';
    return grp;
}


/**
 * 9-SECTION ARTICULATED STAINED-GLASS PALADIN KNIGHT
 * Implements the full Shape-by-Shape Construction Breakdown (Sections A–J)
 * with bone hierarchy, modular equip sockets, and merged per-bone meshes.
 */
export function buildPaladinKnight(seed = 4200, opts = {}) {
    const equipWeapons = opts.equipWeapons ?? true;
    const M = resolveKnightMaterials(opts.materialOverrides);
    const b = new ArticulatedCharacterBuilder('Character_PaladinKnight', seed);

    b.addBoneSection('pelvis', 'Section C: Torso & Cuirass (Waist)', [0, 1.76, 0], null);
    b.addBoneSection('torso', 'Section C: Torso & Cuirass', [0, 0.50, 0], 'pelvis');
    b.addBoneSection('neck', 'Section B: Neck & Gorget', [0, 0.60, 0], 'torso');
    b.addBoneSection('head', 'Section A: Head & Helmet', [0, 0.30, 0.04], 'neck', [2, -5, 0]);

    b.addBoneSection('pauldron_L', 'Section D: Shoulders & Pauldrons (L)', [-0.68, 0.32, 0.02], 'torso', [0, 8, 26]);
    b.addBoneSection('pauldron_R', 'Section D: Shoulders & Pauldrons (R)', [0.68, 0.32, 0.02], 'torso', [0, -8, -26]);

    b.addBoneSection('upperArm_L', 'Section E: Arms & Gauntlets (Upper L)', [-0.80, -0.10, 0.06], 'torso', [-12, 0, -14]);
    b.addBoneSection('foreArm_L', 'Section E: Arms & Gauntlets (Forearm L)', [0, -0.36, 0.14], 'upperArm_L', [-44, -8, 0]);
    b.addBoneSection('hand_L', 'Section E: Arms & Gauntlets (Hand L)', [0, -0.22, 0.02], 'foreArm_L', [0, 18, 0]);

    b.addBoneSection('upperArm_R', 'Section E: Arms & Gauntlets (Upper R)', [0.80, -0.10, 0.06], 'torso', [-12, 0, 14]);
    b.addBoneSection('foreArm_R', 'Section E: Arms & Gauntlets (Forearm R)', [0, -0.36, 0.14], 'upperArm_R', [-24, -12, -12]);
    b.addBoneSection('hand_R', 'Section E: Arms & Gauntlets (Hand R)', [0, -0.24, 0.02], 'foreArm_R', [10, 12, -28]);

    b.addBoneSection('thigh_L', 'Section I: Legs & Sabatons (Thigh L)', [-0.34, -0.36, 0], 'pelvis');
    b.addBoneSection('shin_L', 'Section I: Legs & Sabatons (Shin L)', [0, -0.78, 0], 'thigh_L');
    b.addBoneSection('thigh_R', 'Section I: Legs & Sabatons (Thigh R)', [0.34, -0.36, 0], 'pelvis');
    b.addBoneSection('shin_R', 'Section I: Legs & Sabatons (Shin R)', [0, -0.78, 0], 'thigh_R');

    b.addBoneSection('cape', 'Section J: Cape & Drapery', [0, 0.42, -0.24], 'torso');

    // SECTION A: HEAD & HELMET
    b.addFacet('head', 'cylinder', { pos: [0, 0.04, -0.02], scale: [0.46, 0.50, 0.50], ...M.obsidian });
    for (let i = 0; i < 11; i++) {
        const t = (i - 5) / 5;
        const fanAngle = t * 68;
        const rad = (fanAngle * Math.PI) / 180;
        const arcR = 0.38;
        const py = 0.22 + Math.cos(rad) * arcR;
        const pz = -0.04 - Math.sin(rad) * arcR;
        const heightScale = 0.36 - Math.abs(t) * 0.10 + (i % 2 === 0 ? 0.04 : 0);
        const style = i % 3 === 0 ? M.goldTrim : (i % 3 === 1 ? M.brightSteel : M.warmAmber);
        b.addFacet('head', 'triangle', {
            pos: [0, py, pz],
            rot: [-fanAngle, 90, 0],
            scale: [0.20, heightScale, 0.42],
            ...style
        });
    }
    b.addFacet('head', 'pentagon', { pos: [0, 0.22, 0.08], rot: [-12, 0, 0], scale: [0.46, 0.42, 1.95], ...M.brightSteel });
    b.addFacet('head', 'trapezoid', { pos: [-0.21, 0.19, 0.02], rot: [-8, -38, 8], scale: [0.38, 0.38, 1.45], ...M.midSteel });
    b.addFacet('head', 'trapezoid', { pos: [0.21, 0.19, 0.02], rot: [-8, 38, -8], scale: [0.38, 0.38, 1.45], ...M.midSteel });
    b.addFacet('head', 'triangle', { pos: [-0.11, 0.03, 0.25], rot: [0, -24, -8], scale: [0.26, 0.24, 0.45], ...M.brightSteel });
    b.addFacet('head', 'triangle', { pos: [0.11, 0.03, 0.25], rot: [0, 24, 8], scale: [0.26, 0.24, 0.45], ...M.brightSteel });
    b.addFacet('head', 'trapezoid', { pos: [-0.11, -0.14, 0.24], rot: [6, -26, 180], scale: [0.25, 0.28, 0.45], ...M.midSteel });
    b.addFacet('head', 'trapezoid', { pos: [0.11, -0.14, 0.24], rot: [6, 26, 180], scale: [0.25, 0.28, 0.45], ...M.midSteel });
    b.addFacet('head', 'box', { pos: [-0.09, -0.13, 0.28], rot: [6, -24, 0], scale: [0.035, 0.18, 0.06], ...M.obsidian });
    b.addFacet('head', 'box', { pos: [0.09, -0.13, 0.28], rot: [6, 24, 0], scale: [0.035, 0.18, 0.06], ...M.obsidian });
    b.addFacet('head', 'octahedron', { pos: [-0.25, -0.06, 0.06], rot: [0, -68, 10], scale: [0.26, 0.34, 0.14], ...M.goldTrim });
    b.addFacet('head', 'octahedron', { pos: [0.25, -0.06, 0.06], rot: [0, 68, -10], scale: [0.26, 0.34, 0.14], ...M.goldTrim });
    b.addFacet('head', 'octagon', { pos: [-0.29, 0.05, -0.01], rot: [0, -82, 0], scale: [0.17, 0.17, 0.42], ...M.goldTrim });
    b.addFacet('head', 'octagon', { pos: [0.29, 0.05, -0.01], rot: [0, 82, 0], scale: [0.17, 0.17, 0.42], ...M.goldTrim });

    // SECTION B: NECK & GORGET
    b.addFacet('neck', 'cylinder', { pos: [0, 0, 0], scale: [0.42, 0.34, 0.42], ...M.darkChain });
    b.addFacet('neck', 'trapezoid', { pos: [0, -0.03, 0.22], rot: [18, 0, 180], scale: [0.48, 0.24, 0.55], ...M.brightSteel });
    b.addFacet('neck', 'trapezoid', { pos: [-0.24, -0.01, 0.12], rot: [14, -44, 180], scale: [0.40, 0.24, 0.55], ...M.midSteel });
    b.addFacet('neck', 'trapezoid', { pos: [0.24, -0.01, 0.12], rot: [14, 44, 180], scale: [0.40, 0.24, 0.55], ...M.midSteel });
    b.addFacet('neck', 'triangle', { pos: [-0.14, -0.13, 0.27], rot: [12, -16, 180], scale: [0.24, 0.22, 0.45], ...M.goldTrim });
    b.addFacet('neck', 'triangle', { pos: [0.14, -0.13, 0.27], rot: [12, 16, 180], scale: [0.24, 0.22, 0.45], ...M.goldTrim });


    // SECTION C: TORSO & CUIRASS + BELT / FAULDS
    b.addFacet('torso', 'cylinder', { pos: [0, 0, 0], scale: [0.98, 0.96, 0.62], ...M.darkChain });
    b.addFacet('torso', 'octahedron', { pos: [0, 0.24, 0.33], scale: [0.28, 0.36, 0.18], ...M.sapphire });
    b.addFacet('torso', 'triangle', { pos: [-0.30, 0.34, 0.26], rot: [14, -18, 180], scale: [0.36, 0.28, 0.55], ...M.goldTrim });
    b.addFacet('torso', 'triangle', { pos: [0.30, 0.34, 0.26], rot: [14, 18, 180], scale: [0.36, 0.28, 0.55], ...M.goldTrim });
    b.addFacet('torso', 'octahedron', { pos: [-0.26, 0.14, 0.29], rot: [6, -20, -18], scale: [0.34, 0.26, 0.16], ...M.brightSteel });
    b.addFacet('torso', 'octahedron', { pos: [0.26, 0.14, 0.29], rot: [6, 20, 18], scale: [0.34, 0.26, 0.16], ...M.brightSteel });
    b.addFacet('torso', 'octahedron', { pos: [-0.34, -0.04, 0.24], rot: [0, -32, -12], scale: [0.32, 0.26, 0.16], ...M.goldTrim });
    b.addFacet('torso', 'octahedron', { pos: [0.34, -0.04, 0.24], rot: [0, 32, 12], scale: [0.32, 0.26, 0.16], ...M.goldTrim });
    b.addFacet('torso', 'octahedron', { pos: [0, 0.0, 0.33], scale: [0.30, 0.28, 0.16], ...M.warmAmber });
    b.addFacet('torso', 'octahedron', { pos: [0, -0.18, 0.31], scale: [0.32, 0.24, 0.15], ...M.brightSteel });

    for (let s = 0; s < 4; s++) {
        b.addFacet('torso', 'trapezoid', {
            pos: [0, -0.14 - s * 0.09, 0.22],
            rot: [6, 0, 180],
            scale: [0.76 - s * 0.07, 0.14, 0.85],
            ...(s % 2 === 0 ? M.midSteel : M.goldTrim)
        });
    }

    b.addFacet('pelvis', 'cylinder', { pos: [0, 0, 0], scale: [0.94, 0.14, 0.62], ...M.leather });
    b.addFacet('pelvis', 'hexagon', { pos: [0, 0, 0.33], scale: [0.24, 0.24, 0.55], ...M.goldTrim });
    b.addFacet('pelvis', 'octahedron', { pos: [-0.20, 0, 0.30], rot: [0, -20, 0], scale: [0.16, 0.14, 0.12], ...M.sapphire });
    b.addFacet('pelvis', 'octahedron', { pos: [0.20, 0, 0.30], rot: [0, 20, 0], scale: [0.16, 0.14, 0.12], ...M.sapphire });
    b.addFacet('pelvis', 'octahedron', { pos: [-0.36, 0, 0.22], rot: [0, -45, 0], scale: [0.16, 0.14, 0.12], ...M.goldTrim });
    b.addFacet('pelvis', 'octahedron', { pos: [0.36, 0, 0.22], rot: [0, 45, 0], scale: [0.16, 0.14, 0.12], ...M.goldTrim });
    b.addFacet('pelvis', 'octagon', { pos: [-0.47, 0, 0.08], rot: [0, -78, 0], scale: [0.16, 0.16, 0.45], ...M.goldTrim });
    b.addFacet('pelvis', 'octagon', { pos: [0.47, 0, 0.08], rot: [0, 78, 0], scale: [0.16, 0.16, 0.45], ...M.goldTrim });
    b.addFacet('pelvis', 'trapezoid', { pos: [0, -0.22, 0.30], rot: [-4, 0, 180], scale: [0.32, 0.28, 0.35], ...M.sapphire });
    b.addFacet('pelvis', 'triangle', { pos: [0, -0.48, 0.30], rot: [-4, 0, 180], scale: [0.30, 0.32, 0.35], ...M.crimson });

    // SECTION D: SHOULDERS & PAULDRONS
    for (const dir of [-1, 1]) {
        const boneId = dir < 0 ? 'pauldron_L' : 'pauldron_R';
        b.addFacet(boneId, 'pyramid', { pos: [dir * 0.02, 0.20, 0], rot: [0, 45, 0], scale: [0.54, 0.32, 0.56], ...M.goldTrim });
        for (let k = 0; k < 4; k++) {
            b.addFacet(boneId, 'trapezoid', {
                pos: [dir * (0.08 + k * 0.045), 0.08 - k * 0.11, 0],
                rot: [0, dir * 90, 0],
                scale: [0.58 - k * 0.04, 0.18, 0.62],
                ...(k % 2 === 0 ? M.brightSteel : M.goldTrim)
            });
        }
        [-0.16, 0, 0.16].forEach((zOff, idx) => {
            b.addFacet(boneId, 'triangle', {
                pos: [dir * 0.28, -0.34, zOff],
                rot: [0, dir * 90, 180],
                scale: [0.16, 0.18, 0.35],
                ...(idx === 1 ? M.sapphire : M.goldTrim)
            });
        });
    }

    // SECTION E: ARMS & GAUNTLETS
    for (const dir of [-1, 1]) {
        const side = dir < 0 ? 'L' : 'R';
        const uBone = `upperArm_${side}`;
        const fBone = `foreArm_${side}`;
        const hBone = `hand_${side}`;

        for (let k = 0; k < 4; k++) {
            b.addFacet(uBone, 'trapezoid', {
                pos: [0, 0.15 - k * 0.10, 0],
                rot: [0, dir * 70, 180],
                scale: [0.34, 0.13, 1.15],
                ...(k % 2 === 0 ? M.midSteel : M.darkChain)
            });
        }
        b.addFacet(uBone, 'octahedron', { pos: [dir * 0.15, 0.10, 0.06], scale: [0.12, 0.16, 0.12], ...M.goldTrim });
        b.addFacet(uBone, 'octahedron', { pos: [dir * 0.15, -0.08, 0.06], scale: [0.12, 0.16, 0.12], ...M.brightSteel });

        b.addFacet(uBone, 'octagon', { pos: [dir * 0.10, -0.26, 0.04], rot: [0, dir * 75, 0], scale: [0.28, 0.28, 0.45], ...M.goldTrim });
        b.addFacet(uBone, 'hexagon', { pos: [dir * 0.13, -0.26, 0.04], rot: [0, dir * 75, 0], scale: [0.20, 0.20, 0.50], ...M.brightSteel });
        b.addFacet(uBone, 'octahedron', { pos: [dir * 0.17, -0.26, 0.04], scale: [0.12, 0.12, 0.12], ...M.sapphire });

        [0, 120, 240].forEach((ang, vIdx) => {
            const rad = ((ang + (dir < 0 ? 180 : 0)) * Math.PI) / 180;
            b.addFacet(fBone, 'trapezoid', {
                pos: [Math.cos(rad) * 0.11, 0, Math.sin(rad) * 0.11],
                rot: [0, -ang, 180],
                scale: [0.24, 0.44, 0.55],
                ...(vIdx === 0 ? M.brightSteel : M.goldTrim)
            });
        });

        b.addFacet(hBone, 'trapezoid', { pos: [0, 0.02, 0.04], rot: [15, 0, 180], scale: [0.24, 0.20, 0.70], ...M.brightSteel });
        for (let f = 0; f < 5; f++) {
            b.addFacet(hBone, 'triangle', {
                pos: [-0.08 + f * 0.04, -0.10, 0.05],
                rot: [45, 0, 180],
                scale: [0.06, 0.12, 0.35],
                ...M.midSteel
            });
        }
    }


    // SECTION I: LEGS & SABATONS
    for (const dir of [-1, 1]) {
        const side = dir < 0 ? 'L' : 'R';
        const th = `thigh_${side}`;
        const sh = `shin_${side}`;

        b.addFacet(th, 'cylinder', { pos: [0, 0, 0], rot: [0, 0, dir * -4], scale: [0.34, 0.66, 0.34], ...M.darkChain });
        [0.16, -0.02, -0.18].forEach((ty, rIdx) => {
            b.addFacet(th, 'octahedron', {
                pos: [0, ty, 0.17],
                rot: [0, dir * 10, 0],
                scale: [0.20, 0.20, 0.12],
                ...(rIdx === 1 ? M.goldTrim : M.brightSteel)
            });
        });
        b.addFacet(th, 'trapezoid', { pos: [dir * 0.13, 0, 0.04], rot: [0, dir * 72, 180], scale: [0.30, 0.56, 0.45], ...M.brightSteel });
        b.addFacet(th, 'trapezoid', { pos: [dir * -0.10, 0, 0.08], rot: [0, dir * -42, 180], scale: [0.26, 0.54, 0.45], ...M.midSteel });

        b.addFacet(sh, 'cylinder', { pos: [0, 0, 0], rot: [0, 0, dir * -2], scale: [0.28, 0.78, 0.30], ...M.midSteel });
        b.addFacet(sh, 'hexagon', { pos: [0, 0.41, 0.18], rot: [0, dir * 10, 0], scale: [0.28, 0.30, 0.55], ...M.goldTrim });
        b.addFacet(sh, 'triangle', { pos: [dir * 0.17, 0.41, 0.10], rot: [0, dir * 65, dir * -90], scale: [0.22, 0.22, 0.45], ...M.brightSteel });
        b.addFacet(sh, 'triangle', { pos: [dir * -0.14, 0.41, 0.13], rot: [0, dir * -45, dir * 90], scale: [0.18, 0.18, 0.45], ...M.brightSteel });

        [0.22, 0.02, -0.18].forEach((gy, cIdx) => {
            b.addFacet(sh, 'chevron', {
                pos: [0, gy, 0.16],
                rot: [6, dir * 8, 180],
                scale: [0.28 - cIdx * 0.03, 0.22, 0.45],
                ...(cIdx === 1 ? M.goldTrim : M.brightSteel)
            });
        });
        [0.12, -0.08].forEach((dy) => {
            b.addFacet(sh, 'octahedron', { pos: [0, dy, 0.18], scale: [0.14, 0.18, 0.10], ...M.goldTrim });
        });

        for (let s = 0; s < 3; s++) {
            b.addFacet(sh, 'trapezoid', {
                pos: [dir * 0.02 * s, -0.41 - s * 0.055, 0.12 + s * 0.10],
                rot: [-62, dir * 10, 0],
                scale: [0.28 - s * 0.02, 0.18, 0.55],
                ...(s === 0 ? M.goldTrim : M.brightSteel)
            });
        }
        b.addFacet(sh, 'triangle', {
            pos: [dir * 0.06, -0.57, 0.44],
            rot: [-84, dir * 10, 180],
            scale: [0.22, 0.26, 0.45],
            ...M.brightSteel
        });
    }

    // SECTION J: CAPE & DRAPERY (Geometric stained-glass accordion mosaic)
    const capePanels = [
        ['trapezoid', [0.0, -0.50, -0.08], [12, 0, 0], [0.95, 0.90, 0.45], M.sapphire],
        ['trapezoid', [0.04, -1.50, -0.28], [12, 0, 0], [1.35, 1.25, 0.45], M.deepRuby],
        ['triangle', [0.02, -1.33, -0.23], [12, 0, 180], [0.75, 1.10, 0.50], M.warmAmber],
        ['trapezoid', [-0.52, -0.60, -0.04], [14, 18, -10], [0.65, 0.95, 0.45], M.crimson],
        ['triangle', [-0.68, -1.63, -0.22], [14, 20, -14], [0.78, 1.35, 0.45], M.sapphire],
        ['triangle', [-0.90, -1.60, -0.16], [14, 24, -18], [0.26, 1.45, 0.50], M.goldTrim],
        ['trapezoid', [0.58, -0.60, -0.02], [14, -18, 14], [0.72, 0.95, 0.45], M.sapphire],
        ['trapezoid', [0.88, -1.36, -0.14], [15, -22, 22], [0.88, 1.15, 0.45], M.crimson],
        ['triangle', [0.68, -1.76, -0.20], [15, -16, 18], [0.65, 1.05, 0.50], M.warmAmber],
        ['triangle', [1.14, -1.90, -0.12], [16, -26, 28], [0.68, 1.15, 0.50], M.tealGlass],
        ['triangle', [1.36, -1.70, -0.04], [16, -32, 30], [0.32, 1.65, 0.55], M.goldTrim],
        ['triangle', [1.46, -2.26, -0.08], [16, -30, 198], [0.42, 0.58, 0.55], M.goldTrim]
    ];
    for (const [type, pos, rot, scale, style] of capePanels) {
        b.addFacet('cape', type, { pos, rot, scale, ...style });
    }

    // Modular Character Equipment & Mount Sockets
    b.addSocket('head_crest', 'head', [0, 0.62, 0], [0, 0, 0]);
    b.addSocket('shield_mount', 'hand_L', [-0.14, 0.04, 0.14], [18, 22, -6]);
    b.addSocket('weapon_mount', 'hand_R', [0.02, -0.02, 0.04], [-10, 0, -20]);
    b.addSocket('back_cape', 'cape', [0, 0, 0], [0, 0, 0]);

    const rig = b.compileRig();
    if (equipWeapons) {
        const shield = buildHeaterShield(seed + 1, opts);
        const sword = buildPaladinSword(seed + 2, opts);
        FacetAssembler.equipToSocket(rig, 'shield_mount', shield);
        FacetAssembler.equipToSocket(rig, 'weapon_mount', sword);
        rig.userData.stats.facetCount += shield.userData.stats.facetCount + sword.userData.stats.facetCount;
        rig.userData.stats.meshCount += shield.userData.stats.meshCount + sword.userData.stats.meshCount;
        rig.userData.stats.triangleCount += shield.userData.stats.triangleCount + sword.userData.stats.triangleCount;
        rig.userData.sectionBreakdown['Section G: Heater Shield'] = {
            boneId: 'hand_L',
            facets: shield.userData.stats.facetCount,
            shapes: shield.userData.stats.breakdown
        };
        rig.userData.sectionBreakdown['Section H: Sword'] = {
            boneId: 'hand_R',
            facets: sword.userData.stats.facetCount,
            shapes: sword.userData.stats.breakdown
        };
    }

    return rig;
}


/**
 * CANONICAL DARK FOREST COMMODITY 1: IRONBARK DUST & IRON-BOUND BILLETS
 */
export function buildIronbarkBundle(seed = 4301) {
    const c = new FacetCollector(seed, 'Commodity_IronbarkBundle');
    // 3 hexagonal-faceted Ironbark timber billets stacked in a pyramid
    for (const [bx, by, rotZ] of [[-0.16, 0.14, 0], [0.16, 0.14, 0], [0, 0.40, 0]]) {
        c.addFacet('prism', { pos: [bx, by, 0], rot: [90, rotZ, 0], scale: [0.24, 0.72, 0.24], ...MAT.ironbark });
        c.addFacet('hexagon', { pos: [bx, by, 0.36], scale: [0.22, 0.22, 0.25], ...MAT.warmAmber });
    }
    // Dual iron strapping hoops & diamond seal clasp
    c.addFacet('torus', { pos: [0, 0.24, -0.18], scale: [0.46, 0.46, 0.25], ...MAT.darkChain });
    c.addFacet('torus', { pos: [0, 0.24, 0.18], scale: [0.46, 0.46, 0.25], ...MAT.darkChain });
    c.addFacet('octahedron', { pos: [0, 0.56, 0], scale: [0.14, 0.14, 0.12], ...MAT.goldTrim });
    const grp = c.compileToGroup('Commodity_IronbarkBundle');
    grp.userData.itemCategory = 'commodity';
    return grp;
}

/**
 * CANONICAL DARK FOREST COMMODITY 2: SIPHON-VINE COLD RESIN FLASK
 */
export function buildSiphonVineFlask(seed = 4302) {
    const c = new FacetCollector(seed, 'Commodity_SiphonVineFlask');
    c.addFacet('octagon', { pos: [0, 0.06, 0], rot: [90, 0, 0], scale: [0.42, 0.42, 0.35], ...MAT.goldTrim });
    // Faceted stained-glass resin bulb
    c.addFacet('icosahedron', { pos: [0, 0.32, 0], scale: [0.44, 0.48, 0.44], ...MAT.siphonResin });
    // 4 protective brass rib trapezoids & neck collar
    for (let i = 0; i < 4; i++) {
        c.addFacet('trapezoid', {
            pos: [Math.sin((i * Math.PI) / 2) * 0.24, 0.32, Math.cos((i * Math.PI) / 2) * 0.24],
            rot: [0, i * 90, 0],
            scale: [0.16, 0.38, 0.22],
            ...MAT.goldTrim
        });
    }
    c.addFacet('cylinder', { pos: [0, 0.62, 0], scale: [0.14, 0.18, 0.14], ...MAT.brightSteel });
    c.addFacet('pyramid', { pos: [0, 0.76, 0], scale: [0.18, 0.16, 0.18], ...MAT.leather });
    const grp = c.compileToGroup('Commodity_SiphonVineFlask');
    grp.userData.itemCategory = 'commodity';
    return grp;
}

/**
 * CANONICAL DARK FOREST COMMODITY 3: SLAG-WEEVIL FLUID LANTERN
 */
export function buildSlagWeevilLantern(seed = 4303) {
    const c = new FacetCollector(seed, 'Commodity_SlagWeevilLantern');
    c.addFacet('hexagon', { pos: [0, 0.05, 0], rot: [90, 0, 0], scale: [0.44, 0.44, 0.30], ...MAT.darkChain });
    c.addFacet('octahedron', { pos: [0, 0.32, 0], scale: [0.28, 0.42, 0.28], ...MAT.slagFluid });
    for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        c.addFacet('box', { pos: [Math.cos(a) * 0.20, 0.32, Math.sin(a) * 0.20], scale: [0.04, 0.48, 0.04], ...MAT.darkChain });
    }
    c.addFacet('pyramid', { pos: [0, 0.64, 0], rot: [0, 45, 0], scale: [0.46, 0.26, 0.46], ...MAT.darkChain });
    c.addFacet('torus', { pos: [0, 0.82, 0], scale: [0.16, 0.16, 0.16], ...MAT.goldTrim });
    const grp = c.compileToGroup('Commodity_SlagWeevilLantern');
    grp.userData.itemCategory = 'commodity';
    return grp;
}

/**
 * CANONICAL DARK FOREST COMMODITY 4: PALE CAP EXTRACT & BASALT RUNE TABLET
 */
export function buildPaleCapReliquary(seed = 4304) {
    const c = new FacetCollector(seed, 'Commodity_PaleCapReliquary');
    // Basalt rune tablet slab + triangular glyph inlays
    c.addFacet('trapezoid', { pos: [-0.22, 0.32, 0], rot: [0, 12, 0], scale: [0.44, 0.64, 0.42], ...MAT.basalt });
    c.addFacet('triangle', { pos: [-0.22, 0.40, 0.08], rot: [0, 12, 0], scale: [0.16, 0.18, 0.18], ...MAT.skyGlass });
    c.addFacet('octahedron', { pos: [-0.22, 0.22, 0.08], rot: [0, 12, 0], scale: [0.12, 0.14, 0.08], ...MAT.skyGlass });
    // Pale Cap fungal cluster beside tablet
    c.addFacet('cylinder', { pos: [0.22, 0.20, 0.04], scale: [0.12, 0.38, 0.12], ...MAT.paleCap });
    c.addFacet('cone', { pos: [0.22, 0.44, 0.04], scale: [0.32, 0.24, 0.32], ...MAT.paleCap });
    c.addFacet('cylinder', { pos: [0.36, 0.14, -0.06], scale: [0.08, 0.26, 0.08], ...MAT.paleCap });
    c.addFacet('cone', { pos: [0.36, 0.30, -0.06], scale: [0.22, 0.16, 0.22], ...MAT.paleCap });
    const grp = c.compileToGroup('Commodity_PaleCapReliquary');
    grp.userData.itemCategory = 'commodity';
    return grp;
}

/**
 * LEAN CIVILIAN / MERCHANT / COURIER ARCHETYPE (~28 facets vs 187 on Knight)
 * Narrower shoulders, muted matte cloth/leather tunic, hood/cap (no plumes or armor plates),
 * single carry cue (satchel, staff, lantern, or pack), same kinematic bone keys (torso, head, upperArm_L/R, upperLeg_L/R).
 */
export function buildVillagerArchetype(seed = 4401, opts = {}) {
    const ov = opts.materialOverrides || {};
    const tunic = { color: ov.tunicColor || '#5c4d3c', metalness: 0.02, roughness: 0.92 };
    const cloak = { color: ov.cloakColor || '#3d4a3f', metalness: 0.02, roughness: 0.90 };
    const hood = { color: ov.hoodColor || '#4a3b2c', metalness: 0.02, roughness: 0.90 };
    const skin = { color: '#cfa17c', metalness: 0.02, roughness: 0.85 };
    const leather = { color: '#3a281a', metalness: 0.04, roughness: 0.88 };
    const wood = { color: '#6b4d34', metalness: 0.02, roughness: 0.90 };
    const amber = { color: P.AMBER_GLASS, metalness: 0.1, roughness: 0.2, stainedGlass: true };
    const carryCue = ov.carryCue || opts.carryCue || 'satchel';

    const b = new ArticulatedCharacterBuilder('Character_CivilianVillager', seed);
    b.addBoneSection('pelvis', 'Pelvis', [0, 1.56, 0], null);
    b.addBoneSection('torso', 'Torso', [0, 0.44, 0], 'pelvis');
    b.addBoneSection('head', 'Head & Hood', [0, 0.56, 0.02], 'torso');
    b.addBoneSection('upperArm_L', 'Arm L', [-0.46, 0.18, 0.02], 'torso', [0, 0, -6]);
    b.addBoneSection('upperArm_R', 'Arm R', [0.46, 0.18, 0.02], 'torso', [0, 0, 6]);
    b.addBoneSection('thigh_L', 'Leg L', [-0.18, -0.14, 0], 'pelvis');
    b.addBoneSection('thigh_R', 'Leg R', [0.18, -0.14, 0], 'pelvis');

    b.addFacet('pelvis', 'cylinder', { pos: [0, 0, 0], scale: [0.58, 0.22, 0.40], ...leather });
    b.addFacet('pelvis', 'trapezoid', { pos: [0, -0.22, 0], rot: [0, 0, 180], scale: [0.64, 0.36, 0.65], ...tunic });
    b.addFacet('torso', 'trapezoid', { pos: [0, -0.02, 0], scale: [0.64, 0.78, 0.44], ...tunic });
    b.addFacet('torso', 'trapezoid', { pos: [0, 0.12, -0.14], rot: [12, 0, 0], scale: [0.56, 0.58, 0.32], ...cloak });

    b.addFacet('head', 'box', { pos: [0, 0.12, 0.02], scale: [0.34, 0.36, 0.34], ...skin });
    b.addFacet('head', 'pentagon', { pos: [0, 0.22, -0.02], rot: [-8, 0, 0], scale: [0.42, 0.40, 0.85], ...hood });
    b.addFacet('head', 'trapezoid', { pos: [0, 0.32, 0.05], rot: [18, 0, 0], scale: [0.38, 0.14, 0.45], ...hood });

    for (const s of ['L', 'R']) {
        b.addFacet(`upperArm_${s}`, 'cylinder', { pos: [0, -0.24, 0], scale: [0.16, 0.56, 0.16], ...tunic });
        b.addFacet(`upperArm_${s}`, 'box', { pos: [0, -0.56, 0], scale: [0.13, 0.14, 0.13], ...skin });
        b.addFacet(`thigh_${s}`, 'cylinder', { pos: [0, -0.48, 0], scale: [0.19, 0.96, 0.19], ...leather });
        b.addFacet(`thigh_${s}`, 'box', { pos: [0, -0.98, 0.05], scale: [0.18, 0.14, 0.28], ...leather });
    }

    if (carryCue === 'pack') {
        b.addFacet('torso', 'box', { pos: [0, 0.06, -0.32], scale: [0.46, 0.54, 0.26], ...leather });
        b.addFacet('torso', 'cylinder', { pos: [0, 0.36, -0.30], rot: [0, 0, 90], scale: [0.16, 0.48, 0.16], ...cloak });
    } else if (carryCue === 'staff') {
        b.addFacet('upperArm_R', 'cylinder', { pos: [0.06, -0.22, 0.18], rot: [8, 0, 0], scale: [0.07, 1.85, 0.07], ...wood });
        b.addFacet('upperArm_R', 'octahedron', { pos: [0.06, 0.72, 0.24], scale: [0.12, 0.18, 0.12], ...amber });
    } else if (carryCue === 'lantern') {
        b.addFacet('upperArm_L', 'box', { pos: [-0.04, -0.64, 0.18], scale: [0.14, 0.22, 0.14], ...amber });
    } else {
        b.addFacet('pelvis', 'box', { pos: [0.32, -0.08, 0.04], rot: [0, 0, -10], scale: [0.18, 0.30, 0.26], ...leather });
    }

    const rig = b.compileRig();
    rig.userData.archetype = 'CIVILIAN';
    return rig;
}

/**
 * TOWN GUARD ARCHETYPE (~28 facets): Lean brigandine + plain kettle helm + spear/halberd (no gold/plumes)
 */
export function buildCaravanGuardArchetype(seed = 4402, opts = {}) {
    const ov = opts.materialOverrides || {};
    const brig = { color: ov.tunicColor || '#38414d', metalness: 0.28, roughness: 0.72 };
    const iron = { color: '#525b66', metalness: 0.45, roughness: 0.55 };
    const leather = { color: '#3b2c20', metalness: 0.04, roughness: 0.88 };
    const wood = { color: '#593e28', metalness: 0.02, roughness: 0.90 };
    const skin = { color: '#cfa17c', metalness: 0.02, roughness: 0.85 };

    const b = new ArticulatedCharacterBuilder('Character_CaravanGuard', seed);
    b.addBoneSection('pelvis', 'Pelvis', [0, 1.62, 0], null);
    b.addBoneSection('torso', 'Torso', [0, 0.46, 0], 'pelvis');
    b.addBoneSection('head', 'Kettle Helm', [0, 0.56, 0.02], 'torso');
    b.addBoneSection('upperArm_L', 'Arm L', [-0.52, 0.20, 0.02], 'torso', [0, 0, -8]);
    b.addBoneSection('upperArm_R', 'Arm R', [0.52, 0.20, 0.02], 'torso', [0, 0, 8]);
    b.addBoneSection('thigh_L', 'Leg L', [-0.20, -0.14, 0], 'pelvis');
    b.addBoneSection('thigh_R', 'Leg R', [0.20, -0.14, 0], 'pelvis');

    b.addFacet('pelvis', 'cylinder', { pos: [0, 0, 0], scale: [0.64, 0.24, 0.44], ...leather });
    b.addFacet('torso', 'trapezoid', { pos: [0, 0, 0], scale: [0.74, 0.82, 0.48], ...brig });
    b.addFacet('torso', 'trapezoid', { pos: [0, 0.14, 0.18], scale: [0.54, 0.46, 0.20], ...iron });
    b.addFacet('head', 'box', { pos: [0, 0.08, 0.02], scale: [0.34, 0.34, 0.34], ...skin });
    b.addFacet('head', 'cone', { pos: [0, 0.30, 0], scale: [0.54, 0.24, 0.54], ...iron });

    for (const s of ['L', 'R']) {
        b.addFacet(`upperArm_${s}`, 'cylinder', { pos: [0, -0.24, 0], scale: [0.18, 0.58, 0.18], ...brig });
        b.addFacet(`thigh_${s}`, 'cylinder', { pos: [0, -0.50, 0], scale: [0.21, 1.0, 0.21], ...leather });
        b.addFacet(`thigh_${s}`, 'box', { pos: [0, -1.02, 0.06], scale: [0.20, 0.16, 0.30], ...iron });
    }
    b.addFacet('upperArm_L', 'hexagon', { pos: [-0.14, -0.44, 0.10], rot: [0, 90, 0], scale: [0.44, 0.44, 0.22], ...iron });
    b.addFacet('upperArm_R', 'cylinder', { pos: [0.06, -0.05, 0.22], rot: [6, 0, 0], scale: [0.06, 2.35, 0.06], ...wood });
    b.addFacet('upperArm_R', 'triangle', { pos: [0.06, 1.24, 0.34], rot: [6, 0, 0], scale: [0.16, 0.38, 0.12], ...iron });

    const rig = b.compileRig();
    rig.userData.archetype = 'GUARD';
    return rig;
}

/**
 * ENTROPY SHADE / HOSTILE WENDIGO ARCHETYPE (~22 facets)
 * Jagged, desaturated obsidian/ash shards, horned skull crest, clawed limbs, eerie crimson/teal emissive core.
 */
export function buildEnemyArchetype(seed = 4403, opts = {}) {
    const ov = opts.materialOverrides || {};
    const carapace = { color: ov.carapaceColor || '#151922', metalness: 0.08, roughness: 0.80, allowCrystalRidge: true, normalIntensity: 0.22 };
    const ashBone = { color: ov.boneColor || '#6b7280', metalness: 0.05, roughness: 0.72, allowCrystalRidge: true, normalIntensity: 0.18 };
    const coreGlow = { color: ov.emissiveColor || P.CRIMSON_GLASS, metalness: 0.1, roughness: 0.16, stainedGlass: true };

    const b = new ArticulatedCharacterBuilder('Character_EntropyThreat', seed);
    b.addBoneSection('pelvis', 'Pelvis', [0, 1.66, 0], null);
    b.addBoneSection('torso', 'Hunched Thorax', [0, 0.46, 0.08], 'pelvis', [14, 0, 0]);
    b.addBoneSection('head', 'Horned Skull', [0, 0.56, 0.14], 'torso', [8, 0, 0]);
    b.addBoneSection('upperArm_L', 'Claw Arm L', [-0.56, 0.24, 0.08], 'torso', [-18, 0, -16]);
    b.addBoneSection('upperArm_R', 'Claw Arm R', [0.56, 0.24, 0.08], 'torso', [-18, 0, 16]);
    b.addBoneSection('thigh_L', 'Stalker Leg L', [-0.22, -0.14, 0], 'pelvis');
    b.addBoneSection('thigh_R', 'Stalker Leg R', [0.22, -0.14, 0], 'pelvis');

    b.addFacet('pelvis', 'octahedron', { pos: [0, 0, 0], scale: [0.58, 0.36, 0.46], ...carapace });
    b.addFacet('torso', 'octahedron', { pos: [0, 0.08, 0.04], scale: [0.42, 0.52, 0.32], ...coreGlow });
    b.addFacet('torso', 'trapezoid', { pos: [0, 0.14, 0], scale: [0.84, 0.78, 0.52], ...carapace });
    for (let sp = 0; sp < 4; sp++) {
        b.addFacet('torso', 'triangle', { pos: [(sp - 1.5) * 0.22, 0.46, -0.22], rot: [-38, 0, (sp - 1.5) * 14], scale: [0.16, 0.65, 0.18], ...ashBone });
    }

    b.addFacet('head', 'octahedron', { pos: [0, 0.10, 0.04], scale: [0.36, 0.42, 0.38], ...ashBone });
    b.addFacet('head', 'octahedron', { pos: [0, 0.08, 0.20], scale: [0.20, 0.12, 0.10], ...coreGlow });
    b.addFacet('head', 'triangle', { pos: [-0.24, 0.44, -0.04], rot: [-14, 0, 26], scale: [0.14, 0.62, 0.16], ...carapace });
    b.addFacet('head', 'triangle', { pos: [0.24, 0.48, -0.04], rot: [-14, 0, -22], scale: [0.14, 0.68, 0.16], ...carapace });

    for (const s of ['L', 'R']) {
        b.addFacet(`upperArm_${s}`, 'taperedBox', { pos: [0, -0.32, 0], scale: [0.18, 0.78, 0.18], ...carapace });
        b.addFacet(`upperArm_${s}`, 'triangle', { pos: [0, -0.88, 0.10], rot: [22, 0, 180], scale: [0.18, 0.56, 0.16], ...ashBone });
        b.addFacet(`thigh_${s}`, 'taperedBox', { pos: [0, -0.50, 0], scale: [0.22, 1.05, 0.22], ...carapace });
    }

    const rig = b.compileRig();
    rig.userData.archetype = 'THREAT';
    return rig;
}