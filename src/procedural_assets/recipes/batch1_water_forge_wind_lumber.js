import * as THREE from 'three';
import { PALETTE } from '../PrimitiveFactory.js';
import { GeometryCollector } from '../GeometryComposer.js';
import {
    AddArchitecturalPlinth,
    AddCornerQuoins,
    CreateVoussoirArch,
    AddGableRoof,
    AddTimberJoineryWall,
    AddJettyCorbels,
    AddMullionedWindow,
    AddStoneChimney,
    AddCrate,
    AddGrainSack,
    AddBulgedBarrel,
    BuildWaterwheelRotor,
    BuildCrownGearAndPinion,
    BuildSluiceFlume,
    BuildBlacksmithAnvilAndTongs,
    BuildDoubleBellows,
    BuildTripHammerAssembly,
    BuildWindmillSailCross,
    BuildSawmillSashAndCarriage
} from '../MicroDetails.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const EUL = (x, y, z) => new THREE.Euler(x, y, z);

/**
 * 1. WATERMILL & GRAIN MILL
 */
export function buildWatermill(seed = 101) {
    const c = new GeometryCollector(seed, 'Watermill_GrainMill');

    // Foundation stone plinth extending from y = -0.8 to y = +0.8 (+0.3m wider per side) + stepped apron
    AddArchitecturalPlinth(c, 0, 0, 5.6, 4.6, 0.8, PALETTE.STONE_BASE);
    c.box(V3(0, 0.2, 2.75), V3(1.8, 0.4, 0.6), PALETTE.STONE_BRICK);
    c.box(V3(0, 0.08, 3.2), V3(2.0, 0.16, 0.5), PALETTE.STONE_BASE);

    // Ground floor masonry walls (0.4m thick) with door & window openings
    const gfY = 2.0;
    const gfH = 2.4;
    c.box(V3(0, gfY, -2.2), V3(5.6, gfH, 0.42), PALETTE.STONE_BASE);
    c.box(V3(-2.6, gfY, 0), V3(0.42, gfH, 4.4), PALETTE.STONE_BASE);
    c.box(V3(2.6, gfY, 0), V3(0.42, gfH, 4.4), PALETTE.STONE_BASE);
    c.box(V3(-1.75, gfY, 2.2), V3(2.1, gfH, 0.42), PALETTE.STONE_BASE);
    c.box(V3(1.75, gfY, 2.2), V3(2.1, gfH, 0.42), PALETTE.STONE_BASE);
    c.box(V3(0, 2.95, 2.2), V3(1.5, 0.5, 0.42), PALETTE.STONE_BASE);
    AddCornerQuoins(c, 0, 0, 5.7, 4.7, 0.8, 3.2, 6, PALETTE.STONE_BRICK);

    // Arched plank door with iron strap hinges & voussoir arch
    CreateVoussoirArch(c, V3(0, 2.15, 2.22), 1.32, 0.48, 0, PALETTE.STONE_BRICK);
    for (let p = 0; p < 5; p++) {
        c.box(V3(-0.48 + p * 0.24, 1.68, 2.12), V3(0.22, 1.75, 0.08), PALETTE.WOOD_DARK);
    }
    c.box(V3(0, 2.1, 2.18), V3(0.95, 0.06, 0.03), PALETTE.IRON_METAL);
    c.box(V3(0, 1.25, 2.18), V3(0.95, 0.06, 0.03), PALETTE.IRON_METAL);

    AddMullionedWindow(c, V3(-1.75, 2.0, 2.42), 0.78, 0.9, 0);
    AddMullionedWindow(c, V3(1.75, 2.0, 2.42), 0.78, 0.9, 0);
    AddMullionedWindow(c, V3(-2.82, 2.0, -0.8), 0.78, 0.9, -Math.PI * 0.5);

    // Jetty corbels + Upper floor timber-framed walls with half-timber cross-braces
    AddJettyCorbels(c, 0, 0, 3.22, 5.4, 6, 2.42, 0);
    AddJettyCorbels(c, 0, 0, 3.22, 5.4, 6, 2.42, Math.PI);

    const ufY = 4.35;
    const ufH = 2.2;
    AddTimberJoineryWall(c, V3(0, ufY, 2.38), 5.9, ufH, 0, { panels: 4 });
    AddTimberJoineryWall(c, V3(0, ufY, -2.38), 5.9, ufH, Math.PI, { panels: 4 });
    AddTimberJoineryWall(c, V3(-2.95, ufY, 0), 4.76, ufH, -Math.PI * 0.5, { panels: 3 });
    AddTimberJoineryWall(c, V3(2.95, ufY, 0), 4.76, ufH, Math.PI * 0.5, { panels: 3 });
    AddMullionedWindow(c, V3(-1.45, ufY, 2.52), 0.74, 0.85, 0);
    AddMullionedWindow(c, V3(1.45, ufY, 2.52), 0.74, 0.85, 0);

    // Grain hoist dormer & block-and-tackle on front gable
    c.box(V3(0, 6.45, 2.95), V3(0.2, 0.2, 1.3), PALETTE.WOOD_DARK);
    c.cyl(V3(0, 6.28, 3.45), 0.14, 0.08, 8, PALETTE.IRON_METAL, EUL(0, 0, Math.PI * 0.5));
    c.chain(V3(0, 6.28, 3.45), V3(0, 4.9, 3.45), 0.01, 7, 0.032, 0.01, PALETTE.ROPE);
    AddGrainSack(c, V3(0, 4.65, 3.45), 0.4, 1.0);

    // Thatch Gable Roof + Stone Chimney
    AddGableRoof(c, V3(0, 5.45, 0), 6.2, 5.2, 2.0, PALETTE.THATCH, PALETTE.WOOD_DARK, PALETTE.CLOTH, {
        courses: 7,
        cols: 14,
        jitterDeg: 2.2
    });
    AddStoneChimney(c, V3(-2.1, 3.2, -1.6), 0.95, 0.95, 4.4);

    // Millrace channel & translucent water stream along +X side
    c.box(V3(4.0, 0.12, 0), V3(1.8, 0.24, 7.6), PALETTE.STONE_BASE);
    c.box(V3(3.15, 0.42, 0), V3(0.24, 0.6, 7.6), PALETTE.STONE_BRICK);
    c.box(V3(4.85, 0.42, 0), V3(0.24, 0.6, 7.6), PALETTE.STONE_BRICK);
    c.box(V3(4.0, 0.34, 0), V3(1.45, 0.2, 7.5), PALETTE.WATER, null, { translucent: true, shadeJitter: 0.02 });

    // Kinematic Waterwheel Rotor + Crown Gear & Lantern Pinion + Elevated Sluice Flume
    const wheelPivot = V3(3.95, 2.05, 0.2);
    const wheelKC = c.createKinematicGroup('Waterwheel_Rotor', wheelPivot, { type: 'rotate', axis: 'x', speed: 0.85 });
    BuildWaterwheelRotor(wheelKC, 1.85, 0.9);
    c.box(V3(3.05, 1.5, 0.2), V3(0.45, 1.1, 0.7), PALETTE.STONE_BRICK);
    c.box(V3(4.92, 1.4, 0.2), V3(0.35, 1.3, 0.65), PALETTE.STONE_BRICK);
    BuildCrownGearAndPinion(c, V3(2.25, 2.05, 0.2));
    BuildSluiceFlume(c, V3(4.0, 4.15, -2.55), 4.6, 0.96, false);

    // Millstone, grain sacks, barrel & crate outside
    c.cyl(V3(-2.0, 0.9, 2.85), 0.56, 0.22, 12, PALETTE.STONE_BRICK, EUL(Math.PI * 0.4, 0.2, 0));
    c.torus(V3(-2.0, 0.9, 2.85), 0.14, 0.04, 4, 8, PALETTE.IRON_METAL, EUL(Math.PI * 0.4, 0.2, 0));
    AddGrainSack(c, V3(1.55, 1.02, 2.65), 0.3, 1.05);
    AddGrainSack(c, V3(2.05, 1.02, 2.75), -0.4, 0.95);
    AddBulgedBarrel(c, V3(-1.35, 1.19, 2.7), 0.3, 0.76);
    AddCrate(c, V3(2.55, 1.08, 2.6), 0.56, 0.25);

    c.addSocket('foundation', V3(0, 0, 0));
    c.addSocket('waterwheel', wheelPivot);
    c.addSocket('chimney', V3(-2.1, 7.6, -1.6));
    c.addSocket('entrance', V3(0, 0.8, 2.8));
    c.addSocket('sluice', V3(4.0, 4.15, -4.85));

    return c.compileToGroup('Building_01_Watermill');
}


