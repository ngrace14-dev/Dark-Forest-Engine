import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Canonical Low-Poly Fantasy Industry Palette
 */
export const PALETTE = Object.freeze({
    STONE_BASE: 0x5A636D,
    STONE_BRICK: 0x7D848C,
    WOOD_DARK: 0x4A3321,
    WOOD_LIGHT: 0x7D5B3E,
    THATCH: 0xD1A354,
    ROOF_TILE: 0x9E4E38,
    BRICK: 0xAB5A42,
    IRON_METAL: 0x2F3338,
    WATER: 0x3D7F99,
    CLOTH: 0xE0D1B8,
    COPPER: 0xB05C38,
    // Supporting material accents
    EMBER: 0xFF5A1F,
    COAL: 0x1D2024,
    LEATHER: 0x8A4E2A,
    DYE_INDIGO: 0x2E4F7F,
    DYE_CRIMSON: 0x9E2A2B,
    DYE_OCHRE: 0xC78D20,
    GLASS: 0x9AC4CC,
    ROPE: 0xB89B6A,
    ALE_FOAM: 0xD9B45A,
    FISH_SILVER: 0x9EB2BA,
    HERB_GREEN: 0x4C7341,
    POTION_TEAL: 0x389A8A
});

/**
 * Deterministic 32-bit PRNG (Mulberry32) for headless-reproducible micro-jitter.
 * @param {number} seed
 * @returns {() => number}
 */
export function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Snap a scalar or Vector3 onto the 1.0m / 0.5m modular grid.
 */
export function snapToGrid(value, step = 0.5) {
    if (typeof value === 'number') {
        return Math.round(value / step) * step;
    }
    return new THREE.Vector3(
        Math.round(value.x / step) * step,
        Math.round(value.y / step) * step,
        Math.round(value.z / step) * step
    );
}

const _materialCache = new Map();

export function resolveColorHex(colorOrId) {
    if (typeof colorOrId === 'number') return colorOrId;
    if (typeof colorOrId === 'string' && colorOrId in PALETTE) {
        return PALETTE[colorOrId];
    }
    return PALETTE.STONE_BASE;
}

