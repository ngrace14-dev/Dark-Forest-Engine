// ============================================================================
// Dark Forest Engine - Isolated Living Renderer: 8-Bit -> 64-Bit Structural Projection
// File: src/render_core/structural_projection.js
// Decouples Blueprint Layout (2D TypedArray/grid) from Fluid 3D Movement (2.0u/tile)
// ============================================================================

export const STRUCTURAL_SCALE = Object.freeze({
    CELL_WORLD_SIZE: 2.0, // 1 blueprint tile = 2.0u world units (matches 2.0u actor height & fluid movement)
    STAGE_SPECS: {
        1: { id: 'STAGE_1_2500', label: 'Phase 1: Walled Citadel (2,500 Pop)', gridSize: 1000, worldSize: 2000, wallR: 249, moatR: 259, coreHalf: 92 },
        2: { id: 'STAGE_2_5000', label: 'Phase 2: Double-Walled City (5,000 Pop)', gridSize: 1450, worldSize: 2900, wallR: 465, moatR: 477, coreHalf: 118 },
        3: { id: 'STAGE_3_10000', label: 'Phase 3: Colossal Metropolis (10,000 Pop)', gridSize: 2050, worldSize: 4100, wallR: 766, moatR: 780, coreHalf: 148 }
    }
});

// Canonical TILE_CODE (0..34) -> 64-Bit Structural Mesh Spec
export const STRUCTURAL_CATALOG_64 = Object.freeze({
    3:  { code: 'COBBLE_AVENUE',      kind: 'SURFACE', h: 0.10, col: 0x3b4254, trim: 0x64748b, solid: false, mergeable: true },
    4:  { code: 'ALLEY_DIRT',         kind: 'SURFACE', h: 0.06, col: 0x262932, trim: 0x3f3f46, solid: false, mergeable: true },
    5:  { code: 'PLAZA_FLAGSTONE',    kind: 'SURFACE', h: 0.12, col: 0x2b3344, trim: 0x475569, solid: false, mergeable: true },
    6:  { code: 'CANAL_WATER',        kind: 'WATER',   h: 0.08, col: 0x0f3b66, trim: 0x2cf4e8, solid: true,  mergeable: true },
    7:  { code: 'STONE_BRIDGE',       kind: 'BRIDGE',  h: 0.34, col: 0x4b5563, trim: 0x94a3b8, solid: false, mergeable: true },
    8:  { code: 'CURTAIN_WALL',       kind: 'WALL',    h: 5.4,  col: 0x3b4252, trim: 0x67708a, solid: true,  mergeable: true },
    9:  { code: 'RAMPART_WALK',       kind: 'SURFACE', h: 2.2,  col: 0x475569, trim: 0xcbd5e1, solid: false, mergeable: true },
    10: { code: 'BASTION_TOWER',      kind: 'TOWER',   h: 9.2,  col: 0x2a3040, trim: 0x2cf4e8, solid: true,  mergeable: false },
    11: { code: 'BARBICAN_GATE',      kind: 'GATE',    h: 6.4,  col: 0x475569, trim: 0xffbe3c, solid: false, mergeable: false },
    12: { code: 'BLUEPRINT_WALL',     kind: 'WALL',    h: 3.8,  col: 0x334155, trim: 0x64748b, solid: true,  mergeable: true },
    13: { code: 'BLUEPRINT_DOOR',     kind: 'GATE',    h: 3.8,  col: 0x334155, trim: 0xffbe3c, solid: false, mergeable: false },
    14: { code: 'BLUEPRINT_FLOOR',    kind: 'SURFACE', h: 0.14, col: 0x1e2433, trim: 0x334155, solid: false, mergeable: true },
    15: { code: 'ROWHOUSE_SOLID',     kind: 'BUILDING',h: 4.2,  col: 0x422e2a, trim: 0x78350f, solid: true,  mergeable: true },
    16: { code: 'MONOLITH_2X2',       kind: 'MONOLITH',h: 7.5,  col: 0x2c3648, trim: 0x2cf4e8, solid: true,  mergeable: false },
    17: { code: 'FUEL_VAT',           kind: 'PROP',    h: 2.6,  col: 0x0284c7, trim: 0x2cf4e8, solid: true,  mergeable: false },
    18: { code: 'FUEL_CRATE',         kind: 'PROP',    h: 1.3,  col: 0x0369a1, trim: 0x67e8f9, solid: true,  mergeable: false },
    19: { code: 'SMELTER_FURNACE',    kind: 'PROP',    h: 3.2,  col: 0x7c2d12, trim: 0xf59e0b, solid: true,  mergeable: false },
    20: { code: 'MILL_WHEEL',         kind: 'PROP',    h: 2.8,  col: 0x78350f, trim: 0xd97706, solid: true,  mergeable: false },
    21: { code: 'MARKET_STALL',       kind: 'PROP',    h: 1.9,  col: 0x92400e, trim: 0xfbbf24, solid: true,  mergeable: false },
    22: { code: 'POSTER_BOARD',       kind: 'PROP',    h: 2.5,  col: 0x7f1d1d, trim: 0xfca5a5, solid: true,  mergeable: false },
    23: { code: 'ASH_RUNE_ALTAR',     kind: 'PROP',    h: 2.0,  col: 0x581c87, trim: 0xc084fc, solid: true,  mergeable: false },
    24: { code: 'WELL_FOUNTAIN',      kind: 'PROP',    h: 1.4,  col: 0x0369a1, trim: 0x7dd3fc, solid: true,  mergeable: false },
    25: { code: 'GARDEN_HEDGE',       kind: 'WALL',    h: 1.6,  col: 0x15803d, trim: 0x4ade80, solid: true,  mergeable: true },
    26: { code: 'RUBBLE_BREACH',      kind: 'SURFACE', h: 0.45, col: 0x374151, trim: 0x6b7280, solid: false, mergeable: true },
    27: { code: 'CHARRED_HUSK',       kind: 'WALL',    h: 2.1,  col: 0x1c1917, trim: 0xea580c, solid: true,  mergeable: true },
    33: { code: 'MONOLITH_SHATTERED', kind: 'MONOLITH',h: 4.2,  col: 0x2e1065, trim: 0xa855f7, solid: true,  mergeable: false },
    34: { code: 'RUINED_MACHINERY',   kind: 'PROP',    h: 1.6,  col: 0x3f3f46, trim: 0x71717a, solid: true,  mergeable: false }
});
/**
 * Generates a deterministic 2D TypedArray Capital blueprint slice matching `capital_blueprints.js`
 * (`STAGE_1_2500` 1000x1000 -> 2000u, `STAGE_2_5000` 1450x1450 -> 2900u, `STAGE_3_10000` 2050x2050 -> 4100u).
 */
