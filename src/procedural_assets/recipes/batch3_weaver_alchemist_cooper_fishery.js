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
    AddBulgedBarrel,
    BuildAlembicAndWormTub
} from '../MicroDetails.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const EUL = (x, y, z) => new THREE.Euler(x, y, z);

/**
 * 9. WEAVER & CLOTHIER
 */
export function buildWeaver(seed = 909) {
    const c = new GeometryCollector(seed, 'Weaver_Clothier');

    // Stone plinth extending y = -0.8 to +0.5 (+0.3m wider per side)
    AddArchitecturalPlinth(c, 0, 0, 6.4, 5.0, 0.5, PALETTE.STONE_BASE);

    // Main Thatch-Roofed Timber-Frame Weaving Workshop on -Z / -X side
    c.box(V3(-0.7, 1.85, -0.7), V3(4.6, 2.7, 3.4), PALETTE.CLOTH);
    AddTimberJoineryWall(c, V3(-0.7, 1.85, 1.02), 4.6, 2.7, 0, { panels: 3 });
    AddTimberJoineryWall(c, V3(-0.7, 1.85, -2.42), 4.6, 2.7, Math.PI, { panels: 3 });
    AddTimberJoineryWall(c, V3(-3.02, 1.85, -0.7), 3.4, 2.7, -Math.PI * 0.5, { panels: 2 });
    AddTimberJoineryWall(c, V3(1.62, 1.85, -0.7), 3.4, 2.7, Math.PI * 0.5, { panels: 2 });

    // Open porch overhang along +Z front for loom visibility
    for (const px of [-2.85, -0.7, 1.45]) {
        c.box(V3(px, 1.65, 2.2), V3(0.2, 2.3, 0.2), PALETTE.WOOD_DARK);
    }
    c.box(V3(-0.7, 2.75, 2.2), V3(4.6, 0.18, 0.22), PALETTE.WOOD_DARK);
    for (let a = 0; a < 9; a++) {
        c.box(V3(-2.75 + a * 0.51, 2.85, 1.62), V3(0.47, 0.06, 1.4), PALETTE.THATCH, EUL(0.24, 0, 0), { shadeJitter: 0.07 });
    }

    CreateVoussoirArch(c, V3(-1.85, 1.9, 1.05), 1.05, 0.34, 0, PALETTE.STONE_BRICK);
    for (let p = 0; p < 4; p++) {
        c.box(V3(-2.18 + p * 0.22, 1.35, 1.0), V3(0.2, 1.45, 0.08), PALETTE.WOOD_DARK);
    }
    AddMullionedWindow(c, V3(0.4, 1.95, 1.12), 1.05, 0.9, 0);
    AddMullionedWindow(c, V3(-3.16, 1.95, -0.7), 0.8, 0.85, -Math.PI * 0.5);

    AddGableRoof(c, V3(-0.7, 3.2, -0.7), 5.0, 3.9, 1.95, PALETTE.THATCH, PALETTE.WOOD_DARK, PALETTE.CLOTH, {
        courses: 7,
        cols: 12,
        jitterDeg: 2.5
    });
    AddStoneChimney(c, V3(-2.5, 0.5, -2.0), 0.88, 0.88, 4.7);

    // Full Treadle Weaving Loom under porch (8+ interlocking frame beams, warp/cloth roll cylinders, heddle bars & woven cloth sheet)
    const lx = 0.25;
    const lz = 1.68;
    for (const sx of [-0.68, 0.68]) {
        for (const sz of [-0.42, 0.42]) {
            c.box(V3(lx + sx, 1.25, lz + sz), V3(0.09, 1.5, 0.09), PALETTE.WOOD_DARK);
        }
        c.box(V3(lx + sx, 1.98, lz), V3(0.09, 0.09, 0.95), PALETTE.WOOD_DARK);
        c.box(V3(lx + sx, 0.92, lz), V3(0.09, 0.09, 0.95), PALETTE.WOOD_DARK);
    }
    c.box(V3(lx, 1.98, lz - 0.42), V3(1.45, 0.1, 0.1), PALETTE.WOOD_DARK);
    c.box(V3(lx, 1.98, lz + 0.42), V3(1.45, 0.1, 0.1), PALETTE.WOOD_DARK);
    // Warp beam & cloth beam cylinders
    c.cyl(V3(lx, 1.25, lz - 0.38), 0.11, 1.32, 10, PALETTE.CLOTH, EUL(0, 0, Math.PI * 0.5));
    c.cyl(V3(lx, 1.15, lz + 0.38), 0.12, 1.32, 10, PALETTE.DYE_INDIGO, EUL(0, 0, Math.PI * 0.5));
    // Vertical warp threads & beater reed + woven cloth sheet
    for (let t = 0; t < 12; t++) {
        c.box(V3(lx - 0.52 + t * 0.095, 1.32, lz - 0.12), V3(0.015, 0.02, 0.52), PALETTE.CLOTH);
    }
    c.box(V3(lx, 1.26, lz + 0.15), V3(1.12, 0.03, 0.45), PALETTE.DYE_INDIGO, EUL(-0.18, 0, 0));
    c.box(V3(lx, 1.55, lz), V3(1.25, 0.07, 0.05), PALETTE.WOOD_LIGHT);
    // Treadle pedals
    for (const tx of [-0.15, 0.15]) {
        c.box(V3(lx + tx, 0.62, lz + 0.1), V3(0.12, 0.04, 0.52), PALETTE.WOOD_LIGHT, EUL(0.12, 0, 0));
    }

    // Dye Yard (+X side): 3 staved wooden Dye Vats with indigo, crimson, ochre dye liquids
    const dyeColors = [PALETTE.DYE_INDIGO, PALETTE.DYE_CRIMSON, PALETTE.DYE_OCHRE];
    const dyePos = [V3(2.45, 0.5, -1.35), V3(2.45, 0.5, -0.15), V3(2.45, 0.5, 1.05)];
    for (let d = 0; d < 3; d++) {
        const dp = dyePos[d];
        for (let s = 0; s < 10; s++) {
            const ang = (s / 10) * Math.PI * 2;
            c.box(V3(dp.x + Math.sin(ang) * 0.44, dp.y + 0.4, dp.z + Math.cos(ang) * 0.44), V3(0.27, 0.8, 0.05), PALETTE.WOOD_LIGHT, EUL(0, ang, 0));
        }
        c.cyl(V3(dp.x, dp.y + 0.06, dp.z), 0.44, 0.08, 10, PALETTE.WOOD_DARK);
        c.torus(V3(dp.x, dp.y + 0.22, dp.z), 0.47, 0.02, 4, 10, PALETTE.IRON_METAL, EUL(Math.PI * 0.5, 0, 0));
        c.torus(V3(dp.x, dp.y + 0.62, dp.z), 0.47, 0.02, 4, 10, PALETTE.IRON_METAL, EUL(Math.PI * 0.5, 0, 0));
        c.cyl(V3(dp.x, dp.y + 0.68, dp.z), 0.41, 0.04, 10, dyeColors[d], null, { translucent: true });
    }

    // Cloth Drying Lines: 2 timber post assemblies with rope lines & hanging dyed cloth banners
    for (const rz of [1.85, 2.55]) {
        const rx0 = 1.65;
        const rx1 = 3.25;
        c.box(V3(rx0, 1.45, rz), V3(0.11, 1.9, 0.11), PALETTE.WOOD_DARK);
        c.box(V3(rx1, 1.45, rz), V3(0.11, 1.9, 0.11), PALETTE.WOOD_DARK);
        c.chain(V3(rx0, 2.25, rz), V3(rx1, 2.25, rz), 0.1, 8, 0.025, 0.008, PALETTE.ROPE);
        for (let cl = 0; cl < 3; cl++) {
            const cx = rx0 + 0.35 + cl * 0.45;
            c.box(V3(cx, 1.62, rz), V3(0.36, 1.05, 0.025), dyeColors[(cl + (rz > 2 ? 1 : 0)) % 3], EUL(0.08 * (cl % 2 ? 1 : -1), 0, 0));
        }
    }

    // Stacked bolt-rolls of dyed cloth & wool crates
    for (let r = 0; r < 4; r++) {
        c.cyl(V3(-1.85 + r * 0.24, 0.64, 1.85), 0.1, 0.72, 8, dyeColors[r % 3], EUL(Math.PI * 0.5, 0, 0));
    }
    AddBulgedBarrel(c, V3(-2.65, 0.89, 1.55), 0.28, 0.74);
    AddCrate(c, V3(1.55, 0.78, -2.05), 0.54, 0.2);

    c.addSocket('foundation', V3(0, 0, 0));
    c.addSocket('loom', V3(lx, 0.5, lz));
    c.addSocket('dyeyard', V3(2.45, 0.5, 0));
    c.addSocket('entrance', V3(-1.85, 0.5, 2.5));

    return c.compileToGroup('Building_09_Weaver');
}


