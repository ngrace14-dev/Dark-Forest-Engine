// ============================================================================
// Dark Forest Engine — Elder Futhark 3D Layered Runic Compiler & Spatial Kernel
// File: src/core/runic_system_3d.js
// Pure ES Module (Zero DOM / Zero Three.js dependencies, deterministic & null-safe)
// ============================================================================

export const RUNIC_GRID_DEFAULTS = Object.freeze({
    W: 16,
    H: 10,
    LAYERS: 4,
    CHUNK_W: 4,
    CHUNK_H: 5
});

export const RUNIC_THRESHOLDS = Object.freeze({
    NOISE_SCAR: 0.85,
    HEAT_SCAR_BASE: 160,
    HEAT_SCAR_ATROPHY: 125,
    WORLD_WRITE_MIN_RUNES: 100,
    WORLD_WRITE_MIN_AMP: 5000,
    WORLD_WRITE_MAX_NOISE: 0.05,
    RESTORATION_NOVICE_GATE: 30,
    HIGH_AMP_DESTRUCTION_GATE: 800,
    ATROPHY_SKILL_THRESHOLD: 185,
    TOME_MAX_PRINTABLE_RUNES: 16,
    INDUCTIVE_BLEED_MIN_AMP: 200,
    INDUCTIVE_BLEED_AMP_RATIO: 0.15,
    INDUCTIVE_BLEED_NOISE_RATIO: 0.25,
    INDUCTIVE_BLEED_HEAT_RATIO: 0.25,
    AMP_CAP_BASE: 18000,
    AMP_CAP_ATROPHY: 26000
});

export const RUNIC_SUBSTRATES = Object.freeze({
    BASE: Object.freeze({
        id: 'BASE',
        label: 'Base / Fortress (4-Layer)',
        layers: ['L0 Sub-Floor Trenches', 'L1 Floorplates & Columns', 'L2 Stations & Arrays', 'L3 Roof Spires & Emitters'],
        allowsOthala: false,
        noiseMult: 1.0,
        heatMult: 1.0
    }),
    FLESH: Object.freeze({
        id: 'FLESH',
        label: 'Flesh-Carving (4-Layer Bio)',
        layers: ['L0 Bone Marrow Nodes', 'L1 Vascular Meridians', 'L2 Muscle & Fascia', 'L3 Epidermal Ports & Fuses'],
        allowsOthala: false,
        noiseMult: 1.12,
        heatMult: 1.15
    }),
    WEAPON: Object.freeze({
        id: 'WEAPON',
        label: 'Engraved Weapon (4-Layer)',
        layers: ['L0 Core Billet / Tang', 'L1 Fuller Etching', 'L2 Inlay Wire & Guard', 'L3 Pommel Capacitor'],
        allowsOthala: false,
        noiseMult: 1.0,
        heatMult: 1.05
    }),
    SCROLL: Object.freeze({
        id: 'SCROLL',
        label: 'Scriptorium Vellum Scroll (4-Layer)',
        layers: ['L0 Vellum Grain Primer', 'L1 Ironbark Ink Trace', 'L2 Pale Cap Sigil Bind', 'L3 Wax Seal Trigger'],
        allowsOthala: false,
        noiseMult: 0.92,
        heatMult: 1.10
    }),
    WORLD: Object.freeze({
        id: 'WORLD',
        label: 'Biome / Layer-0 Register',
        layers: ['L0 Sub-Bedrock Ley-Vaults', 'L1 Lithic Mantle', 'L2 Surface & Interior', 'L3 Canopy / Sky-Shell'],
        allowsOthala: true,
        noiseMult: 1.0,
        heatMult: 0.95
    })
});

export const RUNIC_FUELS = Object.freeze({
    RAW: Object.freeze({ id: 'RAW', label: 'Raw Biome Mana (High Noise)', baseAmp: 600, baseNoise: 0.32, crownAuth: false }),
    CROWN: Object.freeze({ id: 'CROWN', label: 'Crown-Refined Fuel (Noise=0)', baseAmp: 1200, baseNoise: 0.0, crownAuth: true }),
    BLOOD: Object.freeze({ id: 'BLOOD', label: 'Bio / Stamina Pulse', baseAmp: 450, baseNoise: 0.14, crownAuth: false })
});

export const RUNIC_ORIENTATIONS = Object.freeze({
    UPRIGHT: 'UPRIGHT',
    INVERTED: 'INVERTED',
    MIRRORED: 'MIRRORED'
});

export const RUNIC_MAGIC_SCHOOLS = Object.freeze({
    DESTRUCTION: 'DESTRUCTION',
    VOID_ALTERATION: 'VOID_ALTERATION',
    SHADOW_LIGHT: 'SHADOW_LIGHT',
    CONJURATION: 'CONJURATION',
    RESTORATION: 'RESTORATION'
});

export const ELDER_FUTHARK_RUNES = Object.freeze([
    { id: 'FEHU',     glyph: 'ᚠ', aett: 'FLESH_BLIGHT', role: 'Wealth/Amp',    ampMul: 1.25, noiseAdd: 0.02, elem: 'spatial' },
    { id: 'URUZ',     glyph: 'ᚢ', aett: 'FLESH_BLIGHT', role: 'Generator',     ampAdd: 350,  noiseAdd: 0.05, elem: 'kinetic', isRoot: true, cohesionAnchor: true },
    { id: 'THURISAZ', glyph: 'ᚦ', aett: 'FLESH_BLIGHT', role: 'Spike/Edge',    ampMul: 1.40, noiseAdd: 0.09, elem: 'kinetic' },
    { id: 'ANSUZ',    glyph: 'ᚨ', aett: 'FLESH_BLIGHT', role: 'Signal/Bit',    bitShift: 1,  noiseAdd: 0.01, elem: 'signal' },
    { id: 'RAIDO',    glyph: 'ᚱ', aett: 'FLESH_BLIGHT', role: 'Vector/Route',  ampMul: 1.10, noiseAdd: 0.02, elem: 'spatial' },
    { id: 'KENAZ',    glyph: 'ᚲ', aett: 'FLESH_BLIGHT', role: 'Thermal',       thermalAdd: 26, noiseAdd: 0.05, elem: 'thermal' },
    { id: 'GEBO',     glyph: 'ᚷ', aett: 'FLESH_BLIGHT', role: 'Balance/Bus',   noiseMul: 0.72, ampMul: 0.98, elem: 'signal', isBusSplit: true, cohesionAnchor: true },
    { id: 'WUNJO',    glyph: 'ᚹ', aett: 'FLESH_BLIGHT', role: 'Harmonic',      noiseMul: 0.85, elem: 'bio' },
    { id: 'HAGALAZ',  glyph: 'ᚺ', aett: 'WRATH_STASIS', role: 'Chaos/Shard',   ampMul: 1.60, noiseAdd: 0.22, thermalAdd: 20, elem: 'kinetic' },
    { id: 'NAUTHIZ',  glyph: 'ᚾ', aett: 'WRATH_STASIS', role: 'Clamp/Need',    noiseMul: 0.80, elem: 'stasis' },
    { id: 'ISA',      glyph: 'ᛁ', aett: 'WRATH_STASIS', role: 'Stasis/Filter', noiseMul: 0.55, thermalAdd: -16, elem: 'stasis', isInsulator: true },
    { id: 'JERA',     glyph: 'ᛃ', aett: 'WRATH_STASIS', role: 'Clock/Delay',   delayTick: 1, noiseMul: 0.90, elem: 'signal' },
    { id: 'EIHWAZ',   glyph: 'ᛇ', aett: 'WRATH_STASIS', role: 'Axis/Via',      isVia: true,  noiseAdd: 0.01, elem: 'spatial' },
    { id: 'PERTHRO',  glyph: 'ᛈ', aett: 'WRATH_STASIS', role: 'Latch/Cap',     capAdd: 1200, noiseAdd: 0.03, elem: 'signal' },
    { id: 'ALGIZ',    glyph: 'ᛉ', aett: 'WRATH_STASIS', role: 'Ward/Shield',   noiseMul: 0.68, elem: 'stasis', isInsulator: true, isRestorationCore: true },
    { id: 'SOWILO',   glyph: 'ᛊ', aett: 'WRATH_STASIS', role: 'Solar/Boost',   ampAdd: 600,  thermalAdd: 14, noiseAdd: 0.02, elem: 'thermal', isRoot: true },
    { id: 'TIWAZ',    glyph: 'ᛏ', aett: 'CROWN_VOID',   role: 'Aim/Pointer',   bitXor: 0xA5, noiseAdd: 0.02, elem: 'kinetic' },
    { id: 'BERKANO',  glyph: 'ᛒ', aett: 'CROWN_VOID',   role: 'Bio/Grow',      bioAdd: 22,   noiseMul: 0.90, elem: 'bio', isRestorationCore: true },
    { id: 'EHWAZ',    glyph: 'ᛖ', aett: 'CROWN_VOID',   role: 'Link/Sync',     ampMul: 1.15, noiseAdd: 0.02, elem: 'spatial' },
    { id: 'MANNAZ',   glyph: 'ᛗ', aett: 'CROWN_VOID',   role: 'Self/Mind',     noiseMul: 0.88, elem: 'bio' },
    { id: 'LAGUZ',    glyph: 'ᛚ', aett: 'CROWN_VOID',   role: 'Flow/Cool',     thermalAdd: -14, noiseMul: 0.78, elem: 'stasis', isRestorationCore: true },
    { id: 'INGWAZ',   glyph: 'ᛜ', aett: 'CROWN_VOID',   role: 'Seed/Core',     capAdd: 2500, noiseAdd: 0.01, elem: 'signal' },
    { id: 'DAGAZ',    glyph: 'ᛞ', aett: 'CROWN_VOID',   role: 'Flip/NOT',      invertSign: true, noiseAdd: 0.02, elem: 'signal' },
    { id: 'OTHALA',   glyph: 'ᛟ', aett: 'CROWN_VOID',   role: 'Anchor/Lock',   crownOnly: true, pinChunk: true, noiseAdd: 0.0, elem: 'spatial' }
]);

