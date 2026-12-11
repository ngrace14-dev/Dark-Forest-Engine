import * as THREE from 'three';
import { PALETTE } from './PrimitiveFactory.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const EUL = (x, y, z) => new THREE.Euler(x, y, z);

/**
 * Architectural Stone Plinth Base extending from y = -0.8 to y = topY (+0.6m),
 * wider than the ground floor by +0.3m on each side (+0.6m total) so corners never float on terrain slopes.
 */
export function AddArchitecturalPlinth(c, cx, cz, groundWidth, groundDepth, topY = 0.6, color = PALETTE.STONE_BASE) {
    const botY = -0.8;
    const h = topY - botY;
    const midY = (topY + botY) * 0.5;
    const pw = groundWidth + 0.6;
    const pd = groundDepth + 0.6;
    c.box(V3(cx, midY, cz), V3(pw, h, pd), color, null, { shadeJitter: 0.04, normalIntensity: 0.01 });
    AddCornerQuoins(c, cx, cz, pw, pd, Math.max(0, botY), topY, 3, PALETTE.STONE_BRICK);
}

/**
 * Alternating long/short protruding corner masonry quoins on all 4 corners of a rectangular volume.
 */
export function AddCornerQuoins(c, cx, cz, width, depth, yBottom, yTop, courses = 6, color = PALETTE.STONE_BRICK) {
    const h = (yTop - yBottom) / courses;
    const hw = width * 0.5;
    const hd = depth * 0.5;
    const corners = [
        { sx: -1, sz: -1 },
        { sx: 1, sz: -1 },
        { sx: 1, sz: 1 },
        { sx: -1, sz: 1 }
    ];

    for (let i = 0; i < courses; i++) {
        const y = yBottom + (i + 0.5) * h;
        const longX = i % 2 === 0 ? 0.42 : 0.24;
        const longZ = i % 2 === 0 ? 0.24 : 0.42;
        for (const { sx, sz } of corners) {
            const qx = cx + sx * (hw - longX * 0.5 + 0.04);
            const qz = cz + sz * (hd - longZ * 0.5 + 0.04);
            c.box(V3(qx, y, qz), V3(longX, h * 0.92, longZ), color, null, { shadeJitter: 0.07 });
        }
    }
}

/**
 * 9 radial TaperedBox voussoir arch stones around a 180-degree arc with an oversized central keystone.
 */
export function CreateVoussoirArch(c, center, span = 1.4, thickness = 0.45, rotY = 0, stoneColor = PALETTE.STONE_BRICK) {
    const count = 9;
    const radius = span * 0.5;
    const qRotY = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), rotY);

    for (let i = 0; i < count; i++) {
        const isKeystone = i === 4;
        const t = (i + 0.5) / count;
        const angle = Math.PI * (1 - t);
        const radialOffset = radius + (isKeystone ? 0.04 : 0);
        const localPos = V3(
            Math.cos(angle) * radialOffset,
            Math.sin(angle) * radialOffset,
            0
        ).applyQuaternion(qRotY).add(center);

        const qLocal = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), angle - Math.PI * 0.5);
        const qWorld = qRotY.clone().multiply(qLocal);

        const wBot = isKeystone ? 0.16 : 0.13;
        const wTop = isKeystone ? 0.28 : 0.22;
        const h = isKeystone ? 0.34 : 0.25;
        const d = thickness + (isKeystone ? 0.06 : 0.02);

        c.taperedBox(localPos, wBot, d, wTop, d, h, stoneColor, qWorld, { shadeJitter: 0.07 });
    }
}

/**
 * Staggered shingled/thatched roof slope with rafter beams and per-shake pitch jitter (+/- 2 deg).
 */
export function CreateShingledRoofSlope(c, center, length, slopeDepth, pitchAngle, facingSign = 1, tileColor = PALETTE.ROOF_TILE, woodColor = PALETTE.WOOD_DARK, opts = {}) {
    const courses = opts.courses ?? 6;
    const cols = opts.cols ?? Math.max(6, Math.round(length / 0.42));
    const rafterCount = opts.rafters ?? Math.max(4, Math.round(length / 1.1));
    const jitterDeg = opts.jitterDeg ?? 2.0;

    const qSlope = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), facingSign * pitchAngle);
    const toWorld = (lx, ly, lz) => V3(lx, ly, lz).applyQuaternion(qSlope).add(center);

    c.box(toWorld(0, -0.04, 0), V3(length, 0.06, slopeDepth), woodColor, qSlope, { shadeJitter: 0.04 });

    for (let r = 0; r < rafterCount; r++) {
        const rx = -length * 0.46 + (r / Math.max(1, rafterCount - 1)) * length * 0.92;
        c.box(toWorld(rx, -0.12, 0), V3(0.09, 0.12, slopeDepth + 0.18), woodColor, qSlope, { shadeJitter: 0.05 });
    }

    const tileW = (length / cols) * 0.96;
    const tileD = (slopeDepth / courses) * 1.16;
    const tileH = opts.tileThick ?? 0.055;

    for (let row = 0; row < courses; row++) {
        const zFrac = -0.5 + (row + 0.5) / courses;
        const lz = facingSign * zFrac * (slopeDepth * 0.94);
        const stagger = (row % 2) * (tileW * 0.45);
        for (let col = 0; col < cols; col++) {
            const lx = -length * 0.5 + (col + 0.5) * (length / cols) + (col < cols - 1 ? stagger * 0.35 : 0);
            const pitchJitter = ((c.rng() * 2 - 1) * jitterDeg * Math.PI) / 180;
            const yawJitter = ((c.rng() * 2 - 1) * 1.2 * Math.PI) / 180;
            const qTile = qSlope.clone().multiply(
                new THREE.Quaternion().setFromEuler(EUL(pitchJitter + facingSign * 0.035, yawJitter, 0))
            );
            const ly = 0.02 + row * 0.012;
            c.box(toWorld(lx, ly, lz), V3(tileW, tileH, tileD), tileColor, qTile, {
                shadeJitter: 0.075,
                allowCrystalRidge: true,
                normalIntensity: 0.16
            });
        }
    }
}

/**
 * Full double-slope gable roof with overhanging eaves, subtle sagging ridge (3 segments),
 * gable end wedges, bargeboards, and finial pyramids.
 */
