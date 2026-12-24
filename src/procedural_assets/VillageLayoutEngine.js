import * as THREE from 'three';
import { mulberry32 } from './PrimitiveFactory.js';

export const LayoutMode = Object.freeze({
    GRID: 'GRID',
    ORGANIC: 'ORGANIC',
    CYRODIIL: 'CYRODIIL'
});

/**
 * 2D Oriented Bounding Box on the horizontal (x, z) ground plane (Y-up convention).
 */
export class OBB2D {
    constructor(cx, cz, fx, fz, halfW, halfD, tag = 'box') {
        const fLen = Math.hypot(fx, fz) || 1;
        this.cx = cx;
        this.cz = cz;
        this.fx = fx / fLen;
        this.fz = fz / fLen;
        // Right tangent perpendicular to forward (fx, fz) on XZ plane
        this.ux = this.fz;
        this.uz = -this.fx;
        this.halfW = Math.max(0.05, halfW);
        this.halfD = Math.max(0.05, halfD);
        this.tag = tag;

        const ex = Math.abs(this.ux) * this.halfW + Math.abs(this.fx) * this.halfD;
        const ez = Math.abs(this.uz) * this.halfW + Math.abs(this.fz) * this.halfD;
        this.minX = cx - ex;
        this.maxX = cx + ex;
        this.minZ = cz - ez;
        this.maxZ = cz + ez;
    }

    /**
     * Separating Axis Theorem (SAT) overlap test against another OBB2D.
     * Positive `shrink` allows edge-to-edge touching parcels without false collision.
     */
    intersects(other, shrink = 0.04) {
        if (
            this.maxX - shrink <= other.minX ||
            this.minX + shrink >= other.maxX ||
            this.maxZ - shrink <= other.minZ ||
            this.minZ + shrink >= other.maxZ
        ) {
            return false;
        }

        const dx = other.cx - this.cx;
        const dz = other.cz - this.cz;
        const axes = [
            [this.ux, this.uz],
            [this.fx, this.fz],
            [other.ux, other.uz],
            [other.fx, other.fz]
        ];

        for (let i = 0; i < 4; i++) {
            const ax = axes[i][0];
            const az = axes[i][1];
            const dist = Math.abs(dx * ax + dz * az);
            const projA =
                Math.abs(this.ux * ax + this.uz * az) * this.halfW +
                Math.abs(this.fx * ax + this.fz * az) * this.halfD;
            const projB =
                Math.abs(other.ux * ax + other.uz * az) * other.halfW +
                Math.abs(other.fx * ax + other.fz * az) * other.halfD;
            if (dist >= projA + projB - shrink) {
                return false;
            }
        }
        return true;
    }

    containsPoint(x, z, margin = 0) {
        const dx = x - this.cx;
        const dz = z - this.cz;
        const localU = Math.abs(dx * this.ux + dz * this.uz);
        const localF = Math.abs(dx * this.fx + dz * this.fz);
        return localU <= this.halfW + margin && localF <= this.halfD + margin;
    }
}

/**
 * Spatial exclusion index holding plazas, walls, anchors, roads, rivers, and placed buildings.
 */
export class SpatialExclusionIndex {
    constructor() {
        this.boxes = [];
    }

    insert(obb) {
        this.boxes.push(obb);
        return obb;
    }

    overlapsAny(candidate, shrink = 0.04, filterFn = null) {
        for (let i = 0; i < this.boxes.length; i++) {
            const b = this.boxes[i];
            if (filterFn && !filterFn(b)) continue;
            if (candidate.intersects(b, shrink)) {
                return b;
            }
        }
        return null;
    }

    containsPoint(x, z, margin = 0, filterFn = null) {
        for (let i = 0; i < this.boxes.length; i++) {
            const b = this.boxes[i];
            if (filterFn && !filterFn(b)) continue;
            if (b.containsPoint(x, z, margin)) return b;
        }
        return null;
    }

    insertPolyline(points, totalWidth, setback = 0.4, tag = 'road') {
        const halfW = totalWidth * 0.5 + setback;
        for (let i = 0; i < points.length - 1; i++) {
            const a = points[i];
            const b = points[i + 1];
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const len = Math.hypot(dx, dz);
            if (len < 1e-4) continue;
            const cx = (a.x + b.x) * 0.5;
            const cz = (a.z + b.z) * 0.5;
            // Forward vector along segment; width perpendicular
            this.insert(new OBB2D(cx, cz, dx / len, dz / len, halfW, len * 0.5 + setback * 0.5, tag));
        }
    }
}

/**
 * Radial Taint Scalar strictly on horizontal (x, z) ground plane:
 * 0.0 inside Anchor-Stone safe radius, 1.0 at Perimeter Wall radius.
 */
export function getCorruptionScalar(x, z, anchorX = 0, anchorZ = 0, safeRadius = 22, perimeterRadius = 120) {
    const dist = Math.hypot(x - anchorX, z - anchorZ);
    const span = Math.max(1, perimeterRadius - safeRadius);
    return Math.max(0, Math.min(1, Number(((dist - safeRadius) / span).toFixed(4))));
}

/**
 * Deterministic 2D Poisson-disk sampler (Bridson) used ONLY for small clutter props
 * inside an industry anchor's zoneRadius outside road/river/building footprints.
 */
export function samplePoissonClutter2D(centerX, centerZ, radius, minDist, rng, maxSamples = 18) {
    const pts = [];
    const candidates = 16;
    for (let attempt = 0; attempt < maxSamples * candidates && pts.length < maxSamples; attempt++) {
        const ang = rng() * Math.PI * 2;
        const r = Math.sqrt(rng()) * radius;
        const px = centerX + Math.cos(ang) * r;
        const pz = centerZ + Math.sin(ang) * r;
        let ok = true;
        for (let i = 0; i < pts.length; i++) {
            if (Math.hypot(px - pts[i].x, pz - pts[i].z) < minDist) {
                ok = false;
                break;
            }
        }
        if (ok) pts.push({ x: px, z: pz });
    }
    return pts;
}


/**
 * Physical (width, depth) footprints on (x, z) ground plane for layout OBB sizing.
 */
// The house and workshop recipes were modelled with doors about 1.5 m high. Characters are 1.72 m,
// so anything with a door is placed this much larger (footprint and collider included).
export const ARCH_SCALE = 1.35;
const HAS_DOOR = new Set(['watermill', 'weathered_stone_watermill', 'tannery', 'blacksmith', 'blacksmith_forge_smelter', 'sawmill',
    'stonemason', 'brewery', 'bakery', 'weaver', 'alchemist', 'cooperage', 'fishery', 'windmill', 'timber_apothecary',
    'plague_infirmary', 'sunken_townhouse_facade']);
const scaleOf = (assetId) => (HAS_DOOR.has(assetId) ? ARCH_SCALE : 1);

const BASE_FOOTPRINTS = {
    watermill: [10.0, 8.0],
    weathered_stone_watermill: [6.0, 5.5],
    tannery: [7.6, 6.2],
    blacksmith: [7.2, 5.6],
    blacksmith_forge_smelter: [6.2, 5.2],
    sawmill: [7.8, 6.4],
    stonemason: [7.8, 6.4],
    brewery: [7.2, 6.0],
    bakery: [7.2, 5.8],
    weaver: [7.4, 6.0],
    alchemist: [7.2, 5.8],
    cooperage: [7.6, 6.0],
    fishery: [7.6, 6.8],
    windmill: [5.4, 6.4],
    ruined_basilica_spire: [6.0, 6.0],
    defiled_stained_glass_archway: [5.6, 2.4],
    domed_mausoleum_tomb: [6.8, 7.6],
    barbican_gatehouse: [7.4, 3.6],
    garrison_watchtower: [4.2, 4.2],
    battlement_corner_bastion: [5.8, 5.8],
    spiked_curtain_wall: [6.0, 2.2],
    timber_apothecary: [5.4, 4.8],
    plague_infirmary: [5.8, 4.8],
    sunken_townhouse_facade: [5.0, 3.2],
    runic_waypoint_obelisk: [2.6, 2.6],
    iron_brazier: [1.4, 1.4]
};