export const RUNE_MAP = Object.freeze(Object.fromEntries(ELDER_FUTHARK_RUNES.map((r) => [r.id, Object.freeze(r)])));

export function createEmptyCell() {
    return { runeId: null, orient: RUNIC_ORIENTATIONS.UPRIGHT, isFuse: false, blown: false, scar: false, heat: 0, isInputPort: false };
}

export function createRunicGrid(w = RUNIC_GRID_DEFAULTS.W, h = RUNIC_GRID_DEFAULTS.H, layers = RUNIC_GRID_DEFAULTS.LAYERS) {
    const grid = [];
    for (let l = 0; l < layers; l++) {
        const layer = [];
        for (let y = 0; y < h; y++) {
            const row = [];
            for (let x = 0; x < w; x++) row.push(createEmptyCell());
            layer.push(row);
        }
        grid.push(layer);
    }
    return grid;
}

export function createDefaultSkillState(overrides = {}) {
    return { RESTORATION: 35, RUNIC_CARVING: 50, THERMODYNAMIC_STABILITY: 45, BIOMECHANICAL_GRAFTING: 40, ...overrides };
}

export function createRunicState(overrides = {}) {
    const w = overrides.width || RUNIC_GRID_DEFAULTS.W;
    const h = overrides.height || RUNIC_GRID_DEFAULTS.H;
    const layers = overrides.layers || RUNIC_GRID_DEFAULTS.LAYERS;
    return {
        width: w, height: h, layers,
        substrate: overrides.substrate || 'BASE',
        fuel: overrides.fuel || 'RAW',
        tick: 0, day: 1, scarCount: 0,
        skills: createDefaultSkillState(overrides.skills || {}),
        registers: { shuffleEnabled: true, thermal: 0.0, gravity: 1.0, pinnedByCrown: false, pinnedChunks: [], ...(overrides.registers || {}) },
        grid: overrides.grid || createRunicGrid(w, h, layers),
        jeraDelayQueue: [],
        lastPackets: new Map(),
        lastEdges: [],
        lastEval: null,
        logs: []
    };
}

// --- 3D Spatial Rules (Local-Frame Orientation, Volumetric Bleed, LOS, Tetrahedral Gates) ---
export function resolveLocalFrameOrientation(authoredOrient = RUNIC_ORIENTATIONS.UPRIGHT, substrateMatrix = null) {
    const base = RUNIC_ORIENTATIONS[authoredOrient] ? authoredOrient : RUNIC_ORIENTATIONS.UPRIGHT;
    if (!substrateMatrix || typeof substrateMatrix.determinant !== 'number') return base;
    if (substrateMatrix.determinant < 0) {
        if (base === RUNIC_ORIENTATIONS.UPRIGHT) return RUNIC_ORIENTATIONS.MIRRORED;
        if (base === RUNIC_ORIENTATIONS.MIRRORED) return RUNIC_ORIENTATIONS.UPRIGHT;
    }
    return base;
}

export function computeVolumetricBleed(sourceAabb, targetAabb, sourcePacket, insulated = false) {
    if (insulated || !sourcePacket || Math.abs(sourcePacket.amplitude || 0) < RUNIC_THRESHOLDS.INDUCTIVE_BLEED_MIN_AMP) {
        return { bleeds: false, amplitude: 0, noise: 0, thermal: 0, clearance: Infinity };
    }
    const dx = Math.max(0, Math.max(sourceAabb.minX - targetAabb.maxX, targetAabb.minX - sourceAabb.maxX));
    const dy = Math.max(0, Math.max(sourceAabb.minY - targetAabb.maxY, targetAabb.minY - sourceAabb.maxY));
    const dz = Math.max(0, Math.max(sourceAabb.minZ - targetAabb.maxZ, targetAabb.minZ - sourceAabb.maxZ));
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 1.25) return { bleeds: false, amplitude: 0, noise: 0, thermal: 0, clearance: dist };
    const falloff = Math.max(0.25, 1.0 - dist * 0.6);
    return {
        bleeds: true,
        clearance: dist,
        amplitude: sourcePacket.amplitude * RUNIC_THRESHOLDS.INDUCTIVE_BLEED_AMP_RATIO * falloff,
        noise: Math.max(0.02, sourcePacket.noise * RUNIC_THRESHOLDS.INDUCTIVE_BLEED_NOISE_RATIO * falloff),
        thermal: sourcePacket.thermal * RUNIC_THRESHOLDS.INDUCTIVE_BLEED_HEAT_RATIO * falloff
    };
}

export function checkLineOfSight3D(a, b, occluders = []) {
    if (!a || !b) return false;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    if (dx * dx + dy * dy + dz * dz < 1e-8) return true;
    for (let i = 0; i < occluders.length; i++) {
        const box = occluders[i];
        let tMin = 0.001, tMax = 0.999, hit = true;
        const axes = [
            [a.x, dx, box.minX, box.maxX],
            [a.y, dy, box.minY, box.maxY],
            [a.z, dz, box.minZ, box.maxZ]
        ];
        for (let k = 0; k < 3; k++) {
            const [orig, dir, mn, mx] = axes[k];
            if (Math.abs(dir) < 1e-8) {
                if (orig < mn || orig > mx) { hit = false; break; }
            } else {
                let t1 = (mn - orig) / dir, t2 = (mx - orig) / dir;
                if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
                tMin = Math.max(tMin, t1);
                tMax = Math.min(tMax, t2);
                if (tMin > tMax) { hit = false; break; }
            }
        }
        if (hit && tMin <= tMax) return false;
    }
    return true;
}

