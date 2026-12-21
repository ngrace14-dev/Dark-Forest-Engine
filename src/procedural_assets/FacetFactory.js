import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
    PALETTE,
    mulberry32,
    resolveColorHex,
    makeTransformMatrix,
    normalizePrimitiveGeometry,
    buildBoxGeometry,
    buildCylinderGeometry,
    buildPyramidGeometry,
    buildTaperedBoxGeometry,
    buildTorusRingGeometry
} from './PrimitiveFactory.js';

export const CHARACTER_PALETTE = Object.freeze({
    ...PALETTE,
    STEEL_BRIGHT: 0xE2E8F0,
    STEEL_MID: 0x94A3B8,
    STEEL_DARK: 0x334155,
    OBSIDIAN: 0x090D16,
    GOLD_TRIM: 0xEAB308,
    AMBER_GLASS: 0xD97706,
    SAPPHIRE_GLASS: 0x2563EB,
    SKY_GLASS: 0x38BDF8,
    CRIMSON_GLASS: 0xDC2626,
    RUBY_GLASS: 0x991B1B,
    TEAL_GLASS: 0x0D9488,
    LEATHER_DARK: 0x78350F,
    // Canonical Dark Forest Commodities
    IRONBARK: 0x3D2E28,
    SIPHON_RESIN: 0x39B3A4,
    SLAG_FLUID: 0xFF7B29,
    PALE_CAP: 0xDCE6E8,
    BASALT: 0x2A2E35
});

export function resolveFacetColor(colorOrId) {
    if (typeof colorOrId === 'number') return colorOrId;
    if (typeof colorOrId === 'string') {
        if (colorOrId.startsWith('#')) {
            return parseInt(colorOrId.slice(1), 16);
        }
        if (colorOrId in CHARACTER_PALETTE) {
            return CHARACTER_PALETTE[colorOrId];
        }
    }
    return resolveColorHex(colorOrId);
}

/**
 * Generates regular polygon 2D vertices wound CCW.
 */
export function createRegularPolygonPoints(sides, radius = 0.48, angleOffset = 0) {
    const pts = [];
    for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2 + angleOffset;
        pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
    }
    return pts;
}

/**
 * Analytic beveled 3D polygon frustum (strict CCW outward triangle winding on caps, bevels, and side skirt).
 * Works cleanly in headless Node without needing DOM or heavy triangulation.
 */
export function buildBeveledPolygonGeometry(points2D, depth = 0.14, bevelSize = 0.035, bevelThickness = 0.045) {
    // Ensure CCW winding in XY
    let pts = points2D.map((p) => [p[0], p[1]]);
    let area2 = 0;
    for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[(i + 1) % pts.length];
        area2 += x0 * y1 - x1 * y0;
    }
    if (area2 < 0) pts.reverse();

    const n = pts.length;
    let cx = 0;
    let cy = 0;
    for (const [x, y] of pts) {
        cx += x;
        cy += y;
    }
    cx /= n;
    cy /= n;

    // Recenter around (0,0) like ExtrudeGeometry.center()
    pts = pts.map(([x, y]) => [x - cx, y - cy]);

    const innerPts = pts.map(([x, y]) => {
        const len = Math.hypot(x, y);
        if (len < 1e-5) return [0, 0];
        const scale = Math.max(0.18, (len - bevelSize) / len);
        return [x * scale, y * scale];
    });

    const zFO = depth * 0.5;
    const zFI = depth * 0.5 + bevelThickness;
    const zBO = -depth * 0.5;
    const zBI = -(depth * 0.5 + bevelThickness);

    const tris = [];
    const pushTri = (a, b, c) => {
        tris.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    };

    // Front & Back Caps (triangle fan from (0,0))
    const fCenter = [0, 0, zFI];
    const bCenter = [0, 0, zBI];
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ifA = [innerPts[i][0], innerPts[i][1], zFI];
        const ifB = [innerPts[j][0], innerPts[j][1], zFI];
        pushTri(fCenter, ifA, ifB);

        const ibA = [innerPts[i][0], innerPts[i][1], zBI];
        const ibB = [innerPts[j][0], innerPts[j][1], zBI];
        pushTri(bCenter, ibB, ibA);

        const ofA = [pts[i][0], pts[i][1], zFO];
        const ofB = [pts[j][0], pts[j][1], zFO];
        const obA = [pts[i][0], pts[i][1], zBO];
        const obB = [pts[j][0], pts[j][1], zBO];

        // Front Bevel Ring
        pushTri(ofA, ofB, ifB);
        pushTri(ofA, ifB, ifA);
        // Side Skirt
        pushTri(obA, obB, ofB);
        pushTri(obA, ofB, ofA);
        // Back Bevel Ring
        pushTri(ibA, ibB, obB);
        pushTri(ibA, obB, obA);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris), 3));
    geom.computeVertexNormals();
    return geom;
}