export function AddGableRoof(c, center, lengthX, widthZ, ridgeHeight, tileColor = PALETTE.ROOF_TILE, woodColor = PALETTE.WOOD_DARK, gableWallColor = PALETTE.CLOTH, opts = {}) {
    const halfW = widthZ * 0.5;
    const pitch = Math.atan2(ridgeHeight, halfW);
    const eaveOverhang = opts.eaveOverhang ?? 0.45;
    const slopeLen = Math.hypot(halfW, ridgeHeight) + eaveOverhang;
    const midY = center.y + ridgeHeight * 0.5;
    const sag = opts.ridgeSag ?? 0.08;

    CreateShingledRoofSlope(
        c,
        V3(center.x, midY, center.z + halfW * 0.5),
        lengthX + 0.55,
        slopeLen,
        pitch,
        1,
        tileColor,
        woodColor,
        opts
    );
    CreateShingledRoofSlope(
        c,
        V3(center.x, midY, center.z - halfW * 0.5),
        lengthX + 0.55,
        slopeLen,
        pitch,
        -1,
        tileColor,
        woodColor,
        opts
    );

    // 3-segment ridge log with subtle organic mid-span sag (-0.08m)
    const segLen = (lengthX + 0.6) / 3;
    for (let s = 0; s < 3; s++) {
        const rx = center.x + (s - 1) * segLen;
        const dy = s === 1 ? -sag : -sag * 0.35;
        const tiltZ = s === 0 ? -0.025 : (s === 2 ? 0.025 : 0);
        c.cyl(
            V3(rx, center.y + ridgeHeight + 0.06 + dy, center.z),
            0.1,
            segLen + 0.06,
            8,
            woodColor,
            EUL(0, 0, Math.PI * 0.5 + tiltZ)
        );
    }

    if (gableWallColor !== null) {
        const endXs = [-lengthX * 0.48, lengthX * 0.48];
        for (const ex of endXs) {
            c.wedge(V3(center.x + ex, midY, center.z + halfW * 0.5), V3(0.26, ridgeHeight, halfW), gableWallColor);
            c.wedge(V3(center.x + ex, midY, center.z - halfW * 0.5), V3(0.26, ridgeHeight, halfW), gableWallColor, EUL(0, Math.PI, 0));
            c.box(V3(center.x + ex, midY + 0.08, center.z + halfW * 0.5), V3(0.12, 0.14, slopeLen), woodColor, EUL(pitch, 0, 0));
            c.box(V3(center.x + ex, midY + 0.08, center.z - halfW * 0.5), V3(0.12, 0.14, slopeLen), woodColor, EUL(-pitch, 0, 0));
        }
    }

    if (opts.finials !== false) {
        for (const sx of [-1, 1]) {
            c.pyramid(
                V3(center.x + sx * (lengthX * 0.5 + 0.16), center.y + ridgeHeight + 0.24, center.z),
                V3(0.18, 0.36, 0.18),
                woodColor
            );
        }
    }
}

/**
 * Timber joinery details: 6-sided protruding dowel pegs, iron L-straps with cube rivets, and cross-bracing.
 */
export function AddTimberJoineryWall(c, center, width, height, rotY = 0, opts = {}) {
    const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), rotY);
    const toWorld = (lx, ly, lz) => V3(lx, ly, lz).applyQuaternion(q).add(center);
    const wood = opts.woodColor ?? PALETTE.WOOD_DARK;
    const plaster = opts.plasterColor ?? PALETTE.CLOTH;
    const panels = opts.panels ?? 3;

    // Recessed wall core + timber framing proud by +0.12m (0.34m vs 0.14m core)
    c.box(center, V3(width - 0.06, height - 0.06, 0.14), plaster, q, { shadeJitter: 0.03, normalIntensity: 0.01 });
    c.box(toWorld(0, height * 0.5 - 0.08, 0.06), V3(width + 0.12, 0.16, 0.34), wood, q);
    c.box(toWorld(0, -height * 0.5 + 0.08, 0.06), V3(width + 0.12, 0.16, 0.34), wood, q);

    const step = width / panels;
    for (let i = 0; i <= panels; i++) {
        const px = -width * 0.5 + i * step;
        c.box(toWorld(px, 0, 0.06), V3(0.18, height, 0.34), wood, q);
        const qPeg = q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI * 0.5, 0, 0)));
        c.cyl(toWorld(px, height * 0.5 - 0.08, 0.15), 0.028, 0.08, 6, PALETTE.WOOD_LIGHT, qPeg);
        c.cyl(toWorld(px, -height * 0.5 + 0.08, 0.15), 0.028, 0.08, 6, PALETTE.WOOD_LIGHT, qPeg);

        if (i === 0 || i === panels) {
            const sign = i === 0 ? 1 : -1;
            c.box(toWorld(px + sign * 0.18, height * 0.5 - 0.08, 0.15), V3(0.32, 0.06, 0.025), PALETTE.IRON_METAL, q);
            c.box(toWorld(px, height * 0.5 - 0.24, 0.15), V3(0.06, 0.32, 0.025), PALETTE.IRON_METAL, q);
            c.box(toWorld(px + sign * 0.26, height * 0.5 - 0.08, 0.165), V3(0.03, 0.03, 0.025), PALETTE.IRON_METAL, q);
            c.box(toWorld(px, height * 0.5 - 0.34, 0.165), V3(0.03, 0.03, 0.025), PALETTE.IRON_METAL, q);
        }

        if (i < panels) {
            const bx = px + step * 0.5;
            const diagLen = Math.hypot(step * 0.88, height * 0.88);
            const diagAngle = (i % 2 === 0 ? 1 : -1) * Math.atan2(height, step);
            const qDiag = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), diagAngle));
            c.box(toWorld(bx, 0, 0.02), V3(diagLen, 0.11, 0.24), wood, qDiag);
        }
    }
}

export function AddJettyCorbels(c, cx, cz, y, spanLen, count, zOffset, rotY = 0, woodColor = PALETTE.WOOD_DARK) {
    const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), rotY);
    for (let i = 0; i < count; i++) {
        const lx = -spanLen * 0.44 + (i / Math.max(1, count - 1)) * spanLen * 0.88;
        const pos = V3(lx, y, zOffset).applyQuaternion(q).add(V3(cx, 0, cz));
        c.wedge(pos, V3(0.16, 0.32, 0.34), woodColor, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI, 0, 0))));
    }
}