export function checkTetrahedralAlignment(points) {
    if (!Array.isArray(points) || points.length < 4) return { valid: false, volume: 0 };
    const [p0, p1, p2, p3] = points;
    const ax = p1.x - p0.x, ay = p1.y - p0.y, az = p1.z - p0.z;
    const bx = p2.x - p0.x, by = p2.y - p0.y, bz = p2.z - p0.z;
    const cx = p3.x - p0.x, cy = p3.y - p0.y, cz = p3.z - p0.z;
    const det = ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    const volume = Math.abs(det) / 6;
    return { valid: volume >= 0.5, volume: Number(volume.toFixed(3)) };
}

// --- 5 Magic Schools Classifier, Altar Telemetry & Surgical Purge ---
export function classifyMagicSchool(elementWeights = {}, runeCounts = {}, skills = {}) {
    const w = {
        thermal: Number(elementWeights.thermal) || 0,
        kinetic: Number(elementWeights.kinetic) || 0,
        spatial: Number(elementWeights.spatial) || 0,
        signal: Number(elementWeights.signal) || 0,
        bio: Number(elementWeights.bio) || 0,
        stasis: Number(elementWeights.stasis) || 0
    };
    const restRunes = (runeCounts.BERKANO || 0) + (runeCounts.ALGIZ || 0) + (runeCounts.LAGUZ || 0) + (runeCounts.WUNJO || 0);
    const destRunes = (runeCounts.KENAZ || 0) + (runeCounts.THURISAZ || 0) + (runeCounts.HAGALAZ || 0);
    const voidRunes = (runeCounts.EIHWAZ || 0) + (runeCounts.DAGAZ || 0) + (runeCounts.OTHALA || 0) + (runeCounts.RAIDO || 0);
    const shadowRunes = (runeCounts.SOWILO || 0) + (runeCounts.ANSUZ || 0) + (runeCounts.ALGIZ || 0);
    const conjRunes = (runeCounts.INGWAZ || 0) + (runeCounts.PERTHRO || 0) + (runeCounts.URUZ || 0);

    const scores = {
        [RUNIC_MAGIC_SCHOOLS.RESTORATION]: w.bio * 1.45 + w.stasis * 1.15 + restRunes * 260,
        [RUNIC_MAGIC_SCHOOLS.DESTRUCTION]: w.thermal * 1.35 + w.kinetic * 1.15 + destRunes * 310,
        [RUNIC_MAGIC_SCHOOLS.VOID_ALTERATION]: w.spatial * 1.40 + voidRunes * 240,
        [RUNIC_MAGIC_SCHOOLS.SHADOW_LIGHT]: w.signal * 0.90 + w.thermal * 0.65 + shadowRunes * 210,
        [RUNIC_MAGIC_SCHOOLS.CONJURATION]: w.signal * 1.25 + w.kinetic * 0.55 + conjRunes * 220
    };

    let bestSchool = RUNIC_MAGIC_SCHOOLS.RESTORATION;
    let bestScore = -1;
    for (const [school, score] of Object.entries(scores)) {
        if (score > bestScore) { bestScore = score; bestSchool = school; }
    }
    if (bestScore <= 0) bestSchool = RUNIC_MAGIC_SCHOOLS.RESTORATION;

    const restSkill = Math.max(0, Math.min(200, Number(skills.RESTORATION) || 0));
    const magicDefensePct = Math.min(82, Math.round(12 + restSkill * 0.35 + (bestSchool === RUNIC_MAGIC_SCHOOLS.RESTORATION ? 14 : 0)));
    return {
        school: bestSchool,
        scores,
        magicDefensePct,
        noviceWardAccessible: restSkill <= RUNIC_THRESHOLDS.RESTORATION_NOVICE_GATE
    };
}

export function computeAltarTelemetry(evalSummary, substrate = 'WEAPON', fuel = 'RAW') {
    const active = evalSummary?.poweredRunes || 0;
    const amp = Math.abs(evalSummary?.peakAmplitude || 0);
    const noise = evalSummary?.outputNoise || 0;
    const isScroll = substrate === 'SCROLL';
    const isWeapon = substrate === 'WEAPON';
    const crownMult = fuel === 'CROWN' ? 1.35 : 1.0;

    const chargeCapacity = Math.round((amp * 0.45 + active * 65) * crownMult);
    const durability = isScroll ? 1 : Math.max(10, Math.round(100 - noise * 45 + active * 2.5));
    const entropyDecayPerTick = Number(((0.02 + noise * 0.18) * (isScroll ? 1.4 : 1.0) / crownMult).toFixed(4));
    const ironbarkDustCost = isScroll ? Math.max(1, Math.ceil(active * 1.5 + amp / 900)) : Math.ceil(active * 0.8);
    const paleCapInkCost = isScroll ? Math.max(1, Math.ceil(active * 0.75 + (evalSummary?.layersUsed || 1))) : 0;

    return {
        applicable: isScroll || isWeapon,
        substrate,
        chargeCapacity,
        durability,
        entropyDecayPerTick,
        ironbarkDustCost,
        paleCapInkCost,
        disposable: isScroll
    };
}

export function surgicalPurgeTile(state, l, x, y) {
    if (!state?.grid?.[l]?.[y]?.[x]) return { ok: false, reason: 'Out of bounds.' };
    const cell = state.grid[l][y][x];
    if (!cell.scar && !cell.blown) return { ok: false, reason: 'Tile has no scar or blown fuse.' };
    const wasScar = cell.scar;
    cell.scar = false;
    cell.blown = false;
    cell.heat = 0;
    return {
        ok: true,
        purgedScar: wasScar,
        reagentsUsed: wasScar ? { berkanoLaguzSeal: 1, siphonVineColdResin: 1 } : { replacementFuse: 1 }
    };
}

// --- True Spatial Graph Propagation Compiler Helpers ---
function collectRootsAndValidate(state, sub, fuelDef, carvingNoiseAdd, logEvt) {
    const W = state.width || RUNIC_GRID_DEFAULTS.W;
    const H = state.height || RUNIC_GRID_DEFAULTS.H;
    const L = state.layers || RUNIC_GRID_DEFAULTS.LAYERS;
    let placedRunes = 0;
    let scarCount = 0;
    const pinnedChunks = new Set();
    const queue = [];
    const enqueuedRoots = new Set();

    for (let l = 0; l < L; l++) {
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const cell = state.grid[l][y][x];
                cell.heat = 0;
                if (cell.scar) { scarCount++; continue; }
                if (!cell.runeId) continue;
                const def = RUNE_MAP[cell.runeId];
                if (!def) continue;

                if (def.crownOnly && !sub.allowsOthala) {
                    cell.scar = true;
                    cell.runeId = null;
                    scarCount++;
                    logEvt(`CROWN LOCK VIOLATION: OTHALA rejected on ${state.substrate} at L${l}(${x},${y}); tile scarred.`, 'err');
                    continue;
                }
                placedRunes++;
                if (def.pinChunk && l === 0 && fuelDef.crownAuth) {
                    const cx = Math.floor(x / RUNIC_GRID_DEFAULTS.CHUNK_W);
                    const cy = Math.floor(y / RUNIC_GRID_DEFAULTS.CHUNK_H);
                    pinnedChunks.add(`${cx},${cy}`);
                }
                if ((def.isRoot || cell.isInputPort) && !(cell.isFuse && cell.blown)) {
                    const key = `${l},${x},${y}`;
                    enqueuedRoots.add(key);
                    queue.push({
                        l, x, y, viaBleed: false, vertical: false, fromKey: null, depth: 0,
                        packet: {
                            amplitude: fuelDef.baseAmp,
                            noise: fuelDef.baseNoise + carvingNoiseAdd,
                            bitstream: 0x00000001,
                            thermal: 0,
                            bio: 0
                        }
                    });
                }
            }
        }
    }
    return { placedRunes, scarCount, pinnedChunks, queue, enqueuedRoots };
}

