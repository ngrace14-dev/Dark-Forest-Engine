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
    buildWedgeGeometry,
    buildPyramidGeometry,
    buildPlaneGeometry,
    buildTaperedBoxGeometry,
    buildTorusRingGeometry,
    generateHelixSegments,
    generateCatenaryChainLinks
} from './PrimitiveFactory.js';

import {
    applyDeterministicFacetNormals
} from './FacetFactory.js';

const _opaqueMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.88,
    metalness: 0.05
});

const _industrySheetMatCache = new Map();

function _resolveIndustrySheetKey(name = '') {
    const n = String(name || '').toLowerCase();
    if (/(stonemason|blacksmith|mason)/.test(n)) return 'VIADUCT_ASHLAR_ATLAS';
    if (/(sawmill|cooper|fishery|watermill|windmill)/.test(n)) return 'WATCHPOST_TIMBER_ATLAS';
    return 'VILLAGE_HOUSE_STRIP';
}

function _getIndustryOpaqueMaterial(name = '') {
    const sheetKey = _resolveIndustrySheetKey(name);
    if (_industrySheetMatCache.has(sheetKey)) return _industrySheetMatCache.get(sheetKey);
    const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 0.88,
        metalness: 0.05
    });
    const reg = globalThis?.AssetRegistry || null;
    if (reg?.loadBuildingTrimTexture && reg?.applyTriplanarTextureToMaterial) {
        reg.loadBuildingTrimTexture(THREE, sheetKey, (tex) => {
            if (tex) reg.applyTriplanarTextureToMaterial(THREE, mat, tex, { scale: 0.34, mix: 0.82 });
        });
    }
    _industrySheetMatCache.set(sheetKey, mat);
    return mat;
}

function _createIndustryEmissiveMaterial() {
    const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 0.18,
        metalness: 0.08,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.85,
        transparent: true,
        opacity: 0.86,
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

const _translucentMat = _createIndustryEmissiveMaterial();

function assertNoNaN(geom, label = 'BufferGeometry') {
    const pos = geom.getAttribute('position');
    const norm = geom.getAttribute('normal');
    for (let i = 0; i < pos.array.length; i++) {
        if (!Number.isFinite(pos.array[i])) {
            throw new Error(`NaN/Inf detected in position attribute of ${label} at index ${i}`);
        }
    }
    if (norm) {
        for (let i = 0; i < norm.array.length; i++) {
            if (!Number.isFinite(norm.array[i])) {
                throw new Error(`NaN/Inf detected in normal attribute of ${label} at index ${i}`);
            }
        }
    }
}

function stampVertexColor(geom, colorHex, rng, shadeJitter = 0.06) {
    const color = new THREE.Color(colorHex);
    if (shadeJitter > 0 && rng) {
        const delta = (rng() * 2 - 1) * shadeJitter;
        color.offsetHSL(0, 0, delta);
    }
    const count = geom.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        const idx = i * 3;
        colors[idx] = color.r;
        colors[idx + 1] = color.g;
        colors[idx + 2] = color.b;
    }
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}


export class GeometryCollector {
    constructor(seed = 1337, name = 'Collector') {
        this.name = name;
        this.seed = seed >>> 0;
        this.rng = mulberry32(this.seed);
        this.opaqueBuffers = [];
        this.translucentBuffers = [];
        this.primitiveCount = 0;
        this.kinematicChildren = [];
        this.sockets = {};
    }

    addPrimitive(rawGeom, matrix4, colorOrId, opts = {}) {
        const shadeJitter = opts.shadeJitter ?? 0.055;
        const translucent = Boolean(opts.translucent);
        const hex = resolveColorHex(colorOrId);

        let geom = opts.keepRaw ? rawGeom.clone() : rawGeom;
        geom = normalizePrimitiveGeometry(geom);
        if (matrix4) {
            geom.applyMatrix4(matrix4);
            geom.computeVertexNormals();
        }
        const rawNorm = opts.normalIntensity ?? 0.0;
        const clampedNorm = opts.allowCrystalRidge ? rawNorm : Math.min(0.03, rawNorm);
        if (clampedNorm > 0.001) {
            applyDeterministicFacetNormals(geom, clampedNorm, this.rng);
        }
        assertNoNaN(geom, `${this.name}:prim#${this.primitiveCount}`);
        stampVertexColor(geom, hex, this.rng, shadeJitter);

        if (translucent || opts.emissive) {
            this.translucentBuffers.push(geom);
        } else {
            this.opaqueBuffers.push(geom);
        }
        this.primitiveCount++;
        return geom;
    }

    box(center, size, colorId, rot = null, opts = {}) {
        this.addPrimitive(buildBoxGeometry(size), makeTransformMatrix(center, rot), colorId, opts);
        return this;
    }

    cyl(center, radius, height, radialSegments = 10, colorId = PALETTE.WOOD_DARK, rot = null, opts = {}) {
        this.addPrimitive(
            buildCylinderGeometry(radius, radius, height, radialSegments),
            makeTransformMatrix(center, rot),
            colorId,
            opts
        );
        return this;
    }

    cone(center, radiusTop, radiusBottom, height, radialSegments = 8, colorId = PALETTE.WOOD_DARK, rot = null, opts = {}) {
        this.addPrimitive(
            buildCylinderGeometry(radiusTop, radiusBottom, height, radialSegments),
            makeTransformMatrix(center, rot),
            colorId,
            opts
        );
        return this;
    }