export function buildCapitalCoreLayout(stageNum = 1, opts = {}) {
    const spec = STRUCTURAL_SCALE.STAGE_SPECS[stageNum] || STRUCTURAL_SCALE.STAGE_SPECS[1];
    const halfSpan = Math.min(110, Math.max(24, Number(opts.halfSpan || 46)));
    const size = halfSpan * 2 + 1;
    const cx = halfSpan, cy = halfSpan;
    const tiles = new Uint8Array(size * size);
    const ruined = Boolean(opts.ruined);

    const setT = (dx, dy, code) => {
        const x = cx + dx, y = cy + dy;
        if (x >= 0 && x < size && y >= 0 && y < size) tiles[y * size + x] = code;
    };
    const fillRect = (x0, y0, w, h, code) => {
        for (let dy = y0; dy < y0 + h; dy++) for (let dx = x0; dx < x0 + w; dx++) setT(dx, dy, code);
    };
    const stampBuilding = (x0, y0, w, h, doorSide, propCode) => {
        for (let dy = y0; dy < y0 + h; dy++) {
            for (let dx = x0; dx < x0 + w; dx++) {
                const perim = (dx === x0 || dx === x0 + w - 1 || dy === y0 || dy === y0 + h - 1);
                const isDoor =
                    (doorSide === 'SOUTH' && dy === y0 + h - 1 && Math.abs(dx - (x0 + Math.floor(w / 2))) <= 1) ||
                    (doorSide === 'NORTH' && dy === y0 && Math.abs(dx - (x0 + Math.floor(w / 2))) <= 1) ||
                    (doorSide === 'EAST'  && dx === x0 + w - 1 && Math.abs(dy - (y0 + Math.floor(h / 2))) <= 1) ||
                    (doorSide === 'WEST'  && dx === x0 && Math.abs(dy - (y0 + Math.floor(h / 2))) <= 1);
                setT(dx, dy, isDoor ? 13 : (perim ? (ruined && (dx + dy) % 5 === 0 ? 26 : 12) : 14));
            }
        }
        if (propCode) setT(x0 + Math.floor(w / 2), y0 + Math.floor(h / 2), ruined ? 34 : propCode);
    };

    // 1. Base Turf & Concentric Canal / Curtain Wall Rings (scaled proportionally to fit slice)
    fillRect(-halfSpan, -halfSpan, size, size, ruined ? 28 : 1);
    const wallR = Math.min(halfSpan - 5, Math.round(28 + (stageNum - 1) * 8));
    const moatR = wallR + 3;
    for (let dy = -halfSpan; dy <= halfSpan; dy++) {
        for (let dx = -halfSpan; dx <= halfSpan; dx++) {
            const r = Math.hypot(dx, dy);
            if (Math.abs(r - moatR) <= 1.2) setT(dx, dy, ruined ? 29 : 6);
            else if (Math.abs(r - wallR) <= 0.9) setT(dx, dy, ruined && ((dx * dy) % 7 === 0) ? 26 : 8);
        }
    }

    // 2. 8-Tile Cobble Avenues & Barbican Gates + Bastion Towers
    for (let d = -halfSpan; d <= halfSpan; d++) {
        for (let w = -2; w <= 2; w++) {
            const inMoat = Math.abs(Math.hypot(d, w) - moatR) <= 1.3;
            const inWall = Math.abs(Math.hypot(d, w) - wallR) <= 1.1;
            setT(d, w, inMoat ? 7 : (inWall ? 11 : 3));
            setT(w, d, inMoat ? 7 : (inWall ? 11 : 3));
        }
    }
    [[0, -wallR], [0, wallR], [-wallR, 0], [wallR, 0]].forEach(([bx, by]) => {
        setT(bx - 3, by - 3, 10); setT(bx + 3, by + 3, 10);
    });

    // 3. Canonical Capital Core Landmarks (Keep, Plaza, Monolith 2x2, Refinery, Chancery, Cathedral, Market, Weave)
    stampBuilding(4, -22, 16, 14, 'SOUTH', 23); // House Aethel Sovereign Keep
    fillRect(6, -7, 12, 5, 5);                 // Anchor-Stone Plaza
    [[11, -5], [12, -5], [11, -4], [12, -4]].forEach(([mx, my]) => setT(mx, my, ruined ? 33 : 16));
    stampBuilding(20, -6, 11, 13, 'WEST', 17); // Royal Barrier Fuel Refinery
    setT(23, -2, 18); setT(23, 2, 18);
    stampBuilding(-22, -22, 15, 13, 'SOUTH', 23); // High Chancery & Split-Tally Vault
    stampBuilding(-23, -6, 16, 13, 'EAST', 23);   // Iron Chantry Cathedral
    fillRect(-8, 4, 17, 15, 5);                   // Grand Market & Weave Plaza
    setT(0, 10, 24); setT(-4, 8, 21); setT(4, 8, 21); setT(0, 14, 22);
    stampBuilding(-8, 13, 7, 7, 'NORTH', 21);     // The Weave Tavern
    stampBuilding(3, 13, 7, 7, 'NORTH', 22);      // Adventurers Guildhall

    // Ring Commons Rowhouses
    for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2 + 0.22;
        const rx = Math.round(Math.cos(ang) * (wallR - 7));
        const ry = Math.round(Math.sin(ang) * (wallR - 7));
        if (Math.abs(rx) > 5 && Math.abs(ry) > 5) fillRect(rx - 2, ry - 1, 4, 3, ruined ? 27 : 15);
    }

    return {
        stageNum, spec, halfSpan, size, cx, cy, tiles, ruined,
        worldDiameter: spec.worldSize,
        sliceWorldDiameter: size * STRUCTURAL_SCALE.CELL_WORLD_SIZE
    };
}
/**
 * Projects a 2D Capital TypedArray layout into a 64-Bit flat-shaded Three.js Group
 * using greedy horizontal run-merging (`SCALING_FACTOR = 2.0u/tile`) so walls, avenues,
 * moats, and buildings form continuous architecture while preserving fluid non-snapped movement.
 */