/**
 * 10. ALCHEMIST & APOTHECARY
 */
export function buildAlchemist(seed = 1010) {
    const c = new GeometryCollector(seed, 'Alchemist_Apothecary');

    // Stone foundation plinth extending y = -0.8 to +0.6 (+0.3m wider per side)
    AddArchitecturalPlinth(c, 0, 0, 6.2, 4.8, 0.6, PALETTE.STONE_BASE);
    c.box(V3(-0.6, 0.18, 2.85), V3(1.6, 0.36, 0.55), PALETTE.STONE_BRICK);

    // Ground floor masonry cottage (4.4 x 2.4 x 4.2m)
    c.box(V3(-0.6, 1.8, -0.2), V3(4.2, 2.4, 4.0), PALETTE.STONE_BASE);
    AddCornerQuoins(c, -0.6, -0.2, 4.3, 4.1, 0.6, 3.0, 6, PALETTE.STONE_BRICK);

    CreateVoussoirArch(c, V3(-0.6, 1.95, 1.82), 1.15, 0.36, 0, PALETTE.STONE_BRICK);
    for (let p = 0; p < 4; p++) {
        c.box(V3(-0.93 + p * 0.22, 1.38, 1.76), V3(0.2, 1.5, 0.08), PALETTE.WOOD_DARK);
    }
    AddMullionedWindow(c, V3(-1.95, 1.95, 1.84), 0.72, 0.85, 0);
    AddMullionedWindow(c, V3(0.75, 1.95, 1.84), 0.72, 0.85, 0);

    // Jetty corbels + overhanging upper timber laboratory story
    AddJettyCorbels(c, -0.6, -0.2, 3.02, 4.2, 5, 2.08, 0);
    AddJettyCorbels(c, -0.6, -0.2, 3.02, 4.2, 5, 2.08, Math.PI);
    AddTimberJoineryWall(c, V3(-0.6, 4.0, 1.96), 4.5, 2.0, 0, { panels: 3 });
    AddTimberJoineryWall(c, V3(-0.6, 4.0, -2.36), 4.5, 2.0, Math.PI, { panels: 3 });
    AddTimberJoineryWall(c, V3(-2.85, 4.0, -0.2), 4.32, 2.0, -Math.PI * 0.5, { panels: 3 });
    AddTimberJoineryWall(c, V3(1.65, 4.0, -0.2), 4.32, 2.0, Math.PI * 0.5, { panels: 3 });
    AddMullionedWindow(c, V3(-0.6, 4.0, 2.08), 0.95, 0.95, 0);

    // Steep multi-level roof + 2 dormer window boxes + skewed stone chimney
    AddGableRoof(c, V3(-0.6, 5.0, -0.2), 4.8, 4.6, 2.35, PALETTE.STONE_BASE, PALETTE.WOOD_DARK, PALETTE.CLOTH, {
        courses: 8,
        cols: 12,
        jitterDeg: 2.2
    });

    // 2 Dormer Window Boxes protruding from front roof slope
    for (const dx of [-1.65, 0.45]) {
        c.box(V3(dx, 5.75, 1.35), V3(0.95, 0.95, 1.1), PALETTE.CLOTH);
        c.box(V3(dx - 0.46, 5.75, 1.35), V3(0.08, 0.95, 1.12), PALETTE.WOOD_DARK);
        c.box(V3(dx + 0.46, 5.75, 1.35), V3(0.08, 0.95, 1.12), PALETTE.WOOD_DARK);
        c.wedge(V3(dx - 0.28, 6.45, 1.35), V3(1.22, 0.48, 0.56), PALETTE.ROOF_TILE, EUL(0, -Math.PI * 0.5, 0));
        c.wedge(V3(dx + 0.28, 6.45, 1.35), V3(1.22, 0.48, 0.56), PALETTE.ROOF_TILE, EUL(0, Math.PI * 0.5, 0));
        AddMullionedWindow(c, V3(dx, 5.72, 1.92), 0.58, 0.62, 0);
    }

    // Skewed Stone Chimney + 3 Copper Vent Pipes
    AddStoneChimney(c, V3(-2.35, 3.0, -1.65), 0.96, 0.96, 4.9, PALETTE.STONE_BRICK);
    c.box(V3(-2.35, 6.8, -1.65), V3(0.75, 1.3, 0.75), PALETTE.BRICK, EUL(0.06, 0.14, -0.05));
    for (let vp = 0; vp < 3; vp++) {
        const vx = -1.15 + vp * 0.72;
        c.cyl(V3(vx, 6.75 + vp * 0.2, -0.85), 0.08, 1.4, 8, PALETTE.COPPER);
        c.cone(V3(vx, 7.52 + vp * 0.2, -0.85), 0.16, 0.04, 0.22, 8, PALETTE.COPPER);
    }

    // Onion-dome Copper Alembic Still + Swan-neck Pipe + Open-top Worm Tub with 3.5-turn Helix Coil on +X Terrace
    BuildAlembicAndWormTub(c, V3(2.35, 0.6, 0.55), 0);

    // Herb Greenhouse Extension on +X rear corner (timber frame + translucent glass roof & walls + planter boxes)
    const gx = 2.45;
    const gz = -1.45;
    c.box(V3(gx, 0.85, gz), V3(1.75, 0.5, 1.65), PALETTE.STONE_BRICK);
    for (const sx of [-0.82, 0.82]) {
        for (const sz of [-0.76, 0.76]) {
            c.box(V3(gx + sx, 1.55, gz + sz), V3(0.08, 1.1, 0.08), PALETTE.WOOD_DARK);
        }
    }
    c.plane(V3(gx, 1.55, gz + 0.76), V3(1.55, 0.02, 1.0), PALETTE.GLASS, EUL(Math.PI * 0.5, 0, 0), { translucent: true });
    c.plane(V3(gx + 0.82, 1.55, gz), V3(1.45, 0.02, 1.0), PALETTE.GLASS, EUL(Math.PI * 0.5, Math.PI * 0.5, 0), { translucent: true });
    c.plane(V3(gx, 2.25, gz), V3(1.75, 0.02, 1.75), PALETTE.GLASS, EUL(0.28, 0, 0), { translucent: true });
    // Herb beds inside greenhouse
    for (let h = 0; h < 6; h++) {
        c.pyramid(
            V3(gx - 0.5 + (h % 3) * 0.48, 1.22, gz - 0.3 + Math.floor(h / 3) * 0.55),
            V3(0.24, 0.28, 0.24),
            PALETTE.HERB_GREEN,
            EUL(0, h * 0.5, 0)
        );
    }

    // Herb Drying Racks + Potion Shelf Table outside front (+Z)
    c.box(V3(0.75, 1.12, 2.25), V3(1.35, 0.08, 0.55), PALETTE.WOOD_LIGHT);
    c.box(V3(0.2, 0.85, 2.25), V3(0.09, 0.5, 0.45), PALETTE.WOOD_DARK);
    c.box(V3(1.3, 0.85, 2.25), V3(0.09, 0.5, 0.45), PALETTE.WOOD_DARK);
    for (let p = 0; p < 5; p++) {
        c.cyl(V3(0.28 + p * 0.23, 1.28, 2.25), 0.055, 0.22, 6, p % 2 === 0 ? PALETTE.POTION_TEAL : PALETTE.DYE_CRIMSON, null, { translucent: true });
    }
    // Hanging dried herb bundles under eaves
    c.box(V3(-1.75, 2.65, 2.02), V3(1.2, 0.05, 0.05), PALETTE.WOOD_DARK);
    for (let hb = 0; hb < 5; hb++) {
        c.cone(V3(-2.15 + hb * 0.2, 2.45, 2.02), 0.02, 0.09, 0.3, 6, PALETTE.HERB_GREEN);
    }
    AddBulgedBarrel(c, V3(-2.25, 0.99, 2.15), 0.28, 0.72);
    AddCrate(c, V3(-2.75, 0.86, 1.55), 0.5, 0.25);

    c.addSocket('foundation', V3(0, 0, 0));
    c.addSocket('alembic', V3(2.35, 0.6, 0.55));
    c.addSocket('chimney', V3(-2.35, 7.9, -1.65));
    c.addSocket('entrance', V3(-0.6, 0.6, 2.6));

    return c.compileToGroup('Building_10_Alchemist');
}