export const ASSET_FOOTPRINTS = Object.freeze(Object.fromEntries(Object.entries(BASE_FOOTPRINTS)
    .map(([id, fp]) => [id, fp.map((v) => Number((v * scaleOf(id)).toFixed(2)))])));

function buildRiverSpline(config, perimeterRadius, rng) {
    const riverCfg = config.river || {};
    if (riverCfg.enabled === false) {
        return { points: [], width: 0 };
    }
    const width = riverCfg.width ?? 8.0;
    const offsetZ = riverCfg.offsetZ ?? Math.round(perimeterRadius * 0.42);
    const amp = config.mode === LayoutMode.GRID ? 0 : (riverCfg.meander ?? 12.0);
    const span = perimeterRadius * 1.35;
    const steps = 14;
    const points = [];
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = -span + t * span * 2;
        const z = offsetZ + Math.sin(t * Math.PI * 2 + (rng() * 0.4)) * amp;
        points.push({ x, z });
    }
    return { points, width };
}

function buildAnchorAndPerimeter(config, index, buildings, rng) {
    const R = config.perimeterRadius ?? 120;
    const plazaR = config.plazaRadius ?? 22;
    const anchorPos = { x: 0, z: 0 };

    // Anchor-Stone Monolith at (0,0) + Exclusion Plaza
    buildings.push({
        assetId: config.anchorAssetId || 'runic_waypoint_obelisk',
        zoneType: 'PLAZA_ANCHOR',
        x: 0,
        z: 0,
        forwardNormal: { x: 0, z: 1 },
        width: 4.0,
        depth: 4.0,
        corruptionScalar: 0.0
    });
    index.insert(new OBB2D(0, 0, 0, 1, plazaR * 0.45, plazaR * 0.45, 'plaza_anchor'));

    // Perimeter Wall Polygon (Cyrodiil Circular 12/8-gon, Octagonal, or Rectilinear)
    const sides = config.mode === LayoutMode.CYRODIIL ? (R >= 140 ? 12 : 8) : (config.mode === LayoutMode.GRID ? 4 : 8);
    const gatePositions = [];

    const verts = [];
    for (let i = 0; i < sides; i++) {
        const ang = (i / sides) * Math.PI * 2 + (sides === 4 ? Math.PI * 0.25 : Math.PI / sides);
        const rad = sides === 4 ? R * 1.32 : R;
        verts.push({ x: Math.cos(ang) * rad, z: Math.sin(ang) * rad });
    }

    const onRunePath = (cand) => Boolean(index.overlapsAny(cand, 0.04, (b) => b.tag === 'main_rune_path' || b.tag === 'capital_slot'));

    // Place corner bastions / watchtowers & gatehouses + curtain wall segments
    for (let i = 0; i < sides; i++) {
        const a = verts[i];
        const b = verts[(i + 1) % sides];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const edgeLen = Math.hypot(dx, dz);
        const fx = -dz / edgeLen; // inward normal toward (0,0)
        const fz = dx / edgeLen;
        const inwardSign = (fx * -a.x + fz * -a.z) >= 0 ? 1 : -1;
        const nX = fx * inwardSign;
        const nZ = fz * inwardSign;

        // Corner Bastion
        const bastionOBB = new OBB2D(a.x, a.z, nX, nZ, 3.6, 3.6, 'perimeter_wall');
        if (!onRunePath(bastionOBB)) {
            buildings.push({
                assetId: i % 2 === 0 ? 'battlement_corner_bastion' : 'garrison_watchtower',
                zoneType: 'PERIMETER_BASTION',
                x: a.x,
                z: a.z,
                forwardNormal: { x: -a.x, z: -a.z },
                width: 5.5,
                depth: 5.5,
                corruptionScalar: 1.0
            });
            index.insert(bastionOBB);
        }

        const segLen = 6.0;
        const count = Math.max(2, Math.floor((edgeLen - 6.0) / segLen));
        const midIdx = Math.floor(count * 0.5);
        for (let s = 1; s < count; s++) {
            const t = s / count;
            const wx = a.x + dx * t;
            const wz = a.z + dz * t;
            const isGate = (s === midIdx) && (sides === 4 || (sides === 12 ? (i % 3 === 0) : (i % 2 === 0)));
            if (isGate) {
                const gateOBB = new OBB2D(wx, wz, nX, nZ, 4.2, 3.0, 'perimeter_gate');
                if (!onRunePath(gateOBB)) {
                    buildings.push({
                        assetId: 'barbican_gatehouse',
                        zoneType: 'PERIMETER_GATE',
                        x: wx,
                        z: wz,
                        forwardNormal: { x: nX, z: nZ },
                        width: 7.4,
                        depth: 3.6,
                        corruptionScalar: 1.0
                    });
                    gatePositions.push({ x: wx, z: wz, nx: nX, nz: nZ });
                    index.insert(gateOBB);
                }
            } else {
                const wallOBB = new OBB2D(wx, wz, nX, nZ, 3.2, 2.4, 'perimeter_wall');
                if (!onRunePath(wallOBB)) {
                    buildings.push({
                        assetId: 'spiked_curtain_wall',
                        zoneType: 'PERIMETER_WALL',
                        x: wx,
                        z: wz,
                        forwardNormal: { x: nX, z: nZ },
                        width: 6.0,
                        depth: 2.2,
                        corruptionScalar: 1.0
                    });
                    index.insert(wallOBB);
                }
            }
        }
    }

    return { anchorPos, verts, gatePositions, perimeterRadius: R, plazaRadius: plazaR };
}


function lookupGridZoningTier(cx, cz, config) {
    const r = Math.hypot(cx, cz);
    const t0 = config.gridTiers?.plazaMax ?? 30;
    const t1 = config.gridTiers?.chanceryMax ?? 90;
    const t2 = config.gridTiers?.rowhouseMax ?? 180;
    if (r < t0) return 'PLAZA';
    if (r < t1) return 'CIVIC_CHANCERY';
    if (r < t2) return 'ROWHOUSE_RESIDENTIAL';
    return 'DEFENSIVE_WARD';
}

/**
 * LayoutMode.GRID (Capital / Terminus):
 * Builds a rectilinear street grid (8m cardinal avenues, 4m cross-streets, 2m service alleys)
 * with configurable blocks (e.g. 24m x 40m), seeding all roads into `index` before generating
 * contiguous street-facing parcels. Uses radial distance solely for Zoning Tier lookup.
 */