function applyRuneTransform(pkt, def, orient, sub, fleshPenalty, ampCap) {
    if (!def) return pkt;
    const sign = orient === RUNIC_ORIENTATIONS.INVERTED ? -1 : 1;
    if (def.ampAdd) pkt.amplitude += def.ampAdd * sign;
    if (def.ampMul) pkt.amplitude *= orient === RUNIC_ORIENTATIONS.INVERTED ? (1 / def.ampMul) : def.ampMul;
    if (def.capAdd) pkt.amplitude = Math.min(ampCap, pkt.amplitude + def.capAdd * 0.25);
    if (def.thermalAdd) pkt.thermal += def.thermalAdd * sign * sub.heatMult * fleshPenalty;
    if (def.bioAdd) pkt.bio += def.bioAdd * sign;

    const nDelta = (def.noiseAdd || 0) * sub.noiseMult * fleshPenalty;
    pkt.noise = Math.max(0, (pkt.noise + nDelta) * (def.noiseMul || 1));

    if (def.invertSign) {
        pkt.thermal = -pkt.thermal;
        pkt.bitstream = (~pkt.bitstream) >>> 0;
        if (orient === RUNIC_ORIENTATIONS.INVERTED) pkt.amplitude = -pkt.amplitude;
    } else if (orient === RUNIC_ORIENTATIONS.MIRRORED || def.bitXor) {
        pkt.bitstream = ((pkt.bitstream << 1) ^ (def.bitXor || 0x5A)) >>> 0;
    } else if (def.bitShift) {
        pkt.bitstream = ((pkt.bitstream << def.bitShift) | 1) >>> 0;
    }
    pkt.amplitude = Math.max(-ampCap, Math.min(ampCap, pkt.amplitude));
    return pkt;
}


const DIRS_2D = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);

function enqueueNeighbors(state, node, pkt, def, key, visited, queue, nextJeraQueue) {
    const W = state.width || RUNIC_GRID_DEFAULTS.W;
    const H = state.height || RUNIC_GRID_DEFAULTS.H;
    const L = state.layers || RUNIC_GRID_DEFAULTS.LAYERS;
    const isPassable = (nl, nx, ny) => {
        if (nl < 0 || nl >= L || nx < 0 || nx >= W || ny < 0 || ny >= H) return false;
        const c = state.grid[nl][ny][nx];
        if (!c || c.scar || (c.isFuse && c.blown)) return false;
        return Boolean(c.runeId || c.isFuse);
    };

    const directTargets = [];
    const bleedTargets = [];
    for (const [dx, dy] of DIRS_2D) {
        const nx = node.x + dx, ny = node.y + dy;
        if (isPassable(node.l, nx, ny) && !visited.has(`${node.l},${nx},${ny}`)) {
            directTargets.push({ l: node.l, x: nx, y: ny, vertical: false });
        }
    }
    for (const dl of [-1, 1]) {
        const nl = node.l + dl;
        if (!isPassable(nl, node.x, node.y) || visited.has(`${nl},${node.x},${node.y}`)) continue;
        const targetCell = state.grid[nl][node.y][node.x];
        const targetDef = targetCell.runeId ? RUNE_MAP[targetCell.runeId] : null;
        if (def?.isVia) {
            directTargets.push({ l: nl, x: node.x, y: node.y, vertical: true });
        } else if (Math.abs(pkt.amplitude) >= RUNIC_THRESHOLDS.INDUCTIVE_BLEED_MIN_AMP) {
            const insulated = Boolean(def?.isInsulator || targetDef?.isInsulator);
            if (!insulated) bleedTargets.push({ l: nl, x: node.x, y: node.y, vertical: true });
        }
    }

    let jeraQueued = 0;
    const branchDiv = (def?.isBusSplit && directTargets.length > 1) ? directTargets.length : 1;
    for (const t of directTargets) {
        const nextPkt = { ...pkt, amplitude: pkt.amplitude / branchDiv };
        const item = { l: t.l, x: t.x, y: t.y, viaBleed: false, vertical: t.vertical, fromKey: key, depth: node.depth + 1, packet: nextPkt };
        if (def?.delayTick > 0) { nextJeraQueue.push(item); jeraQueued++; }
        else queue.push(item);
    }
    for (const b of bleedTargets) {
        const bleedPkt = {
            ...pkt,
            amplitude: pkt.amplitude * RUNIC_THRESHOLDS.INDUCTIVE_BLEED_AMP_RATIO,
            noise: Math.min(1.5, pkt.noise * RUNIC_THRESHOLDS.INDUCTIVE_BLEED_NOISE_RATIO + 0.04),
            thermal: pkt.thermal * RUNIC_THRESHOLDS.INDUCTIVE_BLEED_HEAT_RATIO
        };
        queue.push({ l: b.l, x: b.x, y: b.y, viaBleed: true, vertical: true, fromKey: key, depth: node.depth + 1, packet: bleedPkt });
    }
    return { bleedEdges: bleedTargets.length, jeraQueued };
}