export function AddMullionedWindow(c, center, width = 0.8, height = 0.95, rotY = 0, opts = {}) {
    const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), rotY);
    const toWorld = (lx, ly, lz) => V3(lx, ly, lz).applyQuaternion(q).add(center);
    const wood = opts.woodColor ?? PALETTE.WOOD_DARK;
    const shutterColor = opts.shutterColor ?? PALETTE.WOOD_LIGHT;

    c.box(toWorld(0, -height * 0.5 - 0.05, 0.08), V3(width + 0.18, 0.1, 0.22), PALETTE.STONE_BRICK, q);
    c.box(toWorld(0, height * 0.5 + 0.04, 0.04), V3(width + 0.14, 0.08, 0.14), wood, q);
    c.box(toWorld(-width * 0.5 - 0.04, 0, 0.04), V3(0.08, height, 0.14), wood, q);
    c.box(toWorld(width * 0.5 + 0.04, 0, 0.04), V3(0.08, height, 0.14), wood, q);

    const qGlass = q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI * 0.5, 0, 0)));
    c.plane(toWorld(0, 0, 0.02), V3(width, 0.02, height), opts.glowColor ?? PALETTE.ALE_FOAM, qGlass, {
        translucent: true,
        emissive: true,
        shadeJitter: 0.02
    });

    c.box(toWorld(0, 0, 0.035), V3(0.035, height, 0.03), PALETTE.IRON_METAL, q);
    c.box(toWorld(0, 0.08, 0.035), V3(width, 0.035, 0.03), PALETTE.IRON_METAL, q);
    c.box(toWorld(0, -0.18, 0.035), V3(width, 0.035, 0.03), PALETTE.IRON_METAL, q);

    for (const side of [-1, 1]) {
        const sW = width * 0.45;
        const hingeX = side * (width * 0.5 + 0.08);
        const openAngle = side * -0.55;
        const qShut = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), openAngle));
        const sCenter = toWorld(hingeX + side * sW * 0.42, 0, 0.14);
        c.box(sCenter, V3(sW, height * 0.94, 0.05), shutterColor, qShut);
        c.box(toWorld(hingeX + side * sW * 0.35, height * 0.25, 0.16), V3(sW * 0.65, 0.045, 0.065), PALETTE.IRON_METAL, qShut);
        c.box(toWorld(hingeX + side * sW * 0.35, -height * 0.25, 0.16), V3(sW * 0.65, 0.045, 0.065), PALETTE.IRON_METAL, qShut);
    }
}

export function AddStoneChimney(c, basePos, width = 1.1, depth = 1.1, height = 4.6, color = PALETTE.STONE_BASE) {
    const hBase = height * 0.35;
    const hMid = height * 0.35;
    const hTop = height * 0.3;

    c.box(V3(basePos.x, basePos.y + hBase * 0.5, basePos.z), V3(width, hBase, depth), color);
    AddCornerQuoins(c, basePos.x, basePos.z, width, depth, basePos.y, basePos.y + hBase, 4, PALETTE.STONE_BRICK);

    c.taperedBox(
        V3(basePos.x, basePos.y + hBase + hMid * 0.5, basePos.z),
        width * 0.95, depth * 0.95,
        width * 0.68, depth * 0.68,
        hMid,
        PALETTE.STONE_BRICK
    );

    c.box(
        V3(basePos.x, basePos.y + hBase + hMid + hTop * 0.5, basePos.z),
        V3(width * 0.66, hTop, depth * 0.66),
        color
    );

    const capY = basePos.y + height + 0.08;
    c.box(V3(basePos.x, capY, basePos.z), V3(width * 0.82, 0.16, depth * 0.82), PALETTE.BRICK);
    c.cyl(V3(basePos.x, capY + 0.24, basePos.z), 0.14, 0.34, 8, PALETTE.ROOF_TILE);
}

export function AddCrate(c, pos, size = 0.6, rotY = 0) {
    const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), rotY);
    c.box(pos, V3(size, size, size), PALETTE.WOOD_LIGHT, q);
    const frameT = size * 0.12;
    const off = size * 0.48;
    for (const sy of [-1, 1]) {
        c.box(V3(0, sy * off, 0).applyQuaternion(q).add(pos), V3(size * 1.03, frameT, size * 1.03), PALETTE.WOOD_DARK, q);
    }
    const qDiag = q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0, Math.PI * 0.25)));
    c.box(V3(0, 0, size * 0.5).applyQuaternion(q).add(pos), V3(size * 1.1, frameT * 0.9, 0.04), PALETTE.WOOD_DARK, qDiag);
}

export function AddGrainSack(c, pos, rotY = 0, scale = 1.0) {
    const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), rotY);
    c.taperedBox(pos, 0.42 * scale, 0.34 * scale, 0.28 * scale, 0.24 * scale, 0.44 * scale, PALETTE.CLOTH, q);
    const tiePos = V3(0, 0.23 * scale, 0).applyQuaternion(q).add(pos);
    c.torus(tiePos, 0.11 * scale, 0.025 * scale, 4, 6, PALETTE.ROPE, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI * 0.5, 0, 0))));
    const topPos = V3(0, 0.28 * scale, 0).applyQuaternion(q).add(pos);
    c.pyramid(topPos, V3(0.24 * scale, 0.12 * scale, 0.2 * scale), PALETTE.CLOTH, q);
}


/**
 * 12-stave bulged oak barrel with 4 iron hoops, end discs, bung plug, and T-spigot.
 */
export function AddBulgedBarrel(c, pos, radius = 0.32, height = 0.78, rotEuler = null, woodColor = PALETTE.WOOD_LIGHT, hoopColor = PALETTE.IRON_METAL) {
    const qBase = rotEuler instanceof THREE.Quaternion
        ? rotEuler
        : new THREE.Quaternion().setFromEuler(rotEuler || EUL(0, 0, 0));
    const toWorld = (lx, ly, lz) => V3(lx, ly, lz).applyQuaternion(qBase).add(pos);

    const staves = 12;
    const halfH = height * 0.5;
    const midR = radius * 1.1;
    const endR = radius * 0.88;
    const staveW = (2 * Math.PI * midR) / staves * 0.96;
    const tilt = Math.atan2(midR - endR, halfH);

    for (let i = 0; i < staves; i++) {
        const ang = (i / staves) * Math.PI * 2;
        const qYaw = qBase.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), ang));
        const rMid = (midR + endR) * 0.5;
        const qLow = qYaw.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), -tilt));
        c.box(V3(0, -halfH * 0.5, rMid).applyQuaternion(qYaw).add(pos), V3(staveW, halfH * 1.03, 0.045), woodColor, qLow, { shadeJitter: 0.06 });

        const qHigh = qYaw.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), tilt));
        c.box(V3(0, halfH * 0.5, rMid).applyQuaternion(qYaw).add(pos), V3(staveW, halfH * 1.03, 0.045), woodColor, qHigh, { shadeJitter: 0.06 });
    }

    c.cyl(toWorld(0, halfH - 0.04, 0), endR * 0.96, 0.04, 12, PALETTE.WOOD_DARK, qBase);
    c.cyl(toWorld(0, -halfH + 0.04, 0), endR * 0.96, 0.04, 12, PALETTE.WOOD_DARK, qBase);

    const qHoop = qBase.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI * 0.5, 0, 0)));
    const hoopYs = [-0.42, -0.18, 0.18, 0.42];
    const hoopRs = [endR * 1.01, midR * 0.98, midR * 0.98, endR * 1.01];
    for (let h = 0; h < 4; h++) {
        c.torus(toWorld(0, hoopYs[h] * height, 0), hoopRs[h], 0.02, 4, 10, hoopColor, qHoop);
    }

    const qSpigot = qBase.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI * 0.5, 0, 0)));
    c.cyl(toWorld(0, 0, midR + 0.04), 0.025, 0.1, 6, PALETTE.WOOD_DARK, qSpigot);
    c.cyl(toWorld(0, 0.05, midR + 0.07), 0.015, 0.08, 6, PALETTE.COPPER, qBase);
}