/**
 * 4-Faceted Diamond / Rhombus with raised central ridge (strict CCW outward winding).
 */
export function buildFacetDiamondGeometry(w = 0.8, h = 1.12, d = 1.12) {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const hd = d * 0.5;
    const T = [0, hh, 0];
    const B = [0, -hh, 0];
    const L = [-hw, 0, 0];
    const R = [hw, 0, 0];
    const F = [0, 0, hd];
    const K = [0, 0, -hd];

    const pos = new Float32Array([
        // Front (+Z)
        ...T, ...L, ...F,
        ...L, ...B, ...F,
        ...B, ...R, ...F,
        ...R, ...T, ...F,
        // Back (-Z)
        ...T, ...K, ...L,
        ...L, ...K, ...B,
        ...B, ...K, ...R,
        ...R, ...K, ...T
    ]);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geom.computeVertexNormals();
    return geom;
}

/**
 * Custom V-shaped beveled chevron (composed of 2 mirrored convex wings merged cleanly).
 */
export function buildChevronGeometry() {
    const leftWing = buildBeveledPolygonGeometry([
        [0, 0.46],
        [-0.48, -0.18],
        [-0.48, -0.44],
        [0, 0.16]
    ], 0.14, 0.025, 0.04);
    const rightWing = buildBeveledPolygonGeometry([
        [0, 0.46],
        [0, 0.16],
        [0.48, -0.44],
        [0.48, -0.18]
    ], 0.14, 0.025, 0.04);
    // Offset wings back to shared apex (since buildBeveledPolygonGeometry centers each piece)
    leftWing.translate(-0.24, 0, 0);
    rightWing.translate(0.24, 0, 0);
    const merged = mergeGeometries([leftWing, rightWing], false);
    leftWing.dispose();
    rightWing.dispose();
    merged.computeVertexNormals();
    return merged;
}

/**
 * Generates normalized BufferGeometry for all character/item geometric facet types.
 */