export function getSharedMaterial(colorOrId, options = {}) {
    const hex = resolveColorHex(colorOrId);
    const translucent = Boolean(options.translucent);
    const opacity = options.opacity ?? (translucent ? 0.65 : 1.0);
    const key = `${hex}_${translucent ? 'T' : 'O'}_${opacity.toFixed(2)}`;
    if (!_materialCache.has(key)) {
        const mat = new THREE.MeshStandardMaterial({
            color: hex,
            flatShading: true,
            roughness: translucent ? 0.25 : 0.88,
            metalness: hex === PALETTE.IRON_METAL || hex === PALETTE.COPPER ? 0.35 : 0.06,
            transparent: translucent,
            opacity
        });
        const reg = globalThis?.AssetRegistry || null;
        if (!translucent && reg?.loadRootTextureImage && reg?.sliceAtlasTileTexture && reg?.applyTriplanarTextureToMaterial && reg?.ROOT_TEXTURE_SHEETS) {
            const wallTileMap = {
                [PALETTE.STONE_BASE]:  { sheet: 'VILLAGE_WALL_4X4', mosaic: [[0, 3], [1, 3], [2, 3], [3, 3]], scale: 0.32, mix: 0.86 },
                [PALETTE.STONE_BRICK]: { sheet: 'VIADUCT_ASHLAR_ATLAS', cols: 2, rows: 2, mosaic: [[0, 0], [1, 0], [0, 1], [1, 1]], scale: 0.34, mix: 0.88 },
                [PALETTE.ROOF_TILE]:   { sheet: 'VILLAGE_HOUSE_STRIP', crop: [0.02, 0.50, 0.96, 0.46], scale: 0.38, mix: 0.86 },
                [PALETTE.THATCH]:      { sheet: 'VILLAGE_HOUSE_STRIP', crop: [0.02, 0.50, 0.96, 0.46], scale: 0.40, mix: 0.82 },
                [PALETTE.BRICK]:       { sheet: 'VILLAGE_HOUSE_STRIP', crop: [0.02, 0.04, 0.96, 0.44], scale: 0.36, mix: 0.84 },
                [PALETTE.CLOTH]:       { sheet: 'VILLAGE_HOUSE_STRIP', crop: [0.02, 0.04, 0.96, 0.44], scale: 0.36, mix: 0.82 },
                [PALETTE.WOOD_LIGHT]:  { sheet: 'WATCHPOST_TIMBER_ATLAS', cols: 2, rows: 2, col: 0, row: 0, scale: 0.42, mix: 0.84 },
                [PALETTE.WOOD_DARK]:   { sheet: 'PALISADE_STAKE_ATLAS', cols: 2, rows: 2, col: 0, row: 0, scale: 0.42, mix: 0.80 },
                [PALETTE.LEATHER]:     { sheet: 'PALISADE_STAKE_ATLAS', cols: 2, rows: 2, col: 1, row: 0, scale: 0.45, mix: 0.78 },
                [PALETTE.IRON_METAL]:  { sheet: 'CRYPT_STAIRS_TRIM', cols: 2, rows: 2, col: 0, row: 0, scale: 0.45, mix: 0.72 },
                [PALETTE.COPPER]:      { sheet: 'MAUSOLEUM_STELE_ATLAS', cols: 2, rows: 2, col: 0, row: 0, scale: 0.45, mix: 0.74 }
            };
            const spec = wallTileMap[hex];
            if (spec) {
                const fname = reg.ROOT_TEXTURE_SHEETS[spec.sheet] || reg.ROOT_TEXTURE_SHEETS.VILLAGE_WALL_4X4;
                reg.loadRootTextureImage(fname, (r) => {
                    if (!r?.ok || !r.image) return;
                    const tex = spec.crop
                        ? reg.sliceAtlasTileTexture(THREE, r.image, { crop: spec.crop, outWidth: 512, outHeight: 256, repeat: 1, srgb: true })
                        : reg.sliceAtlasTileTexture(THREE, r.image, { cols: spec.cols || 4, rows: spec.rows || 4, mosaic: spec.mosaic, col: spec.col ?? 0, row: spec.row ?? 0, tileSize: 512, repeat: 1, srgb: true });
                    if (tex) reg.applyTriplanarTextureToMaterial(THREE, mat, tex, { scale: spec.scale, mix: spec.mix });
                });
            }
        }
        _materialCache.set(key, mat);
    }
    return _materialCache.get(key);
}

/**
 * Ensures a geometry is non-indexed, UV-stripped, and has freshly computed vertex normals.
 */
export function normalizePrimitiveGeometry(geom) {
    const clean = geom.index ? geom.toNonIndexed() : geom;
    if (clean !== geom) geom.dispose();
    if (clean.hasAttribute('uv')) {
        clean.deleteAttribute('uv');
    }
    clean.computeVertexNormals();
    return clean;
}

/**
 * Compose a THREE.Matrix4 from center (Vector3), rotation (Quaternion | Euler | {x,y,z}), and optional scale.
 */
export function makeTransformMatrix(center, rot = null, scale = null) {
    const pos = center || new THREE.Vector3(0, 0, 0);
    let quat;
    if (rot instanceof THREE.Quaternion) {
        quat = rot;
    } else if (rot instanceof THREE.Euler) {
        quat = new THREE.Quaternion().setFromEuler(rot);
    } else if (rot && typeof rot === 'object' && 'x' in rot && 'y' in rot && 'z' in rot && !('w' in rot)) {
        quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot.x, rot.y, rot.z));
    } else {
        quat = new THREE.Quaternion();
    }
    const scl = scale || new THREE.Vector3(1, 1, 1);
    return new THREE.Matrix4().compose(pos, quat, scl);
}