/**
 * 90-degree Crown Gear (16 tapered cog teeth) meshing with an 8-stave Lantern Pinion.
 */
export function BuildCrownGearAndPinion(c, center) {
    c.torus(center, 0.62, 0.06, 4, 16, PALETTE.WOOD_DARK, EUL(0, Math.PI * 0.5, 0));
    c.cyl(center, 0.16, 0.22, 8, PALETTE.IRON_METAL, EUL(0, 0, Math.PI * 0.5));
    for (let s = 0; s < 4; s++) {
        const a = (s * Math.PI) / 2;
        c.box(center, V3(0.08, 1.2, 0.08), PALETTE.WOOD_LIGHT, EUL(a, 0, 0));
    }
    for (let t = 0; t < 16; t++) {
        const a = (t / 16) * Math.PI * 2;
        const pos = V3(center.x - 0.11, center.y + Math.sin(a) * 0.58, center.z + Math.cos(a) * 0.58);
        c.taperedBox(pos, 0.09, 0.07, 0.06, 0.05, 0.14, PALETTE.WOOD_LIGHT, EUL(0, 0, Math.PI * 0.5));
    }

    const pCenter = V3(center.x - 0.28, center.y + 0.56, center.z);
    c.cyl(V3(pCenter.x, pCenter.y - 0.18, pCenter.z), 0.24, 0.05, 10, PALETTE.WOOD_DARK);
    c.cyl(V3(pCenter.x, pCenter.y + 0.18, pCenter.z), 0.24, 0.05, 10, PALETTE.WOOD_DARK);
    c.cyl(V3(pCenter.x, pCenter.y + 0.35, pCenter.z), 0.07, 0.9, 8, PALETTE.IRON_METAL);
    for (let st = 0; st < 8; st++) {
        const a = (st / 8) * Math.PI * 2;
        c.cyl(V3(pCenter.x + Math.cos(a) * 0.17, pCenter.y, pCenter.z + Math.sin(a) * 0.17), 0.025, 0.34, 6, PALETTE.WOOD_LIGHT);
    }
}


/**
 * Waterwheel Rotor: squared hooped axle + corner wedges, twin 16-chord shrouds,
 * 8 mortised spokes + iron tie-plates, and 16 three-board angled gravity buckets.
 */
export function BuildWaterwheelRotor(kc, wheelRadius = 1.8, wheelWidth = 0.85) {
    kc.box(V3(0, 0, 0), V3(3.1, 0.34, 0.34), PALETTE.WOOD_DARK);
    kc.cyl(V3(0, 0, 0), 0.44, wheelWidth + 0.18, 10, PALETTE.WOOD_DARK, EUL(0, 0, Math.PI * 0.5));
    for (const ax of [-1.25, -0.58, 0.58, 1.25]) {
        kc.torus(V3(ax, 0, 0), 0.25, 0.028, 4, 8, PALETTE.IRON_METAL, EUL(0, Math.PI * 0.5, 0));
    }
    for (let w = 0; w < 4; w++) {
        const ang = (w * Math.PI) / 2 + Math.PI * 0.25;
        kc.wedge(V3(0, Math.sin(ang) * 0.28, Math.cos(ang) * 0.28), V3(wheelWidth + 0.2, 0.1, 0.12), PALETTE.WOOD_LIGHT, EUL(ang, 0, 0));
    }

    const shroudSegs = 16;
    const halfW = wheelWidth * 0.5;
    for (const sx of [-halfW, halfW]) {
        for (let i = 0; i < shroudSegs; i++) {
            const ang = (i / shroudSegs) * Math.PI * 2;
            const segLen = (2 * Math.PI * wheelRadius) / shroudSegs * 1.03;
            kc.box(
                V3(sx, Math.sin(ang) * wheelRadius, Math.cos(ang) * wheelRadius),
                V3(0.11, 0.28, segLen),
                PALETTE.WOOD_DARK,
                EUL(-ang + Math.PI * 0.5, 0, 0)
            );
            kc.box(
                V3(sx, Math.sin(ang) * (wheelRadius - 0.38), Math.cos(ang) * (wheelRadius - 0.38)),
                V3(0.09, 0.14, segLen * 0.8),
                PALETTE.WOOD_LIGHT,
                EUL(-ang + Math.PI * 0.5, 0, 0)
            );
        }
    }

    for (const sx of [-halfW + 0.04, halfW - 0.04]) {
        for (let s = 0; s < 8; s++) {
            const ang = (s / 8) * Math.PI * 2;
            const rMid = wheelRadius * 0.52;
            kc.box(
                V3(sx, Math.sin(ang) * rMid, Math.cos(ang) * rMid),
                V3(0.08, wheelRadius - 0.3, 0.12),
                PALETTE.WOOD_LIGHT,
                EUL(-ang + Math.PI * 0.5, 0, 0)
            );
            kc.box(
                V3(sx + Math.sign(sx) * 0.05, Math.sin(ang) * (wheelRadius - 0.22), Math.cos(ang) * (wheelRadius - 0.22)),
                V3(0.02, 0.22, 0.14),
                PALETTE.IRON_METAL,
                EUL(-ang + Math.PI * 0.5, 0, 0)
            );
        }
    }

    const bucketCount = 16;
    for (let b = 0; b < bucketCount; b++) {
        const ang = (b / bucketCount) * Math.PI * 2;
        const r = wheelRadius - 0.15;
        const qAng = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), -ang);
        const toB = (lx, ly, lz) => V3(lx, ly, lz).applyQuaternion(qAng).add(V3(0, Math.sin(ang) * r, Math.cos(ang) * r));

        kc.box(toB(0, 0, -0.14), V3(wheelWidth - 0.08, 0.04, 0.24), PALETTE.WOOD_LIGHT, qAng);
        kc.box(toB(0, 0.08, 0.02), V3(wheelWidth - 0.08, 0.22, 0.045), PALETTE.WOOD_DARK, qAng);
        const qLip = qAng.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), 0.38));
        kc.box(toB(0, 0.18, 0.12), V3(wheelWidth - 0.08, 0.24, 0.045), PALETTE.WOOD_LIGHT, qLip);
    }
}


