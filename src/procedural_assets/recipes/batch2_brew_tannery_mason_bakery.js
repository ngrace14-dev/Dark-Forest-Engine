import * as THREE from 'three';
import { PALETTE } from '../PrimitiveFactory.js';
import { GeometryCollector } from '../GeometryComposer.js';
import {
    AddArchitecturalPlinth,
    AddCornerQuoins,
    CreateVoussoirArch,
    AddGableRoof,
    AddTimberJoineryWall,
    AddMullionedWindow,
    AddStoneChimney,
    AddCrate,
    AddGrainSack,
    AddBulgedBarrel,
    BuildTreadwheelCrane
} from '../MicroDetails.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const EUL = (x, y, z) => new THREE.Euler(x, y, z);

/**
 * 5. BREWERY & MALT HOUSE
 */
export function buildBrewery(seed = 505) {
    const c = new GeometryCollector(seed, 'Brewery_MaltHouse');

    // Stone plinth extending y = -0.8 to y = +0.6 (+0.3m wider per side)
    AddArchitecturalPlinth(c, 0, 0, 6.2, 4.8, 0.6, PALETTE.STONE_BASE);

    // Main Malt House brick hall on -X side (4.0 x 2.8 x 4.4m) + upper timber loft
    c.box(V3(-1.1, 2.0, 0), V3(4.0, 2.8, 4.4), PALETTE.BRICK);
    AddCornerQuoins(c, -1.1, 0, 4.1, 4.5, 0.6, 3.4, 6, PALETTE.STONE_BRICK);
    AddTimberJoineryWall(c, V3(-1.1, 4.1, 2.22), 4.1, 1.4, 0, { panels: 3 });
    AddTimberJoineryWall(c, V3(-1.1, 4.1, -2.22), 4.1, 1.4, Math.PI, { panels: 3 });
    AddTimberJoineryWall(c, V3(-3.12, 4.1, 0), 4.4, 1.4, -Math.PI * 0.5, { panels: 3 });
    AddTimberJoineryWall(c, V3(0.92, 4.1, 0), 4.4, 1.4, Math.PI * 0.5, { panels: 3 });

    // Arched cellar doorway & windows
    CreateVoussoirArch(c, V3(-1.1, 1.95, 2.22), 1.25, 0.4, 0, PALETTE.STONE_BRICK);
    for (let p = 0; p < 5; p++) {
        c.box(V3(-1.54 + p * 0.22, 1.45, 2.15), V3(0.2, 1.6, 0.08), PALETTE.WOOD_DARK);
    }
    AddMullionedWindow(c, V3(-2.35, 2.1, 2.24), 0.72, 0.86, 0);
    AddMullionedWindow(c, V3(-1.1, 4.1, 2.34), 0.72, 0.76, 0);

    // Double malt-kiln brick chimneys + louvered oast cowls
    AddStoneChimney(c, V3(-2.45, 3.4, -1.55), 1.0, 1.0, 4.0, PALETTE.BRICK);
    AddStoneChimney(c, V3(-0.45, 3.4, -1.55), 1.0, 1.0, 4.0, PALETTE.BRICK);

    // Steep terracotta shingle roof
    AddGableRoof(c, V3(-1.1, 4.8, 0), 4.4, 4.7, 1.9, PALETTE.ROOF_TILE, PALETTE.WOOD_DARK, PALETTE.CLOTH, {
        courses: 7,
        cols: 11,
        jitterDeg: 2.0
    });

    // External Brew-Yard platform on +X side with 2 huge Copper Boiling Vats + conical lids + 90-deg elbow pipes
    c.box(V3(2.25, 0.52, -0.35), V3(2.8, 0.45, 4.2), PALETTE.WOOD_DARK);
    for (let vz of [-1.45, 0.45]) {
        const vx = 2.25;
        // Brick hearth collar
        c.cyl(V3(vx, 0.9, vz), 0.98, 0.35, 12, PALETTE.BRICK);
        // Copper vat body + rivet bands
        c.cyl(V3(vx, 1.85, vz), 0.92, 1.55, 12, PALETTE.COPPER);
        for (const hy of [1.25, 1.85, 2.45]) {
            c.torus(V3(vx, hy, vz), 0.94, 0.028, 4, 12, PALETTE.IRON_METAL, EUL(Math.PI * 0.5, 0, 0));
        }
        // Conical copper lid & steam chimney stack
        c.cone(V3(vx, 2.9, vz), 0.18, 0.96, 0.65, 12, PALETTE.COPPER);
        c.cyl(V3(vx, 3.55, vz), 0.14, 0.8, 8, PALETTE.COPPER);
        // 90-degree elbow pipe running from vat into malt house wall
        c.cyl(V3(vx - 0.55, 3.85, vz), 0.08, 1.15, 8, PALETTE.COPPER, EUL(0, 0, Math.PI * 0.5));
        c.torus(V3(vx, 3.85, vz), 0.1, 0.03, 4, 8, PALETTE.COPPER, EUL(0, Math.PI * 0.5, 0));
        c.cyl(V3(vx - 1.12, 3.45, vz), 0.08, 0.85, 8, PALETTE.COPPER);
    }

    // 3 Wide Open-Topped Wooden Fermentation Tubs with iron hoops & frothy ale liquid planes
    const tubPositions = [V3(1.65, 0.6, 2.15), V3(2.95, 0.6, 2.15), V3(2.35, 0.6, 3.2)];
    for (const tp of tubPositions) {
        for (let s = 0; s < 12; s++) {
            const ang = (s / 12) * Math.PI * 2;
            c.box(
                V3(tp.x + Math.sin(ang) * 0.52, tp.y + 0.45, tp.z + Math.cos(ang) * 0.52),
                V3(0.27, 0.9, 0.055),
                PALETTE.WOOD_LIGHT,
                EUL(0, ang, 0),
                { shadeJitter: 0.06 }
            );
        }
        c.cyl(V3(tp.x, tp.y + 0.06, tp.z), 0.52, 0.08, 12, PALETTE.WOOD_DARK);
        c.torus(V3(tp.x, tp.y + 0.22, tp.z), 0.55, 0.022, 4, 12, PALETTE.IRON_METAL, EUL(Math.PI * 0.5, 0, 0));
        c.torus(V3(tp.x, tp.y + 0.72, tp.z), 0.55, 0.022, 4, 12, PALETTE.IRON_METAL, EUL(Math.PI * 0.5, 0, 0));
        c.cyl(V3(tp.x, tp.y + 0.78, tp.z), 0.49, 0.04, 12, PALETTE.ALE_FOAM, null, { translucent: true, shadeJitter: 0.03 });
    }

    // 12-Barrel 3-2-1 Pyramid Stack on timber rack boxes (front-left loading platform)
    const rackPos = V3(-1.35, 0.6, 3.25);
    c.box(V3(rackPos.x, rackPos.y + 0.1, rackPos.z - 0.35), V3(2.4, 0.2, 0.18), PALETTE.WOOD_DARK);
    c.box(V3(rackPos.x, rackPos.y + 0.1, rackPos.z + 0.35), V3(2.4, 0.2, 0.18), PALETTE.WOOD_DARK);
    // Two back-to-back 3-2-1 stacks = 12 horizontal 12-stave bulged barrels!
    for (const zOff of [-0.4, 0.4]) {
        const rows = [3, 2, 1];
        for (let r = 0; r < rows.length; r++) {
            const count = rows[r];
            for (let b = 0; b < count; b++) {
                const bx = rackPos.x + (b - (count - 1) * 0.5) * 0.68;
                const by = rackPos.y + 0.48 + r * 0.54;
                AddBulgedBarrel(c, V3(bx, by, rackPos.z + zOff), 0.28, 0.68, EUL(Math.PI * 0.5, 0, 0));
            }
        }
    }

    AddGrainSack(c, V3(0.45, 0.82, 2.75), 0.25, 1.0);
    AddCrate(c, V3(0.45, 0.9, 3.45), 0.56, 0.15);

    c.addSocket('foundation', V3(0, 0, 0));
    c.addSocket('chimney', V3(-2.45, 7.4, -1.55));
    c.addSocket('vats', V3(2.25, 0.75, -0.5));
    c.addSocket('entrance', V3(-1.1, 0.6, 2.6));

    return c.compileToGroup('Building_05_Brewery');
}


