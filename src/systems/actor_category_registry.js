// ============================================================================
// Dark Forest Engine - Actor Category Sorting, Humanoid Barrier Permission & Model Frames
// File: src/systems/actor_category_registry.js
// Pure JS (Zero-DOM / Zero-Three.js) — Headless & Beta Monolith Compatible
// ============================================================================

export const BARRIER_WALL_EXTENSION_M = 18;

export const SETTLEMENT_WALL_RADII = Object.freeze({
    aethel: 195,
    terminus: 150,
    thorn: 115,
    shadowfen: 120,
    mire: 125
});

export const LAYOUT_SLUG_MAP = Object.freeze({
    aethel: 'capital_aethelgard',
    terminus: 'terminus_gate',
    thorn: 'thornvale',
    shadowfen: 'iron_retort',
    mire: 'mires_edge'
});

export const ACTOR_BODY_FRAMES = Object.freeze({
    STANDARD: 'standard',
    FEMALE: 'female'
});

export const ACTOR_CATEGORY_ORDER = Object.freeze([
    'MAIN_KEY_ACTOR',
    'VILLAGER',
    'MERCHANT_QUEST_CAREER',
    'TAME_PASSIVE_ANIMAL',
    'HOSTILE_PREDATOR',
    'HOSTILE_BANDIT',
    'MONSTER'
]);