/**
 * 2. BLACKSMITH & SMELTER
 */
export function buildBlacksmith(seed = 202) {
    const c = new GeometryCollector(seed, 'Blacksmith_Smelter');

    AddArchitecturalPlinth(c, 0, 0, 6.0, 4.4, 0.45, PALETTE.STONE_BASE);

    c.box(V3(0, 1.75, -2.1), V3(6.0, 2.6, 0.42), PALETTE.STONE_BASE);
    c.box(V3(-2.8, 1.75, 0), V3(0.42, 2.6, 4.2), PALETTE.STONE_BASE);
    c.box(V3(2.8, 1.75, -0.8), V3(0.42, 2.6, 2.6), PALETTE.STONE_BASE);
    AddCornerQuoins(c, 0, 0, 6.1, 4.5, 0.45, 3.05, 5, PALETTE.STONE_BRICK);

    for (const px of [-2.75, -0.35, 2.75]) {
        c.box(V3(px, 1.75, 2.15), V3(0.24, 2.6, 0.24), PALETTE.WOOD_DARK);
        c.box(V3(px, 0.52, 2.15), V3(0.36, 0.16, 0.36), PALETTE.STONE_BRICK);
    }
    c.box(V3(0, 3.05, 2.15), V3(6.0, 0.24, 0.26), PALETTE.WOOD_DARK);
    for (const [bx, s] of [[-2.4, 1], [-0.7, -1], [0.0, 1], [2.4, -1]]) {
        c.box(V3(bx, 2.65, 2.15), V3(0.12, 0.72, 0.14), PALETTE.WOOD_LIGHT, EUL(0, 0, s * 0.72));
    }
    AddMullionedWindow(c, V3(-3.02, 1.85, 0.1), 0.8, 0.9, -Math.PI * 0.5);

    // Massive Stone Forge Hearth & Tapered Chimney Stack
    AddStoneChimney(c, V3(-2.05, 0.45, -1.35), 1.45, 1.45, 5.2, PALETTE.STONE_BASE);
    c.taperedBox(V3(-2.05, 1.95, -0.45), 1.4, 1.1, 1.0, 0.85, 0.9, PALETTE.STONE_BRICK);
    c.box(V3(-2.05, 0.85, -0.55), V3(1.35, 0.8, 1.15), PALETTE.STONE_BASE);
    CreateVoussoirArch(c, V3(-2.05, 1.25, 0.05), 0.92, 0.32, 0, PALETTE.BRICK);
    c.box(V3(-2.05, 1.05, -0.35), V3(0.86, 0.12, 0.72), PALETTE.EMBER, null, { shadeJitter: 0.08, emissive: true });
    for (let e = 0; e < 8; e++) {
        c.box(
            V3(-2.3 + (e % 4) * 0.18, 1.14, -0.55 + Math.floor(e / 4) * 0.25),
            V3(0.14, 0.1, 0.14),
            e % 2 === 0 ? PALETTE.EMBER : PALETTE.COAL,
            EUL(c.rng(), c.rng(), c.rng())
        );
    }

    BuildDoubleBellows(c, V3(-0.65, 0.45, -0.55), 0);

    // Cylindrical Blast Smelter Furnace + conical top + iron hoops
    c.cyl(V3(2.35, 1.55, -1.15), 0.75, 2.2, 10, PALETTE.BRICK);
    c.cone(V3(2.35, 3.05, -1.15), 0.28, 0.78, 0.85, 10, PALETTE.STONE_BRICK);
    c.cyl(V3(2.35, 3.7, -1.15), 0.26, 0.6, 10, PALETTE.IRON_METAL);
    for (const hy of [0.85, 1.65, 2.45]) {
        c.torus(V3(2.35, hy, -1.15), 0.77, 0.03, 4, 10, PALETTE.IRON_METAL, EUL(Math.PI * 0.5, 0, 0));
    }
    c.box(V3(2.35, 0.72, -0.45), V3(0.54, 0.52, 0.34), PALETTE.STONE_BASE);
    c.box(V3(2.35, 0.62, -0.32), V3(0.32, 0.28, 0.14), PALETTE.EMBER);

    BuildBlacksmithAnvilAndTongs(c, V3(-0.35, 0.45, 0.75), 0.35);
    AddBulgedBarrel(c, V3(0.75, 0.84, 0.65), 0.32, 0.78);
    c.cyl(V3(0.75, 1.18, 0.65), 0.28, 0.04, 10, PALETTE.WATER, null, { translucent: true });

    // Coal Bin filled with 16 randomly rotated coal chunks
    c.box(V3(-2.2, 0.68, 1.25), V3(1.1, 0.45, 0.1), PALETTE.WOOD_DARK);
    c.box(V3(-2.2, 0.68, 2.15), V3(1.1, 0.45, 0.1), PALETTE.WOOD_DARK);
    c.box(V3(-2.7, 0.68, 1.7), V3(0.1, 0.45, 0.95), PALETTE.WOOD_DARK);
    c.box(V3(-1.7, 0.68, 1.7), V3(0.1, 0.45, 0.95), PALETTE.WOOD_DARK);
    for (let k = 0; k < 16; k++) {
        const kx = -2.5 + (k % 4) * 0.2 + (c.rng() - 0.5) * 0.08;
        const kz = 1.42 + Math.floor(k / 4) * 0.18 + (c.rng() - 0.5) * 0.08;
        const ky = 0.6 + (k % 3) * 0.1;
        c.box(V3(kx, ky, kz), V3(0.18, 0.15, 0.17), PALETTE.COAL, EUL(c.rng() * 3, c.rng() * 3, c.rng() * 3));
    }

    // Kinematic Camshaft & Trip-Hammer Assembly
    const camKC = c.createKinematicGroup('Blacksmith_Camshaft', V3(1.35, 1.15, 1.35), { type: 'rotate', axis: 'z', speed: 2.2 });
    const hammerKC = c.createKinematicGroup('Blacksmith_TripHammer', V3(1.55, 1.18, 1.35), { type: 'rock', axis: 'z', speed: 4.4, amplitude: 0.22 });
    BuildTripHammerAssembly(c, camKC, hammerKC, V3(2.15, 0.45, 1.35));

    // Weapon & Ingot Rack
    c.box(V3(1.45, 1.25, -1.75), V3(1.2, 0.12, 0.45), PALETTE.WOOD_LIGHT);
    for (let w = 0; w < 4; w++) {
        c.box(V3(1.0 + w * 0.28, 1.55, -1.75), V3(0.05, 0.72, 0.02), PALETTE.IRON_METAL, EUL(0.2, 0, 0));
        c.box(V3(1.0 + w * 0.28, 1.25, -1.72), V3(0.18, 0.04, 0.04), PALETTE.COPPER);
    }

    AddGableRoof(c, V3(0, 3.1, 0), 6.2, 4.9, 1.8, PALETTE.ROOF_TILE, PALETTE.WOOD_DARK, PALETTE.STONE_BASE, {
        courses: 6,
        cols: 14,
        jitterDeg: 2.0
    });

    c.addSocket('foundation', V3(0, 0, 0));
    c.addSocket('chimney', V3(-2.05, 5.8, -1.35));
    c.addSocket('smelter', V3(2.35, 0.45, -1.15));
    c.addSocket('entrance', V3(0, 0.45, 2.4));

    return c.compileToGroup('Building_02_Blacksmith');
}


