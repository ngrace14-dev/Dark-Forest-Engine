import fs from 'node:fs';
import * as THREE from 'three';
import { VillageLayoutEngine } from '../src/procedural_assets/VillageLayoutEngine.js';
import {
    BUILDING_DEFINITIONS,
    BuildingRegistry,
    CHARACTER_ITEM_DEFINITIONS,
    CharacterItemRegistry,
    WORLD_ARCHITECTURE_DEFINITIONS
} from '../src/procedural_assets/BuildingRegistry.js';
import { FacetAssembler } from '../src/procedural_assets/CharacterAssembler.js';
import { BlueprintLoader } from '../src/procedural_assets/BlueprintLoader.js';
import { PrimitiveFactory } from '../src/procedural_assets/PrimitiveFactory.js';
import { generateBlueprintShowcaseScene, updateProceduralKinematics } from '../src/procedural_assets/AssetGenerator.js';

function validateBuildingGroup(group, def) {
    const stats = group.userData.stats;
    if (!stats) {
        throw new Error(`${def.id}: missing userData.stats`);
    }

    const sockets = group.userData.sockets;
    if (!sockets || Object.keys(sockets).length < 2) {
        throw new Error(`${def.id}: expected modular snap sockets in userData.sockets`);
    }

    let actualMeshCount = 0;
    let kinematicCount = 0;
    let actualTris = 0;

    group.traverse((obj) => {
        if (obj.userData?.kinematic) {
            kinematicCount++;
        }
        if (obj.isMesh) {
            actualMeshCount++;
            const geom = obj.geometry;
            const pos = geom.getAttribute('position');
            const norm = geom.getAttribute('normal');
            const color = geom.getAttribute('color');
            if (!pos || !norm || !color) {
                throw new Error(`${def.id}: mesh "${obj.name}" missing required { position, normal, color } attributes`);
            }
            if (pos.count !== norm.count || pos.count !== color.count) {
                throw new Error(`${def.id}: mesh "${obj.name}" attribute length mismatch`);
            }
            for (let i = 0; i < pos.array.length; i++) {
                if (!Number.isFinite(pos.array[i]) || !Number.isFinite(norm.array[i])) {
                    throw new Error(`${def.id}: NaN/Inf in "${obj.name}" at index ${i}`);
                }
            }
            actualTris += pos.count / 3;
        }
    });

    if (actualMeshCount !== stats.meshCount) {
        throw new Error(`${def.id}: stats.meshCount (${stats.meshCount}) != actual (${actualMeshCount})`);
    }

    return {
        index: def.index,
        id: def.id,
        name: def.name,
        primitives: stats.primitiveCount,
        meshes: stats.meshCount,
        triangles: Math.round(actualTris),
        sockets: Object.keys(sockets).length,
        kinematics: kinematicCount
    };
}

function verifyDeterminism(def) {
    const a = BuildingRegistry.buildBuilding(def.id, def.seed);
    const b = BuildingRegistry.buildBuilding(def.id, def.seed);
    const meshA = a.children.find((ch) => ch.isMesh);
    const meshB = b.children.find((ch) => ch.isMesh);
    const posA = meshA.geometry.getAttribute('position').array;
    const posB = meshB.geometry.getAttribute('position').array;
    if (posA.length !== posB.length) {
        throw new Error(`${def.id}: determinism failure (vertex count mismatch)`);
    }
    for (let i = 0; i < posA.length; i++) {
        if (posA[i] !== posB[i]) {
            throw new Error(`${def.id}: determinism failure at vertex float ${i}`);
        }
    }
}

function verifyStandaloneFactory() {
    const blk = PrimitiveFactory.InstantiateModularBlock('TestBlock', null, new THREE.Vector3(1.2, 0.4, 2.7));
    const box = PrimitiveFactory.CreateBox(new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(1, 1, 1), 'STONE_BASE');
    const cyl = PrimitiveFactory.CreateCylinder(new THREE.Vector3(1, 0.5, 0), 0.3, 1.0, 10, 'WOOD_DARK');
    const wedge = PrimitiveFactory.CreateWedge(new THREE.Vector3(2, 0.5, 0), new THREE.Vector3(1, 1, 1), 'THATCH');
    const pyr = PrimitiveFactory.CreatePyramid(new THREE.Vector3(3, 0.5, 0), new THREE.Vector3(1, 1, 1), 'ROOF_TILE');
    const tap = PrimitiveFactory.CreateTaperedBox(1, 1, 0.5, 0.5, 1, 'BRICK');
    const tor = PrimitiveFactory.CreateTorusRing(0.5, 0.05, 4, 8, 'IRON_METAL');
    const hel = PrimitiveFactory.CreateHelixCoil(0.3, 0.03, 0.8, 3, 8, 'COPPER');
    const chn = PrimitiveFactory.CreateCatenaryChain(new THREE.Vector3(0, 2, 0), new THREE.Vector3(1, 2, 0), 0.2, 6, 'IRON_METAL');
    blk.add(box, cyl, wedge, pyr, tap, tor, hel, chn);
    PrimitiveFactory.AttachSocket(blk, 'test_socket', new THREE.Vector3(0, 1, 0));
    if (blk.children.length !== 8 || !blk.userData.sockets.test_socket) {
        throw new Error('PrimitiveFactory standalone smoke test failed');
    }
}