export const ACTOR_CATEGORIES = Object.freeze({
    MAIN_KEY_ACTOR: Object.freeze({
        id: 'MAIN_KEY_ACTOR',
        sortOrder: 1,
        label: '1. Main Key Actors',
        shortLabel: 'Main Key Actors',
        description: 'Named story champions, tavern keeps, house specialists, and pivotal faction leaders.',
        isHumanoid: true,
        barrierAllowed: true,
        defaultModelKind: 'STUDIO_RIG',
        defaultModelLabel: 'Studio Character Rig (Heroic Preset)',
        categoryFrameSlotId: 'actor_cat_main_key',
        chassis: 'HUMANOID'
    }),
    VILLAGER: Object.freeze({
        id: 'VILLAGER',
        sortOrder: 2,
        label: '2. Vanilla Villagers',
        shortLabel: 'Villagers',
        description: 'Vanilla settlement civilians, farmers, porters, artisans, and town watch.',
        isHumanoid: true,
        barrierAllowed: true,
        defaultModelKind: 'STUDIO_RIG',
        defaultModelLabel: 'Studio Character Rig (Villager Preset)',
        categoryFrameSlotId: 'actor_cat_villager',
        chassis: 'HUMANOID'
    }),
    MERCHANT_QUEST_CAREER: Object.freeze({
        id: 'MERCHANT_QUEST_CAREER',
        sortOrder: 3,
        label: '3. Merchants / Quest Givers / Career Path NPCs',
        shortLabel: 'Merchants / Quest / Career',
        description: 'Quartermasters, whisper-brokers, quest givers, and career-path discipline masters.',
        isHumanoid: true,
        barrierAllowed: true,
        defaultModelKind: 'STUDIO_RIG',
        defaultModelLabel: 'Studio Character Rig (Guild & Trade Preset)',
        categoryFrameSlotId: 'actor_cat_merchant_quest_career',
        chassis: 'HUMANOID'
    }),
    TAME_PASSIVE_ANIMAL: Object.freeze({
        id: 'TAME_PASSIVE_ANIMAL',
        sortOrder: 4,
        label: '4. Tame / Passive Animals',
        shortLabel: 'Tame / Passive Animals',
        description: 'Forest stags, pack hounds, and passive beasts. Non-humanoid — barred by settlement walls.',
        isHumanoid: false,
        barrierAllowed: false,
        defaultModelKind: 'QUADRUPED_RIG',
        defaultModelLabel: 'Studio Quadruped Rig (Passive Beast)',
        categoryFrameSlotId: 'actor_cat_tame_animal',
        chassis: 'QUADRUPED'
    }),
    HOSTILE_PREDATOR: Object.freeze({
        id: 'HOSTILE_PREDATOR',
        sortOrder: 5,
        label: '5. Hostile Predators',
        shortLabel: 'Hostile Predators',
        description: 'Dire wolves, ash stalkers, and aggressive wild predators. Blocked by settlement barrier.',
        isHumanoid: false,
        barrierAllowed: false,
        defaultModelKind: 'QUADRUPED_RIG',
        defaultModelLabel: 'Studio Quadruped Rig (Apex Predator)',
        categoryFrameSlotId: 'actor_cat_hostile_predator',
        chassis: 'QUADRUPED'
    }),
    HOSTILE_BANDIT: Object.freeze({
        id: 'HOSTILE_BANDIT',
        sortOrder: 6,
        label: '6. Hostile Bandits',
        shortLabel: 'Hostile Bandits',
        description: 'Ironfang brigands, highway cutthroats, and human raiders. Humanoid — can cross barriers.',
        isHumanoid: true,
        barrierAllowed: true,
        defaultModelKind: 'STUDIO_RIG',
        defaultModelLabel: 'Studio Character Rig (Bandit Preset)',
        categoryFrameSlotId: 'actor_cat_hostile_bandit',
        chassis: 'HUMANOID'
    }),
    MONSTER: Object.freeze({
        id: 'MONSTER',
        sortOrder: 7,
        label: '7. Monsters & Supernatural Threats',
        shortLabel: 'Monsters',
        description: 'Feral Wendigos, Bound Huntsmen, and Churn horrors. Non-humanoid — barred by settlement barrier.',
        isHumanoid: false,
        barrierAllowed: false,
        defaultModelKind: 'MONSTER_RIG',
        defaultModelLabel: 'Huntsman Swarm / Wendigo Rig',
        categoryFrameSlotId: 'actor_cat_monster',
        chassis: 'HUMANOID'
    })
});
export const ACTOR_MODEL_PRESETS = Object.freeze({
    key_champion: Object.freeze({
        id: 'key_champion', categoryId: 'MAIN_KEY_ACTOR', label: 'Key Champion / Warden',
        frameSlotId: 'actor_preset_key_champion', modelKind: 'STUDIO_RIG', isHumanoid: true,
        studioConfig: { paletteId: 'cobalt', gearHead: 'topknot', gearChest: 'plate', gearPack: 'none', gearLegs: 'plated', weaponType: 'sword_2h', offHandType: 'none' }
    }),
    key_tavern_keep: Object.freeze({
        id: 'key_tavern_keep', categoryId: 'MAIN_KEY_ACTOR', label: 'Key Tavern Keep',
        frameSlotId: 'actor_preset_key_tavern', modelKind: 'STUDIO_RIG', isHumanoid: true,
        studioConfig: { paletteId: 'vermilion', gearHead: 'topknot', gearChest: 'dustcoat', gearPack: 'none', gearLegs: 'hakama', weaponType: 'unarmed', offHandType: 'none' }
    }),
    key_specialist: Object.freeze({
        id: 'key_specialist', categoryId: 'MAIN_KEY_ACTOR', label: 'Key Specialist / Envoy',
        frameSlotId: 'actor_preset_key_specialist', modelKind: 'STUDIO_RIG', isHumanoid: true,
        studioConfig: { paletteId: 'teal', gearHead: 'hood', gearChest: 'dustcoat', gearPack: 'thief', gearLegs: 'cargo', weaponType: 'dagger_1h', offHandType: 'none' }
    }),
    villager_citizen: Object.freeze({
        id: 'villager_citizen', categoryId: 'VILLAGER', label: 'Vanilla Villager (Citizen)',
        frameSlotId: 'actor_preset_villager_citizen', modelKind: 'STUDIO_RIG', isHumanoid: true,
        studioConfig: { paletteId: 'studio', gearHead: 'none', gearChest: 'gi', gearPack: 'none', gearLegs: 'cargo', weaponType: 'unarmed', offHandType: 'none' }
    }),
    villager_farmer: Object.freeze({
        id: 'villager_farmer', categoryId: 'VILLAGER', label: 'Vanilla Villager (Farmer / Porter)',
        frameSlotId: 'actor_preset_villager_farmer', modelKind: 'STUDIO_RIG', isHumanoid: true,
        studioConfig: { paletteId: 'teal', gearHead: 'strawhat', gearChest: 'gi', gearPack: 'trader', gearLegs: 'cargo', weaponType: 'unarmed', offHandType: 'none' }
    }),
    villager_guard: Object.freeze({
        id: 'villager_guard', categoryId: 'VILLAGER', label: 'Town Watch / Gate Guard',
        frameSlotId: 'actor_preset_villager_guard', modelKind: 'STUDIO_RIG', isHumanoid: true,
        studioConfig: { paletteId: 'obsidian', gearHead: 'kabuto', gearChest: 'plate', gearPack: 'none', gearLegs: 'plated', weaponType: 'spear', offHandType: 'none' }
    }),
    merchant_trader: Object.freeze({
        id: 'merchant_trader', categoryId: 'MERCHANT_QUEST_CAREER', label: 'Merchant / Quartermaster',
        frameSlotId: 'actor_preset_merchant', modelKind: 'STUDIO_RIG', isHumanoid: true,
        studioConfig: { paletteId: 'vermilion', gearHead: 'strawhat', gearChest: 'dustcoat', gearPack: 'trader', gearLegs: 'cargo', weaponType: 'unarmed', offHandType: 'none' }
    }),
    quest_giver: Object.freeze({
        id: 'quest_giver', categoryId: 'MERCHANT_QUEST_CAREER', label: 'Quest Giver / Guild Liaison',
        frameSlotId: 'actor_preset_quest_giver', modelKind: 'STUDIO_RIG', isHumanoid: true,
        studioConfig: { paletteId: 'cobalt', gearHead: 'topknot', gearChest: 'dustcoat', gearPack: 'none', gearLegs: 'hakama', weaponType: 'unarmed', offHandType: 'none' }
    }),
    career_path_mentor: Object.freeze({
        id: 'career_path_mentor', categoryId: 'MERCHANT_QUEST_CAREER', label: 'Career Path Master / Instructor',
        frameSlotId: 'actor_preset_career_path', modelKind: 'STUDIO_RIG', isHumanoid: true,
        studioConfig: { paletteId: 'obsidian', gearHead: 'hood', gearChest: 'plate', gearPack: 'thief', gearLegs: 'plated', weaponType: 'sword_1h', offHandType: 'scabbard' }
    }),
    passive_stag: Object.freeze({
        id: 'passive_stag', categoryId: 'TAME_PASSIVE_ANIMAL', label: 'Passive Forest Stag',
        frameSlotId: 'actor_preset_tame_stag', modelKind: 'QUADRUPED_RIG', isHumanoid: false,
        quadConfig: { species: 'horse', coatHex: 0x8b5a2b, eyeHex: 0xfde68a, scale: 0.72 }
    }),
    tame_hound: Object.freeze({
        id: 'tame_hound', categoryId: 'TAME_PASSIVE_ANIMAL', label: 'Tame Camp Hound',
        frameSlotId: 'actor_preset_tame_hound', modelKind: 'QUADRUPED_RIG', isHumanoid: false,
        quadConfig: { species: 'wolf', coatHex: 0x94a3b8, eyeHex: 0x38bdf8, scale: 0.74 }
    }),
    predator_wolf: Object.freeze({
        id: 'predator_wolf', categoryId: 'HOSTILE_PREDATOR', label: 'Hostile Dire Wolf',
        frameSlotId: 'actor_preset_predator_wolf', modelKind: 'QUADRUPED_RIG', isHumanoid: false,
        quadConfig: { species: 'wolf', coatHex: 0x1e242e, eyeHex: 0xef4444, scale: 0.96 }
    }),
    predator_stalker: Object.freeze({
        id: 'predator_stalker', categoryId: 'HOSTILE_PREDATOR', label: 'Hostile Winged Ash Stalker',
        frameSlotId: 'actor_preset_predator_stalker', modelKind: 'QUADRUPED_RIG', isHumanoid: false,
        quadConfig: { species: 'winged_griffin', coatHex: 0x31102f, eyeHex: 0xf97316, scale: 1.05 }
    }),
    bandit_brigand: Object.freeze({
        id: 'bandit_brigand', categoryId: 'HOSTILE_BANDIT', label: 'Hostile Brigand (1H)',
        frameSlotId: 'actor_preset_bandit_brigand', modelKind: 'STUDIO_RIG', isHumanoid: true,
        studioConfig: { paletteId: 'crimson', gearHead: 'hood', gearChest: 'dustcoat', gearPack: 'thief', gearLegs: 'cargo', weaponType: 'sword_1h', offHandType: 'dagger' }
    }),
    bandit_raider: Object.freeze({
        id: 'bandit_raider', categoryId: 'HOSTILE_BANDIT', label: 'Hostile Bandit Raider (2H)',
        frameSlotId: 'actor_preset_bandit_raider', modelKind: 'STUDIO_RIG', isHumanoid: true,
        studioConfig: { paletteId: 'obsidian', gearHead: 'hood', gearChest: 'plate', gearPack: 'none', gearLegs: 'plated', weaponType: 'axe_2h', offHandType: 'none' }
    }),
    monster_wendigo: Object.freeze({
        id: 'monster_wendigo', categoryId: 'MONSTER', label: 'Feral Wendigo',
        frameSlotId: 'actor_preset_monster_wendigo', modelKind: 'MONSTER_RIG', isHumanoid: false,
        monsterConfig: { kind: 'WENDIGO', scale: 0.46 }
    }),
    monster_huntsman: Object.freeze({
        id: 'monster_huntsman', categoryId: 'MONSTER', label: 'The Bound Huntsman',
        frameSlotId: 'actor_preset_monster_huntsman', modelKind: 'HUNTSMAN_SWARM', isHumanoid: false,
        monsterConfig: { kind: 'HUNTSMAN', surfaceMode: 'smoke_fire', scale: 1.0 }
    })
});