export function createFacetGeometry(type, params = {}) {
    const bevelD = params.depth ?? 0.14;
    const bevelS = params.noBevel ? 0.0 : 0.035;
    const bevelT = params.noBevel ? 0.0 : 0.045;
    switch (type) {
        case 'triangle':
            return buildBeveledPolygonGeometry([
                [0, 0.52],
                [-0.44, -0.44],
                [0.44, -0.44]
            ], bevelD, bevelS, bevelT);
        case 'trapezoid':
            return buildBeveledPolygonGeometry([
                [-0.28, 0.44],
                [-0.48, -0.44],
                [0.48, -0.44],
                [0.28, 0.44]
            ], bevelD, bevelS, bevelT);
        case 'pentagon':
            return buildBeveledPolygonGeometry([
                [0, 0.56],
                [-0.48, 0.08],
                [-0.40, -0.50],
                [0.40, -0.50],
                [0.48, 0.08]
            ], bevelD, bevelS, bevelT);
        case 'hexagon':
            return buildBeveledPolygonGeometry(createRegularPolygonPoints(6, 0.48, Math.PI / 2), bevelD, bevelS, bevelT);
        case 'octagon':
            return buildBeveledPolygonGeometry(createRegularPolygonPoints(8, 0.48, Math.PI / 8), bevelD, bevelS, bevelT);
        case 'chevron':
            return buildChevronGeometry();
        case 'diamond':
        case 'rhombus':
        case 'octahedron':
            return buildFacetDiamondGeometry(0.92, 1.12, 1.12);
        case 'pyramid':
            return buildPyramidGeometry(new THREE.Vector3(1.0, 1.0, 1.0));
        case 'prism':
            return buildCylinderGeometry(0.55, 0.55, 1.0, 3);
        case 'cylinder':
            return buildCylinderGeometry(0.5, 0.5, 1.0, params.segs ?? 10);
        case 'cone':
            return buildCylinderGeometry(0.02, 0.55, 1.1, params.segs ?? 10);
        case 'sphere':
            return normalizePrimitiveGeometry(new THREE.SphereGeometry(0.55, 10, 8));
        case 'icosahedron':
            return normalizePrimitiveGeometry(new THREE.IcosahedronGeometry(0.56, 0));
        case 'torus':
            return buildTorusRingGeometry(0.45, 0.14, 4, 8);
        case 'taperedBox':
            return buildTaperedBoxGeometry(
                params.wBot ?? 1, params.dBot ?? 1,
                params.wTop ?? 0.6, params.dTop ?? 0.6,
                params.h ?? 1
            );
        case 'capsule':
            return normalizePrimitiveGeometry(new THREE.CapsuleGeometry(0.35, 0.6, 3, 8));
        case 'box':
        case 'rectangle':
        case 'cube':
        default:
            return buildBoxGeometry(new THREE.Vector3(1, 1, 1));
    }
}


export const ARCH_PALETTE = Object.freeze({
    weatheredStone: { color: 0x5A636D, roughness: 0.88, metalness: 0.04, normalIntensity: 0.015 },
    stoneBrick:     { color: 0x767E87, roughness: 0.86, metalness: 0.05, normalIntensity: 0.02 },
    charredTimber:  { color: 0x3A281A, roughness: 0.94, metalness: 0.02, normalIntensity: 0.01 },
    agedTimber:     { color: 0x694D36, roughness: 0.90, metalness: 0.03, normalIntensity: 0.01 },
    dampPlaster:    { color: 0xC8BBA2, roughness: 0.90, metalness: 0.02, normalIntensity: 0.01 },
    mossSlate:      { color: 0x45524C, roughness: 0.86, metalness: 0.06, normalIntensity: 0.08 },
    mudPlinth:      { color: 0x47392E, roughness: 0.92, metalness: 0.04, normalIntensity: 0.02 },
    clayTile:       { color: 0x8C4332, roughness: 0.84, metalness: 0.05, normalIntensity: 0.06 },
    wroughtIron:    { color: 0x262A30, roughness: 0.62, metalness: 0.12, normalIntensity: 0.02 },
    obsidian:       { color: 0x10141C, roughness: 0.72, metalness: 0.12, normalIntensity: 0.03 },
    bone:           { color: 0xDCE6E8, roughness: 0.58, metalness: 0.05, normalIntensity: 0.02 },
    // Slot 1: Emissive / Stained-Glass Accents
    warmAmber:      { color: 0xF59E0B, roughness: 0.18, metalness: 0.08, stainedGlass: true, emissive: true, normalIntensity: 0.02 },
    crimson:        { color: 0xDC2626, roughness: 0.18, metalness: 0.08, stainedGlass: true, emissive: true, normalIntensity: 0.02 },
    eldritchTeal:   { color: 0x14B8A6, roughness: 0.18, metalness: 0.08, stainedGlass: true, emissive: true, normalIntensity: 0.02 }
});

/**
 * Perturbs face normals deterministically per triangle.
 * Keep intensity <= 0.03 on walls/plinths/beams to prevent diagonal shading artifacts;
 * reserve 0.15-0.24 strictly for monolith crystals, shingle ridges, and chitin facets.
 */