export function projectGridTo64BitGroup(THREE, layout, opts = {}) {
    const cellSize = Number(opts.cellSize || STRUCTURAL_SCALE.CELL_WORLD_SIZE);
    const { size, cx, cy, tiles } = layout;
    const group = new THREE.Group();
    group.name = `capital_64_stage_${layout.stageNum || 1}`;
    const colliders = [];
    const mats = {};
    const getMat = (colHex, emissiveHex = 0x000000) => {
        const k = `${colHex}_${emissiveHex}`;
        if (!mats[k]) {
            mats[k] = new THREE.MeshStandardMaterial({
                color: colHex, emissive: emissiveHex, emissiveIntensity: emissiveHex ? 0.55 : 0,
                roughness: 0.88, metalness: 0.14, flatShading: true, wireframe: Boolean(opts.wireframe)
            });
        }
        return mats[k];
    };

    const visited = new Uint8Array(size * size);
    let mergedMeshes = 0, rawTiles = 0;

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const idx = y * size + x;
            if (visited[idx]) continue;
            const code = tiles[idx];
            const spec = STRUCTURAL_CATALOG_64[code];
            if (!spec) continue;
            rawTiles++;

            if (spec.mergeable) {
                let runLen = 1;
                while (x + runLen < size && tiles[y * size + (x + runLen)] === code && !visited[y * size + (x + runLen)]) {
                    visited[y * size + (x + runLen)] = 1;
                    runLen++;
                    rawTiles++;
                }
                visited[idx] = 1;
                const w = runLen * cellSize;
                const h = spec.h;
                const d = cellSize;
                const wx = ((x + (runLen - 1) * 0.5) - cx) * cellSize;
                const wz = (y - cy) * cellSize;
                const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), getMat(spec.col));
                mesh.position.set(wx, h * 0.5, wz);
                mesh.castShadow = h > 0.5;
                mesh.receiveShadow = true;
                group.add(mesh);
                mergedMeshes++;

                if (spec.solid && h >= 1.5) {
                    const steps = Math.max(1, Math.ceil(w / (cellSize * 2)));
                    for (let s = 0; s < steps; s++) {
                        colliders.push({ x: wx - w * 0.5 + (s + 0.5) * (w / steps), z: wz, r: cellSize * 0.72 });
                    }
                }
            } else {
                visited[idx] = 1;
                const wx = (x - cx) * cellSize;
                const wz = (y - cy) * cellSize;
                if (spec.kind === 'TOWER') {
                    const body = new THREE.Mesh(new THREE.CylinderGeometry(cellSize * 0.85, cellSize * 1.05, spec.h, 6), getMat(spec.col));
                    body.position.set(wx, spec.h * 0.5, wz);
                    const cap = new THREE.Mesh(new THREE.BoxGeometry(cellSize * 1.85, 0.55, cellSize * 1.85), getMat(spec.trim, 0x117a82));
                    cap.position.set(wx, spec.h - 0.8, wz);
                    group.add(body, cap);
                    colliders.push({ x: wx, z: wz, r: cellSize * 1.15 });
                } else if (spec.kind === 'GATE') {
                    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.6, spec.h, 0.8), getMat(spec.col));
                    pillarL.position.set(wx - cellSize * 0.45, spec.h * 0.5, wz);
                    const pillarR = pillarL.clone(); pillarR.position.x = wx + cellSize * 0.45;
                    const arch = new THREE.Mesh(new THREE.BoxGeometry(cellSize * 1.2, 0.7, 0.85), getMat(spec.trim, 0x9c6b19));
                    arch.position.set(wx, spec.h - 0.35, wz);
                    group.add(pillarL, pillarR, arch);
                } else if (spec.kind === 'MONOLITH') {
                    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.2, spec.h, 6), getMat(spec.col, 0x105e68));
                    spire.position.set(wx, spec.h * 0.5, wz);
                    group.add(spire);
                    colliders.push({ x: wx, z: wz, r: cellSize * 0.9 });
                } else {
                    const prop = new THREE.Mesh(new THREE.BoxGeometry(cellSize * 0.78, spec.h, cellSize * 0.78), getMat(spec.col, code === 17 || code === 23 ? 0x115e68 : 0x000000));
                    prop.position.set(wx, spec.h * 0.5, wz);
                    group.add(prop);
                    if (spec.solid) colliders.push({ x: wx, z: wz, r: cellSize * 0.55 });
                }
                mergedMeshes++;
            }
        }
    }

    return {
        group,
        colliders,
        stats: {
            stageNum: layout.stageNum,
            fullGridSize: `${layout.spec.gridSize}x${layout.spec.gridSize}`,
            fullWorldSize: `${layout.worldDiameter}u x ${layout.worldDiameter}u`,
            projectedSlice: `${size}x${size} (${layout.sliceWorldDiameter}u)`,
            cellSize,
            mergedMeshes,
            rawTiles
        }
    };
}

export const StructuralProjection = {
    STRUCTURAL_SCALE,
    STRUCTURAL_CATALOG_64,
    buildCapitalCoreLayout,
    projectGridTo64BitGroup
};

export default StructuralProjection;