function finalizeEvaluation(state, acc, skills, atrophyActive, heatScarLimit, logEvt) {
    state.jeraDelayQueue = acc.nextJeraQueue;
    state.scarCount = acc.scarCount;
    state.registers.pinnedChunks = Array.from(acc.pinnedChunks);
    state.registers.pinnedByCrown = acc.pinnedChunks.size > 0;

    const schoolInfo = classifyMagicSchool(acc.elementWeights, acc.runeCounts, skills);
    let outputNoise = acc.outputNoise;
    let restorationGateTriggered = false;
    let neuralFeedbackNoise = 0;

    if (
        (schoolInfo.school === RUNIC_MAGIC_SCHOOLS.DESTRUCTION || schoolInfo.school === RUNIC_MAGIC_SCHOOLS.VOID_ALTERATION) &&
        Math.abs(acc.peakAmplitude) >= RUNIC_THRESHOLDS.HIGH_AMP_DESTRUCTION_GATE &&
        skills.RESTORATION < RUNIC_THRESHOLDS.RESTORATION_NOVICE_GATE
    ) {
        const deficit = (RUNIC_THRESHOLDS.RESTORATION_NOVICE_GATE - skills.RESTORATION) / RUNIC_THRESHOLDS.RESTORATION_NOVICE_GATE;
        neuralFeedbackNoise = Number((0.18 + deficit * 0.24).toFixed(3));
        outputNoise = Number((outputNoise + neuralFeedbackNoise).toFixed(3));
        restorationGateTriggered = true;
        logEvt(`RESTORATION GATE (<30): Neural feedback injected +${neuralFeedbackNoise.toFixed(2)} Noise into ${schoolInfo.school}.`, 'warn');
    }

    let worldRegisterWritten = false;
    if (
        acc.poweredRunes >= RUNIC_THRESHOLDS.WORLD_WRITE_MIN_RUNES &&
        Math.abs(acc.peakAmplitude) >= RUNIC_THRESHOLDS.WORLD_WRITE_MIN_AMP &&
        outputNoise < RUNIC_THRESHOLDS.WORLD_WRITE_MAX_NOISE
    ) {
        state.registers.shuffleEnabled = false;
        state.registers.thermal = Number((acc.outputThermal * 0.01).toFixed(2));
        worldRegisterWritten = true;
        logEvt(`WORLD REGISTER OVERWRITTEN: Shuffle DISABLED via ${acc.poweredRunes}-rune chain!`, 'ok');
    } else if (acc.poweredRunes >= RUNIC_THRESHOLDS.WORLD_WRITE_MIN_RUNES && outputNoise >= RUNIC_THRESHOLDS.WORLD_WRITE_MAX_NOISE) {
        logEvt(`WRITE REJECTED: ${acc.poweredRunes} runes active, but Noise=${outputNoise.toFixed(2)} >= 0.05.`, 'warn');
    }

    const summary = {
        placedRunes: acc.placedRunes,
        poweredRunes: acc.poweredRunes,
        disconnectedRunes: Math.max(0, acc.placedRunes - acc.poweredRunes),
        peakAmplitude: Number(acc.peakAmplitude.toFixed(2)),
        outputNoise: Number(outputNoise.toFixed(4)),
        outputThermal: Number(acc.outputThermal.toFixed(2)),
        outputBitstream: acc.outputBitstream,
        scarCount: acc.scarCount,
        fuseTrips: acc.fuseTrips,
        bleedEdges: acc.bleedEdges,
        jeraQueued: acc.jeraQueued,
        layersUsed: acc.layersTouched.size,
        atrophyActive,
        heatScarLimit,
        restorationGateTriggered,
        neuralFeedbackNoise,
        worldRegisterWritten,
        school: schoolInfo.school,
        schoolInfo,
        elementWeights: acc.elementWeights,
        runeCounts: acc.runeCounts,
        altar: null,
        events: acc.events
    };
    summary.altar = computeAltarTelemetry(summary, state.substrate, state.fuel);
    state.lastEval = summary;
    return summary;
}


export function evaluateCircuit(state, opts = {}) {
    if (!state || !state.grid) return null;
    const sub = RUNIC_SUBSTRATES[state.substrate] || RUNIC_SUBSTRATES.BASE;
    const fuelDef = RUNIC_FUELS[state.fuel] || RUNIC_FUELS.RAW;
    const skills = createDefaultSkillState(state.skills || {});

    const maxSkill = Math.max(skills.RESTORATION, skills.RUNIC_CARVING, skills.THERMODYNAMIC_STABILITY, skills.BIOMECHANICAL_GRAFTING);
    const atrophyActive = maxSkill > RUNIC_THRESHOLDS.ATROPHY_SKILL_THRESHOLD;
    const ampCap = atrophyActive ? RUNIC_THRESHOLDS.AMP_CAP_ATROPHY : RUNIC_THRESHOLDS.AMP_CAP_BASE;
    const heatScarLimit = atrophyActive ? RUNIC_THRESHOLDS.HEAT_SCAR_ATROPHY : RUNIC_THRESHOLDS.HEAT_SCAR_BASE;
    const carvingNoiseAdd = skills.RUNIC_CARVING < 25 ? (25 - skills.RUNIC_CARVING) * 0.002 : 0;
    const fleshPenalty = (state.substrate === 'FLESH' && skills.BIOMECHANICAL_GRAFTING < 30) ? 1.15 : 1.0;

    state.lastPackets = new Map();
    state.lastEdges = [];
    const events = [];
    const logEvt = (msg, level = 'info') => {
        events.push({ msg, level });
        if (typeof opts.onLog === 'function') opts.onLog(msg, level);
    };

    const init = collectRootsAndValidate(state, sub, fuelDef, carvingNoiseAdd, logEvt);
    const acc = {
        placedRunes: init.placedRunes,
        scarCount: init.scarCount,
        pinnedChunks: init.pinnedChunks,
        nextJeraQueue: [],
        elementWeights: { thermal: 0, kinetic: 0, spatial: 0, signal: 0, bio: 0, stasis: 0 },
        runeCounts: {},
        layersTouched: new Set(),
        poweredRunes: 0,
        peakAmplitude: 0,
        outputNoise: 0,
        outputThermal: 0,
        outputBitstream: 0,
        fuseTrips: 0,
        bleedEdges: 0,
        jeraQueued: 0,
        events
    };

    const queue = init.queue;
    const pendingJera = Array.isArray(state.jeraDelayQueue) ? state.jeraDelayQueue.slice() : [];
    state.jeraDelayQueue = [];
    for (const item of pendingJera) {
        if (!init.enqueuedRoots.has(`${item.l},${item.x},${item.y}`)) queue.push(item);
    }

    const visited = new Set();
    let head = 0;
    while (head < queue.length) {
        const node = queue[head++];
        const key = `${node.l},${node.x},${node.y}`;
        if (visited.has(key)) continue;
        const cell = state.grid[node.l]?.[node.y]?.[node.x];
        if (!cell || cell.scar || (cell.isFuse && cell.blown)) continue;
        visited.add(key);

        const pkt = { ...node.packet };
        const def = cell.runeId ? RUNE_MAP[cell.runeId] : null;
        const orient = resolveLocalFrameOrientation(cell.orient);
        if (def) {
            acc.poweredRunes++;
            acc.layersTouched.add(node.l);
            acc.runeCounts[def.id] = (acc.runeCounts[def.id] || 0) + 1;
            applyRuneTransform(pkt, def, orient, sub, fleshPenalty, ampCap);
        }
        cell.heat = Math.max(0, pkt.thermal);

        if (pkt.noise >= RUNIC_THRESHOLDS.NOISE_SCAR || pkt.thermal >= heatScarLimit) {
            if (cell.isFuse && !cell.blown) {
                cell.blown = true;
                acc.fuseTrips++;
                pkt.noise *= 0.25;
                pkt.thermal *= 0.40;
                logEvt(`FUSE TRIPPED at L${node.l}(${node.x},${node.y}) — arrested Noise/Heat spike.`, 'warn');
            } else {
                cell.scar = true;
                cell.runeId = null;
                acc.scarCount++;
                logEvt(`SLAG / SCAR at L${node.l}(${node.x},${node.y}) — Noise=${pkt.noise.toFixed(2)}, Heat=${pkt.thermal.toFixed(0)}`, 'err');
                continue;
            }
        }

        state.lastPackets.set(key, { ...pkt, rune: def ? def.id : 'FUSE', orient, viaBleed: node.viaBleed, depth: node.depth });
        if (def && acc.elementWeights[def.elem] !== undefined) acc.elementWeights[def.elem] += Math.abs(pkt.amplitude);
        if (Math.abs(pkt.amplitude) >= Math.abs(acc.peakAmplitude)) {
            acc.peakAmplitude = pkt.amplitude;
            acc.outputNoise = pkt.noise;
            acc.outputThermal = pkt.thermal;
            acc.outputBitstream = pkt.bitstream;
        }
        if (node.fromKey) state.lastEdges.push({ from: node.fromKey, to: key, kind: node.viaBleed ? 'bleed' : (node.vertical ? 'via' : 'flow') });

        const fanout = enqueueNeighbors(state, node, pkt, def, key, visited, queue, acc.nextJeraQueue);
        acc.bleedEdges += fanout.bleedEdges;
        acc.jeraQueued += fanout.jeraQueued;
    }

    return finalizeEvaluation(state, acc, skills, atrophyActive, heatScarLimit, logEvt);
}