/**
 * 3. WINDMILL
 */
export function buildWindmill(seed = 303) {
    const c = new GeometryCollector(seed, 'Windmill');

    // Octagonal Stone Foundation extending from y = -0.8 to y = +0.7 (+0.3m wider)
    c.box(V3(0, -0.1, 0), V3(4.6, 1.4, 4.6), PALETTE.STONE_BASE);
    for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 4;
        c.box(V3(0, 0.35, 0), V3(4.4, 0.7, 1.85), PALETTE.STONE_BASE, EUL(0, ang, 0));
    }
    for (let s = 0; s < 8; s++) {
        const ang = (s * Math.PI) / 4;
        c.box(V3(Math.sin(ang) * 2.05, 0.72, Math.cos(ang) * 2.05), V3(1.55, 0.14, 0.32), PALETTE.STONE_BRICK, EUL(0, ang, 0));
    }

    // 3 stacked octagonal tapered smock-mill tiers (base diam 3.8m -> top 2.4m)
    const tiers = [
        { y0: 0.7, h: 1.85, rBot: 1.9, rTop: 1.65, wallColor: PALETTE.STONE_BRICK, trimColor: PALETTE.WOOD_DARK },
        { y0: 2.55, h: 1.85, rBot: 1.65, rTop: 1.4, wallColor: PALETTE.CLOTH, trimColor: PALETTE.WOOD_DARK },
        { y0: 4.4, h: 1.75, rBot: 1.4, rTop: 1.18, wallColor: PALETTE.WOOD_LIGHT, trimColor: PALETTE.WOOD_DARK }
    ];

    for (let ti = 0; ti < tiers.length; ti++) {
        const t = tiers[ti];
        const yMid = t.y0 + t.h * 0.5;
        for (let s = 0; s < 8; s++) {
            const ang = (s * Math.PI) / 4;
            const rMid = (t.rBot + t.rTop) * 0.5;
            const faceWBot = 2 * t.rBot * Math.tan(Math.PI / 8) * 1.04;
            const faceWTop = 2 * t.rTop * Math.tan(Math.PI / 8) * 1.04;
            const tilt = Math.atan2(t.rBot - t.rTop, t.h);
            const qSide = new THREE.Quaternion()
                .setFromAxisAngle(V3(0, 1, 0), ang)
                .multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), -tilt));

            const faceCenter = V3(Math.sin(ang) * rMid, yMid, Math.cos(ang) * rMid);
            c.taperedBox(faceCenter, faceWBot, 0.24, faceWTop, 0.24, t.h, t.wallColor, qSide, { shadeJitter: 0.05 });

            // Corner cant-post timber ribs
            const postAng = ang + Math.PI / 8;
            const qPost = new THREE.Quaternion()
                .setFromAxisAngle(V3(0, 1, 0), postAng)
                .multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), -tilt));
            c.box(
                V3(Math.sin(postAng) * (rMid + 0.04), yMid, Math.cos(postAng) * (rMid + 0.04)),
                V3(0.14, t.h + 0.08, 0.14),
                t.trimColor,
                qPost
            );

            // Shingle courses on upper two wooden tiers
            if (ti >= 1) {
                for (let row = 0; row < 4; row++) {
                    const ry = t.y0 + 0.22 + row * 0.4;
                    const rr = THREE.MathUtils.lerp(t.rBot, t.rTop, (ry - t.y0) / t.h) + 0.12;
                    for (let col = -1; col <= 1; col++) {
                        const sx = col * (faceWTop * 0.34);
                        const pShingle = V3(sx, ry, rr).applyAxisAngle(V3(0, 1, 0), ang);
                        c.box(pShingle, V3(faceWTop * 0.32, 0.32, 0.05), PALETTE.WOOD_DARK, qSide, { shadeJitter: 0.07 });
                    }
                }
            }
        }
        // Octagonal stringcourse collar ring between tiers
        c.torus(V3(0, t.y0 + t.h, 0), t.rTop + 0.06, 0.07, 4, 8, PALETTE.WOOD_DARK, EUL(Math.PI * 0.5, Math.PI / 8, 0));
    }

    // Arched stone doorway + mullioned windows
    CreateVoussoirArch(c, V3(0, 1.9, 1.85), 1.05, 0.36, 0, PALETTE.STONE_BRICK);
    for (let p = 0; p < 4; p++) {
        c.box(V3(-0.33 + p * 0.22, 1.35, 1.82), V3(0.2, 1.3, 0.08), PALETTE.WOOD_DARK);
    }
    AddMullionedWindow(c, V3(0, 3.45, 1.56), 0.68, 0.78, 0);
    AddMullionedWindow(c, V3(1.56, 3.45, 0), 0.68, 0.78, Math.PI * 0.5);
    AddMullionedWindow(c, V3(-1.56, 3.45, 0), 0.68, 0.78, -Math.PI * 0.5);

    // Boat-shaped rotating Cap (layered timber curb + 8 pitched overhanging shingle roof facets, never bare cone)
    c.cyl(V3(0, 6.22, 0), 1.42, 0.22, 8, PALETTE.WOOD_DARK);
    for (let s = 0; s < 8; s++) {
        const a = (s * Math.PI) / 4;
        c.wedge(V3(Math.sin(a) * 0.78, 7.05, Math.cos(a) * 0.78), V3(1.18, 1.65, 1.56), PALETTE.ROOF_TILE, EUL(0, a, 0), {
            allowCrystalRidge: true,
            normalIntensity: 0.16
        });
        c.box(V3(Math.sin(a) * 0.82, 7.12, Math.cos(a) * 0.82), V3(0.08, 1.82, 0.08), PALETTE.WOOD_DARK, EUL(-0.72, a, 0), { shadeJitter: 0.03 });
    }
    c.box(V3(0, 7.98, 0), V3(0.24, 0.32, 0.24), PALETTE.IRON_METAL);

    // Rear ground-reaching Tailpole with twin brace struts & hand-winch wheel (-Z side)
    c.box(V3(0, 3.65, -2.55), V3(0.16, 0.16, 6.4), PALETTE.WOOD_DARK, EUL(0.86, 0, 0));
    for (const sx of [-1, 1]) {
        c.box(V3(sx * 0.72, 2.75, -2.65), V3(0.1, 0.1, 3.4), PALETTE.WOOD_LIGHT, EUL(0.62, sx * -0.25, 0));
    }
    c.torus(V3(0, 1.45, -4.35), 0.36, 0.04, 4, 8, PALETTE.IRON_METAL, EUL(0, Math.PI * 0.5, 0));
    c.chain(V3(0, 1.45, -4.35), V3(0.5, 0.2, -4.55), 0.06, 6, 0.03, 0.01, PALETTE.IRON_METAL);

    // Kinematic Sail Cross (10-deg upward tilt, 4 tapered whips x 14 bars with weathertwist)
    const sailPivot = V3(0, 6.65, 1.55);
    const sailKC = c.createKinematicGroup('Windmill_SailCross', sailPivot, {
        type: 'rotate',
        axis: 'z',
        speed: -0.65,
        tiltX: -0.1745
    });
    BuildWindmillSailCross(sailKC, 3.45);

    // Grain sacks, millstone & cart wheel leaning at base
    for (let i = 0; i < 4; i++) {
        AddGrainSack(c, V3(-1.35 + i * 0.45, 0.92, 2.05 + (i % 2) * 0.25), i * 0.5, 0.95);
    }
    AddBulgedBarrel(c, V3(1.55, 1.09, 1.85), 0.3, 0.76);
    c.cyl(V3(1.85, 0.85, 0.85), 0.54, 0.2, 12, PALETTE.STONE_BRICK, EUL(0, 0, Math.PI * 0.42));

    c.addSocket('foundation', V3(0, 0, 0));
    c.addSocket('sails', sailPivot);
    c.addSocket('tailpole', V3(0, 1.45, -4.35));
    c.addSocket('entrance', V3(0, 0.7, 2.1));

    return c.compileToGroup('Building_03_Windmill');
}