export function createModelModeCorrectorStub(overrides = {}) {
    return {
        status: overrides.status || 'PENDING_CORRECTION',
        sourceMode: overrides.sourceMode || 'RAW_UPLOAD',
        orientationDeg: Number(overrides.orientationDeg || 0),
        scaleFactor: Number(overrides.scaleFactor || 1.0),
        heightOffset: Number(overrides.heightOffset || 0),
        forwardAxis: overrides.forwardAxis || '+Z',
        upAxis: overrides.upAxis || '+Y',
        groundSnap: overrides.groundSnap !== false,
        correctorVersion: '1.0',
        updatedAt: Date.now()
    };
}
export function classifyActor(actor) {
    if (!actor) {
        const cat = ACTOR_CATEGORIES.VILLAGER;
        const preset = ACTOR_MODEL_PRESETS.villager_citizen;
        return {
            categoryId: cat.id, category: cat, presetId: preset.id, preset,
            sortOrder: cat.sortOrder, isHumanoid: cat.isHumanoid, barrierAllowed: cat.barrierAllowed,
            modelSlotId: preset.frameSlotId, categorySlotId: cat.categoryFrameSlotId
        };
    }

    let categoryId = actor.actorCategory && ACTOR_CATEGORIES[actor.actorCategory] ? actor.actorCategory : null;
    let presetId = actor.presetId && ACTOR_MODEL_PRESETS[actor.presetId] ? actor.presetId : null;

    if (!categoryId) {
        const role = String(actor.role || actor.kind || '').toUpperCase();
        if (role === 'WENDIGO' || role === 'HUNTSMAN' || role === 'MONSTER' || role === 'SHADE') {
            categoryId = 'MONSTER';
        } else if (role === 'PREDATOR' || role === 'WOLF' || role === 'STALKER' || role === 'HOSTILE_PREDATOR') {
            categoryId = 'HOSTILE_PREDATOR';
        } else if (role === 'ANIMAL' || role === 'TAME_ANIMAL' || role === 'PASSIVE_ANIMAL' || role === 'DEER' || role === 'STAG' || role === 'HOUND' || role === 'TAME_HOUND') {
            categoryId = 'TAME_PASSIVE_ANIMAL';
        } else if (role === 'BANDIT' || role === 'RAIDER' || role === 'BRIGAND' || role === 'CONTRACT_HUNTER' || role === 'HOSTILE_BANDIT') {
            categoryId = 'HOSTILE_BANDIT';
        } else if (role === 'MERCHANT' || role === 'QUEST_GIVER' || role === 'CAREER_PATH' || role === 'CAREER_MASTER' || role === 'CARAVAN') {
            categoryId = 'MERCHANT_QUEST_CAREER';
        } else if (role === 'TAVERN' || role === 'SPECIALIST' || role === 'EMISSARY' || role === 'MAIN_KEY_ACTOR' || role === 'CHAMPION') {
            categoryId = 'MAIN_KEY_ACTOR';
        } else {
            categoryId = 'VILLAGER';
        }
    }

    if (!presetId) {
        const role = String(actor.role || actor.kind || '').toUpperCase();
        if (categoryId === 'MAIN_KEY_ACTOR') {
            presetId = role === 'TAVERN' ? 'key_tavern_keep' : (role === 'SPECIALIST' || role === 'EMISSARY' ? 'key_specialist' : 'key_champion');
        } else if (categoryId === 'VILLAGER') {
            presetId = role === 'GUARD' ? 'villager_guard' : (role === 'PORTER' || role === 'FARMER' ? 'villager_farmer' : 'villager_citizen');
        } else if (categoryId === 'MERCHANT_QUEST_CAREER') {
            presetId = role === 'QUEST_GIVER' ? 'quest_giver' : (role === 'CAREER_PATH' || role === 'CAREER_MASTER' ? 'career_path_mentor' : 'merchant_trader');
        } else if (categoryId === 'TAME_PASSIVE_ANIMAL') {
            presetId = (role === 'HOUND' || role === 'TAME_HOUND') ? 'tame_hound' : 'passive_stag';
        } else if (categoryId === 'HOSTILE_PREDATOR') {
            presetId = role === 'STALKER' ? 'predator_stalker' : 'predator_wolf';
        } else if (categoryId === 'HOSTILE_BANDIT') {
            presetId = role === 'RAIDER' ? 'bandit_raider' : 'bandit_brigand';
        } else {
            presetId = role === 'HUNTSMAN' ? 'monster_huntsman' : 'monster_wendigo';
        }
    }

    const cat = ACTOR_CATEGORIES[categoryId];
    const preset = ACTOR_MODEL_PRESETS[presetId] || Object.values(ACTOR_MODEL_PRESETS).find(p => p.categoryId === categoryId);
    const isHumanoid = typeof actor.isHumanoid === 'boolean' ? actor.isHumanoid : cat.isHumanoid;
    const bodyFrame = actor.bodyFrame === 'female' ? 'female' : (preset?.bodyFrame === 'female' ? 'female' : 'standard');

    return {
        categoryId: cat.id, category: cat, presetId: preset.id, preset,
        sortOrder: cat.sortOrder, isHumanoid, bodyFrame, barrierAllowed: Boolean(isHumanoid && cat.barrierAllowed),
        modelSlotId: preset.frameSlotId, categorySlotId: cat.categoryFrameSlotId
    };
}