// --- 14-Day Spatial Shuffle with 4x5 Chunk Indirection & Cohesion Groups ---
export function simulateChunkShuffle(state, opts = {}) {
    if (!state || !state.grid) return { ok: false, shuffled: false };
    state.day = 14;
    if (!state.registers?.shuffleEnabled) {
        return {
            ok: true,
            shuffled: false,
            reason: 'GlobalEngineRegisters locked (ADDR_SHUFFLE_ENABLE = false).',
            lockedChunks: state.registers?.pinnedChunks || [],
            movedChunks: [],
            cohesionGroupsPreserved: 0,
            shearedEdges: 0
        };
    }

    const W = state.width || RUNIC_GRID_DEFAULTS.W;
    const H = state.height || RUNIC_GRID_DEFAULTS.H;
    const L = state.layers || RUNIC_GRID_DEFAULTS.LAYERS;
    const CW = RUNIC_GRID_DEFAULTS.CHUNK_W;
    const CH = RUNIC_GRID_DEFAULTS.CHUNK_H;
    const cols = Math.floor(W / CW);
    const rows = Math.floor(H / CH);
    const fuelDef = RUNIC_FUELS[state.fuel] || RUNIC_FUELS.RAW;

    const lockedSet = new Set();
    const cohesionChunks = new Set();
    for (let cy = 0; cy < rows; cy++) {
        for (let cx = 0; cx < cols; cx++) {
            let hasOthalaL0 = false, hasGebo = false, hasUruz = false;
            for (let l = 0; l < L; l++) {
                for (let dy = 0; dy < CH; dy++) {
                    for (let dx = 0; dx < CW; dx++) {
                        const c = state.grid[l][cy * CH + dy][cx * CW + dx];
                        if (l === 0 && c.runeId === 'OTHALA' && fuelDef.crownAuth) hasOthalaL0 = true;
                        if (c.runeId === 'GEBO') hasGebo = true;
                        if (c.runeId === 'URUZ') hasUruz = true;
                    }
                }
            }
            const id = `${cx},${cy}`;
            if (hasOthalaL0) lockedSet.add(id);
            if (hasGebo && hasUruz) cohesionChunks.add(id);
        }
    }

    let shearedEdges = 0;
    const movable = [];
    for (let cy = 0; cy < rows; cy++) {
        for (let cx = 0; cx < cols; cx++) {
            const id = `${cx},${cy}`;
            if (!lockedSet.has(id)) movable.push({ cx, cy, id, cohesive: cohesionChunks.has(id) });
        }
    }
    for (let l = 0; l < L; l++) {
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const c = state.grid[l][y][x];
                if (!c.runeId) continue;
                const cx = Math.floor(x / CW), cy = Math.floor(y / CH);
                const id = `${cx},${cy}`;
                if (x + 1 < W && Math.floor((x + 1) / CW) !== cx && state.grid[l][y][x + 1].runeId) {
                    if (!lockedSet.has(id) || !lockedSet.has(`${cx + 1},${cy}`)) shearedEdges++;
                }
                if (y + 1 < H && Math.floor((y + 1) / CH) !== cy && state.grid[l][y + 1][x].runeId) {
                    if (!lockedSet.has(id) || !lockedSet.has(`${cx},${cy + 1}`)) shearedEdges++;
                }
            }
        }
    }

    const oldGrid = state.grid.map((layer) => layer.map((row) => row.map((cell) => ({ ...cell }))));
    const seed = Number.isFinite(opts.seed) ? opts.seed : (state.tick + 1);
    const shiftBy = movable.length > 1 ? (1 + (Math.abs(seed) % (movable.length - 1))) : 0;
    const movedChunks = [];
    let cohesionGroupsPreserved = 0;

    for (let i = 0; i < movable.length; i++) {
        const src = movable[i];
        const dst = movable[(i + shiftBy) % movable.length];
        if (src.cohesive) cohesionGroupsPreserved++;
        movedChunks.push({ from: src.id, to: dst.id, cohesive: src.cohesive });
        for (let l = 0; l < L; l++) {
            for (let dy = 0; dy < CH; dy++) {
                for (let dx = 0; dx < CW; dx++) {
                    state.grid[l][dst.cy * CH + dy][dst.cx * CW + dx] = { ...oldGrid[l][src.cy * CH + dy][src.cx * CW + dx] };
                }
            }
        }
    }

    state.day = 1;
    state.tick++;
    const evalRes = evaluateCircuit(state, opts);
    return { ok: true, shuffled: true, lockedChunks: Array.from(lockedSet), movedChunks, cohesionGroupsPreserved, shearedEdges, eval: evalRes };
}

// --- Learnable Spell Tome & Diegetic 4-Layer Schematic Generator (Single Source of Truth) ---
export function compileCircuitToSpellTome(state, meta = {}) {
    const evalRes = state.lastEval || evaluateCircuit(state);
    const W = state.width || RUNIC_GRID_DEFAULTS.W;
    const H = state.height || RUNIC_GRID_DEFAULTS.H;
    const L = state.layers || RUNIC_GRID_DEFAULTS.LAYERS;
    const sub = RUNIC_SUBSTRATES[state.substrate] || RUNIC_SUBSTRATES.BASE;
    const activeCount = evalRes?.placedRunes || 0;
    const printable = activeCount > 0 && activeCount <= RUNIC_THRESHOLDS.TOME_MAX_PRINTABLE_RUNES;

    const layerDiagrams = [];
    const orientations = [];
    for (let l = 0; l < L; l++) {
        let minX = W, maxX = -1, minY = H, maxY = -1;
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const c = state.grid[l][y][x];
                if (c.runeId || c.isFuse) {
                    if (x < minX) minX = x; if (x > maxX) maxX = x;
                    if (y < minY) minY = y; if (y > maxY) maxY = y;
                    if (c.runeId) orientations.push({ layer: l, x, y, rune: c.runeId, glyph: RUNE_MAP[c.runeId]?.glyph || '?', orient: c.orient });
                }
            }
        }
        if (maxX < minX) continue;
        const rows = [];
        for (let y = minY; y <= maxY; y++) {
            let line = '';
            for (let x = minX; x <= maxX; x++) {
                const c = state.grid[l][y][x];
                if (c.runeId) {
                    const g = RUNE_MAP[c.runeId]?.glyph || '?';
                    const mark = c.orient === 'INVERTED' ? '↓' : c.orient === 'MIRRORED' ? '↔' : ' ';
                    line += `[${g}${mark}]`;
                } else if (c.isFuse) {
                    line += '[⚡ ]';
                } else {
                    line += ' ·  ';
                }
            }
            rows.push(line);
        }
        layerDiagrams.push({ layer: l, label: sub.layers[l] || `L${l}`, ascii: rows.join('\n') });
    }

    const school = evalRes?.school || RUNIC_MAGIC_SCHOOLS.RESTORATION;
    const rawId = (meta.spellId || `${school.toLowerCase()}_array_${activeCount}r`).replace(/[^a-z0-9_]/gi, '_').toLowerCase();
    const needsRestGate = (school === RUNIC_MAGIC_SCHOOLS.DESTRUCTION || school === RUNIC_MAGIC_SCHOOLS.VOID_ALTERATION) && Math.abs(evalRes?.peakAmplitude || 0) >= RUNIC_THRESHOLDS.HIGH_AMP_DESTRUCTION_GATE;
    const minRestorationGate = needsRestGate ? RUNIC_THRESHOLDS.RESTORATION_NOVICE_GATE : 0;
    const minCarvingGate = Math.min(150, Math.max(5, activeCount * 6));

    return {
        id: `book_tome_${rawId}`,
        spellId: rawId,
        name: meta.name || `Codex of ${school.replace('_', ' ')} (${activeCount}-Rune Stack)`,
        category: 'RELICS',
        slot: 'tome',
        school,
        printable,
        classification: printable ? 'SCRIPTORIUM_TOME' : 'UNPRINTABLE_ESOTERIC',
        fuelRequirement: state.fuel,
        substrate: state.substrate,
        minSkillGate: { RUNIC_CARVING: minCarvingGate, RESTORATION: minRestorationGate },
        packetSpec: {
            amplitude: evalRes?.peakAmplitude || 0,
            noise: evalRes?.outputNoise || 0,
            thermal: evalRes?.outputThermal || 0,
            bitstream: `0x${((evalRes?.outputBitstream || 0) >>> 0).toString(16).toUpperCase().padStart(8, '0')}`
        },
        orientations,
        diegeticSchematic: layerDiagrams,
        loreStub: printable
            ? `Chancery-sanctioned ${school.replace('_', ' ')} bindrune schematic (${activeCount} glyphs across ${layerDiagrams.length} strata). Etch in strict sequence with ${state.fuel} resonance.`
            : `UNPRINTABLE ESOTERIC ARRAY (${activeCount} > ${RUNIC_THRESHOLDS.TOME_MAX_PRINTABLE_RUNES} glyphs). Too vast for commercial Scriptorium vellum; must be hand-synthesized in-world.`
    };
}