export function buildBoxGeometry(size) {
    const sx = size?.x ?? 1;
    const sy = size?.y ?? 1;
    const sz = size?.z ?? 1;
    return normalizePrimitiveGeometry(new THREE.BoxGeometry(sx, sy, sz));
}

export function buildCylinderGeometry(radiusTop, radiusBottom, height, radialSegments = 10) {
    const segs = Math.max(3, Math.round(radialSegments));
    return normalizePrimitiveGeometry(
        new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segs, 1, false)
    );
}

/**
 * Custom triangular prism (Wedge) centered at origin.
 * Strict counter-clockwise outward triangle winding on all 8 triangles.
 */
export function buildWedgeGeometry(size) {
    const hw = (size?.x ?? 1) * 0.5;
    const hh = (size?.y ?? 1) * 0.5;
    const hd = (size?.z ?? 1) * 0.5;

    const BLB = [-hw, -hh, -hd];
    const BRB = [hw, -hh, -hd];
    const FRB = [hw, -hh, hd];
    const FLB = [-hw, -hh, hd];
    const BLT = [-hw, hh, -hd];
    const BRT = [hw, hh, -hd];

    const positions = new Float32Array([
        ...BLB, ...BRB, ...FRB,
        ...BLB, ...FRB, ...FLB,
        ...BLB, ...BLT, ...BRT,
        ...BLB, ...BRT, ...BRB,
        ...FLB, ...FRB, ...BRT,
        ...FLB, ...BRT, ...BLT,
        ...BLB, ...FLB, ...BLT,
        ...BRB, ...BRT, ...FRB
    ]);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.computeVertexNormals();
    return geom;
}

/**
 * Custom 4-sided Pyramid centered at origin.
 * Strict counter-clockwise outward triangle winding on all 6 triangles.
 */
export function buildPyramidGeometry(size) {
    const hw = (size?.x ?? 1) * 0.5;
    const hh = (size?.y ?? 1) * 0.5;
    const hd = (size?.z ?? 1) * 0.5;

    const BL = [-hw, -hh, -hd];
    const BR = [hw, -hh, -hd];
    const FR = [hw, -hh, hd];
    const FL = [-hw, -hh, hd];
    const AP = [0, hh, 0];

    const positions = new Float32Array([
        ...BL, ...BR, ...FR,
        ...BL, ...FR, ...FL,
        ...FL, ...FR, ...AP,
        ...FR, ...BR, ...AP,
        ...BR, ...BL, ...AP,
        ...BL, ...FL, ...AP
    ]);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.computeVertexNormals();
    return geom;
}

export function buildPlaneGeometry(size) {
    const w = size?.x ?? 1;
    const d = size?.z ?? size?.y ?? 1;
    const geom = new THREE.PlaneGeometry(w, d);
    geom.rotateX(-Math.PI * 0.5);
    return normalizePrimitiveGeometry(geom);
}

/**
 * 8-vertex Tapered Box frustum centered at origin (y from -h/2 to +h/2).
 * Strict counter-clockwise outward triangle winding on all 12 triangles.
 */
export function buildTaperedBoxGeometry(wBot, dBot, wTop, dTop, h) {
    const hwb = wBot * 0.5;
    const hdb = dBot * 0.5;
    const hwt = wTop * 0.5;
    const hdt = dTop * 0.5;
    const hh = h * 0.5;

    const bBL = [-hwb, -hh, -hdb];
    const bBR = [hwb, -hh, -hdb];
    const bFR = [hwb, -hh, hdb];
    const bFL = [-hwb, -hh, hdb];

    const tBL = [-hwt, hh, -hdt];
    const tBR = [hwt, hh, -hdt];
    const tFR = [hwt, hh, hdt];
    const tFL = [-hwt, hh, hdt];

    const positions = new Float32Array([
        ...bBL, ...bBR, ...bFR,
        ...bBL, ...bFR, ...bFL,
        ...tBL, ...tFL, ...tFR,
        ...tBL, ...tFR, ...tBR,
        ...bFL, ...bFR, ...tFR,
        ...bFL, ...tFR, ...tFL,
        ...bFR, ...bBR, ...tBR,
        ...bFR, ...tBR, ...tFR,
        ...bBR, ...bBL, ...tBL,
        ...bBR, ...tBL, ...tBR,
        ...bBL, ...bFL, ...tFL,
        ...bBL, ...tFL, ...tBL
    ]);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.computeVertexNormals();
    return geom;
}