/**
 * 6. TANNERY & LEATHERWORKER
 */
export function buildTannery(seed = 606) {
    const c = new GeometryCollector(seed, 'Tannery_Leatherworker');

    // Stone base yard plinth extending y = -0.8 to +0.5 (+0.3m wider per side)
    AddArchitecturalPlinth(c, 0, 0, 6.6, 5.2, 0.5, PALETTE.STONE_BASE);

    // Timber-post drying shed on rear-right (+X, -Z) with raised drying loft
    c.box(V3(1.1, 0.55, -0.8), V3(4.2, 0.12, 3.6), PALETTE.WOOD_LIGHT);
    for (const px of [-0.85, 1.1, 3.05]) {
        for (const pz of [-2.4, 0.8]) {
            c.box(V3(px, 0.65, pz), V3(0.32, 0.16, 0.32), PALETTE.STONE_BRICK);
            c.box(V3(px, 2.05, pz), V3(0.22, 2.8, 0.22), PALETTE.WOOD_DARK);
            c.cyl(V3(px, 3.25, pz + (pz > 0 ? 0.14 : -0.14)), 0.03, 0.08, 6, PALETTE.WOOD_LIGHT, EUL(Math.PI * 0.5, 0, 0));
        }
        c.box(V3(px, 3.4, -0.8), V3(0.2, 0.2, 3.5), PALETTE.WOOD_DARK);
    }
    // Back timber-joinery wall & side wall
    AddTimberJoineryWall(c, V3(1.1, 1.9, -2.4), 4.1, 2.6, Math.PI, { panels: 3 });
    AddTimberJoineryWall(c, V3(3.05, 1.9, -0.8), 3.2, 2.6, Math.PI * 0.5, { panels: 2 });
    AddMullionedWindow(c, V3(3.18, 1.95, -0.8), 0.78, 0.85, Math.PI * 0.5);

    // Slatted drying loft floorboards & hanging leather hides inside loft
    for (let l = 0; l < 10; l++) {
        c.box(V3(-0.65 + l * 0.38, 2.45, -0.8), V3(0.28, 0.07, 3.1), PALETTE.WOOD_LIGHT, null, { shadeJitter: 0.06 });
    }
    for (let h = 0; h < 5; h++) {
        c.box(V3(-0.35 + h * 0.72, 2.9, -0.35), V3(0.45, 0.68, 0.03), PALETTE.LEATHER, EUL(0.08, 0.12 * (h % 2 ? 1 : -1), 0));
    }

    // Fleshing beam & scraping worktable inside shed
    c.box(V3(0.6, 1.05, -0.95), V3(1.5, 0.1, 0.75), PALETTE.WOOD_LIGHT);
    for (const lx of [-0.05, 1.25]) {
        for (const lz of [-1.25, -0.65]) {
            c.box(V3(lx, 0.8, lz), V3(0.1, 0.5, 0.1), PALETTE.WOOD_DARK);
        }
    }
    c.box(V3(0.6, 1.12, -0.95), V3(0.95, 0.03, 0.55), PALETTE.LEATHER);
    c.box(V3(2.1, 0.88, -0.25), V3(0.24, 0.16, 1.3), PALETTE.WOOD_DARK, EUL(0.42, 0.25, 0));

    // Shingled gable roof + small stone stove chimney
    AddGableRoof(c, V3(1.1, 3.45, -0.8), 4.4, 3.9, 1.6, PALETTE.WOOD_LIGHT, PALETTE.WOOD_DARK, PALETTE.CLOTH, {
        courses: 6,
        cols: 12,
        jitterDeg: 2.2
    });
    AddStoneChimney(c, V3(2.5, 0.5, -1.95), 0.88, 0.88, 4.4);

    // 4 Sunken Rectangular Tanning Vats on -X yard (hollowed stone-and-plank rims + colored liquid planes)
    const vatLiquids = [PALETTE.WATER, PALETTE.LEATHER, PALETTE.DYE_OCHRE, PALETTE.WOOD_DARK];
    const vatCoords = [
        V3(-2.35, 0.5, -1.45),
        V3(-2.35, 0.5, -0.15),
        V3(-2.35, 0.5, 1.15),
        V3(-1.05, 0.5, 1.15)
    ];
    for (let v = 0; v < vatCoords.length; v++) {
        const vp = vatCoords[v];
        // 4 planked vat walls + corner posts
        c.box(V3(vp.x, vp.y + 0.22, vp.z - 0.5), V3(1.1, 0.45, 0.12), PALETTE.WOOD_DARK);
        c.box(V3(vp.x, vp.y + 0.22, vp.z + 0.5), V3(1.1, 0.45, 0.12), PALETTE.WOOD_DARK);
        c.box(V3(vp.x - 0.5, vp.y + 0.22, vp.z), V3(0.12, 0.45, 1.1), PALETTE.WOOD_DARK);
        c.box(V3(vp.x + 0.5, vp.y + 0.22, vp.z), V3(0.12, 0.45, 1.1), PALETTE.WOOD_DARK);
        for (const sx of [-0.52, 0.52]) {
            for (const sz of [-0.52, 0.52]) {
                c.box(V3(vp.x + sx, vp.y + 0.26, vp.z + sz), V3(0.14, 0.52, 0.14), PALETTE.WOOD_LIGHT);
            }
        }
        // Colored tanning liquor surface
        c.plane(V3(vp.x, vp.y + 0.34, vp.z), V3(0.88, 0.02, 0.88), vatLiquids[v], null, { translucent: true, shadeJitter: 0.03 });
    }

    // 3 Timber A-Frame Drying Racks with hanging stretched leather hide planes & rope lacing
    const rackPositions = [V3(0.45, 0.5, 1.85), V3(1.75, 0.5, 1.85), V3(2.85, 0.5, 1.85)];
    for (let r = 0; r < rackPositions.length; r++) {
        const rp = rackPositions[r];
        for (const sz of [-0.55, 0.55]) {
            c.box(V3(rp.x - 0.22, rp.y + 0.82, rp.z + sz), V3(0.09, 1.75, 0.09), PALETTE.WOOD_DARK, EUL(0, 0, -0.26));
            c.box(V3(rp.x + 0.22, rp.y + 0.82, rp.z + sz), V3(0.09, 1.75, 0.09), PALETTE.WOOD_DARK, EUL(0, 0, 0.26));
            c.box(V3(rp.x, rp.y + 0.45, rp.z + sz), V3(0.68, 0.07, 0.07), PALETTE.WOOD_LIGHT);
        }
        // Top ridge pole + 2 hanging stretched leather hides
        c.cyl(V3(rp.x, rp.y + 1.58, rp.z), 0.05, 1.45, 8, PALETTE.WOOD_DARK, EUL(Math.PI * 0.5, 0, 0));
        for (const side of [-1, 1]) {
            c.box(
                V3(rp.x + side * 0.18, rp.y + 1.05, rp.z),
                V3(0.03, 0.92, 0.96),
                r % 2 === 0 ? PALETTE.LEATHER : PALETTE.CLOTH,
                EUL(0, 0, side * 0.22),
                { shadeJitter: 0.06 }
            );
            // Tension pegs / rope ties along hide edges
            for (const pz of [-0.36, 0, 0.36]) {
                c.cyl(V3(rp.x + side * 0.22, rp.y + 1.48, rp.z + pz), 0.015, 0.14, 6, PALETTE.ROPE, EUL(0, 0, Math.PI * 0.5));
            }
        }
    }

    // Tannin bark barrels & rolled leather stacks
    AddBulgedBarrel(c, V3(-0.65, 0.89, -2.05), 0.3, 0.76);
    AddBulgedBarrel(c, V3(-0.05, 0.89, -2.05), 0.3, 0.76);
    for (let rl = 0; rl < 4; rl++) {
        c.cyl(V3(1.35 + rl * 0.22, 0.62, 0.45), 0.1, 0.72, 8, PALETTE.LEATHER, EUL(Math.PI * 0.5, 0, 0));
    }
    AddCrate(c, V3(-3.1, 0.76, 2.1), 0.52, 0.2);

    c.addSocket('foundation', V3(0, 0, 0));
    c.addSocket('vats', V3(-2.35, 0.5, 0));
    c.addSocket('racks', V3(1.75, 0.5, 1.85));
    c.addSocket('entrance', V3(0.4, 0.5, 2.8));

    return c.compileToGroup('Building_06_Tannery');
}