export function sortActorsByCategory(actors = []) {
    return [...actors].sort((a, b) => {
        const ca = classifyActor(a);
        const cb = classifyActor(b);
        if (ca.sortOrder !== cb.sortOrder) return ca.sortOrder - cb.sortOrder;
        if (ca.presetId !== cb.presetId) return ca.presetId.localeCompare(cb.presetId);
        return String(a.name || a.id || '').localeCompare(String(b.name || b.id || ''));
    });
}

export function groupActorsByCategory(actors = []) {
    const sorted = sortActorsByCategory(actors);
    return ACTOR_CATEGORY_ORDER.map((catId) => {
        const category = ACTOR_CATEGORIES[catId];
        const presets = Object.values(ACTOR_MODEL_PRESETS).filter(p => p.categoryId === catId);
        const matched = sorted.filter(a => classifyActor(a).categoryId === catId);
        return { category, presets, actors: matched };
    });
}
export function getSettlementWallRadius(settlement, layoutConfigs = null) {
    if (!settlement) return 52;
    if (typeof settlement.wallRadius === 'number' && settlement.wallRadius > 0) return settlement.wallRadius;
    if (typeof settlement.perimeterRadius === 'number' && settlement.perimeterRadius > 0) return settlement.perimeterRadius;
    const slug = LAYOUT_SLUG_MAP[settlement.id];
    const cfg = (layoutConfigs && slug && layoutConfigs[slug]) ? layoutConfigs[slug] : null;
    if (cfg && typeof cfg.perimeterRadius === 'number') {
        const mode = String(cfg.mode || '').toUpperCase();
        return mode === 'GRID' ? Math.round(cfg.perimeterRadius * 1.32) : cfg.perimeterRadius;
    }
    if (settlement.id && SETTLEMENT_WALL_RADII[settlement.id]) return SETTLEMENT_WALL_RADII[settlement.id];
    if (settlement.id === 'world_tree' || settlement.id === 'beacon_city') return 26;
    return 52;
}