export function buildTorusRingGeometry(radius, tube, radialSegs = 4, tubularSegs = 8) {
    return normalizePrimitiveGeometry(
        new THREE.TorusGeometry(radius, tube, Math.max(3, radialSegs), Math.max(6, tubularSegs))
    );
}


export function generateHelixSegments(coilRadius, tubeRadius, height, turns = 3.5, segsPerTurn = 10) {
    const totalSegs = Math.max(4, Math.round(turns * segsPerTurn));
    const segments = [];
    const up = new THREE.Vector3(0, 1, 0);

    const pointAt = (t) => {
        const angle = t * turns * Math.PI * 2;
        return new THREE.Vector3(
            Math.cos(angle) * coilRadius,
            (t - 0.5) * height,
            Math.sin(angle) * coilRadius
        );
    };

    for (let i = 0; i < totalSegs; i++) {
        const p0 = pointAt(i / totalSegs);
        const p1 = pointAt((i + 1) / totalSegs);
        const mid = p0.clone().add(p1).multiplyScalar(0.5);
        const dir = p1.clone().sub(p0);
        const len = dir.length() + tubeRadius * 0.45;
        const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());
        segments.push({ length: len, radius: tubeRadius, matrix: makeTransformMatrix(mid, quat) });
    }
    return segments;
}

export function generateCatenaryChainLinks(startVec, endVec, sag = 0.25, linkCount = 8, linkRadius = 0.045, linkTube = 0.015) {
    const links = [];
    const span = endVec.clone().sub(startVec);
    const tangentRef = span.lengthSq() > 1e-6 ? span.clone().normalize() : new THREE.Vector3(0, -1, 0);
    const xAxis = new THREE.Vector3(1, 0, 0);

    for (let i = 0; i < linkCount; i++) {
        const t = (i + 0.5) / linkCount;
        const pos = startVec.clone().lerp(endVec, t);
        pos.y -= 4 * sag * t * (1 - t);

        const dt = 0.02;
        const tA = Math.max(0, t - dt);
        const tB = Math.min(1, t + dt);
        const pA = startVec.clone().lerp(endVec, tA);
        pA.y -= 4 * sag * tA * (1 - tA);
        const pB = startVec.clone().lerp(endVec, tB);
        pB.y -= 4 * sag * tB * (1 - tB);
        const dir = pB.sub(pA);
        if (dir.lengthSq() < 1e-8) dir.copy(tangentRef);
        dir.normalize();

        const alignQuat = new THREE.Quaternion().setFromUnitVectors(xAxis, dir);
        const twistQuat = new THREE.Quaternion().setFromAxisAngle(xAxis, (i % 2) * (Math.PI * 0.5));
        const quat = alignQuat.multiply(twistQuat);
        links.push({
            matrix: makeTransformMatrix(pos, quat, new THREE.Vector3(1.35, 0.85, 0.85)),
            radius: linkRadius,
            tube: linkTube
        });
    }
    return links;
}


function _createMeshFromGeometry(geom, center, colorId, rot, matOptions = {}) {
    const mesh = new THREE.Mesh(geom, getSharedMaterial(colorId, matOptions));
    if (center) mesh.position.copy(center);
    if (rot instanceof THREE.Quaternion) {
        mesh.quaternion.copy(rot);
    } else if (rot instanceof THREE.Euler) {
        mesh.rotation.copy(rot);
    }
    mesh.castShadow = !matOptions.translucent;
    mesh.receiveShadow = true;
    return mesh;
}