/**
 * 7. STONE MASON & QUARRY SHED
 */
export function buildStoneMason(seed = 707) {
    const c = new GeometryCollector(seed, 'StoneMason_QuarryShed');

    // Heavy stepped quarry stone slab plinth extending y = -0.8 to +0.6 (+0.3m wider per side)
    AddArchitecturalPlinth(c, 0, 0, 6.8, 5.2, 0.6, PALETTE.STONE_BASE);

    // Rear rough-stone work shelter (-Z half) with open-front timber lean-to wing
    c.box(V3(-0.8, 1.9, -2.35), V3(5.2, 2.6, 0.45), PALETTE.STONE_BASE);
    c.box(V3(-3.2, 1.9, -0.7), V3(0.45, 2.6, 3.3), PALETTE.STONE_BASE);
    c.box(V3(1.6, 1.9, -1.2), V3(0.42, 2.6, 2.3), PALETTE.STONE_BASE);
    AddCornerQuoins(c, -0.8, -0.8, 5.3, 3.5, 0.6, 3.2, 6, PALETTE.STONE_BRICK);
    AddMullionedWindow(c, V3(-3.44, 1.95, -0.7), 0.78, 0.88, -Math.PI * 0.5);

    // Open-air carving shed extension on +Z / +X with heavy timber posts & knee braces
    for (const px of [-3.15, -0.8, 1.55]) {
        c.box(V3(px, 0.68, 0.95), V3(0.36, 0.16, 0.36), PALETTE.STONE_BRICK);
        c.box(V3(px, 1.95, 0.95), V3(0.24, 2.5, 0.24), PALETTE.WOOD_DARK);
        c.box(V3(px, 2.85, 0.95), V3(0.14, 0.65, 0.14), PALETTE.WOOD_LIGHT, EUL(0.75, 0, 0));
    }
    c.box(V3(-0.8, 3.15, 0.95), V3(5.1, 0.24, 0.26), PALETTE.WOOD_DARK);

    // Lean-to open carport wing on +X side for carving benches + shingled slate lean-to roof
    for (const pz of [-2.2, -0.7, 0.8]) {
        c.box(V3(3.15, 1.65, pz), V3(0.22, 2.1, 0.22), PALETTE.WOOD_DARK);
        c.box(V3(2.4, 2.88, pz), V3(1.85, 0.14, 0.14), PALETTE.WOOD_DARK, EUL(0, 0, -0.32));
    }
    c.box(V3(3.15, 2.65, -0.7), V3(0.22, 0.22, 3.3), PALETTE.WOOD_DARK);
    for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 8; col++) {
            c.box(
                V3(1.85 + row * 0.4, 3.12 - row * 0.14, -2.1 + col * 0.42),
                V3(0.46, 0.055, 0.4),
                PALETTE.STONE_BRICK,
                EUL(0, 0, -0.32 + (c.rng() - 0.5) * 0.05),
                { shadeJitter: 0.075 }
            );
        }
    }
    AddGableRoof(c, V3(-0.8, 3.2, -0.7), 5.3, 3.8, 1.6, PALETTE.STONE_BRICK, PALETTE.WOOD_DARK, PALETTE.STONE_BASE, {
        courses: 6,
        cols: 12,
        jitterDeg: 1.8
    });
    AddStoneChimney(c, V3(-2.65, 0.6, -1.8), 0.95, 0.95, 4.5);

    // Walkable Squirrel-Cage Treadwheel Jib Crane (Kinematic treadwheel + catenary chain + 4-bar scissor tongs)
    const treadKC = c.createKinematicGroup('Mason_Treadwheel', V3(0.95, 1.95, 2.05), {
        type: 'rotate',
        axis: 'z',
        speed: 0.75
    });
    BuildTreadwheelCrane(c, treadKC, V3(0.95, 0.6, 2.05), -0.45);

    // Cutting Yard: 6 rough & dressed ashlar stone blocks + wedge-split boulders + 2 wooden sawbenches
    const blocks = [
        { pos: V3(-2.45, 0.92, 1.85), size: V3(0.88, 0.64, 0.72), ry: 0.12, color: PALETTE.STONE_BASE },
        { pos: V3(-1.35, 0.88, 2.15), size: V3(0.72, 0.56, 0.68), ry: -0.3, color: PALETTE.STONE_BRICK },
        { pos: V3(-2.55, 1.5, 1.85), size: V3(0.62, 0.52, 0.54), ry: 0.35, color: PALETTE.STONE_BRICK },
        { pos: V3(-0.35, 0.86, 1.75), size: V3(0.64, 0.52, 0.64), ry: 0.05, color: PALETTE.STONE_BASE },
        { pos: V3(2.45, 0.9, 1.95), size: V3(0.75, 0.6, 0.62), ry: -0.22, color: PALETTE.STONE_BRICK },
        { pos: V3(2.45, 0.86, -0.35), size: V3(0.68, 0.52, 0.58), ry: 0.4, color: PALETTE.STONE_BASE }
    ];
    for (const b of blocks) {
        c.box(b.pos, b.size, b.color, EUL(0, b.ry, 0), { shadeJitter: 0.07 });
    }
    // Iron plug-and-feather splitting wedges driven into stone block
    for (let w = 0; w < 4; w++) {
        c.wedge(V3(-2.45 + (-0.24 + w * 0.16), 1.82, 1.85), V3(0.05, 0.14, 0.08), PALETTE.IRON_METAL, EUL(Math.PI, 0, 0));
    }

    // 2 Wooden Mason Sawbenches / Carving Benches with partially carved column drums & chisels
    for (const [bx, bz] of [[2.25, -1.25], [-1.55, -0.35]]) {
        c.box(V3(bx, 1.22, bz), V3(1.25, 0.1, 0.68), PALETTE.WOOD_LIGHT);
        for (const sx of [-0.48, 0.48]) {
            for (const sz of [-0.24, 0.24]) {
                c.box(V3(bx + sx, 0.9, bz + sz), V3(0.09, 0.6, 0.09), PALETTE.WOOD_DARK);
            }
        }
        // Carved column segment / capital + mallet + chisels
        c.cyl(V3(bx - 0.15, 1.45, bz), 0.18, 0.36, 8, PALETTE.STONE_BRICK, EUL(0, 0, Math.PI * 0.5));
        c.cyl(V3(bx + 0.35, 1.32, bz + 0.15), 0.06, 0.14, 8, PALETTE.WOOD_DARK, EUL(Math.PI * 0.5, 0.4, 0));
        c.box(V3(bx + 0.28, 1.29, bz - 0.12), V3(0.22, 0.03, 0.03), PALETTE.IRON_METAL, EUL(0, 0.3, 0));
    }

    // Grindstone & Wheelbarrow
    c.cyl(V3(-0.35, 1.05, -0.75), 0.32, 0.12, 12, PALETTE.STONE_BRICK, EUL(0, 0, Math.PI * 0.5));
    c.box(V3(-0.35, 0.82, -0.95), V3(0.12, 0.45, 0.12), PALETTE.WOOD_DARK);
    c.box(V3(-0.35, 0.82, -0.55), V3(0.12, 0.45, 0.12), PALETTE.WOOD_DARK);
    AddCrate(c, V3(0.65, 0.86, -1.45), 0.52, 0.1);

    c.addSocket('foundation', V3(0, 0, 0));
    c.addSocket('crane', V3(0.95, 0.6, 2.05));
    c.addSocket('chimney', V3(-2.65, 5.1, -1.8));
    c.addSocket('entrance', V3(-0.8, 0.6, 2.8));

    return c.compileToGroup('Building_07_StoneMason');
}


