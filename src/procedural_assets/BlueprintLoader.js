import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';
import { BuildingRegistry, CharacterItemRegistry, WorldArchitectureRegistry } from './BuildingRegistry.js';
import { FacetAssembler } from './CharacterAssembler.js';

const DEFAULT_MANIFEST_REL = '../../assets/blueprints/blueprint_manifest.json';

/**
 * Loads blueprint_manifest.json in pure Node.js (headless) or browser environments.
 */
export function loadBlueprintManifestSync(customPath = null) {
    const fileUrl = customPath
        ? new URL(customPath, import.meta.url)
        : new URL(DEFAULT_MANIFEST_REL, import.meta.url);
    const raw = fs.readFileSync(fileUrl, 'utf8');
    return JSON.parse(raw);
}

/**
 * Validates every asset entry against the centralized styleGuide, materialTokens, and traits.
 */
export function validateBlueprintManifest(manifest) {
    if (!manifest || manifest.$schema !== 'dark-forest-blueprint-manifest-v1') {
        throw new Error(`Invalid blueprint manifest schema: ${manifest?.$schema}`);
    }
    const tokens = manifest.materialTokens || {};
    const traits = manifest.traits || {};
    const assets = manifest.assets || {};
    const errors = [];

    for (const [id, entry] of Object.entries(assets)) {
        if (!entry.category) errors.push(`${id}: missing category`);
        if (typeof entry.seed !== 'number') errors.push(`${id}: missing numeric seed`);
        if (entry.extends && !assets[entry.extends]) {
            errors.push(`${id}: extends unknown blueprint "${entry.extends}"`);
        }
        for (const matToken of entry.materials || []) {
            if (!tokens[matToken]) {
                errors.push(`${id}: unknown materialToken "${matToken}"`);
            }
        }
        for (const tr of entry.traits || []) {
            if (!traits[tr]) {
                errors.push(`${id}: unknown trait "${tr}"`);
            }
        }
        if (entry.materialOverrides) {
            for (const [slot, matToken] of Object.entries(entry.materialOverrides)) {
                if (typeof matToken === 'string' && !matToken.startsWith('#') && !tokens[matToken]) {
                    errors.push(`${id}: unknown override token "${matToken}" for "${slot}"`);
                }
            }
        }
    }

    if (errors.length > 0) {
        throw new Error(`Blueprint manifest validation failed:\n  - ${errors.join('\n  - ')}`);
    }
    return {
        valid: true,
        assetCount: Object.keys(assets).length,
        tokenCount: Object.keys(tokens).length,
        traitCount: Object.keys(traits).length
    };
}

/**
 * Resolves inheritance (`extends`) + trait sets + materialOverrides for an asset ID.
 */
export function resolveAssetBlueprint(manifest, assetId) {
    const assets = manifest.assets || {};
    const raw = assets[assetId];
    if (!raw) throw new Error(`Unknown blueprint id: "${assetId}"`);

    if (!raw.extends) {
        return { id: assetId, ...raw };
    }
    const parent = resolveAssetBlueprint(manifest, raw.extends);
    return {
        ...parent,
        ...raw,
        id: assetId,
        baseArchetype: parent.baseArchetype || parent.id,
        traits: Array.from(new Set([...(parent.traits || []), ...(raw.traits || [])])),
        materials: raw.materials || parent.materials,
        sockets: raw.sockets || parent.sockets,
        materialOverrides: {
            ...(parent.materialOverrides || {}),
            ...(raw.materialOverrides || {})
        }
    };
}

/**
 * BlueprintLoader:
 * Single entry point for instantiating any Industry Building, Character, Faction Unit Variant,
 * Equipment Item, Canonical Commodity, or raw JSON Facet Blueprint under unified Style Guide rules.
 */
export class BlueprintLoader {
    constructor(manifest = null) {
        this.manifest = manifest || globalThis.__EMBEDDED_BLUEPRINT_MANIFEST || loadBlueprintManifestSync();
        validateBlueprintManifest(this.manifest);
    }

    listAssetIds(category = null) {
        return Object.entries(this.manifest.assets)
            .filter(([, def]) => !category || def.category === category)
            .map(([id]) => id);
    }

    resolve(assetId) {
        return resolveAssetBlueprint(this.manifest, assetId);
    }

    instantiate(assetId, runtimeOverrides = {}) {
        const bp = this.resolve(assetId);
        const seed = runtimeOverrides.seed ?? bp.seed;
        const opts = {
            lod: runtimeOverrides.lod ?? bp.lod ?? 'HERO',
            equipWeapons: runtimeOverrides.equipWeapons ?? bp.equipWeapons ?? true,
            carryCue: runtimeOverrides.carryCue ?? bp.carryCue ?? null,
            materialOverrides: {
                ...(bp.materialOverrides || {}),
                ...(runtimeOverrides.materialOverrides || {})
            }
        };

        const worldArchCats = new Set([
            'sacred_architecture',
            'fortification',
            'town_building',
            'catacomb_kit',
            'dungeon_kit',
            'sewer_kit',
            'foliage',
            'geology',
            'terrain',
            'reliquary',
            'necrotic',
            'eldritch',
            'prop',
            'lighting'
        ]);
        let group;
        if (bp.category === 'industry_building') {
            group = BuildingRegistry.buildBuilding(bp.baseArchetype || bp.id, seed);
        } else if (worldArchCats.has(bp.category)) {
            group = WorldArchitectureRegistry.buildArchitecture(bp.baseArchetype || bp.id, seed, opts);
        } else if (Array.isArray(bp.parts)) {
            group = FacetAssembler.buildFromBlueprint(bp.parts, {
                name: bp.displayName || assetId,
                seed,
                articulated: bp.articulated ?? true
            });
        } else {
            const targetId = bp.baseArchetype || bp.id;
            group = CharacterItemRegistry.buildAsset(targetId, seed, opts);
        }

        group.userData.blueprintId = assetId;
        group.userData.blueprintTraits = [...(bp.traits || [])];
        group.userData.blueprintSchema = this.manifest.$schema;
        return group;
    }

    /**
     * Instantiates a 3-tier THREE.LOD container (LOD0 Close 0-8m, LOD1 Near 8-25m, LOD2 Far 25m+)
     * adhering to the Grimdark ARPG Distance Scaling spec.
     */
    instantiateLODGroup(assetId, runtimeOverrides = {}) {
        const bp = this.resolve(assetId);
        const lod = new THREE.LOD();
        lod.name = `LOD_${assetId}`;
        const distances = runtimeOverrides.distances ?? bp.lodDistances ?? [0, 8, 25];

        const hero = this.instantiate(assetId, { ...runtimeOverrides, lod: 'HERO' });
        const tactical = this.instantiate(assetId, { ...runtimeOverrides, lod: 'TACTICAL' });
        const low = this.instantiate(assetId, { ...runtimeOverrides, lod: 'LOW' });

        lod.addLevel(hero, distances[0] ?? 0);
        lod.addLevel(tactical, distances[1] ?? 8);
        lod.addLevel(low, distances[2] ?? 25);

        lod.userData.blueprintId = assetId;
        lod.userData.cullDistanceMeters = bp.cullDistanceMeters ?? 100;
        lod.userData.sockets = hero.userData.sockets ? { ...hero.userData.sockets } : {};
        return lod;
    }
}