/**
 * 7-part Blacksmith Anvil on hooped oak stump + resting iron tongs.
 */
export function BuildBlacksmithAnvilAndTongs(c, pos, rotY = 0) {
    const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), rotY);
    const toWorld = (lx, ly, lz) => V3(lx, ly, lz).applyQuaternion(q).add(pos);

    c.cyl(toWorld(0, 0.26, 0), 0.28, 0.52, 10, PALETTE.WOOD_DARK, q);
    c.torus(toWorld(0, 0.44, 0), 0.29, 0.022, 4, 10, PALETTE.IRON_METAL, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI * 0.5, 0, 0))));
    c.torus(toWorld(0, 0.12, 0), 0.29, 0.022, 4, 10, PALETTE.IRON_METAL, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI * 0.5, 0, 0))));

    c.box(toWorld(0, 0.55, 0), V3(0.46, 0.07, 0.34), PALETTE.IRON_METAL, q);
    c.box(toWorld(0, 0.61, 0), V3(0.36, 0.06, 0.26), PALETTE.IRON_METAL, q);
    c.taperedBox(toWorld(0, 0.72, 0), 0.3, 0.22, 0.22, 0.16, 0.18, PALETTE.IRON_METAL, q);

    c.box(toWorld(-0.04, 0.87, 0), V3(0.48, 0.14, 0.24), PALETTE.IRON_METAL, q);
    c.box(toWorld(-0.24, 0.945, 0), V3(0.1, 0.03, 0.22), PALETTE.STONE_BASE, q);

    const qHorn = q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0, -Math.PI * 0.5)));
    c.cone(toWorld(0.34, 0.87, 0), 0.015, 0.09, 0.32, 6, PALETTE.IRON_METAL, qHorn);

    const qTong = q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0.4, 0)));
    c.box(toWorld(0.02, 0.955, 0.04), V3(0.44, 0.02, 0.025), PALETTE.IRON_METAL, qTong);
    c.box(toWorld(0.02, 0.955, -0.02), V3(0.44, 0.02, 0.025), PALETTE.IRON_METAL, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0.22, 0))));
}

/**
 * Double-chamber accordion pleated leather bellows with overhead rocker pole and catenary pull chain.
 */
export function BuildDoubleBellows(c, pos, rotY = 0) {
    const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), rotY);
    const toWorld = (lx, ly, lz) => V3(lx, ly, lz).applyQuaternion(q).add(pos);

    c.box(toWorld(0, 0.45, -0.45), V3(0.12, 0.9, 0.12), PALETTE.WOOD_DARK, q);
    c.box(toWorld(0, 0.45, 0.45), V3(0.12, 0.9, 0.12), PALETTE.WOOD_DARK, q);
    c.cyl(toWorld(0, 0.72, 0), 0.05, 1.0, 8, PALETTE.IRON_METAL, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI * 0.5, 0, 0))));

    c.cone(toWorld(-0.72, 0.72, 0), 0.04, 0.11, 0.45, 8, PALETTE.IRON_METAL, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0, Math.PI * 0.5))));
    c.box(toWorld(0.05, 0.72, 0), V3(1.05, 0.06, 0.72), PALETTE.WOOD_LIGHT, q);

    const qFlip = q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, Math.PI * 0.5, 0)));
    c.wedge(toWorld(0.05, 0.56, 0), V3(0.68, 0.24, 0.95), PALETTE.LEATHER, qFlip.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI, 0, 0))));
    c.wedge(toWorld(0.05, 0.88, 0), V3(0.68, 0.26, 0.95), PALETTE.LEATHER, qFlip);
    c.box(toWorld(0.05, 1.02, 0), V3(1.0, 0.05, 0.7), PALETTE.WOOD_DARK, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0, 0.16))));
    c.box(toWorld(0.05, 0.43, 0), V3(1.0, 0.05, 0.7), PALETTE.WOOD_DARK, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0, -0.14))));

    c.box(toWorld(0.15, 1.85, 0), V3(1.4, 0.08, 0.08), PALETTE.WOOD_LIGHT, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0, -0.12))));
    c.chain(toWorld(0.75, 1.78, 0), toWorld(0.55, 1.05, 0), 0.04, 7, 0.035, 0.012, PALETTE.IRON_METAL);
}

/**
 * Camshaft drum with 4 radial cam lugs + pivoted iron-strapped oak helve Trip-Hammer & anvil block.
 */
export function BuildTripHammerAssembly(staticC, camKineticC, hammerKineticC, basePos) {
    // Timber hurst frame + anvil block
    staticC.box(V3(basePos.x - 0.65, basePos.y + 0.5, basePos.z - 0.35), V3(0.14, 1.0, 0.14), PALETTE.WOOD_DARK);
    staticC.box(V3(basePos.x - 0.65, basePos.y + 0.5, basePos.z + 0.35), V3(0.14, 1.0, 0.14), PALETTE.WOOD_DARK);
    staticC.box(V3(basePos.x + 0.75, basePos.y + 0.28, basePos.z), V3(0.45, 0.56, 0.45), PALETTE.WOOD_DARK);
    staticC.box(V3(basePos.x + 0.75, basePos.y + 0.62, basePos.z), V3(0.32, 0.14, 0.32), PALETTE.IRON_METAL);

    // Kinematic camshaft drum with 4 radial cam lugs
    camKineticC.cyl(V3(0, 0, 0), 0.22, 0.56, 10, PALETTE.WOOD_DARK, EUL(Math.PI * 0.5, 0, 0));
    camKineticC.torus(V3(0, 0, -0.2), 0.23, 0.025, 4, 10, PALETTE.IRON_METAL);
    camKineticC.torus(V3(0, 0, 0.2), 0.23, 0.025, 4, 10, PALETTE.IRON_METAL);
    for (let l = 0; l < 4; l++) {
        const ang = (l / 4) * Math.PI * 2;
        camKineticC.box(
            V3(Math.cos(ang) * 0.28, Math.sin(ang) * 0.28, 0),
            V3(0.16, 0.09, 0.22),
            PALETTE.IRON_METAL,
            EUL(0, 0, ang)
        );
    }

    // Kinematic helve hammer beam + iron straps + hammerhead
    hammerKineticC.box(V3(0.6, 0, 0), V3(1.65, 0.14, 0.14), PALETTE.WOOD_LIGHT);
    hammerKineticC.torus(V3(0, 0, 0), 0.13, 0.025, 4, 8, PALETTE.IRON_METAL, EUL(0, Math.PI * 0.5, 0));
    hammerKineticC.torus(V3(1.2, 0, 0), 0.12, 0.022, 4, 8, PALETTE.IRON_METAL, EUL(0, Math.PI * 0.5, 0));
    hammerKineticC.taperedBox(V3(1.32, -0.06, 0), 0.24, 0.22, 0.18, 0.18, 0.34, PALETTE.IRON_METAL);
}