export function applyDeterministicFacetNormals(geom, intensity = 0.0, rng = null) {
    if (!intensity || intensity <= 0.001) return geom;
    const norm = geom.getAttribute('normal');
    if (!norm) return geom;
    const arr = norm.array;
    const count = norm.count;
    for (let i = 0; i < count; i += 3) {
        const jx = ((rng ? rng() : 0.5) * 2 - 1) * intensity;
        const jy = ((rng ? rng() : 0.5) * 2 - 1) * intensity;
        const jz = ((rng ? rng() : 0.5) * 2 - 1) * intensity;
        for (let k = 0; k < 3 && i + k < count; k++) {
            const idx = (i + k) * 3;
            const nx = arr[idx] + jx;
            const ny = arr[idx + 1] + jy;
            const nz = arr[idx + 2] + jz;
            const len = Math.hypot(nx, ny, nz) || 1;
            arr[idx] = nx / len;
            arr[idx + 1] = ny / len;
            arr[idx + 2] = nz / len;
        }
    }
    norm.needsUpdate = true;
    return geom;
}

const _matteFacetMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.88,
    metalness: 0.05
});

const _metalFacetMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.24,
    metalness: 0.82
});

const _archSheetMatCache = new Map();

export function resolveArchitectureSheetKey(name = '') {
    const n = String(name || '').toLowerCase();
    if (/(townhouse|apothecary|infirmary|bakery|weaver|alchemist|brewery|tannery)/.test(n)) return 'VILLAGE_HOUSE_STRIP';
    if (/(crypt|stair|sarcophag|ossuary|burial)/.test(n)) return 'CRYPT_STAIRS_TRIM';
    if (/(mausoleum|gravestone|stele|saint|penitential|altar|relic|effigy)/.test(n)) return 'MAUSOLEUM_STELE_ATLAS';
    if (/(viaduct|aqueduct|drawbridge|flagstone|cobble|paving|drain)/.test(n)) return 'VIADUCT_ASHLAR_ATLAS';
    if (/(palisade|barricade|stake|kneeling)/.test(n)) return 'PALISADE_STAKE_ATLAS';
    if (/(boardwalk|walkway|cart_track|platform|sluice)/.test(n)) return 'BOG_BOARDWALK_ATLAS';
    if (/(watchtower|watch_post|crate|barrel|cask|brazier|lamp|shackle|cell)/.test(n)) return 'WATCHPOST_TIMBER_ATLAS';
    return 'VILLAGE_WALL_4X4';
}

export function getArchitectureFacetMaterial(sheetKey = 'VILLAGE_WALL_4X4', isMetal = false) {
    const key = `${sheetKey}_${isMetal ? 'M' : 'O'}`;
    if (_archSheetMatCache.has(key)) return _archSheetMatCache.get(key);
    const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: isMetal ? 0.26 : 0.88,
        metalness: isMetal ? 0.78 : 0.05
    });
    const reg = globalThis?.AssetRegistry || null;
    if (reg?.loadBuildingTrimTexture && reg?.applyTriplanarTextureToMaterial) {
        reg.loadBuildingTrimTexture(THREE, sheetKey, (tex) => {
            if (tex) reg.applyTriplanarTextureToMaterial(THREE, mat, tex, { scale: 0.34, mix: 0.82 });
        });
    }
    _archSheetMatCache.set(key, mat);
    return mat;
}