function buildGridRoadsAndParcels(config, index, perimeterInfo) {
    const R = perimeterInfo.perimeterRadius;
    const blockW = config.blockW ?? 24;
    const blockD = config.blockD ?? 40;
    const avenueW = config.avenueWidth ?? 8;
    const crossW = config.crossStreetWidth ?? 4;
    const alleyW = config.alleyWidth ?? 2;

    const roads = [];
    const parcels = [];

    // 1. 8m Primary Cardinal Avenues along X and Z
    const aveSpan = R * 0.96;
    const ewAve = [{ x: -aveSpan, z: 0 }, { x: aveSpan, z: 0 }];
    const nsAve = [{ x: 0, z: -aveSpan }, { x: 0, z: aveSpan }];
    roads.push({ type: 'AVENUE', width: avenueW, points: ewAve });
    roads.push({ type: 'AVENUE', width: avenueW, points: nsAve });
    index.insertPolyline(ewAve, avenueW, 0.5, 'road');
    index.insertPolyline(nsAve, avenueW, 0.5, 'road');

    // 2. Rectilinear Block Lattice & 4m Cross-Streets
    const stepX = blockW + crossW;
    const stepZ = blockD + crossW;
    const halfAve = avenueW * 0.5 + crossW * 0.5;
    const maxCols = Math.floor((R - 14) / stepX);
    const maxRows = Math.floor((R - 14) / stepZ);

    // Cross-streets parallel to X and Z (centered cleanly between blocks)
    for (let row = 1; row <= maxRows + 1; row++) {
        const czMag = avenueW * 0.5 + row * blockD + (row - 0.5) * crossW;
        if (czMag > R - 10) continue;
        for (const s of [-1, 1]) {
            const cz = s * czMag;
            const pts = [{ x: -R * 0.88, z: cz }, { x: R * 0.88, z: cz }];
            roads.push({ type: 'CROSS_STREET', width: crossW, points: pts });
            index.insertPolyline(pts, crossW, 0.4, 'road');
        }
    }
    for (let col = 1; col <= maxCols + 1; col++) {
        const cxMag = avenueW * 0.5 + col * blockW + (col - 0.5) * crossW;
        if (cxMag > R - 10) continue;
        for (const s of [-1, 1]) {
            const cx = s * cxMag;
            const pts = [{ x: cx, z: -R * 0.88 }, { x: cx, z: R * 0.88 }];
            roads.push({ type: 'CROSS_STREET', width: crossW, points: pts });
            index.insertPolyline(pts, crossW, 0.4, 'road');
        }
    }

    // 3. Subdivide each block inside the perimeter wall into street-facing parcels + 2m central service alley
    for (let qx = -maxCols; qx <= maxCols; qx++) {
        if (qx === 0) continue;
        const signX = qx > 0 ? 1 : -1;
        const kX = Math.abs(qx) - 1;
        const blockCX = signX * (avenueW * 0.5 + blockW * 0.5 + kX * stepX);

        for (let qz = -maxRows; qz <= maxRows; qz++) {
            if (qz === 0) continue;
            const signZ = qz > 0 ? 1 : -1;
            const kZ = Math.abs(qz) - 1;
            const blockCZ = signZ * (avenueW * 0.5 + blockD * 0.5 + kZ * stepZ);

            // Keep blocks strictly within the fortified perimeter
            if (Math.hypot(blockCX, blockCZ) > R - 16) continue;

            // 2m Service Alley splitting the block along Z
            const alleyPts = [{ x: blockCX, z: blockCZ - blockD * 0.46 }, { x: blockCX, z: blockCZ + blockD * 0.46 }];
            roads.push({ type: 'ALLEY', width: alleyW, points: alleyPts });
            index.insertPolyline(alleyPts, alleyW, 0.25, 'alley');

            const lotDepth = Math.min(8.5, (blockW - alleyW) * 0.46);
            const lotWidth = 6.2;
            const colsAlongZ = Math.max(2, Math.floor((blockD - 2.0) / lotWidth));
            const startZ = blockCZ - (colsAlongZ * lotWidth) * 0.5 + lotWidth * 0.5;

            // West-facing & East-facing street ribbons of the block
            for (const faceSign of [-1, 1]) {
                const lotCX = blockCX + faceSign * (blockW * 0.5 - lotDepth * 0.5 - 0.35);
                for (let s = 0; s < colsAlongZ; s++) {
                    const lotCZ = startZ + s * lotWidth;
                    const fx = faceSign;
                    const fz = 0;
                    const candOBB = new OBB2D(lotCX, lotCZ, fx, fz, lotWidth * 0.48, lotDepth * 0.48, 'parcel');
                    if (index.overlapsAny(candOBB, 0.05)) continue;

                    const zoneType = lookupGridZoningTier(lotCX, lotCZ, config);
                    const corruptionScalar = getCorruptionScalar(lotCX, lotCZ, 0, 0, perimeterInfo.plazaRadius, R);
                    index.insert(candOBB);
                    parcels.push({
                        center: { x: lotCX, z: lotCZ },
                        forwardNormal: { x: fx, z: fz },
                        width: lotWidth,
                        depth: lotDepth,
                        zoneType,
                        corruptionScalar
                    });
                }
            }
        }
    }

    return { roads, parcels };
}


function buildCurvedSpline(a, b, bendAmount, steps = 8) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const arch = Math.sin(t * Math.PI) * bendAmount;
        pts.push({
            x: a.x + dx * t + nx * arch,
            z: a.z + dz * t + nz * arch
        });
    }
    return pts;
}

/**
 * LayoutMode.ORGANIC Step A & B:
 * Places Industry Gravity Wells (Watermill/Tannery snapped to river spline,
 * Smithy/Sawmill/Stonemason at wall-adjacent or elevated clearings), seeds their OBBs,
 * and connects Gatehouses -> Anchor-Stone -> Gravity Wells via curved 6m arteries & 3.5m branches.
 */