/**
 * Windmill Sail Cross: iron-banded poll-end hub + 4 tapered sail whips, each with 14 transverse bars
 * exhibiting authentic aerodynamic weathertwist (24 deg at hub -> 7 deg at tip) and louvered shutters.
 */
export function BuildWindmillSailCross(kc, armLen = 3.45) {
    kc.cyl(V3(0, 0, -0.35), 0.22, 1.35, 10, PALETTE.WOOD_DARK, EUL(Math.PI * 0.5, 0, 0));
    kc.box(V3(0, 0, 0.12), V3(0.46, 0.46, 0.46), PALETTE.IRON_METAL);
    kc.torus(V3(0, 0, 0.28), 0.24, 0.03, 4, 8, PALETTE.IRON_METAL);

    const bars = 14;
    for (let arm = 0; arm < 4; arm++) {
        const armAngle = (arm * Math.PI) / 2;
        const qArm = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), armAngle);
        const toArm = (lx, ly, lz) => V3(lx, ly, lz).applyQuaternion(qArm);

        kc.taperedBox(
            toArm(0, armLen * 0.5 + 0.15, 0.12),
            0.13, 0.13,
            0.07, 0.07,
            armLen,
            PALETTE.WOOD_DARK,
            qArm
        );

        kc.box(
            toArm(-0.14, armLen * 0.56 + 0.2, 0.12),
            V3(0.16, armLen * 0.84, 0.03),
            PALETTE.WOOD_LIGHT,
            qArm.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0.22, 0)))
        );

        const startY = 0.65;
        const spanY = armLen - 0.55;
        for (let b = 0; b < bars; b++) {
            const t = b / (bars - 1);
            const y = startY + t * spanY;
            const twistRad = ((24 - t * 17) * Math.PI) / 180;
            const qTwist = qArm.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), twistRad));

            kc.box(toArm(0.32, y, 0.12), V3(0.76, 0.035, 0.035), PALETTE.WOOD_LIGHT, qTwist);

            if (b < bars - 1) {
                const shutterTilt = twistRad + 0.25;
                const qShut = qArm.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0.35, shutterTilt, 0)));
                kc.box(
                    toArm(0.34, y + (spanY / bars) * 0.5, 0.12),
                    V3(0.66, (spanY / bars) * 0.72, 0.02),
                    PALETTE.CLOTH,
                    qShut,
                    { shadeJitter: 0.04 }
                );
            }
        }

        kc.box(toArm(0.68, startY + spanY * 0.5, 0.06), V3(0.035, spanY, 0.035), PALETTE.WOOD_DARK, qArm.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0.08, 0, 0))));
    }
}


/**
 * Sawmill Mechanicals: underslung flywheel + crank pin + Pitman arm + vertical reciprocating Saw Sash
 * (14-tooth Wedge blade) + railed wheeled log carriage with iron log-dogs & 20-tooth Ragwheel.
 */
export function BuildSawmillSashAndCarriage(staticC, flywheelKineticC, sashKineticC, origin) {
    for (const sx of [-0.62, 0.62]) {
        staticC.box(V3(origin.x + sx, origin.y + 1.4, origin.z), V3(0.16, 2.8, 0.16), PALETTE.WOOD_DARK);
        staticC.box(V3(origin.x + sx * 0.88, origin.y + 1.5, origin.z), V3(0.05, 2.4, 0.06), PALETTE.IRON_METAL);
    }
    staticC.box(V3(origin.x, origin.y + 2.75, origin.z), V3(1.5, 0.18, 0.22), PALETTE.WOOD_DARK);

    flywheelKineticC.torus(V3(0, 0, 0), 0.75, 0.08, 4, 14, PALETTE.IRON_METAL);
    flywheelKineticC.cyl(V3(0, 0, 0), 0.14, 0.28, 8, PALETTE.WOOD_DARK, EUL(Math.PI * 0.5, 0, 0));
    for (let s = 0; s < 6; s++) {
        const a = (s / 6) * Math.PI * 2;
        flywheelKineticC.box(V3(0, 0, 0), V3(0.07, 1.45, 0.06), PALETTE.WOOD_LIGHT, EUL(0, 0, a));
    }
    flywheelKineticC.cyl(V3(0.45, 0.15, 0.14), 0.045, 0.16, 8, PALETTE.IRON_METAL, EUL(Math.PI * 0.5, 0, 0));

    staticC.box(V3(origin.x + 0.22, origin.y + 0.1, origin.z + 0.12), V3(0.08, 1.25, 0.06), PALETTE.WOOD_LIGHT, EUL(0, 0, -0.32));

    sashKineticC.box(V3(0, 0.85, 0), V3(1.06, 0.12, 0.1), PALETTE.WOOD_LIGHT);
    sashKineticC.box(V3(0, -0.75, 0), V3(1.06, 0.12, 0.1), PALETTE.WOOD_LIGHT);
    sashKineticC.box(V3(-0.48, 0.05, 0), V3(0.1, 1.68, 0.1), PALETTE.WOOD_DARK);
    sashKineticC.box(V3(0.48, 0.05, 0), V3(0.1, 1.68, 0.1), PALETTE.WOOD_DARK);
    sashKineticC.box(V3(0, 0.05, 0), V3(0.14, 1.56, 0.025), PALETTE.IRON_METAL);
    for (let t = 0; t < 14; t++) {
        const ty = -0.64 + t * 0.105;
        sashKineticC.wedge(V3(0, ty, 0.075), V3(0.03, 0.075, 0.08), PALETTE.IRON_METAL, EUL(Math.PI * 0.5, 0, 0));
    }

    for (const rx of [-0.52, 0.52]) {
        staticC.box(V3(origin.x + rx, origin.y + 0.52, origin.z + 0.1), V3(0.07, 0.07, 5.2), PALETTE.IRON_METAL);
    }
    staticC.box(V3(origin.x, origin.y + 0.68, origin.z + 0.8), V3(1.12, 0.1, 2.8), PALETTE.WOOD_LIGHT);
    for (const wx of [-0.52, 0.52]) {
        for (const wz of [-0.2, 0.8, 1.8]) {
            staticC.cyl(V3(origin.x + wx, origin.y + 0.6, origin.z + wz), 0.08, 0.06, 8, PALETTE.IRON_METAL, EUL(0, 0, Math.PI * 0.5));
        }
    }
    staticC.cyl(V3(origin.x, origin.y + 0.96, origin.z + 0.85), 0.25, 2.9, 10, PALETTE.WOOD_DARK, EUL(Math.PI * 0.5, 0, 0));
    for (const dz of [0.2, 1.4]) {
        staticC.box(V3(origin.x - 0.3, origin.y + 0.92, origin.z + dz), V3(0.05, 0.42, 0.05), PALETTE.IRON_METAL, EUL(0, 0, -0.35));
    }

    const ragPos = V3(origin.x + 0.72, origin.y + 0.72, origin.z + 0.45);
    staticC.cyl(ragPos, 0.28, 0.06, 12, PALETTE.IRON_METAL, EUL(0, 0, Math.PI * 0.5));
    for (let rt = 0; rt < 20; rt++) {
        const a = (rt / 20) * Math.PI * 2;
        staticC.wedge(
            V3(ragPos.x, ragPos.y + Math.sin(a) * 0.3, ragPos.z + Math.cos(a) * 0.3),
            V3(0.05, 0.06, 0.06),
            PALETTE.IRON_METAL,
            EUL(-a, 0, 0)
        );
    }
}