export function getSettlementBarrierRadius(settlement, layoutConfigs = null, extensionMeters = BARRIER_WALL_EXTENSION_M) {
    const wallR = getSettlementWallRadius(settlement, layoutConfigs);
    return Math.round(wallR + Math.max(4, Number(extensionMeters || BARRIER_WALL_EXTENSION_M)));
}

export function isPointInsideSettlementBarrier(x, z, settlements = [], layoutConfigs = null, extensionMeters = BARRIER_WALL_EXTENSION_M) {
    for (let i = 0; i < settlements.length; i++) {
        const s = settlements[i];
        if (!s || typeof s.x !== 'number' || typeof s.z !== 'number') continue;
        const r = getSettlementBarrierRadius(s, layoutConfigs, extensionMeters);
        if (Math.hypot(x - s.x, z - s.z) <= r) {
            return { inside: true, settlement: s, barrierRadius: r };
        }
    }
    return { inside: false, settlement: null, barrierRadius: 0 };
}

export function evaluateBarrierPermission(entity) {
    if (!entity) {
        return { allowed: false, isHumanoid: false, categoryId: 'UNKNOWN', reason: 'BARRIER_NULL_ENTITY' };
    }
    if (entity.isPlayer || entity.id === 'player') {
        // a barrier that is down stops nothing
        if (entity.barrierDown) return { allowed: true, isHumanoid: true, categoryId: 'BARRIER_DOWN', reason: 'BARRIER_DOWN' };
        // a vampire is a hybrid: held out until the barrier weakens late in the Shift
        if (entity.vampire) {
            const weak = (entity.shiftDay || 0) > 8;
            return { allowed: weak, isHumanoid: true, categoryId: 'HYBRID', reason: weak ? 'BARRIER_HYBRID_WEAKENED' : 'BARRIER_HYBRID_BLOCKED' };
        }
        const isHuman = entity.wendigoForm ? false : (entity.isHumanoid !== false);
        return {
            allowed: isHuman,
            isHumanoid: isHuman,
            categoryId: isHuman ? 'PLAYER_HUMANOID' : 'MONSTER',
            reason: isHuman ? 'BARRIER_HUMANOID_PASS' : 'BARRIER_NON_HUMANOID_BLOCKED'
        };
    }
    const cls = classifyActor(entity);
    const allowed = Boolean(cls.isHumanoid && cls.barrierAllowed);
    return {
        allowed,
        isHumanoid: cls.isHumanoid,
        categoryId: cls.categoryId,
        presetId: cls.presetId,
        reason: allowed ? 'BARRIER_HUMANOID_PASS' : 'BARRIER_NON_HUMANOID_BLOCKED'
    };
}