function buildOrganicGravityWellsAndRoads(config, index, perimeterInfo, river, buildings, rng) {
    const R = perimeterInfo.perimeterRadius;
    const industryAnchors = [];
    const roads = [];

    const anchorSpecs = config.industryAnchors || [
        { assetId: 'watermill', constraint: 'RIVER', zoneRadius: 18 },
        { assetId: 'tannery', constraint: 'RIVER', zoneRadius: 16 },
        { assetId: 'blacksmith', constraint: 'WALL_CLEARING', zoneRadius: 15 },
        { assetId: 'sawmill', constraint: 'WALL_CLEARING', zoneRadius: 18 },
        { assetId: 'brewery', constraint: 'INNER_RING', zoneRadius: 15 },
        { assetId: 'bakery', constraint: 'INNER_RING', zoneRadius: 14 },
        { assetId: 'weaver', constraint: 'INNER_RING', zoneRadius: 14 },
        { assetId: 'alchemist', constraint: 'INNER_RING', zoneRadius: 14 }
    ];

    let riverIdx = 3;
    let wallIdx = 0;
    let innerIdx = 0;

    for (const spec of anchorSpecs) {
        const fp = ASSET_FOOTPRINTS[spec.assetId] || [7.2, 6.0];
        const w = fp[0];
        const d = fp[1];
        let ax = 0;
        let az = 0;
        let fx = 0;
        let fz = 1;

        if (spec.constraint === 'RIVER' && river.points.length >= 4) {
            const ptA = river.points[Math.min(river.points.length - 2, riverIdx)];
            const ptB = river.points[Math.min(river.points.length - 1, riverIdx + 1)];
            riverIdx = Math.min(river.points.length - 2, riverIdx + 4);
            const dx = ptB.x - ptA.x;
            const dz = ptB.z - ptA.z;
            const len = Math.hypot(dx, dz) || 1;
            // Snap strictly adjacent to river bank normal
            const nx = -dz / len;
            const nz = dx / len;
            const bankSign = (nx * -ptA.x + nz * -ptA.z) >= 0 ? 1 : -1;
            const bankOffset = river.width * 0.5 + d * 0.5 + 1.2;
            ax = ptA.x + nx * bankSign * bankOffset;
            az = ptA.z + nz * bankSign * bankOffset;
            fx = -nx * bankSign;
            fz = -nz * bankSign;
        } else if (spec.constraint === 'WALL_CLEARING') {
            const ang = (wallIdx * 1.45) + 0.55;
            wallIdx++;
            const rr = R * 0.68;
            ax = Math.cos(ang) * rr;
            az = Math.sin(ang) * rr;
            fx = -Math.cos(ang);
            fz = -Math.sin(ang);
        } else {
            const ang = (innerIdx * 1.55) + 0.95;
            innerIdx++;
            const rr = R * 0.38 + (innerIdx % 2) * 10;
            ax = Math.cos(ang) * rr;
            az = Math.sin(ang) * rr;
            fx = -Math.cos(ang);
            fz = -Math.sin(ang);
        }

        // Clamp inside perimeter wall buffer
        const radial = Math.hypot(ax, az);
        if (radial > R - 12) {
            const s = (R - 12) / radial;
            ax *= s;
            az *= s;
        }

        const cand = new OBB2D(ax, az, fx, fz, w * 0.5 + 1.5, d * 0.5 + 1.5, 'industry_anchor');
        if (index.overlapsAny(cand, 0.04)) {
            let shifted = false;
            const baseR = Math.max(perimeterInfo.plazaRadius + 10, Math.min(R - 12, Math.hypot(ax, az)));
            const baseAng = Math.atan2(az, ax);
            for (let step = 1; step <= 10; step++) {
                const testAng = baseAng + (step % 2 === 0 ? 1 : -1) * Math.ceil(step * 0.5) * 0.36;
                const tx = Math.cos(testAng) * baseR;
                const tz = Math.sin(testAng) * baseR;
                const tfx = -Math.cos(testAng);
                const tfz = -Math.sin(testAng);
                const tryOBB = new OBB2D(tx, tz, tfx, tfz, w * 0.5 + 1.5, d * 0.5 + 1.5, 'industry_anchor');
                if (!index.overlapsAny(tryOBB, 0.04)) {
                    ax = tx; az = tz; fx = tfx; fz = tfz;
                    shifted = true;
                    break;
                }
            }
            if (!shifted) {
                const fallbackOBB = new OBB2D(ax + fx * -6.0, az + fz * -6.0, fx, fz, w * 0.5 + 1.0, d * 0.5 + 1.0, 'industry_anchor');
                if (index.overlapsAny(fallbackOBB, 0.04, (b) => b.tag === 'main_rune_path')) {
                    continue;
                }
                ax += fx * -6.0;
                az += fz * -6.0;
            }
        }

        const finalOBB = new OBB2D(ax, az, fx, fz, w * 0.5 + 1.0, d * 0.5 + 1.0, 'industry_anchor');
        if (index.overlapsAny(finalOBB, 0.04, (b) => b.tag === 'main_rune_path')) continue;
        index.insert(finalOBB);
        const corruptionScalar = getCorruptionScalar(ax, az, 0, 0, perimeterInfo.plazaRadius, R);

        const rec = {
            assetId: spec.assetId,
            zoneType: 'INDUSTRY_ANCHOR',
            x: ax,
            z: az,
            forwardNormal: { x: fx, z: fz },
            width: w,
            depth: d,
            zoneRadius: spec.zoneRadius ?? 16,
            corruptionScalar
        };
        buildings.push(rec);
        industryAnchors.push(rec);
    }

    // Step B: Curved 6m Primary Arteries from Gatehouses -> Anchor-Stone (0,0)
    for (let g = 0; g < perimeterInfo.gatePositions.length; g++) {
        const gp = perimeterInfo.gatePositions[g];
        const bend = (g % 2 === 0 ? 1 : -1) * (8 + rng() * 6);
        const pts = buildCurvedSpline(
            { x: gp.x + gp.nx * 3.0, z: gp.z + gp.nz * 3.0 },
            { x: gp.nx * 6.0, z: gp.nz * 6.0 },
            bend,
            10
        );
        roads.push({ type: 'ARTERY', width: 6.0, points: pts });
        index.insertPolyline(pts, 6.0, 0.5, 'road');
    }

    // Step B2: Curved 3.5m Industrial Branches connecting (0,0) -> each Gravity Well
    for (let i = 0; i < industryAnchors.length; i++) {
        const anc = industryAnchors[i];
        const approachX = anc.x + anc.forwardNormal.x * (anc.depth * 0.5 + 2.5);
        const approachZ = anc.z + anc.forwardNormal.z * (anc.depth * 0.5 + 2.5);
        const bend = (i % 2 === 0 ? -1 : 1) * (5 + rng() * 5);
        const pts = buildCurvedSpline({ x: 0, z: 0 }, { x: approachX, z: approachZ }, bend, 8);
        roads.push({ type: 'INDUSTRIAL_BRANCH', width: 3.5, points: pts });
        index.insertPolyline(pts, 3.5, 0.45, 'road');
    }

    return { industryAnchors, roads };
}


/**
 * LayoutMode.ORGANIC Step C:
 * Marches along generated road splines to subdivide contiguous street-frontage lots.
 * Checks each candidate parcel's 2D OBB against the exclusion index AND previously placed parcels
 * so concave inner curves automatically advance further along the spline instead of overlapping!
 */
function buildOrganicRibbonParcels(config, index, roads, perimeterInfo) {
    const R = perimeterInfo.perimeterRadius;
    const parcels = [];
    const lotW = 5.6;
    const lotD = 6.0;

    for (const road of roads) {
        const pts = road.points;
        const roadHalf = road.width * 0.5;
        for (const side of [-1, 1]) {
            for (let seg = 0; seg < pts.length - 1; seg++) {
                const a = pts[seg];
                const b = pts[seg + 1];
                const dx = b.x - a.x;
                const dz = b.z - a.z;
                const segLen = Math.hypot(dx, dz);
                if (segLen < lotW * 0.6) continue;

                const tx = dx / segLen;
                const tz = dz / segLen;
                const outX = -tz * side;
                const outZ = tx * side;
                const fx = -outX;
                const fz = -outZ;

                let s = lotW * 0.5;
                while (s <= segLen - lotW * 0.35) {
                    const rx = a.x + tx * s;
                    const rz = a.z + tz * s;
                    const cx = rx + outX * (roadHalf + lotD * 0.5 + 0.75);
                    const cz = rz + outZ * (roadHalf + lotD * 0.5 + 0.75);

                    const distFromCenter = Math.hypot(cx, cz);
                    if (distFromCenter < perimeterInfo.plazaRadius || distFromCenter > R - 9.0) {
                        s += 1.5;
                        continue;
                    }

                    const candOBB = new OBB2D(cx, cz, fx, fz, lotW * 0.48, lotD * 0.48, 'parcel');
                    const hit = index.overlapsAny(candOBB, 0.04);
                    if (hit) {
                        s += hit.tag === 'parcel' ? 1.25 : 2.0;
                        continue;
                    }

                    index.insert(candOBB);
                    const corruptionScalar = getCorruptionScalar(cx, cz, 0, 0, perimeterInfo.plazaRadius, R);
                    const zoneType = road.type === 'ARTERY'
                        ? (distFromCenter < R * 0.45 ? 'CIVIC_TOWN' : 'ROWHOUSE_RESIDENTIAL')
                        : 'INDUSTRIAL_ROWHOUSE';

                    parcels.push({
                        center: { x: cx, z: cz },
                        forwardNormal: { x: fx, z: fz },
                        width: lotW,
                        depth: lotD,
                        zoneType,
                        corruptionScalar
                    });
                    s += lotW + 0.15;
                }
            }
        }
    }

    return parcels;
}


/**
 * LayoutMode.CYRODIIL (Oblivion Imperial City & County Towns):
 * Builds a concentric radial-wheel road layout radiating from the Central Great Plaza
 * (Obelisk / Chapel / Market Ring) out through Wedge Districts to circular/polygonal stone walls.
 */