/**
 * 11. COOPERAGE & CARTSMITH
 */
export function buildCooperage(seed = 1111) {
    const c = new GeometryCollector(seed, 'Cooperage_Cartsmith');

    // Stone foundation plinth extending y = -0.8 to +0.5 (+0.3m wider per side)
    AddArchitecturalPlinth(c, 0, 0, 6.6, 5.0, 0.5, PALETTE.STONE_BASE);

    // L-shaped open-air workshop on timber posts + enclosed rear tool shop (-Z / -X)
    c.box(V3(-1.35, 1.8, -1.95), V3(3.8, 2.6, 0.4), PALETTE.STONE_BASE);
    c.box(V3(-3.05, 1.8, -0.45), V3(0.4, 2.6, 3.4), PALETTE.STONE_BASE);
    AddTimberJoineryWall(c, V3(-1.35, 1.8, 0.95), 3.4, 2.6, 0, { panels: 3 });
    CreateVoussoirArch(c, V3(-1.35, 1.85, 1.02), 1.15, 0.34, 0, PALETTE.STONE_BRICK);
    for (let p = 0; p < 4; p++) {
        c.box(V3(-1.68 + p * 0.22, 1.32, 0.98), V3(0.2, 1.45, 0.08), PALETTE.WOOD_DARK);
    }
    AddMullionedWindow(c, V3(-3.28, 1.9, -0.45), 0.76, 0.85, -Math.PI * 0.5);

    // Extended open-air cartwright roof on +X & +Z posts
    for (const [px, pz] of [[-3.05, 2.25], [-0.85, 2.25], [1.35, 2.25], [3.15, 2.25], [3.15, -0.1], [3.15, -2.0]]) {
        c.box(V3(px, 0.58, pz), V3(0.32, 0.16, 0.32), PALETTE.STONE_BRICK);
        c.box(V3(px, 1.85, pz), V3(0.22, 2.5, 0.22), PALETTE.WOOD_DARK);
    }
    c.box(V3(0.05, 3.1, 2.25), V3(6.6, 0.22, 0.22), PALETTE.WOOD_DARK);
    c.box(V3(3.15, 3.1, 0.1), V3(0.22, 0.22, 4.6), PALETTE.WOOD_DARK);

    // Shingled workshop roof + stone chimney
    AddGableRoof(c, V3(0, 3.15, -0.2), 6.7, 5.0, 1.75, PALETTE.ROOF_TILE, PALETTE.WOOD_DARK, PALETTE.CLOTH, {
        courses: 6,
        cols: 15,
        jitterDeg: 2.0
    });
    AddStoneChimney(c, V3(-2.45, 0.5, -1.6), 0.92, 0.92, 4.8);

    // Barrel-making cresset hearth (firebox + stave-bending frame + half-built splayed barrel + iron hoop rack)
    const cx = -1.65;
    const cz = 1.65;
    c.cyl(V3(cx, 0.72, cz), 0.32, 0.44, 8, PALETTE.IRON_METAL);
    c.cyl(V3(cx, 0.92, cz), 0.26, 0.08, 8, PALETTE.EMBER);
    // Half-built barrel in truss hoop with splayed staves fanning upward
    for (let s = 0; s < 12; s++) {
        const ang = (s / 12) * Math.PI * 2;
        c.box(
            V3(cx + Math.sin(ang) * 0.48, 0.92, cz + Math.cos(ang) * 0.48),
            V3(0.14, 0.84, 0.045),
            PALETTE.WOOD_LIGHT,
            EUL(-0.24, ang, 0),
            { shadeJitter: 0.06 }
        );
    }
    c.torus(V3(cx, 0.65, cz), 0.46, 0.025, 4, 10, PALETTE.IRON_METAL, EUL(Math.PI * 0.5, 0, 0));
    // Hanging iron hoop bending rack on post
    for (let h = 0; h < 4; h++) {
        c.torus(V3(-0.75, 1.45 - h * 0.12, 2.15), 0.28 + h * 0.03, 0.02, 4, 8, PALETTE.IRON_METAL);
    }

    // Complete 12-stave finished barrels stacked on rack & beside cresset
    AddBulgedBarrel(c, V3(-2.6, 0.89, 1.55), 0.3, 0.76);
    AddBulgedBarrel(c, V3(-2.6, 0.89, 2.25), 0.3, 0.76);
    AddBulgedBarrel(c, V3(-0.25, 0.84, 1.55), 0.28, 0.7, EUL(Math.PI * 0.5, 0.3, 0));

    // Detailed Cart/Wagon Assembly on +X bay: chassis frame, shafts, bolsters, bed planks, and 4 spoke-and-rim wheels
    const wx = 1.65;
    const wz = 0.25;
    // Twin axles + 4 spoked iron-tired wheels (8 spokes + 8 felloes + iron tire torus + hub)
    for (const az of [-0.72, 0.72]) {
        c.box(V3(wx, 0.94, wz + az), V3(1.55, 0.1, 0.1), PALETTE.WOOD_DARK);
        for (const side of [-1, 1]) {
            const wheelCenter = V3(wx + side * 0.82, 0.94, wz + az);
            const wheelR = 0.42;
            c.cyl(wheelCenter, 0.11, 0.18, 8, PALETTE.WOOD_DARK, EUL(0, 0, Math.PI * 0.5));
            c.torus(wheelCenter, wheelR, 0.045, 4, 10, PALETTE.WOOD_LIGHT, EUL(0, Math.PI * 0.5, 0));
            c.torus(wheelCenter, wheelR + 0.035, 0.022, 4, 10, PALETTE.IRON_METAL, EUL(0, Math.PI * 0.5, 0));
            for (let sp = 0; sp < 8; sp++) {
                const a = (sp / 8) * Math.PI * 2;
                c.box(wheelCenter, V3(0.04, wheelR * 1.9, 0.045), PALETTE.WOOD_LIGHT, EUL(a, 0, 0));
            }
        }
    }
    // Wagon bed frame, side rails, slats & hitch shafts
    c.box(V3(wx, 1.06, wz), V3(1.18, 0.1, 2.15), PALETTE.WOOD_LIGHT);
    for (const sx of [-0.56, 0.56]) {
        c.box(V3(wx + sx, 1.38, wz), V3(0.07, 0.08, 2.15), PALETTE.WOOD_DARK);
        for (let st = -2; st <= 2; st++) {
            c.box(V3(wx + sx, 1.22, wz + st * 0.42), V3(0.06, 0.34, 0.07), PALETTE.WOOD_DARK);
        }
        // Front hitch shafts
        c.box(V3(wx + sx * 0.65, 0.88, wz + 1.55), V3(0.08, 0.08, 1.25), PALETTE.WOOD_DARK, EUL(0.24, 0, 0));
    }

    // Extra spoked Cartwheels leaning against wheelwright rack (+X side)
    for (let w = 0; w < 3; w++) {
        const wc = V3(2.85, 0.96, -1.25 + w * 0.55);
        c.cyl(wc, 0.1, 0.14, 8, PALETTE.WOOD_DARK, EUL(0, 0.25, Math.PI * 0.5));
        c.torus(wc, 0.44, 0.045, 4, 10, PALETTE.WOOD_LIGHT, EUL(0, Math.PI * 0.5 + 0.25, 0));
        c.torus(wc, 0.47, 0.02, 4, 10, PALETTE.IRON_METAL, EUL(0, Math.PI * 0.5 + 0.25, 0));
        for (let sp = 0; sp < 8; sp++) {
            const a = (sp / 8) * Math.PI * 2;
            c.box(wc, V3(0.04, 0.84, 0.04), PALETTE.WOOD_LIGHT, EUL(a, 0.25, 0));
        }
    }
    AddCrate(c, V3(0.45, 0.78, -1.45), 0.54, 0.25);

    c.addSocket('foundation', V3(0, 0, 0));
    c.addSocket('wagon', V3(wx, 0.5, wz));
    c.addSocket('chimney', V3(-2.45, 5.3, -1.6));
    c.addSocket('entrance', V3(0, 0.5, 2.7));

    return c.compileToGroup('Building_11_Cooperage');
}