export function enforceBarrierExclusion(entity, nextX, nextZ, settlements = [], layoutConfigs = null, extensionMeters = BARRIER_WALL_EXTENSION_M) {
    const perm = evaluateBarrierPermission(entity);
    if (perm.allowed) {
        return { blocked: false, x: nextX, z: nextZ, permission: perm, settlement: null, barrierRadius: 0 };
    }
    for (let i = 0; i < settlements.length; i++) {
        const s = settlements[i];
        if (!s || typeof s.x !== 'number' || typeof s.z !== 'number') continue;
        const barrierR = getSettlementBarrierRadius(s, layoutConfigs, extensionMeters);
        const dx = nextX - s.x;
        const dz = nextZ - s.z;
        const dist = Math.hypot(dx, dz);
        if (dist < barrierR) {
            const safeR = barrierR + 1.5;
            const ang = dist > 1e-4 ? Math.atan2(dz, dx) : ((typeof entity?.x === 'number' && typeof entity?.z === 'number') ? Math.atan2(entity.z - s.z, entity.x - s.x) : 0);
            const safeX = s.x + Math.cos(ang) * safeR;
            const safeZ = s.z + Math.sin(ang) * safeR;
            return {
                blocked: true,
                x: safeX,
                z: safeZ,
                nx: Math.cos(ang),
                nz: Math.sin(ang),
                permission: perm,
                settlement: s,
                settlementId: s.id,
                barrierRadius: barrierR
            };
        }
    }
    return { blocked: false, x: nextX, z: nextZ, permission: perm, settlement: null, barrierRadius: 0 };
}

const ActorCategorySystem = {
    BARRIER_WALL_EXTENSION_M,
    SETTLEMENT_WALL_RADII,
    LAYOUT_SLUG_MAP,
    ACTOR_BODY_FRAMES,
    ACTOR_CATEGORY_ORDER,
    ACTOR_CATEGORIES,
    ACTOR_MODEL_PRESETS,
    createModelModeCorrectorStub,
    classifyActor,
    sortActorsByCategory,
    groupActorsByCategory,
    getSettlementWallRadius,
    getSettlementBarrierRadius,
    isPointInsideSettlementBarrier,
    evaluateBarrierPermission,
    enforceBarrierExclusion
};

if (typeof window !== 'undefined') {
    window.ActorCategorySystem = ActorCategorySystem;
}

export default ActorCategorySystem;