export const PrimitiveFactory = {
    PALETTE,
    mulberry32,
    snapToGrid,
    getSharedMaterial,

    CreateBox(center, size, colorId, rot = null) {
        return _createMeshFromGeometry(buildBoxGeometry(size), center, colorId, rot);
    },

    CreateCylinder(center, radius, height, radialSegments = 10, colorId = PALETTE.WOOD_DARK, rot = null) {
        return _createMeshFromGeometry(
            buildCylinderGeometry(radius, radius, height, radialSegments),
            center,
            colorId,
            rot
        );
    },

    CreateWedge(center, size, colorId, rot = null) {
        return _createMeshFromGeometry(buildWedgeGeometry(size), center, colorId, rot);
    },

    CreatePyramid(center, size, colorId, rot = null) {
        return _createMeshFromGeometry(buildPyramidGeometry(size), center, colorId, rot);
    },

    CreatePlane(center, size, colorId, rot = null, translucent = false) {
        return _createMeshFromGeometry(buildPlaneGeometry(size), center, colorId, rot, { translucent });
    },

    CreateTaperedBox(wBot, dBot, wTop, dTop, h, colorId = PALETTE.STONE_BRICK, center = null, rot = null) {
        return _createMeshFromGeometry(
            buildTaperedBoxGeometry(wBot, dBot, wTop, dTop, h),
            center,
            colorId,
            rot
        );
    },

    CreateTorusRing(radius, tube, radialSegs = 4, tubularSegs = 8, colorId = PALETTE.IRON_METAL, center = null, rot = null) {
        return _createMeshFromGeometry(
            buildTorusRingGeometry(radius, tube, radialSegs, tubularSegs),
            center,
            colorId,
            rot
        );
    },

    CreateHelixCoil(coilRadius, tubeRadius, height, turns = 3.5, segsPerTurn = 10, colorId = PALETTE.COPPER, center = null, rot = null) {
        const segments = generateHelixSegments(coilRadius, tubeRadius, height, turns, segsPerTurn);
        const parts = [];
        for (const seg of segments) {
            const g = buildCylinderGeometry(seg.radius, seg.radius, seg.length, 6);
            g.applyMatrix4(seg.matrix);
            parts.push(g);
        }
        const merged = mergeGeometries(parts, false);
        for (const g of parts) g.dispose();
        return _createMeshFromGeometry(merged, center, colorId, rot);
    },

    CreateCatenaryChain(startVec, endVec, sag = 0.25, linkCount = 8, colorId = PALETTE.IRON_METAL) {
        const links = generateCatenaryChainLinks(startVec, endVec, sag, linkCount);
        const parts = [];
        for (const link of links) {
            const g = buildTorusRingGeometry(link.radius, link.tube, 4, 6);
            g.applyMatrix4(link.matrix);
            parts.push(g);
        }
        const merged = mergeGeometries(parts, false);
        for (const g of parts) g.dispose();
        return _createMeshFromGeometry(merged, new THREE.Vector3(0, 0, 0), colorId, null);
    },

    InstantiateModularBlock(name, parent = null, position = null, rotation = null) {
        const group = new THREE.Group();
        group.name = name;
        if (position) {
            group.position.copy(snapToGrid(position, 0.5));
        }
        if (rotation instanceof THREE.Quaternion) {
            group.quaternion.copy(rotation);
        } else if (rotation instanceof THREE.Euler) {
            group.rotation.copy(rotation);
        }
        group.userData.sockets = {};
        group.userData.modularBlock = true;
        if (parent) parent.add(group);
        return group;
    },

    AttachSocket(group, socketName, localPos, localRotEuler = null) {
        if (!group.userData.sockets) group.userData.sockets = {};
        group.userData.sockets[socketName] = {
            position: localPos.clone(),
            rotation: localRotEuler ? localRotEuler.clone() : new THREE.Euler(0, 0, 0)
        };
        return group.userData.sockets[socketName];
    }
};