/**
 * 12. FISHERY & SMOKEHOUSE
 */
export function buildFishery(seed = 1212) {
    const c = new GeometryCollector(seed, 'Fishery_Smokehouse');

    // Shoreline stone bank extending to y = -0.8 + translucent water basin
    c.box(V3(0, -0.24, -1.65), V3(7.4, 1.12, 3.0), PALETTE.STONE_BASE);
    c.plane(V3(0, 0.12, 1.45), V3(7.2, 0.02, 4.2), PALETTE.WATER, null, { translucent: true, shadeJitter: 0.02 });

    // 14 Weathered vertical piling cylinders + diagonal cross-bracing beneath stilted dock platform
    const pilingXs = [-3.0, -1.5, 0.0, 1.5, 3.0];
    const pilingZs = [-0.4, 1.35, 2.95];
    for (const px of pilingXs) {
        for (const pz of pilingZs) {
            if (pz > 2.5 && (px === -1.5 || px === 1.5)) continue;
            c.cyl(V3(px, 0.62, pz), 0.14, 1.25, 8, PALETTE.WOOD_DARK);
            if (pz >= 1.35) {
                c.cyl(V3(px, 1.32, pz), 0.16, 0.34, 8, PALETTE.WOOD_DARK);
                c.helix(V3(px, 1.24, pz), 0.17, 0.02, 0.16, 2.5, 8, PALETTE.ROPE);
            }
        }
    }
    for (const px of [-3.0, 0.0, 3.0]) {
        c.box(V3(px, 0.55, 0.5), V3(0.08, 0.1, 1.95), PALETTE.WOOD_LIGHT, EUL(0.42, 0, 0));
        c.box(V3(px, 0.55, 0.5), V3(0.08, 0.1, 1.95), PALETTE.WOOD_LIGHT, EUL(-0.42, 0, 0));
    }

    // Stilted dock planking deck + T-pier finger walkway
    c.box(V3(0, 1.05, 0.25), V3(6.6, 0.12, 2.8), PALETTE.WOOD_DARK);
    for (let p = 0; p < 18; p++) {
        c.box(V3(-3.08 + p * 0.36, 1.14, 0.25), V3(0.32, 0.06, 2.75), PALETTE.WOOD_LIGHT, null, { shadeJitter: 0.07 });
    }
    c.box(V3(0, 1.05, 2.35), V3(2.4, 0.12, 1.6), PALETTE.WOOD_DARK);
    for (let p = 0; p < 7; p++) {
        c.box(V3(-1.05 + p * 0.35, 1.14, 2.35), V3(0.31, 0.06, 1.55), PALETTE.WOOD_LIGHT, null, { shadeJitter: 0.07 });
    }
    for (let p = 0; p < 8; p++) {
        c.box(V3(-1.2 + p * 0.34, 0.72, -1.65), V3(0.3, 0.08, 1.2), PALETTE.WOOD_LIGHT, EUL(0.32, 0, 0));
    }

    // Tall Narrow Vertical Timber Smokehouse on -X / -Z deck with steep vented roof & cupola louvres
    const sx = -1.65;
    const sz = -0.35;
    c.box(V3(sx, 1.35, sz), V3(2.4, 0.45, 2.2), PALETTE.STONE_BASE);
    AddTimberJoineryWall(c, V3(sx, 2.75, sz + 1.05), 2.35, 2.4, 0, { panels: 2, plasterColor: PALETTE.WOOD_LIGHT });
    AddTimberJoineryWall(c, V3(sx, 2.75, sz - 1.05), 2.35, 2.4, Math.PI, { panels: 2, plasterColor: PALETTE.WOOD_LIGHT });
    AddTimberJoineryWall(c, V3(sx - 1.18, 2.75, sz), 2.1, 2.4, -Math.PI * 0.5, { panels: 2, plasterColor: PALETTE.WOOD_LIGHT });
    AddTimberJoineryWall(c, V3(sx + 1.18, 2.75, sz), 2.1, 2.4, Math.PI * 0.5, { panels: 2, plasterColor: PALETTE.WOOD_LIGHT });

    for (let p = 0; p < 4; p++) {
        c.box(V3(sx - 0.33 + p * 0.22, 2.35, sz + 1.16), V3(0.2, 1.55, 0.07), PALETTE.WOOD_DARK);
    }
    c.box(V3(sx, 2.65, sz + 1.2), V3(0.82, 0.06, 0.03), PALETTE.IRON_METAL);
    c.box(V3(sx, 1.95, sz + 1.2), V3(0.82, 0.06, 0.03), PALETTE.IRON_METAL);


    // Steep shingled smokehouse roof + vented louver cupola + tall stone smoke chimney
    AddGableRoof(c, V3(sx, 3.95, sz), 2.7, 2.5, 1.75, PALETTE.WOOD_DARK, PALETTE.WOOD_LIGHT, PALETTE.WOOD_LIGHT, {
        courses: 6,
        cols: 8,
        jitterDeg: 2.2
    });
    c.box(V3(sx, 5.75, sz), V3(0.68, 0.55, 0.68), PALETTE.WOOD_DARK);
    for (let lv = 0; lv < 3; lv++) {
        c.box(V3(sx, 5.6 + lv * 0.14, sz + 0.35), V3(0.54, 0.04, 0.08), PALETTE.WOOD_LIGHT, EUL(0.45, 0, 0));
        c.box(V3(sx, 5.6 + lv * 0.14, sz - 0.35), V3(0.54, 0.04, 0.08), PALETTE.WOOD_LIGHT, EUL(-0.45, 0, 0));
    }
    c.pyramid(V3(sx, 6.22, sz), V3(0.84, 0.42, 0.84), PALETTE.ROOF_TILE);
    AddStoneChimney(c, V3(sx - 0.85, 1.35, sz - 0.72), 0.78, 0.78, 4.4);

    // Processing Shed / Gutting Bench on +X deck
    const px0 = 1.65;
    c.box(V3(px0, 1.58, -0.25), V3(1.9, 0.1, 0.85), PALETTE.WOOD_LIGHT);
    for (const lx of [-0.8, 0.8]) {
        for (const lz of [-0.32, 0.32]) {
            c.box(V3(px0 + lx, 1.35, -0.25 + lz), V3(0.09, 0.44, 0.09), PALETTE.WOOD_DARK);
        }
    }
    // 2 Slatted A-Frame Fish Drying Racks with hanging silver fish primitives
    for (const rx of [0.95, 2.35]) {
        const rz = 0.95;
        for (const szOff of [-0.45, 0.45]) {
            c.box(V3(rx - 0.2, 1.75, rz + szOff), V3(0.08, 1.25, 0.08), PALETTE.WOOD_DARK, EUL(0, 0, -0.24));
            c.box(V3(rx + 0.2, 1.75, rz + szOff), V3(0.08, 1.25, 0.08), PALETTE.WOOD_DARK, EUL(0, 0, 0.24));
        }
        c.cyl(V3(rx, 2.32, rz), 0.04, 1.25, 8, PALETTE.WOOD_DARK, EUL(Math.PI * 0.5, 0, 0));
        c.cyl(V3(rx, 1.88, rz), 0.035, 1.25, 8, PALETTE.WOOD_LIGHT, EUL(Math.PI * 0.5, 0, 0));
        for (let f = 0; f < 5; f++) {
            const fz = rz - 0.38 + f * 0.19;
            c.taperedBox(V3(rx, 2.08, fz), 0.04, 0.09, 0.02, 0.04, 0.28, PALETTE.FISH_SILVER);
            c.wedge(V3(rx, 2.24, fz), V3(0.03, 0.08, 0.08), PALETTE.FISH_SILVER, EUL(Math.PI, 0, 0));
        }
    }

    // Coiled mooring rope on pier + salted-fish barrels + crates + moored skiff
    c.helix(V3(-0.75, 1.24, 2.55), 0.2, 0.026, 0.12, 3.0, 8, PALETTE.ROPE);
    AddBulgedBarrel(c, V3(2.65, 1.54, -0.65), 0.28, 0.72);
    AddBulgedBarrel(c, V3(2.05, 1.54, -0.85), 0.28, 0.72);
    AddCrate(c, V3(-0.15, 1.44, -0.55), 0.54, 0.3);
    AddCrate(c, V3(0.52, 1.44, -0.55), 0.52, -0.15);

    const bx = 2.05;
    const bz = 2.45;
    c.taperedBox(V3(bx, 0.28, bz), 0.65, 1.65, 0.92, 2.15, 0.38, PALETTE.WOOD_LIGHT, EUL(0, 0.18, 0));
    c.box(V3(bx, 0.38, bz), V3(0.72, 0.06, 0.22), PALETTE.WOOD_DARK, EUL(0, 0.18, 0));
    c.chain(V3(1.2, 1.25, 2.85), V3(bx - 0.25, 0.46, bz + 0.85), 0.14, 7, 0.028, 0.01, PALETTE.ROPE);

    c.addSocket('foundation', V3(0, 0, 0));
    c.addSocket('dock', V3(0, 1.14, 3.15));
    c.addSocket('chimney', V3(sx - 0.85, 5.75, sz - 0.72));
    c.addSocket('smokehouse', V3(sx, 1.14, sz));

    return c.compileToGroup('Building_12_Fishery');
}