// --- 120-Rune World Weld Synthesizer & Canonical Presets ---
export function synthesize120WorldWeld(state, opts = {}) {
    state.substrate = 'WORLD';
    state.fuel = 'CROWN';
    state.registers.shuffleEnabled = true;
    state.jeraDelayQueue = [];
    state.grid = createRunicGrid(state.width, state.height, state.layers);

    const setTile = (l, x, y, runeId, isFuse = false) => {
        const c = state.grid[l][y][x];
        c.runeId = runeId;
        c.orient = RUNIC_ORIENTATIONS.UPRIGHT;
        c.isFuse = isFuse;
        c.blown = false;
        c.scar = false;
    };

    // Build a 120-rune air-gapped 4-layer serial trace (30 runes/layer x 4 layers = 120)
    // Uses 1-tile air gaps between rows & disjoint layer footprints so BFS cannot shortcut
    // and vertical transfer occurs strictly through the 3 EIHWAZ via columns.
    const l0 = [
        ...Array.from({ length: 16 }, (_, x) => [x, 0]), [15, 1],
        ...Array.from({ length: 13 }, (_, k) => [15 - k, 2])
    ]; // 30 tiles, ends at (3,2)
    const l1 = [
        [3, 2], [2, 2], [1, 2], [0, 2], [0, 3],
        ...Array.from({ length: 16 }, (_, x) => [x, 4]), [15, 5],
        ...Array.from({ length: 8 }, (_, k) => [15 - k, 6])
    ]; // 30 tiles, ends at (8,6)
    const l2 = [
        [8, 6], [7, 6], [6, 6], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 7],
        ...Array.from({ length: 16 }, (_, x) => [x, 8]), [15, 9], [14, 9], [13, 9], [12, 9]
    ]; // 30 tiles, ends at (12,9)
    const l3 = [
        [12, 9], [11, 9], [10, 9], [9, 9], [8, 9], [7, 9], [6, 9], [5, 9], [4, 9], [3, 9], [2, 9], [1, 9], [0, 9],
        [0, 8], [0, 7], [0, 6], [0, 5], [0, 4], [0, 3], [0, 2], [0, 1], [0, 0],
        [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [8, 0]
    ]; // 30 tiles, total = 120 tiles!

    const allLayers = [l0, l1, l2, l3];
    const stageCycle = ['INGWAZ', 'ISA', 'FEHU', 'ALGIZ', 'ANSUZ', 'ISA', 'LAGUZ', 'ALGIZ', 'TIWAZ', 'ISA'];
    let idx = 0;
    for (let l = 0; l < 4; l++) {
        const path = allLayers[l];
        for (let i = 0; i < path.length; i++) {
            const [x, y] = path[i];
            let rune = stageCycle[idx % stageCycle.length];
            if (l === 0 && i === 0) rune = 'OTHALA';
            else if (l === 0 && i === 1) rune = 'URUZ';
            else if (l === 0 && i === 2) rune = 'ISA';
            else if (l < 3 && i === path.length - 1) rune = 'EIHWAZ';
            else if (l === 3 && i >= path.length - 3) rune = 'ISA';
            setTile(l, x, y, rune, l === 3 && i === 15);
            idx++;
        }
    }
    return evaluateCircuit(state, opts);
}

export function buildPresetCircuit(state, presetId = 'STARTER_DEMO', opts = {}) {
    state.grid = createRunicGrid(state.width, state.height, state.layers);
    state.jeraDelayQueue = [];
    state.registers.shuffleEnabled = true;

    const put = (l, x, y, runeId, orient = RUNIC_ORIENTATIONS.UPRIGHT, isFuse = false) => {
        const c = state.grid[l][y][x];
        c.runeId = runeId;
        c.orient = orient;
        c.isFuse = isFuse;
        c.blown = false;
        c.scar = false;
    };

    if (presetId === 'WORLD_WELD_120') {
        return synthesize120WorldWeld(state, opts);
    }
    if (presetId === 'NOVICE_RESTORATION_WARD') {
        state.substrate = 'SCROLL';
        state.fuel = 'BLOOD';
        state.skills = createDefaultSkillState({ ...state.skills, RESTORATION: 15 });
        put(0, 3, 4, 'URUZ');
        put(0, 4, 4, 'BERKANO');
        put(0, 5, 4, 'ALGIZ');
        put(0, 6, 4, 'LAGUZ');
        put(0, 7, 4, 'WUNJO');
        return evaluateCircuit(state, opts);
    }
    if (presetId === 'OVERHEATED_FLESH_BUG') {
        state.substrate = 'FLESH';
        state.fuel = 'RAW';
        put(0, 2, 4, 'URUZ');
        put(0, 3, 4, 'HAGALAZ');
        put(0, 4, 4, 'HAGALAZ', RUNIC_ORIENTATIONS.UPRIGHT, true); // Armed fuse arrests spike!
        put(0, 5, 4, 'EIHWAZ');
        put(1, 5, 4, 'BERKANO'); // Protected deeper layer
        // Unfused parallel branch that deterministically scars:
        put(0, 2, 7, 'SOWILO');
        put(0, 3, 7, 'HAGALAZ');
        put(0, 4, 7, 'HAGALAZ');
        put(0, 5, 7, 'HAGALAZ');
        return evaluateCircuit(state, opts);
    }
    if (presetId === 'ENGRAVED_SWORD_4L') {
        state.substrate = 'WEAPON';
        state.fuel = 'BLOOD';
        put(0, 3, 4, 'URUZ');
        put(0, 4, 4, 'EIHWAZ');
        put(1, 4, 4, 'THURISAZ');
        put(1, 5, 4, 'KENAZ');
        put(1, 6, 4, 'EIHWAZ');
        put(2, 6, 4, 'GEBO');
        put(2, 7, 4, 'ISA');
        put(2, 7, 5, 'EIHWAZ');
        put(3, 7, 5, 'PERTHRO', RUNIC_ORIENTATIONS.UPRIGHT, true);
        return evaluateCircuit(state, opts);
    }

    // Default: STARTER_DEMO
    state.substrate = 'BASE';
    state.fuel = 'RAW';
    put(0, 3, 4, 'URUZ');
    put(0, 4, 4, 'EIHWAZ');
    put(1, 4, 4, 'ISA');
    put(1, 5, 4, 'GEBO');
    put(1, 6, 4, 'EIHWAZ');
    put(2, 6, 4, 'KENAZ');
    put(2, 7, 4, 'EIHWAZ');
    put(3, 7, 4, 'ALGIZ', RUNIC_ORIENTATIONS.UPRIGHT, true);
    return evaluateCircuit(state, opts);
}