/**
 * Onion-dome copper alembic still + 6-segment curved swan-neck pipe + open-top staved worm tub
 * exposing a 3.5-turn copper helix condenser coil.
 */
export function BuildAlembicAndWormTub(c, pos, rotY = 0) {
    const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), rotY);
    const toWorld = (lx, ly, lz) => V3(lx, ly, lz).applyQuaternion(q).add(pos);

    // Brick furnace plinth & ember firebox
    c.cyl(toWorld(-0.65, 0.45, 0), 0.58, 0.9, 10, PALETTE.BRICK, q);
    c.box(toWorld(-0.65, 0.25, 0.52), V3(0.32, 0.28, 0.12), PALETTE.EMBER, q);
    // Copper boiler & onion-dome helmet
    c.cyl(toWorld(-0.65, 1.05, 0), 0.48, 0.55, 10, PALETTE.COPPER, q);
    c.cone(toWorld(-0.65, 1.48, 0), 0.22, 0.48, 0.32, 10, PALETTE.COPPER, q);
    c.cone(toWorld(-0.65, 1.76, 0), 0.08, 0.22, 0.26, 10, PALETTE.COPPER, q);

    // 6-segment curved swan-neck copper pipe arching from alembic (-0.65, 1.88, 0) to worm tub (0.65, 1.38, 0)
    const neckPts = [
        V3(-0.65, 1.88, 0),
        V3(-0.42, 2.22, 0),
        V3(-0.08, 2.34, 0),
        V3(0.28, 2.18, 0),
        V3(0.55, 1.82, 0),
        V3(0.65, 1.38, 0)
    ];
    for (let i = 0; i < neckPts.length - 1; i++) {
        const p0 = toWorld(neckPts[i].x, neckPts[i].y, neckPts[i].z);
        const p1 = toWorld(neckPts[i + 1].x, neckPts[i + 1].y, neckPts[i + 1].z);
        const mid = p0.clone().add(p1).multiplyScalar(0.5);
        const dir = p1.clone().sub(p0);
        const segQuat = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.clone().normalize());
        c.cyl(mid, 0.055, dir.length() + 0.03, 8, PALETTE.COPPER, segQuat);
        c.torus(p1, 0.072, 0.018, 4, 8, PALETTE.COPPER, segQuat.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI * 0.5, 0, 0))));
    }

    // Open-top wooden staved worm tub + iron hoops + cooling water + 3.5-turn copper helix coil
    const tubX = 0.65;
    const tubR = 0.52;
    const tubH = 1.15;
    for (let s = 0; s < 12; s++) {
        const ang = (s / 12) * Math.PI * 2;
        const stavePos = toWorld(tubX + Math.sin(ang) * tubR, tubH * 0.5 + 0.1, Math.cos(ang) * tubR);
        c.box(stavePos, V3(0.26, tubH, 0.055), PALETTE.WOOD_LIGHT, q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), ang)));
    }
    c.cyl(toWorld(tubX, 0.14, 0), tubR, 0.08, 12, PALETTE.WOOD_DARK, q);
    const qHoop = q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI * 0.5, 0, 0)));
    for (const hy of [0.25, 0.65, 1.05]) {
        c.torus(toWorld(tubX, hy, 0), tubR + 0.03, 0.022, 4, 12, PALETTE.IRON_METAL, qHoop);
    }
    c.helix(toWorld(tubX, 0.72, 0), 0.3, 0.038, 0.85, 3.5, 10, PALETTE.COPPER, q);
    c.cyl(toWorld(tubX, 1.08, 0), tubR * 0.92, 0.04, 12, PALETTE.WATER, q, { translucent: true, shadeJitter: 0.02 });
}


/**
 * Walkable squirrel-cage treadwheel jib crane with twin pulley sheaves, catenary hoist chain,
 * and 4-bar scissor stone tongs gripping an ashlar block.
 */
