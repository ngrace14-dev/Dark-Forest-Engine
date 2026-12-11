import * as THREE from 'three';
import { FacetCollector } from './FacetFactory.js';

/**
 * ArticulatedCharacterBuilder:
 * Manages anatomical bone/section pivots (Pelvis -> Torso -> Head, Pauldrons, Arms, Legs, Cape),
 * compiling each bone's facets into 1-3 merged vertex-colored meshes while preserving full
 * skeletal articulation, modular equip sockets, and live Shape-by-Shape breakdown metadata.
 */
export class ArticulatedCharacterBuilder {
    constructor(name = 'Character', seed = 4001) {
        this.name = name;
        this.seed = seed >>> 0;
        this.nodes = new Map();
        this.sockets = {};
    }

    addBoneSection(sectionId, label, pivotPos = [0, 0, 0], parentId = null, pivotRotDeg = [0, 0, 0], archetype = 'KNIGHT') {
        if (archetype !== 'KNIGHT' && (sectionId === 'pauldron_L' || sectionId === 'pauldron_R')) {
            return null;
        }
        const idx = this.nodes.size;
        const collector = new FacetCollector(this.seed + idx * 131, sectionId, { architectureMode: false });
        this.nodes.set(sectionId, {
            id: sectionId,
            label,
            pivotPos: new THREE.Vector3(...pivotPos),
            pivotRotDeg: [...pivotRotDeg],
            parentId,
            collector
        });
        return collector;
    }

    getCollector(sectionId) {
        const node = this.nodes.get(sectionId);
        if (!node) throw new Error(`Unknown bone section: ${sectionId}`);
        return node.collector;
    }

    addFacet(sectionId, type, props = {}, localOrigin = null, localRotDeg = null) {
        const node = this.nodes.get(sectionId);
        if (!node) return this;
        return node.collector.addFacet(type, props, localOrigin, localRotDeg);
    }

    addSocket(socketName, boneId, localPos = [0, 0, 0], localRotDeg = [0, 0, 0]) {
        this.sockets[socketName] = {
            boneId,
            position: new THREE.Vector3(...localPos),
            rotation: new THREE.Euler(
                THREE.MathUtils.degToRad(localRotDeg[0]),
                THREE.MathUtils.degToRad(localRotDeg[1]),
                THREE.MathUtils.degToRad(localRotDeg[2]),
                'XYZ'
            )
        };
        return this;
    }

    compileRig() {
        const root = new THREE.Group();
        root.name = this.name;
        const groupMap = new Map();
        const sectionBreakdown = {};
        const globalCounts = {};

        let totalFacets = 0;
        let totalMeshes = 0;
        let totalTris = 0;

        for (const [id, spec] of this.nodes.entries()) {
            const boneGroup = spec.collector.compileToGroup(id);
            boneGroup.position.copy(spec.pivotPos);
            boneGroup.rotation.set(
                THREE.MathUtils.degToRad(spec.pivotRotDeg[0]),
                THREE.MathUtils.degToRad(spec.pivotRotDeg[1]),
                THREE.MathUtils.degToRad(spec.pivotRotDeg[2]),
                'XYZ'
            );
            boneGroup.userData.sectionLabel = spec.label;
            boneGroup.userData.isBone = true;
            groupMap.set(id, boneGroup);

            const st = boneGroup.userData.stats;
            totalFacets += st.facetCount;
            totalMeshes += st.meshCount;
            totalTris += st.triangleCount;
            sectionBreakdown[spec.label] = {
                boneId: id,
                facets: st.facetCount,
                shapes: st.breakdown
            };
            for (const [shape, qty] of Object.entries(st.breakdown)) {
                globalCounts[shape] = (globalCounts[shape] ?? 0) + qty;
            }
        }

        for (const [id, spec] of this.nodes.entries()) {
            const grp = groupMap.get(id);
            if (spec.parentId && groupMap.has(spec.parentId)) {
                groupMap.get(spec.parentId).add(grp);
            } else {
                root.add(grp);
            }
        }

        root.userData.sockets = {};
        root.userData.bones = {};
        for (const [id, grp] of groupMap.entries()) {
            root.userData.bones[id] = grp;
        }
        for (const [sName, sMeta] of Object.entries(this.sockets)) {
            const targetBone = groupMap.get(sMeta.boneId) || root;
            if (!targetBone.userData.sockets) targetBone.userData.sockets = {};
            targetBone.userData.sockets[sName] = {
                position: sMeta.position.clone(),
                rotation: sMeta.rotation.clone()
            };
            root.userData.sockets[sName] = {
                boneId: sMeta.boneId,
                position: sMeta.position.clone(),
                rotation: sMeta.rotation.clone()
            };
        }

        root.userData.stats = {
            facetCount: totalFacets,
            meshCount: totalMeshes,
            triangleCount: totalTris,
            boneCount: this.nodes.size
        };
        root.userData.sectionBreakdown = sectionBreakdown;
        root.userData.globalShapeCounts = globalCounts;
        return root;
    }
}


/**
 * FacetAssembler:
 * Parses Gemini-style JSON blueprint part arrays:
 *   [{ section, name, type, pos, rot, scale, color, roughness, metalness, stainedGlass }]
 * into either an articulated multi-section THREE.Group or a single merged static item.
 */
export const FacetAssembler = {
    ALIAS_MAP: {
        diamond: 'octahedron',
        rhombus: 'octahedron',
        rectangle: 'box',
        cube: 'box'
    },

    buildFromBlueprint(parts, options = {}) {
        const name = options.name ?? 'BlueprintAsset';
        const seed = options.seed ?? 5050;
        const articulated = options.articulated ?? true;

        if (!articulated) {
            const collector = new FacetCollector(seed, name);
            for (const p of parts) {
                const rawType = (p.type || 'box').toLowerCase();
                const type = this.ALIAS_MAP[rawType] || rawType;
                collector.addFacet(type, p);
            }
            return collector.compileToGroup(name);
        }

        const builder = new ArticulatedCharacterBuilder(name, seed);
        const seenSections = new Set();
        for (const p of parts) {
            const sec = p.section || 'Section A: Primary Structure';
            if (!seenSections.has(sec)) {
                seenSections.add(sec);
                builder.addBoneSection(sec, sec, [0, 0, 0], null);
            }
            const rawType = (p.type || 'box').toLowerCase();
            const type = this.ALIAS_MAP[rawType] || rawType;
            builder.addFacet(sec, type, p);
        }
        return builder.compileRig();
    },

    /**
     * Attaches an equipment item (e.g. Heater Shield or Sword) onto a character rig's named socket.
     */
    equipToSocket(characterRoot, socketName, itemGroup) {
        const sock = characterRoot.userData?.sockets?.[socketName];
        if (!sock) {
            throw new Error(`Socket "${socketName}" not found on ${characterRoot.name}`);
        }
        const bone = characterRoot.userData?.bones?.[sock.boneId] || characterRoot;
        itemGroup.position.copy(sock.position);
        itemGroup.rotation.copy(sock.rotation);
        bone.add(itemGroup);
        return itemGroup;
    }
};