function main() {
    verifyStandaloneFactory();

    const rows = [];
    for (const def of BUILDING_DEFINITIONS) {
        const group = BuildingRegistry.buildBuilding(def.id, def.seed);
        const summary = validateBuildingGroup(group, def);
        verifyDeterminism(def);
        rows.push(summary);
    }

    const sceneRoot = generateBlueprintShowcaseScene();
    updateProceduralKinematics(sceneRoot, 0.016, 1.25);

    const modGroup = sceneRoot.getObjectByName('ModularComponentsShowcase');
    if (!modGroup || modGroup.children.length !== 7) {
        throw new Error(`Expected 7 modular showcase items, got ${modGroup?.children?.length}`);
    }

    console.log('\n=== DARK FOREST ENGINE — PROCEDURAL FANTASY INDUSTRY VERIFICATION ===');
    console.table(rows);
    for (const r of rows) {
        if (r.primitives < 400) {
            throw new Error(`${r.id}: primitiveCount (${r.primitives}) below 400 target!`);
        }
        if (r.meshes > 6) {
            throw new Error(`${r.id}: meshCount (${r.meshes}) exceeds 6 draw-call cap!`);
        }
    }
    console.log(`ALL ${rows.length} BUILDINGS PASSED: >= 400 primitives, <= 6 merged meshes, 0 NaNs, deterministic!`);
    console.log(`Blueprint 4x3 Scene + ${modGroup.children.length} Modular Showcase Components verified headlessly.\n`);

    // Verify Character, Armor/Weapon, and Commodity Facet Assemblies
    const charRows = [];
    for (const def of CHARACTER_ITEM_DEFINITIONS) {
        const asset = CharacterItemRegistry.buildAsset(def.id, def.seed);
        let meshCount = 0;
        let tris = 0;
        asset.traverse((obj) => {
            if (obj.isMesh) {
                meshCount++;
                const pos = obj.geometry.getAttribute('position');
                const norm = obj.geometry.getAttribute('normal');
                const color = obj.geometry.getAttribute('color');
                if (!pos || !norm || !color) {
                    throw new Error(`${def.id}: missing {position, normal, color} on ${obj.name}`);
                }
                for (let i = 0; i < pos.array.length; i++) {
                    if (!Number.isFinite(pos.array[i]) || !Number.isFinite(norm.array[i])) {
                        throw new Error(`${def.id}: NaN/Inf in ${obj.name}`);
                    }
                }
                tris += pos.count / 3;
            }
        });
        const st = asset.userData.stats;
        if (!st || meshCount !== st.meshCount) {
            throw new Error(`${def.id}: meshCount mismatch (${meshCount} vs ${st?.meshCount})`);
        }
        charRows.push({
            id: def.id,
            category: def.category,
            facets: st.facetCount,
            bones: st.boneCount ?? 1,
            meshes: st.meshCount,
            triangles: Math.round(tris),
            sockets: Object.keys(asset.userData.sockets ?? {}).length
        });
    }

    // Verify Paladin Knight 9-section breakdown & bone articulation
    const knight = CharacterItemRegistry.buildAsset('paladin_knight');
    const secCount = Object.keys(knight.userData.sectionBreakdown ?? {}).length;
    if (secCount < 9) {
        throw new Error(`Expected >= 9 anatomical/equip sections on Paladin Knight, got ${secCount}`);
    }
    knight.userData.bones.head.rotation.y += 0.3;
    knight.userData.bones.upperArm_R.rotation.x -= 0.5;

    // Verify Gemini-style JSON Blueprint ingestion via FacetAssembler.buildFromBlueprint
    const blueprintSample = [
        { section: 'Section A: Crest', name: 'Crown', type: 'triangle', pos: [0, 0.5, 0], scale: [0.4, 0.6, 0.4], color: '#eab308', metalness: 0.85 },
        { section: 'Section B: Core', name: 'Gem', type: 'diamond', pos: [0, 0, 0], scale: [0.3, 0.4, 0.2], color: '#2563eb', stainedGlass: true },
        { section: 'Section B: Core', name: 'Base', type: 'chevron', pos: [0, -0.4, 0], scale: [0.5, 0.4, 0.4], color: '#94a3b8', metalness: 0.78 }
    ];
    const bpGroup = FacetAssembler.buildFromBlueprint(blueprintSample, { name: 'BlueprintTest', articulated: true });
    if (bpGroup.userData.stats.facetCount !== 3 || bpGroup.userData.stats.boneCount !== 2) {
        throw new Error('FacetAssembler.buildFromBlueprint verification failed');
    }

    console.log('=== PROCEDURAL CHARACTER, EQUIPMENT & COMMODITY FACET VERIFICATION ===');
    console.table(charRows);
    console.log(`Paladin Knight verified: ${secCount} breakdown sections, ${knight.userData.stats.boneCount} articulated bones, ${knight.userData.stats.facetCount} facets in ${knight.userData.stats.meshCount} merged meshes.`);
    console.log('FacetAssembler JSON Blueprint ingestion verified headlessly.');

    // Verify Centralized BlueprintManifest & Inheritance Loader
    const loader = new BlueprintLoader();
    const manifestIds = loader.listAssetIds();
    const factionVariants = ['npc_knight_silverlance', 'npc_soldier_vaelgard', 'npc_mage_astral', 'npc_bandit_ironfang'];
    const bpRows = [];
    for (const id of manifestIds) {
        const bp = loader.resolve(id);
        const obj = loader.instantiate(id);
        for (const reqSocket of bp.sockets || []) {
            if (!obj.userData?.sockets?.[reqSocket]) {
                throw new Error(`Blueprint "${id}" missing required socket "${reqSocket}"`);
            }
        }
        if (factionVariants.includes(id)) {
            bpRows.push({
                id,
                extends: bp.extends,
                facets: obj.userData.stats.facetCount,
                meshes: obj.userData.stats.meshCount,
                traits: bp.traits.join(', ')
            });
        }
    }
    console.log('\n=== CENTRALIZED BLUEPRINT MANIFEST & FACTION INHERITANCE ===');
    console.table(bpRows);
    console.log(`BlueprintLoader verified ${manifestIds.length} total manifest blueprints (${factionVariants.length} inherited faction variants) against styleGuide.`);

    // Verify Sacred Architecture & Fortifications (Assets 1-10) across 3 LOD Tiers (HERO / TACTICAL / LOW)
    const archRows = [];
    for (const def of WORLD_ARCHITECTURE_DEFINITIONS) {
        const hero = loader.instantiate(def.id, { lod: 'HERO' });
        const tactical = loader.instantiate(def.id, { lod: 'TACTICAL' });
        const low = loader.instantiate(def.id, { lod: 'LOW' });

        const hSt = hero.userData.stats;
        const tSt = tactical.userData.stats;
        const lSt = low.userData.stats;

        if (!(hSt.facetCount >= tSt.facetCount && tSt.facetCount >= lSt.facetCount)) {
            throw new Error(`${def.id}: non-monotonic LOD facet counts (${hSt.facetCount} / ${tSt.facetCount} / ${lSt.facetCount})`);
        }
        if (!(hSt.triangleCount > tSt.triangleCount && tSt.triangleCount > lSt.triangleCount)) {
            throw new Error(`${def.id}: expected strict triangle reduction across LOD tiers (${hSt.triangleCount} / ${tSt.triangleCount} / ${lSt.triangleCount})`);
        }
        if (hSt.meshCount > 4) {
            throw new Error(`${def.id}: meshCount (${hSt.meshCount}) exceeds 4`);
        }
        // Verify 2-slot matte/emissive material architecture and y = -0.8 plinth depth on town buildings (#11-#15)
        if (def.index >= 11 && def.index <= 15) {
            const directMeshes = hero.children.filter((ch) => ch.isMesh);
            if (directMeshes.length > 2) {
                throw new Error(`${def.id}: expected <= 2 static material slots, got ${directMeshes.length}`);
            }
            const box = new THREE.Box3().setFromObject(hero);
            if (box.min.y > -0.78) {
                throw new Error(`${def.id}: expected stone plinth min.y <= -0.78, got ${box.min.y.toFixed(2)}`);
            }
        }
        archRows.push({
            index: def.index,
            id: def.id,
            category: def.category,
            heroFacets: hSt.facetCount,
            tactFacets: tSt.facetCount,
            lowFacets: lSt.facetCount,
            heroTris: hSt.triangleCount,
            tactTris: tSt.triangleCount,
            lowTris: lSt.triangleCount,
            meshes: hSt.meshCount
        });
    }
    console.log('\n=== GRIMDARK ARPG 75-ASSET BLUEPRINT LIBRARY (ASSETS 1-75, 3-TIER LOD) ===');
    console.table(archRows);
    const lodSample = loader.instantiateLODGroup('barbican_gatehouse');
    if (!lodSample.isLOD || lodSample.levels.length !== 3) {
        throw new Error('BlueprintLoader.instantiateLODGroup failed 3-level THREE.LOD verification');
    }
    console.log(`ALL ${archRows.length} WORLD BLUEPRINTS PASSED 3-TIER LOD & DRAW-CALL CHECKS (THREE.LOD verified)! Total Manifest Blueprints: ${manifestIds.length}.`);

    // Verify Batch 3: VillageLayoutEngine (GRID Capital/Terminus + ORGANIC Ribbon Settlements)
    const layoutJson = JSON.parse(fs.readFileSync(new URL('../assets/blueprints/settlement_layouts.json', import.meta.url), 'utf8'));
    const settlementRows = [];
    for (const [sid, cfg] of Object.entries(layoutJson.settlements)) {
        const layout = VillageLayoutEngine.generate(cfg);
        const obbCheck = VillageLayoutEngine.verifyLayoutOBBs(layout);
        if (!obbCheck.ok) {
            throw new Error(`${sid}: OBB overlap failure: ${obbCheck.error}`);
        }
        if (layout.parcels.length < 30 || layout.buildings.length < 80) {
            throw new Error(`${sid}: expected large believable settlement (>=30 parcels, >=80 buildings), got ${layout.parcels.length} / ${layout.buildings.length}`);
        }
        // Verify radial corruption scalar bounds [0, 1]
        for (const p of layout.parcels) {
            if (p.corruptionScalar < 0 || p.corruptionScalar > 1) {
                throw new Error(`${sid}: invalid corruptionScalar ${p.corruptionScalar}`);
            }
        }
        settlementRows.push({
            id: sid,
            mode: layout.mode,
            radiusM: layout.perimeterRadius,
            roads: layout.roads.length,
            parcels: layout.parcels.length,
            buildings: layout.buildings.length,
            props: layout.props.length,
            taintOverlays: layout.corruptionOverlays.length
        });
    }

    // End-to-end 3D InstancedMesh instantiation test of Thornvale (ORGANIC) and Capital (GRID 1,093 buildings!)
    const thornLayout = VillageLayoutEngine.generate(layoutJson.settlements.thornvale);
    const thornScene = VillageLayoutEngine.instantiateScene(thornLayout, loader, { lod: 'TACTICAL' });
    const capitalLayout = VillageLayoutEngine.generate(layoutJson.settlements.capital_aethelgard);
    const capitalScene = VillageLayoutEngine.instantiateScene(capitalLayout, loader, { lod: 'LOW' });
    const capStats = capitalScene.userData?.layoutStats;
    if (!thornScene.userData?.layoutStats || !capStats || capStats.drawCallCount > 60) {
        throw new Error(`InstancedMesh draw-call check failed on Capital: ${JSON.stringify(capStats)}`);
    }
    for (const ch of capitalScene.children) {
        if (ch.isInstancedMesh) {
            if (!ch.boundingSphere || !Number.isFinite(ch.boundingSphere.radius) || ch.boundingSphere.radius <= 0) {
                throw new Error(`InstancedMesh ${ch.name} missing valid computeBoundingSphere()`);
            }
        }
    }

    console.log('\n=== BELIEVABLE VILLAGE LAYOUT ENGINE (GRID & ORGANIC RIBBON VERIFICATION) ===');
    console.table(settlementRows);
    console.log(`Capital InstancedMesh Bake: ${capStats.buildings} buildings + ${capStats.corruptionOverlays} taint overlays -> ${capStats.instancedPools} InstancedMesh pools (${capStats.drawCallCount} total draw calls)!`);
    console.log(`Thornvale InstancedMesh Bake: ${thornScene.userData.layoutStats.buildings} buildings -> ${thornScene.userData.layoutStats.drawCallCount} total draw calls!`);
    console.log(`ALL ${settlementRows.length} SETTLEMENT LAYOUTS PASSED 2D OBB COLLISION, RIBBON PARCEL, AND INSTANCED 3D SCENE CHECKS!\n`);
}

main();