    wedge(center, size, colorId, rot = null, opts = {}) {
        this.addPrimitive(buildWedgeGeometry(size), makeTransformMatrix(center, rot), colorId, opts);
        return this;
    }

    pyramid(center, size, colorId, rot = null, opts = {}) {
        this.addPrimitive(buildPyramidGeometry(size), makeTransformMatrix(center, rot), colorId, opts);
        return this;
    }

    plane(center, size, colorId, rot = null, opts = {}) {
        this.addPrimitive(buildPlaneGeometry(size), makeTransformMatrix(center, rot), colorId, opts);
        return this;
    }

    taperedBox(center, wBot, dBot, wTop, dTop, h, colorId, rot = null, opts = {}) {
        this.addPrimitive(
            buildTaperedBoxGeometry(wBot, dBot, wTop, dTop, h),
            makeTransformMatrix(center, rot),
            colorId,
            opts
        );
        return this;
    }

    torus(center, radius, tube, radialSegs = 4, tubularSegs = 8, colorId = PALETTE.IRON_METAL, rot = null, opts = {}) {
        this.addPrimitive(
            buildTorusRingGeometry(radius, tube, radialSegs, tubularSegs),
            makeTransformMatrix(center, rot),
            colorId,
            opts
        );
        return this;
    }

    helix(center, coilRadius, tubeRadius, height, turns = 3.5, segsPerTurn = 10, colorId = PALETTE.COPPER, rot = null, opts = {}) {
        const baseMat = makeTransformMatrix(center, rot);
        const segs = generateHelixSegments(coilRadius, tubeRadius, height, turns, segsPerTurn);
        for (const seg of segs) {
            const worldMat = baseMat.clone().multiply(seg.matrix);
            this.addPrimitive(buildCylinderGeometry(seg.radius, seg.radius, seg.length, 6), worldMat, colorId, opts);
        }
        return this;
    }

    chain(startVec, endVec, sag = 0.22, linkCount = 8, linkRadius = 0.045, linkTube = 0.015, colorId = PALETTE.IRON_METAL, opts = {}) {
        const links = generateCatenaryChainLinks(startVec, endVec, sag, linkCount, linkRadius, linkTube);
        for (const link of links) {
            this.addPrimitive(buildTorusRingGeometry(link.radius, link.tube, 4, 6), link.matrix, colorId, opts);
        }
        return this;
    }


    createKinematicGroup(name, pivotPos, kinematicMeta) {
        const sub = new GeometryCollector(this.seed + this.kinematicChildren.length * 97 + 13, name);
        this.kinematicChildren.push({
            name,
            pivotPos: pivotPos ? pivotPos.clone() : new THREE.Vector3(),
            kinematicMeta,
            collector: sub
        });
        return sub;
    }

    addSocket(socketName, localPos, localRotEuler = null) {
        this.sockets[socketName] = {
            position: localPos.clone(),
            rotation: localRotEuler ? localRotEuler.clone() : new THREE.Euler(0, 0, 0)
        };
        return this;
    }

    compileToGroup(groupName = this.name, parent = null) {
        const group = new THREE.Group();
        group.name = groupName;
        group.userData.sockets = { ...this.sockets };

        let meshCount = 0;
        let triangleCount = 0;
        let totalPrimitives = this.primitiveCount;

        if (this.opaqueBuffers.length > 0) {
            const mergedOpaque = mergeGeometries(this.opaqueBuffers, false);
            for (const g of this.opaqueBuffers) g.dispose();
            this.opaqueBuffers.length = 0;

            if (!mergedOpaque) {
                throw new Error(`mergeGeometries failed for opaque buffers in ${groupName}`);
            }
            assertNoNaN(mergedOpaque, `${groupName}:opaque`);
            const mesh = new THREE.Mesh(mergedOpaque, _getIndustryOpaqueMaterial(groupName || this.name));
            mesh.name = `${groupName}_StaticOpaque`;
            mesh.userData.materialSlot = 'opaque';
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            group.add(mesh);
            meshCount++;
            triangleCount += mergedOpaque.getAttribute('position').count / 3;
        }

        if (this.translucentBuffers.length > 0) {
            const mergedTrans = mergeGeometries(this.translucentBuffers, false);
            for (const g of this.translucentBuffers) g.dispose();
            this.translucentBuffers.length = 0;

            if (!mergedTrans) {
                throw new Error(`mergeGeometries failed for translucent buffers in ${groupName}`);
            }
            assertNoNaN(mergedTrans, `${groupName}:translucent`);
            const mesh = new THREE.Mesh(mergedTrans, _translucentMat);
            mesh.name = `${groupName}_StaticTranslucent`;
            mesh.userData.materialSlot = 'emissive';
            mesh.castShadow = false;
            mesh.receiveShadow = true;
            group.add(mesh);
            meshCount++;
            triangleCount += mergedTrans.getAttribute('position').count / 3;
        }

        for (const childSpec of this.kinematicChildren) {
            const childGroup = childSpec.collector.compileToGroup(childSpec.name, group);
            childGroup.position.copy(childSpec.pivotPos);
            childGroup.userData.kinematic = { ...childSpec.kinematicMeta };
            const childStats = childGroup.userData.stats;
            totalPrimitives += childStats.primitiveCount;
            meshCount += childStats.meshCount;
            triangleCount += childStats.triangleCount;
        }

        group.userData.stats = {
            primitiveCount: totalPrimitives,
            meshCount,
            triangleCount
        };

        if (parent) parent.add(group);
        return group;
    }
}