function buildCyrodiilWheelAndParcels(config, index, perimeterInfo, river, buildings, rng) {
    const R = perimeterInfo.perimeterRadius;
    const plazaR = perimeterInfo.plazaRadius;
    const roads = [];
    const industryAnchors = [];

    // 1. Optional River/Industry Anchors near Waterfront or Outer Ring
    if (Array.isArray(config.industryAnchors) && config.industryAnchors.length > 0) {
        const orgOut = buildOrganicGravityWellsAndRoads(config, index, perimeterInfo, river, buildings, rng);
        industryAnchors.push(...orgOut.industryAnchors);
        roads.push(...orgOut.roads);
    }

    // 2. Central Plaza Monument Ring & Braziers facing (0, 0)
    const plazaCount = R >= 140 ? 6 : 4;
    const plazaPool = config.plazaAssets || ['ruined_basilica_spire', 'defiled_stained_glass_archway', 'timber_apothecary', 'plague_infirmary'];
    for (let i = 0; i < plazaCount; i++) {
        const ang = (i / plazaCount) * Math.PI * 2 + Math.PI / plazaCount;
        const dist = plazaR * 0.72;
        const ax = Math.cos(ang) * dist;
        const az = Math.sin(ang) * dist;
        const fx = -Math.cos(ang);
        const fz = -Math.sin(ang);
        const assetId = plazaPool[i % plazaPool.length];
        const fp = ASSET_FOOTPRINTS[assetId] || [5.4, 4.8];
        const cand = new OBB2D(ax, az, fx, fz, fp[0] * 0.5 + 0.6, fp[1] * 0.5 + 0.6, 'industry_anchor');
        if (!index.overlapsAny(cand, 0.04)) {
            index.insert(cand);
            buildings.push({
                assetId,
                zoneType: 'PLAZA',
                x: ax,
                z: az,
                forwardNormal: { x: fx, z: fz },
                width: fp[0],
                depth: fp[1],
                corruptionScalar: 0.0
            });
        }
    }

    // 3. Radial Cardinal / Imperial Wheel Spokes (Plaza -> Barbican Gates & Wall Sectors)
    const spokeCount = R >= 140 ? 6 : 4;
    const spokeW = R >= 140 ? 7.5 : 5.2;
    for (let s = 0; s < spokeCount; s++) {
        const ang = (s / spokeCount) * Math.PI * 2;
        const rStart = plazaR * 0.65;
        const rEnd = R - 4;
        const pts = [
            { x: Math.cos(ang) * rStart, z: Math.sin(ang) * rStart },
            { x: Math.cos(ang) * rEnd, z: Math.sin(ang) * rEnd }
        ];
        roads.push({ type: 'AVENUE', width: spokeW, points: pts });
        index.insertPolyline(pts, spokeW, 0.45, 'road');
    }

    // 4. Concentric Ring Boulevards dividing Wedge Districts
    const ringStep = R >= 140 ? 20.5 : (R >= 95 ? 21 : 13.5);
    const ringStart = plazaR + (R >= 95 ? 11 : 9);
    const ringW = R >= 140 ? 5.2 : 4.2;
    for (let rad = ringStart; rad <= R - 13; rad += ringStep) {
        const segs = R >= 140 ? 30 : (R >= 95 ? 20 : 12);
        const pts = [];
        for (let k = 0; k <= segs; k++) {
            const ang = (k / segs) * Math.PI * 2;
            pts.push({ x: Math.cos(ang) * rad, z: Math.sin(ang) * rad });
        }
        roads.push({ type: 'RING_BOULEVARD', width: ringW, points: pts, ringRadius: rad });
        index.insertPolyline(pts, ringW, 0.4, 'road');
    }

    // 5. March Street-Facing Wedge Parcels along every Concentric Ring & Spoke
    const parcels = [];
    const lotW = R >= 140 ? 5.1 : 5.4;
    const lotD = R >= 140 ? 5.8 : 5.6;

    for (const road of roads) {
        const pts = road.points;
        const roadHalf = road.width * 0.5;
        for (const side of [-1, 1]) {
            for (let seg = 0; seg < pts.length - 1; seg++) {
                const a = pts[seg], b = pts[seg + 1];
                const dx = b.x - a.x, dz = b.z - a.z;
                const segLen = Math.hypot(dx, dz);
                if (segLen < lotW * 0.65) continue;
                const tx = dx / segLen, tz = dz / segLen;
                const outX = -tz * side, outZ = tx * side;
                const fx = -outX, fz = -outZ;

                let dist = lotW * 0.5;
                while (dist <= segLen - lotW * 0.35) {
                    const rx = a.x + tx * dist;
                    const rz = a.z + tz * dist;
                    const cx = rx + outX * (roadHalf + lotD * 0.5 + 0.65);
                    const cz = rz + outZ * (roadHalf + lotD * 0.5 + 0.65);

                    const rCenter = Math.hypot(cx, cz);
                    if (rCenter < plazaR * 0.85 || rCenter > R - 9.0) {
                        dist += 1.4;
                        continue;
                    }

                    const candOBB = new OBB2D(cx, cz, fx, fz, lotW * 0.48, lotD * 0.48, 'parcel');
                    const hit = index.overlapsAny(candOBB, 0.04);
                    if (hit) {
                        dist += hit.tag === 'parcel' ? 1.2 : 1.8;
                        continue;
                    }

                    index.insert(candOBB);
                    const corruptionScalar = getCorruptionScalar(cx, cz, 0, 0, plazaR, R);
                    const zoneType = rCenter < plazaR + 24
                        ? 'CIVIC_CHANCERY'
                        : (rCenter < R * 0.68 ? 'CIVIC_TOWN' : 'ROWHOUSE_RESIDENTIAL');

                    parcels.push({
                        center: { x: cx, z: cz },
                        forwardNormal: { x: fx, z: fz },
                        width: lotW,
                        depth: lotD,
                        zoneType,
                        corruptionScalar
                    });
                    dist += lotW + 0.12;
                }
            }
        }
    }

    return { industryAnchors, roads, parcels };
}

function pickBuildingForParcel(parcel, config, rng) {
    const z = parcel.zoneType;
    if (z === 'PLAZA') {
        const pool = config.plazaAssets || ['timber_apothecary', 'defiled_stained_glass_archway', 'blindfolded_saint_effigy'];
        return pool[Math.floor(rng() * pool.length)];
    }
    if (z === 'CIVIC_CHANCERY') {
        const pool = config.civicAssets || [
            'ruined_basilica_spire',
            'domed_mausoleum_tomb',
            'timber_apothecary',
            'plague_infirmary',
            'alchemist',
            'brewery'
        ];
        return pool[Math.floor(rng() * pool.length)];
    }
    if (z === 'CIVIC_TOWN') {
        const pool = config.civicTownAssets || ['timber_apothecary', 'plague_infirmary', 'bakery', 'weaver', 'sunken_townhouse_facade'];
        return pool[Math.floor(rng() * pool.length)];
    }
    if (z === 'INDUSTRIAL_ROWHOUSE') {
        const pool = config.industrialRowAssets || ['sunken_townhouse_facade', 'cooperage', 'timber_apothecary', 'blacksmith_forge_smelter'];
        return pool[Math.floor(rng() * pool.length)];
    }
    const pool = config.rowhouseAssets || ['sunken_townhouse_facade', 'timber_apothecary', 'plague_infirmary'];
    return pool[Math.floor(rng() * pool.length)];
}