/**
 * 4. LUMBER MILL & SAWMILL
 */
export function buildSawmill(seed = 404) {
    const c = new GeometryCollector(seed, 'LumberMill_Sawmill');

    // Heavy stone foundation plinth extending y = -0.8 to y = +0.5 (+0.3m wider per side)
    AddArchitecturalPlinth(c, 0, 0, 6.4, 4.8, 0.5, PALETTE.STONE_BASE);
    // Planked timber deck boards across platform
    for (let p = 0; p < 16; p++) {
        c.box(V3(-3.0 + p * 0.4, 0.54, 0), V3(0.37, 0.08, 4.9), PALETTE.WOOD_LIGHT, null, { shadeJitter: 0.07 });
    }

    // Open shed: 6 vertical timber posts on stone pads + knee braces + 4 cross-beams
    const postXs = [-3.0, 0.0, 3.0];
    const postZs = [-2.2, 2.2];
    for (const px of postXs) {
        for (const pz of postZs) {
            c.box(V3(px, 0.62, pz), V3(0.36, 0.16, 0.36), PALETTE.STONE_BRICK);
            c.box(V3(px, 2.1, pz), V3(0.24, 3.0, 0.24), PALETTE.WOOD_DARK);
            // Mortise dowel pegs
            c.cyl(V3(px, 3.35, pz + (pz > 0 ? 0.14 : -0.14)), 0.03, 0.08, 6, PALETTE.WOOD_LIGHT, EUL(Math.PI * 0.5, 0, 0));
        }
        // Tie cross-beam spanning Z
        c.box(V3(px, 3.55, 0), V3(0.24, 0.24, 4.7), PALETTE.WOOD_DARK);
        // Knee braces
        for (const sz of [-1, 1]) {
            c.box(V3(px, 3.1, sz * 1.85), V3(0.14, 0.85, 0.14), PALETTE.WOOD_LIGHT, EUL(sz * -0.78, 0, 0));
        }
    }
    // Longitudinal wall plates
    for (const pz of postZs) {
        c.box(V3(0, 3.55, pz), V3(6.4, 0.24, 0.24), PALETTE.WOOD_DARK);
    }

    // Half-height back board wall (-Z) for tool racks & shelter
    for (let b = 0; b < 8; b++) {
        c.box(V3(-2.62 + b * 0.75, 1.25, -2.2), V3(0.7, 1.35, 0.1), PALETTE.WOOD_LIGHT, null, { shadeJitter: 0.06 });
    }

    // Low-slope cedar shake gable roof over open shed
    AddGableRoof(c, V3(0, 3.65, 0), 6.6, 5.2, 1.45, PALETTE.WOOD_LIGHT, PALETTE.WOOD_DARK, null, {
        courses: 6,
        cols: 16,
        jitterDeg: 2.4
    });

    // Reciprocating Saw Sash, Underslung Flywheel, Pitman Arm, Railed Log Carriage & 20-tooth Ragwheel
    const flywheelKC = c.createKinematicGroup('Sawmill_Flywheel', V3(-0.35, 0.9, -0.35), {
        type: 'rotate',
        axis: 'z',
        speed: 3.2
    });
    const sashKC = c.createKinematicGroup('Sawmill_SawSash', V3(-0.35, 1.95, -0.35), {
        type: 'reciprocate',
        axis: 'y',
        speed: 6.4,
        amplitude: 0.32
    });
    BuildSawmillSashAndCarriage(c, flywheelKC, sashKC, V3(-0.35, 0.55, -0.35));

    // Angled Log Conveyor Ramp with 12 cylindrical rollers leading in from +X
    const rampOrigin = V3(3.6, 1.05, 2.4);
    const rampTilt = 0.28;
    const qRamp = new THREE.Quaternion().setFromEuler(EUL(rampTilt, 0, 0));
    for (const bx of [-0.48, 0.48]) {
        c.box(V3(rampOrigin.x + bx, rampOrigin.y, rampOrigin.z), V3(0.16, 0.2, 4.8), PALETTE.WOOD_DARK, qRamp);
    }
    // Support trestles for conveyor
    for (const rz of [0.8, 3.8]) {
        const ry = rampOrigin.y - (rz - rampOrigin.z) * Math.sin(rampTilt);
        for (const bx of [-0.48, 0.48]) {
            c.box(V3(rampOrigin.x + bx, ry * 0.5, rz), V3(0.14, ry, 0.14), PALETTE.WOOD_DARK);
        }
    }
    for (let r = 0; r < 12; r++) {
        const localZ = -2.1 + r * 0.38;
        const pRoller = V3(0, 0.14, localZ).applyQuaternion(qRamp).add(rampOrigin);
        c.cyl(pRoller, 0.08, 0.92, 8, PALETTE.WOOD_LIGHT, qRamp.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0, Math.PI * 0.5))));
    }

    // Pyramidal Log Stacks on cross-skids (bottom 4 -> mid 3 -> top 2 -> 1 = 10 logs) + stacked sawn planks
    const stackPos = V3(-2.15, 0.68, 3.15);
    c.box(V3(stackPos.x - 0.8, 0.58, stackPos.z), V3(0.14, 0.14, 2.2), PALETTE.WOOD_DARK);
    c.box(V3(stackPos.x + 0.8, 0.58, stackPos.z), V3(0.14, 0.14, 2.2), PALETTE.WOOD_DARK);
    for (let row = 0; row < 4; row++) {
        const count = 4 - row;
        for (let col = 0; col < count; col++) {
            const lx = stackPos.x + (col - (count - 1) * 0.5) * 0.46;
            const ly = stackPos.y + 0.18 + row * 0.4;
            c.cyl(V3(lx, ly, stackPos.z), 0.22, 2.45, 9, PALETTE.WOOD_DARK, EUL(0, 0, Math.PI * 0.5));
            // Exposed light-wood cut log ends
            c.cyl(V3(lx - 1.23, ly, stackPos.z), 0.19, 0.02, 9, PALETTE.WOOD_LIGHT, EUL(0, 0, Math.PI * 0.5));
            c.cyl(V3(lx + 1.23, ly, stackPos.z), 0.19, 0.02, 9, PALETTE.WOOD_LIGHT, EUL(0, 0, Math.PI * 0.5));
        }
    }

    // Stacked sawn timber planks beside shed (-X side)
    for (let layer = 0; layer < 5; layer++) {
        for (let b = 0; b < 4; b++) {
            c.box(V3(-3.85 + b * 0.24, 0.25 + layer * 0.12, -0.8), V3(0.2, 0.08, 2.4), PALETTE.WOOD_LIGHT, null, { shadeJitter: 0.07 });
        }
    }

    // Small side waterwheel driving the flywheel shaft
    const millWheelKC = c.createKinematicGroup('Sawmill_DriveWheel', V3(3.55, 1.35, -0.35), {
        type: 'rotate',
        axis: 'x',
        speed: 1.1
    });
    BuildWaterwheelRotor(millWheelKC, 1.25, 0.62);
    c.cyl(V3(1.5, 1.35, -0.35), 0.12, 4.2, 8, PALETTE.WOOD_DARK, EUL(0, 0, Math.PI * 0.5));

    c.addSocket('foundation', V3(0, 0, 0));
    c.addSocket('conveyor', V3(3.6, 0.5, 4.8));
    c.addSocket('logstack', stackPos);
    c.addSocket('entrance', V3(0, 0.5, 2.6));

    return c.compileToGroup('Building_04_Sawmill');
}