function _createVertexEmissiveGlassMaterial() {
    const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 0.18,
        metalness: 0.08,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.85,
        transparent: true,
        opacity: 0.88,
        depthWrite: false
    });
    mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
             totalEmissiveRadiance *= diffuseColor.rgb;`
        );
    };
    return mat;
}

const _glassFacetMat = _createVertexEmissiveGlassMaterial();
const _outlineMat = new THREE.LineBasicMaterial({
    color: 0x090d16,
    transparent: true,
    opacity: 0.72
});

/**
 * Distance-gated stained-glass / gothic lead outlines:
 * Enabled strictly on hero monoliths or within `maxDist` (25m) of camera.
 */
export function updateLeadOutlinesVisibility(root, cameraPos, maxDist = 25.0) {
    const maxDistSq = maxDist * maxDist;
    const worldPos = new THREE.Vector3();
    root.traverse((obj) => {
        if (obj.userData?.isLeadOutline) {
            obj.getWorldPosition(worldPos);
            obj.visible = worldPos.distanceToSquared(cameraPos) <= maxDistSq;
        }
    });
}

function _stampFacetColor(geom, hex, rng, shadeJitter = 0.04) {
    const color = new THREE.Color(hex);
    if (shadeJitter > 0 && rng) {
        color.offsetHSL(0, 0, (rng() * 2 - 1) * shadeJitter);
    }
    const count = geom.getAttribute('position').count;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        const idx = i * 3;
        arr[idx] = color.r;
        arr[idx + 1] = color.g;
        arr[idx + 2] = color.b;
    }
    geom.setAttribute('color', new THREE.BufferAttribute(arr, 3));
}

function _assertFiniteGeom(geom, label) {
    const pos = geom.getAttribute('position');
    const norm = geom.getAttribute('normal');
    for (let i = 0; i < pos.array.length; i++) {
        if (!Number.isFinite(pos.array[i])) {
            throw new Error(`NaN/Inf in position of ${label} at ${i}`);
        }
    }
    if (norm) {
        for (let i = 0; i < norm.array.length; i++) {
            if (!Number.isFinite(norm.array[i])) {
                throw new Error(`NaN/Inf in normal of ${label} at ${i}`);
            }
        }
    }
}

export const LOD_RANK = Object.freeze({
    LOW: 0,
    TACTICAL: 1,
    HERO: 2
});

/**
 * FacetCollector: Collects geometric facets (Triangles, Trapezoids, Pentagons, Hexagons, Octagons,
 * Diamonds, Chevrons, etc.), supports 3-tier LOD filtering (HERO / TACTICAL / LOW),
 * transforms by pos/rotDeg/scale, and merges into <= 3 material buckets (matte, metallic, stainedGlass).
 */
export class FacetCollector {
    constructor(seed = 2025, name = 'FacetPart', opts = {}) {
        this.name = name;
        this.seed = seed >>> 0;
        this.rng = mulberry32(this.seed);
        this.lod = (opts.lod || 'HERO').toUpperCase();
        this.lodRank = LOD_RANK[this.lod] ?? LOD_RANK.HERO;
        // Default architectureMode=true on buildings/props enforces matte 2-slot output (Opaque + Emissive)
        this.architectureMode = opts.architectureMode ?? (!name.startsWith('Character_') && !name.startsWith('Item_') && !name.startsWith('Section'));
        this.enableOutlines = Boolean(opts.enableOutlines) && this.lodRank === LOD_RANK.HERO;
        this.buckets = { matte: [], metal: [], glass: [] };
        this.facetCount = 0;
        this.breakdown = {};
        this.sockets = {};
    }

    addSocket(socketName, pos = [0, 0, 0], rotDeg = [0, 0, 0]) {
        this.sockets[socketName] = {
            position: new THREE.Vector3(...pos),
            rotation: new THREE.Euler(
                THREE.MathUtils.degToRad(rotDeg[0]),
                THREE.MathUtils.degToRad(rotDeg[1]),
                THREE.MathUtils.degToRad(rotDeg[2]),
                'XYZ'
            )
        };
        return this;
    }

    addFacet(type, props = {}, parentOrigin = null, parentRotDeg = null) {
        const minRank = LOD_RANK[(props.lodMin || 'LOW').toUpperCase()] ?? 0;
        if (this.lodRank < minRank) {
            return this;
        }

        const hex = resolveFacetColor(props.color ?? CHARACTER_PALETTE.STEEL_BRIGHT);
        const shadeJitter = props.shadeJitter ?? 0.035;

        const localPos = new THREE.Vector3(...(props.pos ?? [0, 0, 0]));
        const localRot = props.rot ?? [0, 0, 0];
        const localQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(
            THREE.MathUtils.degToRad(localRot[0]),
            THREE.MathUtils.degToRad(localRot[1]),
            THREE.MathUtils.degToRad(localRot[2]),
            'XYZ'
        ));
        const scale = new THREE.Vector3(...(props.scale ?? [1, 1, 1]));

        let worldMat = makeTransformMatrix(localPos, localQuat, scale);
        if (parentOrigin || parentRotDeg) {
            const pPos = new THREE.Vector3(...(parentOrigin ?? [0, 0, 0]));
            const pRot = parentRotDeg ?? [0, 0, 0];
            const pQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(
                THREE.MathUtils.degToRad(pRot[0]),
                THREE.MathUtils.degToRad(pRot[1]),
                THREE.MathUtils.degToRad(pRot[2]),
                'XYZ'
            ));
            const pMat = makeTransformMatrix(pPos, pQuat);
            worldMat = pMat.multiply(worldMat);
        }

        const geomParams = { ...(props.params || {}) };
        // Dissolve bevel loops on LOD1 (TACTICAL) and LOD2 (LOW) per ARPG distance spec
        if (this.lodRank <= LOD_RANK.TACTICAL) {
            geomParams.noBevel = true;
        }
        const geom = normalizePrimitiveGeometry(createFacetGeometry(type, geomParams));
        geom.applyMatrix4(worldMat);
        geom.computeVertexNormals();

        // Clamp wall/foundation normal perturbation to 0.0-0.03; allow 0.15-0.24 only for crystals/roof ridges/chitin
        const rawIntensity = props.normalIntensity ?? 0.0;
        const clampedIntensity = this.architectureMode && !props.allowCrystalRidge
            ? Math.min(0.03, rawIntensity)
            : rawIntensity;
        if (clampedIntensity > 0.001) {
            applyDeterministicFacetNormals(geom, clampedIntensity, this.rng);
        }

        _assertFiniteGeom(geom, `${this.name}:${type}#${this.facetCount}`);
        _stampFacetColor(geom, hex, this.rng, shadeJitter);

        let bucket = 'matte';
        if (props.stainedGlass || props.emissive) bucket = 'glass';
        else if (!this.architectureMode && (props.metalness ?? 0.35) >= 0.65) bucket = 'metal';

        this.buckets[bucket].push(geom);
        this.facetCount++;
        const label = type === 'octahedron' ? 'diamond' : type;
        this.breakdown[label] = (this.breakdown[label] ?? 0) + 1;
        return this;
    }

    compileToGroup(groupName = this.name, parent = null) {
        const group = new THREE.Group();
        group.name = groupName;
        let meshCount = 0;
        let triangleCount = 0;

        const sheetKey = resolveArchitectureSheetKey(groupName || this.name);
        const matteMat = getArchitectureFacetMaterial(sheetKey, false);
        const metalMat = getArchitectureFacetMaterial(sheetKey, true);
        const defs = [
            ['matte', matteMat, false],
            ['metal', metalMat, false],
            ['glass', _glassFacetMat, true]
        ];

        for (const [key, mat, isGlass] of defs) {
            const list = this.buckets[key];
            if (list.length === 0) continue;
            const merged = mergeGeometries(list, false);
            for (const g of list) g.dispose();
            list.length = 0;

            if (!merged) {
                throw new Error(`mergeGeometries failed for ${groupName}:${key}`);
            }
            _assertFiniteGeom(merged, `${groupName}:${key}`);
            const mesh = new THREE.Mesh(merged, mat);
            mesh.name = `${groupName}_${key}`;
            mesh.userData.materialSlot = isGlass ? 'emissive' : key;
            mesh.castShadow = !isGlass;
            mesh.receiveShadow = true;

            if (this.enableOutlines && !isGlass) {
                const edges = new THREE.EdgesGeometry(merged, 28);
                const lines = new THREE.LineSegments(edges, _outlineMat);
                lines.userData.isLeadOutline = true;
                mesh.add(lines);
            }

            group.add(mesh);
            meshCount++;
            triangleCount += merged.getAttribute('position').count / 3;
        }

        group.userData.sockets = { ...this.sockets };
        group.userData.lod = this.lod;
        group.userData.stats = {
            facetCount: this.facetCount,
            meshCount,
            triangleCount: Math.round(triangleCount),
            breakdown: { ...this.breakdown }
        };
        if (parent) parent.add(group);
        return group;
    }
}