function populateBuildingsPropsAndCorruption(config, index, parcels, industryAnchors, buildings, props, corruptionOverlays, perimeterInfo, rng) {
    for (const p of parcels) {
        const assetId = pickBuildingForParcel(p, config, rng);
        const fp = ASSET_FOOTPRINTS[assetId] || [5.2, 4.8];
        const fitW = Math.min(p.width - 0.1, fp[0]);
        const fitD = Math.min(p.depth - 0.1, fp[1]);
        buildings.push({
            assetId,
            zoneType: p.zoneType,
            x: p.center.x,
            z: p.center.z,
            forwardNormal: { ...p.forwardNormal },
            width: fitW,
            depth: fitD,
            corruptionScalar: p.corruptionScalar
        });
    }

    const clutterCatalog = ['rotten_cargo_crate', 'stacked_wine_barrels', 'rotten_wooden_storage_cask', 'dry_timber_barricade', 'iron_brazier'];
    const clutterZones = industryAnchors.length > 0
        ? industryAnchors
        : [
            { x: 0, z: 0, zoneRadius: perimeterInfo.plazaRadius },
            { x: 24, z: 24, zoneRadius: 16 },
            { x: -24, z: -24, zoneRadius: 16 }
        ];
    for (const anc of clutterZones) {
        const pts = samplePoissonClutter2D(anc.x, anc.z, anc.zoneRadius ?? 16, 2.4, rng, 14);
        for (const pt of pts) {
            if (Math.hypot(pt.x, pt.z) > perimeterInfo.perimeterRadius - 8) continue;
            const pOBB = new OBB2D(pt.x, pt.z, 0, 1, 0.9, 0.9, 'prop');
            if (index.overlapsAny(pOBB, 0.02)) continue;
            const assetId = clutterCatalog[Math.floor(rng() * clutterCatalog.length)];
            props.push({
                assetId,
                x: pt.x,
                z: pt.z,
                rotY: rng() * Math.PI * 2,
                corruptionScalar: getCorruptionScalar(pt.x, pt.z, 0, 0, perimeterInfo.plazaRadius, perimeterInfo.perimeterRadius)
            });
        }
    }

    for (const b of buildings) {
        if (b.zoneType === 'PERIMETER_WALL' || b.zoneType === 'PERIMETER_BASTION' || b.zoneType === 'PLAZA_ANCHOR') continue;
        if (b.corruptionScalar >= 0.62 && rng() < 0.45) {
            const offX = b.x + b.forwardNormal.x * (b.depth * 0.5 + 0.35);
            const offZ = b.z + b.forwardNormal.z * (b.depth * 0.5 + 0.35);
            corruptionOverlays.push({
                assetId: b.corruptionScalar > 0.80 ? 'chitinous_door_overgrowth' : 'black_sludge_vein_overlay',
                x: offX,
                z: offZ,
                forwardNormal: { ...b.forwardNormal },
                corruptionScalar: b.corruptionScalar
            });
        }
    }
}