export function BuildTreadwheelCrane(staticC, wheelKineticC, basePos, rotY = 0) {
    const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), rotY);
    const toWorld = (lx, ly, lz) => V3(lx, ly, lz).applyQuaternion(q).add(basePos);

    staticC.box(toWorld(0, 0.1, 0), V3(1.8, 0.2, 0.32), PALETTE.WOOD_DARK, q);
    staticC.box(toWorld(0, 0.1, 0), V3(0.32, 0.2, 1.8), PALETTE.WOOD_DARK, q);
    staticC.box(toWorld(0, 1.95, 0), V3(0.28, 3.7, 0.28), PALETTE.WOOD_DARK, q);
    for (const [bx, bz, rx, rz] of [[0.5, 0, 0, -0.52], [-0.5, 0, 0, 0.52], [0, 0.5, 0.52, 0], [0, -0.5, -0.52, 0]]) {
        staticC.box(toWorld(bx, 0.72, bz), V3(0.14, 1.45, 0.14), PALETTE.WOOD_LIGHT, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(rx, 0, rz))));
    }

    const boomPitch = -0.55;
    staticC.box(toWorld(1.25, 3.35, 0), V3(3.1, 0.2, 0.2), PALETTE.WOOD_DARK, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0, -boomPitch))));
    staticC.box(toWorld(0.95, 2.35, 0), V3(2.1, 0.14, 0.14), PALETTE.WOOD_LIGHT, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0, -0.78))));
    staticC.torus(toWorld(0, 3.55, 0), 0.21, 0.03, 4, 8, PALETTE.IRON_METAL, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI * 0.5, 0, 0))));

    const wheelR = 1.05;
    const wheelW = 0.56;
    wheelKineticC.cyl(V3(0, 0, 0), 0.12, 1.15, 8, PALETTE.WOOD_DARK, EUL(Math.PI * 0.5, 0, 0));
    for (const wz of [-wheelW * 0.5, wheelW * 0.5]) {
        wheelKineticC.torus(V3(0, 0, wz), wheelR, 0.05, 4, 12, PALETTE.WOOD_DARK);
        for (let s = 0; s < 8; s++) {
            const a = (s / 8) * Math.PI * 2;
            wheelKineticC.box(V3(0, 0, wz), V3(0.06, wheelR * 2, 0.06), PALETTE.WOOD_LIGHT, EUL(0, 0, a));
        }
    }
    for (let t = 0; t < 16; t++) {
        const a = (t / 16) * Math.PI * 2;
        wheelKineticC.box(
            V3(Math.cos(a) * (wheelR - 0.04), Math.sin(a) * (wheelR - 0.04), 0),
            V3(0.04, 0.18, wheelW),
            PALETTE.WOOD_LIGHT,
            EUL(0, 0, a)
        );
    }

    const mastTop = toWorld(0.15, 3.45, 0);
    const boomTip = toWorld(2.55, 4.15, 0);
    staticC.cyl(mastTop, 0.16, 0.08, 10, PALETTE.IRON_METAL, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI * 0.5, 0, 0))));
    staticC.cyl(boomTip, 0.18, 0.08, 10, PALETTE.IRON_METAL, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(Math.PI * 0.5, 0, 0))));

    staticC.chain(toWorld(-0.45, 1.35, 0), mastTop, 0.04, 8, 0.03, 0.01, PALETTE.ROPE);
    staticC.chain(mastTop, boomTip, 0.06, 9, 0.03, 0.01, PALETTE.ROPE);

    const blockCenter = toWorld(2.55, 1.65, 0);
    staticC.chain(boomTip, toWorld(2.55, 2.35, 0), 0.01, 10, 0.038, 0.014, PALETTE.IRON_METAL);
    staticC.torus(toWorld(2.55, 2.32, 0), 0.08, 0.02, 4, 8, PALETTE.IRON_METAL, q);
    for (const sx of [-1, 1]) {
        staticC.box(toWorld(2.55 + sx * 0.16, 2.15, 0), V3(0.05, 0.44, 0.05), PALETTE.IRON_METAL, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0, sx * -0.55))));
        staticC.box(toWorld(2.55 + sx * 0.34, 1.85, 0), V3(0.05, 0.42, 0.05), PALETTE.IRON_METAL, q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0, sx * 0.25))));
    }
    staticC.box(blockCenter, V3(0.68, 0.52, 0.58), PALETTE.STONE_BRICK, q);
}


/**
 * Elevated Water Sluice / Flume with trestle legs, side boards, rack-and-handwheel gate, and water plane.
 */
export function BuildSluiceFlume(c, startPos, length = 4.5, width = 0.96, alongX = false) {
    const q = alongX ? new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI * 0.5) : new THREE.Quaternion();
    const toWorld = (lx, ly, lz) => V3(lx, ly, lz).applyQuaternion(q).add(startPos);

    c.box(toWorld(0, 0, 0), V3(width, 0.12, length), PALETTE.WOOD_DARK, q);
    c.box(toWorld(-width * 0.5 + 0.06, 0.28, 0), V3(0.11, 0.56, length), PALETTE.WOOD_LIGHT, q);
    c.box(toWorld(width * 0.5 - 0.06, 0.28, 0), V3(0.11, 0.56, length), PALETTE.WOOD_LIGHT, q);

    c.box(toWorld(0, 0.22, 0), V3(width - 0.24, 0.18, length - 0.1), PALETTE.WATER, q, { translucent: true, shadeJitter: 0.02 });

    for (let i = 0; i < 4; i++) {
        const lz = -length * 0.42 + (i / 3) * length * 0.84;
        c.box(toWorld(0, 0.58, lz), V3(width + 0.2, 0.09, 0.1), PALETTE.WOOD_DARK, q);
        c.box(toWorld(0, -0.1, lz), V3(width + 0.3, 0.12, 0.14), PALETTE.WOOD_DARK, q);
        for (const sx of [-1, 1]) {
            const qLeg = q.clone().multiply(new THREE.Quaternion().setFromEuler(EUL(0, 0, sx * 0.16)));
            c.box(toWorld(sx * (width * 0.5 + 0.18), -startPos.y * 0.5, lz), V3(0.14, startPos.y, 0.14), PALETTE.WOOD_DARK, qLeg);
        }
    }

    const gz = length * 0.34;
    c.box(toWorld(0, 0.35, gz), V3(width - 0.2, 0.55, 0.06), PALETTE.IRON_METAL, q);
    c.box(toWorld(-width * 0.45, 0.85, gz), V3(0.1, 0.9, 0.1), PALETTE.WOOD_DARK, q);
    c.box(toWorld(width * 0.45, 0.85, gz), V3(0.1, 0.9, 0.1), PALETTE.WOOD_DARK, q);
    c.box(toWorld(0, 1.25, gz), V3(width + 0.1, 0.12, 0.12), PALETTE.WOOD_DARK, q);
    c.box(toWorld(0, 0.95, gz), V3(0.08, 0.85, 0.06), PALETTE.IRON_METAL, q);
    c.torus(toWorld(0, 1.45, gz), 0.22, 0.03, 4, 8, PALETTE.IRON_METAL, q);
}