/**
 * 8. BAKERY & FLOUR STORE
 */
export function buildBakery(seed = 808) {
    const c = new GeometryCollector(seed, 'Bakery_FlourStore');

    // Stone foundation plinth extending y = -0.8 to +0.5 (+0.3m wider per side)
    AddArchitecturalPlinth(c, -0.3, 0, 6.0, 4.6, 0.5, PALETTE.STONE_BASE);

    // Main brick & timber bakehouse cottage (4.6 x 2.6 x 4.2m)
    c.box(V3(0.4, 1.8, -0.2), V3(4.4, 2.6, 4.0), PALETTE.BRICK);
    AddCornerQuoins(c, 0.4, -0.2, 4.5, 4.1, 0.5, 3.1, 6, PALETTE.STONE_BRICK);

    // Half-timbered front shop facade & arched doorway
    AddTimberJoineryWall(c, V3(0.4, 1.8, 1.82), 4.4, 2.6, 0, { panels: 3, plasterColor: PALETTE.CLOTH });
    CreateVoussoirArch(c, V3(-0.35, 1.95, 1.95), 1.15, 0.36, 0, PALETTE.STONE_BRICK);
    for (let p = 0; p < 4; p++) {
        c.box(V3(-0.68 + p * 0.22, 1.35, 1.9), V3(0.2, 1.5, 0.08), PALETTE.WOOD_DARK);
    }
    AddMullionedWindow(c, V3(1.35, 1.95, 1.95), 0.9, 0.9, 0);
    AddMullionedWindow(c, V3(2.62, 1.95, -0.2), 0.78, 0.85, Math.PI * 0.5);

    // Bread display counter under front window
    c.box(V3(1.35, 1.15, 2.25), V3(1.45, 0.12, 0.55), PALETTE.WOOD_LIGHT);
    c.box(V3(0.75, 0.8, 2.25), V3(0.1, 0.6, 0.45), PALETTE.WOOD_DARK);
    c.box(V3(1.95, 0.8, 2.25), V3(0.1, 0.6, 0.45), PALETTE.WOOD_DARK);
    for (let l = 0; l < 4; l++) {
        c.cyl(V3(0.95 + l * 0.26, 1.27, 2.25), 0.09, 0.24, 8, PALETTE.THATCH, EUL(Math.PI * 0.5, 0, 0.2));
    }

    // Steep terracotta shingled roof + dormer + finial
    AddGableRoof(c, V3(0.4, 3.1, -0.2), 4.7, 4.4, 1.95, PALETTE.ROOF_TILE, PALETTE.WOOD_DARK, PALETTE.CLOTH, {
        courses: 7,
        cols: 12,
        jitterDeg: 2.0
    });

    // Massive Attached Semi-Cylindrical Brick Bake Oven on -X side (interlocking masonry rings + tall brick chimney + ash box)
    const ovenX = -2.45;
    const ovenZ = -0.35;
    // Stone plinth & ash-box pit under oven hearth
    c.box(V3(ovenX, 0.85, ovenZ), V3(2.2, 0.7, 2.4), PALETTE.STONE_BASE);
    c.box(V3(ovenX, 0.65, ovenZ + 1.05), V3(0.72, 0.35, 0.45), PALETTE.WOOD_DARK);
    c.box(V3(ovenX, 0.84, ovenZ + 1.05), V3(0.62, 0.06, 0.35), PALETTE.COAL);

    // Semi-cylindrical beehive dome built of tiered interlocking brick rings (4 courses x 12 radial wedge-blocks)
    for (let ring = 0; ring < 4; ring++) {
        const ringR = 0.98 - ring * 0.21;
        const ringY = 1.38 + ring * 0.36;
        const segs = 12;
        for (let s = 0; s < segs; s++) {
            const ang = (s / segs) * Math.PI * 2;
            c.box(
                V3(ovenX + Math.cos(ang) * ringR, ringY, ovenZ + Math.sin(ang) * ringR),
                V3(0.44 - ring * 0.06, 0.34, 0.26),
                PALETTE.BRICK,
                EUL(0, -ang, 0.16 * ring),
                { shadeJitter: 0.075 }
            );
        }
    }
    // Oven crown cap + arched oven mouth with glowing ember hearth + tall brick chimney stack
    c.cyl(V3(ovenX, 2.72, ovenZ), 0.42, 0.28, 10, PALETTE.BRICK);
    CreateVoussoirArch(c, V3(ovenX, 1.55, ovenZ + 1.02), 0.78, 0.28, 0, PALETTE.BRICK);
    c.box(V3(ovenX, 1.36, ovenZ + 0.88), V3(0.56, 0.34, 0.22), PALETTE.EMBER);
    c.box(V3(ovenX, 1.18, ovenZ + 1.15), V3(0.88, 0.1, 0.36), PALETTE.STONE_BRICK);
    // Baker's peel leaning beside oven
    c.cyl(V3(ovenX - 0.95, 1.35, ovenZ + 0.95), 0.025, 1.85, 6, PALETTE.WOOD_LIGHT, EUL(0.25, 0, -0.15));
    c.box(V3(ovenX - 1.05, 0.58, ovenZ + 0.72), V3(0.32, 0.04, 0.42), PALETTE.WOOD_LIGHT, EUL(0.25, 0, -0.15));

    // Tall tapered brick chimney rising from oven throat
    AddStoneChimney(c, V3(ovenX + 0.35, 2.6, ovenZ - 0.35), 0.88, 0.88, 3.2, PALETTE.BRICK);

    // Raised Wooden Flour Loading Dock on +Z / +X with Cloth Awning & 8 Flour Sacks
    const dockX = 1.1;
    const dockZ = 2.65;
    c.box(V3(dockX, 0.62, dockZ), V3(3.6, 0.24, 1.7), PALETTE.WOOD_DARK);
    for (let p = 0; p < 10; p++) {
        c.box(V3(dockX - 1.62 + p * 0.36, 0.76, dockZ), V3(0.32, 0.06, 1.68), PALETTE.WOOD_LIGHT, null, { shadeJitter: 0.06 });
    }
    for (const px of [dockX - 1.6, dockX + 1.6]) {
        c.box(V3(px, 1.72, dockZ + 0.75), V3(0.14, 2.0, 0.14), PALETTE.WOOD_DARK);
    }
    // Sloped striped cloth awning (individual alternating cloth slats + front valance)
    for (let a = 0; a < 8; a++) {
        c.box(
            V3(dockX - 1.47 + a * 0.42, 2.68, dockZ + 0.15),
            V3(0.4, 0.05, 1.65),
            a % 2 === 0 ? PALETTE.CLOTH : PALETTE.ROOF_TILE,
            EUL(0.28, 0, 0)
        );
    }

    // 8 Flour Sacks stacked on dock & ground + flour barrel
    const sackOffsets = [
        [0.05, 1.0, 2.45], [0.55, 1.0, 2.45], [1.05, 1.0, 2.55], [0.3, 1.42, 2.45],
        [2.1, 1.0, 2.35], [2.55, 1.0, 2.45], [-1.35, 0.72, 2.45], [-1.85, 0.72, 2.55]
    ];
    for (let i = 0; i < sackOffsets.length; i++) {
        const [sx, sy, sz] = sackOffsets[i];
        AddGrainSack(c, V3(sx, sy, sz), i * 0.45, 0.96);
    }
    AddBulgedBarrel(c, V3(2.35, 1.15, 2.95), 0.28, 0.72);

    c.addSocket('foundation', V3(0, 0, 0));
    c.addSocket('oven', V3(ovenX, 0.5, ovenZ));
    c.addSocket('chimney', V3(ovenX + 0.35, 5.8, ovenZ - 0.35));
    c.addSocket('dock', V3(dockX, 0.78, dockZ + 0.85));

    return c.compileToGroup('Building_08_Bakery');
}