export const VillageLayoutEngine = {
    LayoutMode,

    /**
     * Executes the 6-step Shared Settlement Layout Pipeline:
     * (1) Terrain & River/Canal Spline
     * (2) Anchor-Stone at (0,0) & Perimeter Wall Polygon
     * (3) Primary & Secondary Road Network (GRID or ORGANIC Gravity Wells + Splines)
     * (4) Street-Facing Parcel Generation (with forwardNormal & OBB exclusion)
     * (5) Building Placement
     * (6) Zone-Radius Socket Props & Radial Corruption Pass
     */
    generate(config = {}, seedOverride = null) {
        const seed = (seedOverride ?? config.seed ?? 6001) >>> 0;
        const rng = mulberry32(seed);
        const mode = (config.mode || LayoutMode.ORGANIC).toUpperCase();
        const index = new SpatialExclusionIndex();
        const buildings = [];
        const props = [];
        const corruptionOverlays = [];

        // Step 1: Terrain & River/Canal Spline
        const river = buildRiverSpline({ ...config, mode }, config.perimeterRadius ?? 120, rng);
        if (river.points.length >= 2) {
            index.insertPolyline(river.points, river.width, 1.5, 'river');
        }

        // Step 1.5: Main Rune Path / External King's Chain Highway Exclusion Corridors
        if (Array.isArray(config.externalHighways)) {
            const R = config.perimeterRadius ?? 120;
            const plazaR = config.plazaRadius ?? 22;
            for (const hw of config.externalHighways) {
                if (!hw) continue;
                const w = hw.width ?? 26.5;
                if (Array.isArray(hw.points) && hw.points.length >= 2) {
                    index.insertPolyline(hw.points, w, 1.5, 'main_rune_path');
                } else if (typeof hw.dirX === 'number' && typeof hw.dirZ === 'number') {
                    const len = Math.hypot(hw.dirX, hw.dirZ) || 1;
                    const dx = hw.dirX / len, dz = hw.dirZ / len;
                    const r0 = hw.rStart ?? Math.max(8, plazaR * 0.60);
                    const r1 = hw.rEnd ?? (R + 48);
                    index.insertPolyline([
                        { x: dx * r0, z: dz * r0 },
                        { x: dx * r1, z: dz * r1 }
                    ], w, 1.5, 'main_rune_path');
                }
            }
        }

        // Step 1.75: Reserved Hero/Capital District Building Slots (Simple Placeholders -> GLB Paste-Over)
        if (Array.isArray(config.reservedSlots)) {
            for (const rs of config.reservedSlots) {
                if (!rs) continue;
                const fx = rs.fx ?? 0;
                const fz = rs.fz ?? 1;
                const halfW = Math.max(1.2, (rs.width || 6.0) * 0.5 + 0.85);
                const halfD = Math.max(1.2, (rs.depth || 6.0) * 0.5 + 0.85);
                index.insert(new OBB2D(rs.x || 0, rs.z || 0, fx, fz, halfW, halfD, rs.tag || 'capital_slot'));
            }
        }

        // Step 2: Anchor-Stone at (0,0) & Perimeter Wall Polygon
        const perimeterInfo = buildAnchorAndPerimeter({ ...config, mode }, index, buildings, rng);

        // Step 3 & Step 4: Mode-Specific Road Network & Street-Facing Parcels
        let roads = [];
        let parcels = [];
        let industryAnchors = [];

        if (mode === LayoutMode.GRID) {
            const gridOut = buildGridRoadsAndParcels(config, index, perimeterInfo);
            roads = gridOut.roads;
            parcels = gridOut.parcels;
        } else if (mode === LayoutMode.CYRODIIL) {
            const cyroOut = buildCyrodiilWheelAndParcels(config, index, perimeterInfo, river, buildings, rng);
            industryAnchors = cyroOut.industryAnchors;
            roads = cyroOut.roads;
            parcels = cyroOut.parcels;
        } else {
            const orgOut = buildOrganicGravityWellsAndRoads(config, index, perimeterInfo, river, buildings, rng);
            industryAnchors = orgOut.industryAnchors;
            roads = orgOut.roads;
            parcels = buildOrganicRibbonParcels(config, index, roads, perimeterInfo);
        }

        // Step 5 & Step 6: Building Placement, Socket Clutter Props & Radial Corruption Pass
        populateBuildingsPropsAndCorruption(
            config,
            index,
            parcels,
            industryAnchors,
            buildings,
            props,
            corruptionOverlays,
            perimeterInfo,
            rng
        );

        const layoutOut = {
            id: config.id || 'unnamed_settlement',
            name: config.name || 'Unnamed Settlement',
            mode,
            seed,
            perimeterRadius: perimeterInfo.perimeterRadius,
            plazaRadius: perimeterInfo.plazaRadius,
            river,
            roads,
            parcels,
            industryAnchors,
            buildings,
            props,
            corruptionOverlays,
            spatialIndex: index
        };
        layoutOut.solidColliders = this.extractSolidColliders(layoutOut);
        return layoutOut;
    },

    extractSolidColliders(layout) {
        const colliders = [];
        const list = layout?.buildings || [];
        for (let i = 0; i < list.length; i++) {
            const b = list[i];
            if (!b) continue;
            const fxRaw = b.forwardNormal?.x ?? 0;
            const fzRaw = b.forwardNormal?.z ?? 1;
            const fLen = Math.hypot(fxRaw, fzRaw) || 1;
            const fx = fxRaw / fLen;
            const fz = fzRaw / fLen;
            const ux = fz;
            const uz = -fx;

            if (b.zoneType === 'PLAZA_ANCHOR') {
                colliders.push({ cx: b.x, cz: b.z, ux: 1, uz: 0, fx: 0, fz: 1, halfW: 2.0, halfD: 2.0, topY: 9.0, tag: 'plaza_anchor' });
            } else if (b.zoneType === 'PERIMETER_GATE') {
                colliders.push({ cx: b.x - ux * 2.45, cz: b.z - uz * 2.45, ux, uz, fx, fz, halfW: 1.30, halfD: 1.70, topY: 6.0, tag: 'perimeter_gate_tower' });
                colliders.push({ cx: b.x + ux * 2.45, cz: b.z + uz * 2.45, ux, uz, fx, fz, halfW: 1.30, halfD: 1.70, topY: 6.0, tag: 'perimeter_gate_tower' });
            } else if (b.zoneType === 'PERIMETER_WALL') {
                colliders.push({ cx: b.x, cz: b.z, ux, uz, fx, fz, halfW: Math.max(1.5, (b.width || 6.0) * 0.50), halfD: Math.max(0.95, (b.depth || 2.2) * 0.48), topY: 4.8, tag: 'perimeter_wall' });
            } else if (b.zoneType === 'PERIMETER_BASTION') {
                colliders.push({ cx: b.x, cz: b.z, ux, uz, fx, fz, halfW: Math.max(1.8, (b.width || 5.5) * 0.45), halfD: Math.max(1.8, (b.depth || 5.5) * 0.45), topY: 8.5, tag: 'perimeter_bastion' });
            } else {
                colliders.push({
                    cx: b.x, cz: b.z, ux, uz, fx, fz,
                    halfW: Math.max(1.2, (b.width || 5.0) * 0.46),
                    halfD: Math.max(1.2, (b.depth || 4.8) * 0.46),
                    topY: 6.5,
                    tag: 'building'
                });
            }
        }
        return colliders;
    },

    /**
     * Verifies zero 2D OBB overlaps across all generated street-facing parcels and roads/river.
     */
    verifyLayoutOBBs(layout) {
        const parcelOBBs = layout.parcels.map((p, idx) =>
            new OBB2D(p.center.x, p.center.z, p.forwardNormal.x, p.forwardNormal.z, p.width * 0.48, p.depth * 0.48, `parcel_${idx}`)
        );
        const infraBoxes = (layout.spatialIndex?.boxes || []).filter(
            (b) => b.tag === 'road' || b.tag === 'alley' || b.tag === 'river' || b.tag === 'industry_anchor' || b.tag === 'plaza_anchor' || b.tag === 'main_rune_path' || b.tag === 'capital_slot'
        );
        for (let i = 0; i < parcelOBBs.length; i++) {
            for (let j = i + 1; j < parcelOBBs.length; j++) {
                if (parcelOBBs[i].intersects(parcelOBBs[j], 0.05)) {
                    return { ok: false, error: `Parcel overlap between ${i} and ${j}` };
                }
            }
            for (let k = 0; k < infraBoxes.length; k++) {
                if (parcelOBBs[i].intersects(infraBoxes[k], 0.05)) {
                    return { ok: false, error: `Parcel ${i} overlaps infrastructure (${infraBoxes[k].tag})` };
                }
            }
        }
        return {
            ok: true,
            parcelCount: layout.parcels.length,
            buildingCount: layout.buildings.length,
            propCount: layout.props.length,
            corruptionCount: layout.corruptionOverlays.length
        };
    },

    /**
     * Instantiates a Three.js Group of the settlement using BlueprintLoader (with LOD + THREE.InstancedMesh pooling).
     * Static repeated buildings (Rowhouses, Walls, Bastions, Crates, Barrels, Taint Overlays) compile into
     * 1-2 THREE.InstancedMesh draw calls per archetype with explicit computeBoundingSphere() to prevent premature culling.
     */
    instantiateScene(layout, loader, options = {}) {
        const group = new THREE.Group();
        group.name = `Settlement_${layout.id}`;
        const lodTier = options.lod ?? 'LOW';
        const useInstancing = options.useInstancing !== false;
        const maxBuildings = options.maxBuildings ?? layout.buildings.length;

        const protoCache = options.protoCache || new Map();
        const getPrototype = (assetId) => {
            const key = `${assetId}_${lodTier}`;
            if (!protoCache.has(key)) {
                protoCache.set(key, loader.instantiate(assetId, { lod: lodTier, enableOutlines: false }));
            }
            return protoCache.get(key);
        };

        const placementsByAsset = new Map();
        const addPlacement = (assetId, x, z, rotY, meta = {}) => {
            if (!placementsByAsset.has(assetId)) placementsByAsset.set(assetId, []);
            placementsByAsset.get(assetId).push({ assetId, x, z, rotY, ...meta });
        };

        const bLimit = Math.min(maxBuildings, layout.buildings.length);
        for (let i = 0; i < bLimit; i++) {
            const b = layout.buildings[i];
            addPlacement(b.assetId, b.x, b.z, Math.atan2(b.forwardNormal.x, b.forwardNormal.z), {
                zoneType: b.zoneType,
                corruptionScalar: b.corruptionScalar
            });
        }
        for (const pr of layout.props) {
            addPlacement(pr.assetId, pr.x, pr.z, pr.rotY, { corruptionScalar: pr.corruptionScalar, isProp: true });
        }
        for (const ov of layout.corruptionOverlays) {
            addPlacement(ov.assetId, ov.x, ov.z, Math.atan2(ov.forwardNormal.x, ov.forwardNormal.z), {
                corruptionScalar: ov.corruptionScalar,
                isOverlay: true
            });
        }

        let instancedPoolCount = 0;
        let drawCallCount = 0;
        const dummy = new THREE.Object3D();

        // Houses are pooled by 80 m block so the renderer can skip the blocks that are out of view.
        const pools = [];
        for (const [assetId, list] of placementsByAsset.entries()) {
            if (!HAS_DOOR.has(assetId)) { pools.push([assetId, list]); continue; }
            const blocks = new Map();
            for (const p of list) {
                const key = `${Math.floor(p.x / 80)}_${Math.floor(p.z / 80)}`;
                if (!blocks.has(key)) blocks.set(key, []);
                blocks.get(key).push(p);
            }
            for (const block of blocks.values()) pools.push([assetId, block]);
        }

        for (const [assetId, list] of pools) {
            const proto = getPrototype(assetId);
            let hasKinematic = false;
            const directMeshes = [];
            proto.traverse((ch) => {
                if (ch.userData?.kinematic) hasKinematic = true;
            });
            for (const ch of proto.children) {
                if (ch.isMesh) directMeshes.push(ch);
            }

            const canInstance = useInstancing && !hasKinematic && directMeshes.length === proto.children.length && directMeshes.length > 0 && list.length >= 2;
            if (canInstance) {
                for (const srcMesh of directMeshes) {
                    const inst = new THREE.InstancedMesh(srcMesh.geometry, srcMesh.material, list.length);
                    inst.name = `Instanced_${assetId}_${srcMesh.userData.materialSlot || 'slot'}`;
                    inst.userData.isSolid = !list[0]?.isProp && !list[0]?.isOverlay;
                    inst.castShadow = srcMesh.castShadow;
                    inst.receiveShadow = srcMesh.receiveShadow;
                    for (let i = 0; i < list.length; i++) {
                        dummy.position.set(list[i].x, 0, list[i].z);
                        dummy.rotation.set(0, list[i].rotY, 0);
                        dummy.scale.setScalar(scaleOf(assetId));
                        dummy.updateMatrix();
                        inst.setMatrixAt(i, dummy.matrix);
                    }
                    inst.instanceMatrix.needsUpdate = true;
                    inst.computeBoundingBox();
                    inst.computeBoundingSphere();
                    group.add(inst);
                    instancedPoolCount++;
                    drawCallCount++;
                }
            } else {
                for (const p of list) {
                    const clone = proto.clone(true);
                    clone.position.set(p.x, 0, p.z);
                    clone.rotation.y = p.rotY;
                    clone.scale.setScalar(scaleOf(assetId));
                    clone.userData.zoneType = p.zoneType;
                    clone.userData.corruptionScalar = p.corruptionScalar;
                    clone.userData.isSolid = !p.isProp && !p.isOverlay;
                    clone.traverse((ch) => {
                        if (ch.isMesh) drawCallCount++;
                    });
                    group.add(clone);
                }
            }
        }

        for (const p of layout.props) {
            // Skip shadow for flat ground overlays if any
        }
        if (useInstancing && layout.props.length > 0) {
            const shadowGeo = new THREE.CircleGeometry(1.05, 10);
            shadowGeo.rotateX(-Math.PI * 0.5);
            const shadowMat = new THREE.MeshBasicMaterial({
                color: 0x05070c,
                transparent: true,
                opacity: 0.48,
                depthWrite: false
            });
            const shadowInst = new THREE.InstancedMesh(shadowGeo, shadowMat, layout.props.length);
            shadowInst.name = `Instanced_PropContactShadows`;
            shadowInst.renderOrder = 1;
            for (let i = 0; i < layout.props.length; i++) {
                const pr = layout.props[i];
                dummy.position.set(pr.x, 0.028, pr.z);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                shadowInst.setMatrixAt(i, dummy.matrix);
            }
            shadowInst.instanceMatrix.needsUpdate = true;
            shadowInst.computeBoundingBox();
            shadowInst.computeBoundingSphere();
            group.add(shadowInst);
            instancedPoolCount++;
            drawCallCount++;
        }

        // Single-draw-call Flagstone Sidewalks (flanking all paths to/from Plaza) + Under-Building Foundations
        const swQuads = [];
        const addQuad = (cx, cz, ux, uz, fx, fz, halfW, halfD, y) => {
            swQuads.push({ cx, cz, ux, uz, fx, fz, halfW, halfD, y });
        };
        for (const road of layout.roads) {
            const pts = road.points || [];
            const swW = (road.type === 'AVENUE' || road.type === 'ARTERY') ? 1.8 : 1.35;
            const halfSw = swW * 0.5;
            const roadHalf = (road.width || 4.0) * 0.5;
            for (let s = 0; s < pts.length - 1; s++) {
                const a = pts[s], b = pts[s + 1];
                const dx = b.x - a.x, dz = b.z - a.z;
                const len = Math.hypot(dx, dz);
                if (len < 0.5) continue;
                const fx = dx / len, fz = dz / len;
                const ux = fz, uz = -fx;
                const mx = (a.x + b.x) * 0.5, mz = (a.z + b.z) * 0.5;
                const off = roadHalf + halfSw;
                addQuad(mx + ux * off, mz + uz * off, ux, uz, fx, fz, halfSw, len * 0.5 + 0.15, 0.044);
                addQuad(mx - ux * off, mz - uz * off, ux, uz, fx, fz, halfSw, len * 0.5 + 0.15, 0.044);
            }
        }
        for (const b of layout.buildings) {
            if (b.zoneType === 'PERIMETER_WALL' || b.zoneType === 'PERIMETER_BASTION' || b.zoneType === 'PERIMETER_GATE') continue;
            const fx = b.forwardNormal?.x ?? 0, fz = b.forwardNormal?.z ?? 1;
            const fLen = Math.hypot(fx, fz) || 1;
            const nfx = fx / fLen, nfz = fz / fLen;
            const ux = nfz, uz = -nfx;
            addQuad(b.x, b.z, ux, uz, nfx, nfz, (b.width || 5.0) * 0.5 + 0.85, (b.depth || 4.8) * 0.5 + 0.85, 0.036);
        }
        if (swQuads.length > 0 && THREE.BufferGeometry) {
            const qCount = swQuads.length;
            const posArr = new Float32Array(qCount * 4 * 3);
            const normArr = new Float32Array(qCount * 4 * 3);
            const uvArr = new Float32Array(qCount * 4 * 2);
            const idxArr = new Uint32Array(qCount * 6);
            for (let i = 0; i < qCount; i++) {
                const q = swQuads[i];
                const vBase = i * 4, iBase = i * 6;
                const c0x = q.cx - q.ux * q.halfW - q.fx * q.halfD, c0z = q.cz - q.uz * q.halfW - q.fz * q.halfD;
                const c1x = q.cx + q.ux * q.halfW - q.fx * q.halfD, c1z = q.cz + q.uz * q.halfW - q.fz * q.halfD;
                const c2x = q.cx + q.ux * q.halfW + q.fx * q.halfD, c2z = q.cz + q.uz * q.halfW + q.fz * q.halfD;
                const c3x = q.cx - q.ux * q.halfW + q.fx * q.halfD, c3z = q.cz - q.uz * q.halfW + q.fz * q.halfD;
                const coords = [[c0x, c0z, 0, 0], [c1x, c1z, q.halfW * 0.5, 0], [c2x, c2z, q.halfW * 0.5, q.halfD * 0.5], [c3x, c3z, 0, q.halfD * 0.5]];
                for (let k = 0; k < 4; k++) {
                    const vi = vBase + k;
                    posArr[vi * 3] = coords[k][0]; posArr[vi * 3 + 1] = q.y; posArr[vi * 3 + 2] = coords[k][1];
                    normArr[vi * 3] = 0; normArr[vi * 3 + 1] = 1; normArr[vi * 3 + 2] = 0;
                    uvArr[vi * 2] = coords[k][2]; uvArr[vi * 2 + 1] = coords[k][3];
                }
                idxArr[iBase] = vBase; idxArr[iBase + 1] = vBase + 2; idxArr[iBase + 2] = vBase + 1;
                idxArr[iBase + 3] = vBase; idxArr[iBase + 4] = vBase + 3; idxArr[iBase + 5] = vBase + 2;
            }
            const swGeo = new THREE.BufferGeometry();
            swGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
            swGeo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
            swGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
            swGeo.setIndex(new THREE.BufferAttribute(idxArr, 1));
            swGeo.computeBoundingBox();
            swGeo.computeBoundingSphere();
            const swMesh = new THREE.Mesh(
                swGeo,
                options.sidewalkMaterial || new THREE.MeshLambertMaterial({ color: 0x5c6472 })
            );
            swMesh.name = 'Settlement_Sidewalks_And_Foundations';
            swMesh.receiveShadow = true;
            group.add(swMesh);
            drawCallCount++;
        }

        group.userData.layoutStats = {
            id: layout.id,
            mode: layout.mode,
            perimeterRadius: layout.perimeterRadius,
            parcels: layout.parcels.length,
            buildings: layout.buildings.length,
            props: layout.props.length,
            corruptionOverlays: layout.corruptionOverlays.length,
            instancedPools: instancedPoolCount,
            drawCallCount
        };
        return group;
    }
};