// --- Built-In 5-Assertion Deterministic Self-Test Harness (Cline Porting Parity) ---
export function runCompilerSelfTests() {
    const results = [];
    const check = (id, name, pass, detail) => results.push({ id, name, pass: Boolean(pass), detail });

    // Assertion 1: Disconnected runes produce 0 downstream amplitude
    {
        const s = createRunicState({ substrate: 'BASE', fuel: 'CROWN' });
        s.grid[0][2][2].runeId = 'URUZ';
        s.grid[0][2][8].runeId = 'KENAZ'; // Disconnected island
        const r = evaluateCircuit(s);
        const islandPkt = s.lastPackets.get('0,8,2');
        check(1, 'Disconnected runes produce 0 downstream amplitude', !islandPkt && r.disconnectedRunes === 1 && r.poweredRunes === 1,
            `powered=${r.poweredRunes}, disconnected=${r.disconnectedRunes}, islandPkt=${Boolean(islandPkt)}`);
    }

    // Assertion 2: Vertical propagation fails without an EIHWAZ via (except bounded inductive bleed)
    {
        // Case 2a: Insulated by ISA -> strictly 0 vertical transfer
        const sIns = createRunicState({ substrate: 'BASE', fuel: 'CROWN' });
        sIns.grid[0][4][4].runeId = 'URUZ';
        sIns.grid[1][4][4].runeId = 'ISA'; // Insulator blocks inductive bleed
        evaluateCircuit(sIns);
        const insPkt = sIns.lastPackets.get('1,4,4');

        // Case 2b: Uninsulated -> bounded inductive bleed (~15% amp), strictly < full EIHWAZ transfer
        const sBleed = createRunicState({ substrate: 'BASE', fuel: 'CROWN' });
        sBleed.grid[0][4][4].runeId = 'URUZ';
        sBleed.grid[1][4][4].runeId = 'ANSUZ';
        evaluateCircuit(sBleed);
        const srcPkt = sBleed.lastPackets.get('0,4,4');
        const bleedPkt = sBleed.lastPackets.get('1,4,4');

        const ok = !insPkt && Boolean(bleedPkt?.viaBleed) && bleedPkt.amplitude < srcPkt.amplitude * 0.25;
        check(2, 'Vertical propagation fails without EIHWAZ via (except bounded bleed)', ok,
            `insulated=${Boolean(insPkt)}, bleedFlag=${Boolean(bleedPkt?.viaBleed)}, bleedAmp=${bleedPkt?.amplitude?.toFixed(1)} vs src=${srcPkt?.amplitude?.toFixed(1)}`);
    }

    // Assertion 3: Noise >= 0.85 or Heat >= 160 trips an armed Fuse before scarring deeper layers
    {
        const s = createRunicState({ substrate: 'FLESH', fuel: 'RAW' });
        s.grid[0][4][2].runeId = 'URUZ';
        s.grid[0][4][3].runeId = 'HAGALAZ';
        s.grid[0][4][4].runeId = 'HAGALAZ';
        s.grid[0][4][4].isFuse = true; // Armed fuse arrests Noise >= 0.85 spike
        s.grid[0][4][5].runeId = 'EIHWAZ';
        s.grid[1][4][5].runeId = 'BERKANO'; // Deeper layer protected by fuse
        const r = evaluateCircuit(s);
        const fuseCell = s.grid[0][4][4];
        const deeperCell = s.grid[1][4][5];
        const ok = fuseCell.blown === true && fuseCell.scar === false && deeperCell.scar === false && r.fuseTrips >= 1;
        check(3, 'Noise >= 0.85 or Heat >= 160 trips armed Fuse before scarring deeper layers', ok,
            `fuseBlown=${fuseCell.blown}, fuseScar=${fuseCell.scar}, deeperScar=${deeperCell.scar}, trips=${r.fuseTrips}`);
    }

    // Assertion 4: RESTORATION < 30 triggers neural-feedback noise on high-amplitude Destruction circuits
    {
        const sLow = createRunicState({ substrate: 'BASE', fuel: 'CROWN', skills: { RESTORATION: 10 } });
        sLow.grid[0][4][2].runeId = 'SOWILO';
        sLow.grid[0][4][3].runeId = 'KENAZ';
        sLow.grid[0][4][4].runeId = 'THURISAZ';
        const rLow = evaluateCircuit(sLow);

        const sSafe = createRunicState({ substrate: 'BASE', fuel: 'CROWN', skills: { RESTORATION: 45 } });
        sSafe.grid[0][4][2].runeId = 'SOWILO';
        sSafe.grid[0][4][3].runeId = 'KENAZ';
        sSafe.grid[0][4][4].runeId = 'THURISAZ';
        const rSafe = evaluateCircuit(sSafe);

        const ok = rLow.school === RUNIC_MAGIC_SCHOOLS.DESTRUCTION && rLow.restorationGateTriggered && !rSafe.restorationGateTriggered && rLow.outputNoise > rSafe.outputNoise + 0.15;
        check(4, 'RESTORATION < 30 triggers neural-feedback noise on high-amp Destruction', ok,
            `school=${rLow.school}, lowNoise=${rLow.outputNoise}, safeNoise=${rSafe.outputNoise}, gate=${rLow.restorationGateTriggered}`);
    }

    // Assertion 5: 120-rune World Weld cleanly sets ADDR_SHUFFLE_ENABLE = false
    {
        const s = createRunicState({ substrate: 'BASE', fuel: 'RAW' });
        const r = synthesize120WorldWeld(s);
        const ok = s.substrate === 'WORLD' && r.poweredRunes >= 100 && r.peakAmplitude >= 5000 && r.outputNoise < 0.05 && s.registers.shuffleEnabled === false && r.scarCount === 0;
        check(5, '120-rune World Weld cleanly sets ADDR_SHUFFLE_ENABLE = false', ok,
            `powered=${r.poweredRunes}, amp=${r.peakAmplitude}, noise=${r.outputNoise}, shuffle=${s.registers.shuffleEnabled}, scars=${r.scarCount}`);
    }

    const passed = results.filter((x) => x.pass).length;
    return { ok: passed === results.length, passed, total: results.length, results };
}

export const RunicSystem3D = Object.freeze({
    RUNIC_GRID_DEFAULTS,
    RUNIC_THRESHOLDS,
    RUNIC_SUBSTRATES,
    RUNIC_FUELS,
    RUNIC_ORIENTATIONS,
    RUNIC_MAGIC_SCHOOLS,
    ELDER_FUTHARK_RUNES,
    RUNE_MAP,
    createEmptyCell,
    createRunicGrid,
    createDefaultSkillState,
    createRunicState,
    resolveLocalFrameOrientation,
    computeVolumetricBleed,
    checkLineOfSight3D,
    checkTetrahedralAlignment,
    classifyMagicSchool,
    computeAltarTelemetry,
    surgicalPurgeTile,
    evaluateCircuit,
    simulateChunkShuffle,
    compileCircuitToSpellTome,
    synthesize120WorldWeld,
    buildPresetCircuit,
    runCompilerSelfTests
});

export default RunicSystem3D;
