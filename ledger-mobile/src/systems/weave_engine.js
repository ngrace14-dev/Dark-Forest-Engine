// ============================================================================
// Dark Forest Engine - "The Weave" Magic Tavern, 50 Random Doors,
// Player-Spawned Filtering Portals & Ancient-Tome Purple Pocket Storage
// Pure JS Headless Kernel (Zero DOM / Zero Three.js)
// File: src/systems/weave_engine.js
// ============================================================================

export const WEAVE_RANDOM_DOOR_COUNT = 50;
export const WEAVE_POPULATED_BIAS = 0.78;
export const WEAVE_INNKEEPER_SKILL_ID = 'arcane_proprietor';
export const WEAVE_UNLOCK_POINTS = 150;
export const ANCIENT_TOME_ITEM_ID = 'ancient_tome_of_the_weave';

export const PORTAL_TYPES = Object.freeze({
    BLUE_TAVERN: 'BLUE_TAVERN',
    PURPLE_POCKET: 'PURPLE_POCKET'
});

function hashFloat(seed) {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
}

export function createWeaveState(opts = {}) {
    return {
        tavernUnlocked: Boolean(opts.tavernUnlocked),
        hasAncientTome: Boolean(opts.hasAncientTome),
        randomDoors: [],
        playerPortals: [],
        allowedKnownIds: Array.isArray(opts.allowedKnownIds) ? [...opts.allowedKnownIds] : [],
        disallowedKnownIds: Array.isArray(opts.disallowedKnownIds) ? [...opts.disallowedKnownIds] : [],
        pocketStorage: Array.isArray(opts.pocketStorage) ? [...opts.pocketStorage] : [
            { id: 'pocket_seed_1', name: 'Pre-Fuel Matrix Flask', qty: 1, category: 'REAGENT' },
            { id: 'pocket_seed_2', name: 'Chancery Split-Tally Stock', qty: 2, category: 'LEDGER' }
        ],
        inTavern: false,
        anchorPos: null,
        anchorTime: null,
        visitorsInside: [],
        reboundCount: 0,
        memorySuppressed: false,
        lastSeed: 1,
        nextId: 1
    };
}

export function evaluateTavernUnlock(skills = [], gameState = {}) {
    const arr = Array.isArray(skills) ? skills : [];
    const innSk = arr.find(s => s && (s.id === WEAVE_INNKEEPER_SKILL_ID || s.id === 'innkeeper'));
    const pts = Number(innSk?.points ?? gameState?.innkeeperPoints ?? 0);
    const maxRank = Boolean(
        pts >= WEAVE_UNLOCK_POINTS ||
        gameState?.tavernUnlocked ||
        gameState?.careers?.INNKEEPER?.rank === 'MAX' ||
        gameState?.careers?.arcane_proprietor?.rank === 'MAX'
    );
    return {
        unlocked: maxRank,
        skillId: WEAVE_INNKEEPER_SKILL_ID,
        skillPoints: pts,
        requiredPoints: WEAVE_UNLOCK_POINTS,
        reason: maxRank
            ? 'UNLOCKED: Max Innkeeper Rank — The Weave Magic Tavern & 50 Doors active.'
            : `LOCKED: Reach ${WEAVE_UNLOCK_POINTS}/200 True Master in Pacifying-Smoke Hospitality (${pts.toFixed(0)}/${WEAVE_UNLOCK_POINTS}) to unlock The Weave.`
    };
}

function pickRandomDoorPlacement(idx, seed, settlements = [], rng = Math.random) {
    const rPop = typeof rng === 'function' ? rng() : hashFloat(seed + idx * 3.1);
    const rAng = (typeof rng === 'function' ? rng() : hashFloat(seed + idx * 7.3)) * Math.PI * 2;
    const rDist = typeof rng === 'function' ? rng() : hashFloat(seed + idx * 11.7);

    if (settlements.length > 0 && rPop < WEAVE_POPULATED_BIAS) {
        const wIdx = Math.min(settlements.length - 1, Math.floor(Math.pow(rDist, 1.45) * settlements.length));
        const s = settlements[wIdx] || settlements[0];
        const rad = 8 + rDist * 36;
        return {
            zone: 'POPULATED',
            settlementId: s.id || 'aethel',
            settlementName: s.seat || s.name || 'Settlement',
            x: Number(((s.x || 0) + Math.cos(rAng) * rad).toFixed(2)),
            z: Number(((s.z || 0) + Math.sin(rAng) * rad).toFixed(2))
        };
    }
    const forestDist = 55 + rDist * 260;
    return {
        zone: 'FOREST',
        settlementId: null,
        settlementName: 'Deep Dark Forest',
        x: Number((Math.cos(rAng) * forestDist).toFixed(2)),
        z: Number((Math.sin(rAng) * forestDist).toFixed(2))
    };
}

export function stepRandomDoors(weaveState, skills, gameState, settlements = [], currentTimeSec = 0, rng = Math.random) {
    if (!weaveState) return [];
    const gate = evaluateTavernUnlock(skills, gameState);
    if (!gate.unlocked) {
        weaveState.randomDoors = [];
        return [];
    }
    weaveState.tavernUnlocked = true;

    if (weaveState.randomDoors.length !== WEAVE_RANDOM_DOOR_COUNT) {
        weaveState.randomDoors = [];
        for (let i = 0; i < WEAVE_RANDOM_DOOR_COUNT; i++) {
            const loc = pickRandomDoorPlacement(i, weaveState.lastSeed + i, settlements, rng);
            const activeNow = (typeof rng === 'function' ? rng() : hashFloat(i + 19)) < 0.72;
            const span = 18 + (typeof rng === 'function' ? rng() : hashFloat(i + 41)) * 37;
            weaveState.randomDoors.push({
                id: `weave_door_${i + 1}`,
                type: PORTAL_TYPES.BLUE_TAVERN,
                color: 'blue',
                isRandomWorldDoor: true,
                visibleTo: 'ALL',
                canEnter: true,
                canSeeInto: false,
                canSeeOutOf: false,
                active: activeNow,
                nextToggleTime: currentTimeSec + span,
                ...loc
            });
        }
        return weaveState.randomDoors;
    }

    for (let i = 0; i < weaveState.randomDoors.length; i++) {
        const d = weaveState.randomDoors[i];
        if (currentTimeSec >= d.nextToggleTime) {
            d.active = !d.active;
            const span = d.active ? (22 + rng() * 36) : (10 + rng() * 18);
            d.nextToggleTime = currentTimeSec + span;
            if (d.active) {
                const loc = pickRandomDoorPlacement(i, currentTimeSec + i, settlements, rng);
                d.zone = loc.zone;
                d.settlementId = loc.settlementId;
                d.settlementName = loc.settlementName;
                d.x = loc.x;
                d.z = loc.z;
            }
        }
    }
    return weaveState.randomDoors;
}

export function spawnPlayerPortal(weaveState, skills, gameState, pos = { x: 0, z: 0 }, opts = {}) {
    if (!weaveState) return { ok: false, reason: 'Missing Weave state.' };
    const gate = evaluateTavernUnlock(skills, gameState);
    if (!gate.unlocked) return { ok: false, reason: gate.reason };

    const wantPurple = opts.type === PORTAL_TYPES.PURPLE_POCKET || opts.color === 'purple';
    const hasTome = Boolean(weaveState.hasAncientTome || gameState?.hasAncientTome || opts.hasAncientTome || gameState?.inventory?.includes?.(ANCIENT_TOME_ITEM_ID));
    if (wantPurple && !hasTome) {
        return { ok: false, reason: 'Purple Pocket-Storage Portals require the Ancient Tome of The Weave!' };
    }

    const portal = wantPurple
        ? {
            id: `portal_purple_${weaveState.nextId++}`,
            type: PORTAL_TYPES.PURPLE_POCKET,
            color: 'purple',
            isPlayerSpawned: true,
            visibleTo: 'PARTY_ONLY',
            canEnter: false,
            canSeeInto: true,
            canSeeOutOf: true,
            active: true,
            x: Number(pos.x || 0),
            y: Number(pos.y || 0),
            z: Number(pos.z || 0),
            yaw: Number(opts.yaw || 0),
            createdDay: Number(gameState?.day || 1),
            createdClock: Number(gameState?.clock || 8)
        }
        : {
            id: `portal_blue_${weaveState.nextId++}`,
            type: PORTAL_TYPES.BLUE_TAVERN,
            color: 'blue',
            isPlayerSpawned: true,
            visibleTo: 'ALL',
            canEnter: true,
            canSeeInto: false,
            canSeeOutOf: false,
            active: true,
            x: Number(pos.x || 0),
            y: Number(pos.y || 0),
            z: Number(pos.z || 0),
            yaw: Number(opts.yaw || 0),
            createdDay: Number(gameState?.day || 1),
            createdClock: Number(gameState?.clock || 8)
        };
    weaveState.playerPortals.push(portal);
    if (weaveState.playerPortals.length > 24) weaveState.playerPortals.shift();
    return { ok: true, portal };
}

export function isPortalVisibleToViewer(portal, viewer = { kind: 'player' }) {
    if (!portal || !portal.active) return false;
    if (portal.type === PORTAL_TYPES.PURPLE_POCKET || portal.visibleTo === 'PARTY_ONLY') {
        const k = typeof viewer === 'string' ? viewer : viewer?.kind;
        return k === 'player' || k === 'party_member';
    }
    return true;
}

export function allowKnownActor(weaveState, actorId) {
    if (!weaveState || !actorId) return false;
    weaveState.disallowedKnownIds = weaveState.disallowedKnownIds.filter(id => id !== actorId);
    if (!weaveState.allowedKnownIds.includes(actorId)) weaveState.allowedKnownIds.push(actorId);
    return true;
}

export function disallowKnownActor(weaveState, actorId) {
    if (!weaveState || !actorId) return false;
    weaveState.allowedKnownIds = weaveState.allowedKnownIds.filter(id => id !== actorId);
    if (!weaveState.disallowedKnownIds.includes(actorId)) weaveState.disallowedKnownIds.push(actorId);
    return true;
}

export function evaluatePortalEntry(weaveState, portal, actor, opts = {}) {
    if (!portal || !portal.active) return { allowed: false, reason: 'Portal is dormant or missing.' };
    if (portal.type === PORTAL_TYPES.PURPLE_POCKET || portal.canEnter === false) {
        return { allowed: false, canSeeInto: portal.canSeeInto, canSeeOutOf: portal.canSeeOutOf, reason: 'Purple Pocket-Dimension portals cannot be entered (Scrying & Storage only).' };
    }
    if (!actor) return { allowed: false, reason: 'No actor specified.' };

    const isActivelyHostile = Boolean(
        actor.isHostile ||
        actor.aggroToPlayer ||
        actor.kind === 'WENDIGO' ||
        actor.kind === 'CONTRACT_HUNTER' ||
        actor.kind === 'HUNTSMAN' ||
        actor.role === 'WENDIGO' ||
        actor.role === 'CONTRACT_HUNTER' ||
        actor.role === 'HUNTSMAN' ||
        (typeof opts.isHostileFn === 'function' && opts.isHostileFn(actor))
    );
    if (isActivelyHostile) {
        return { allowed: false, rebound: true, reason: `Actively hostile actor (${actor.name || actor.id}) is barred from The Weave!` };
    }

    const actorId = actor.id;
    const isDisallowed = weaveState?.disallowedKnownIds?.includes(actorId);
    if (isDisallowed) {
        return { allowed: false, knownBlocked: true, reason: `Known actor ${actor.name || actorId} is disallowed by the Portal Keeper.` };
    }

    const knownSet = opts.knownActorIds instanceof Set ? opts.knownActorIds : null;
    const isKnown = Boolean(
        actor.isKnown ||
        weaveState?.allowedKnownIds?.includes(actorId) ||
        (knownSet && knownSet.has(actorId))
    );
    if (!isKnown) {
        return { allowed: true, isUnknown: true, reason: `Unknown traveler (${actor.name || actorId || 'Stranger'}) permitted to enter The Weave.` };
    }
    return { allowed: true, isKnown: true, reason: `Known visitor ${actor.name || actorId} admitted to The Weave.` };
}

export function enterTavern(weaveState, portal, originPos = { x: 0, z: 0 }, originTime = { day: 1, clock: 8 }) {
    if (!weaveState || !portal || portal.type === PORTAL_TYPES.PURPLE_POCKET || !portal.canEnter) {
        return { ok: false, reason: 'Cannot physically enter this portal.' };
    }
    weaveState.inTavern = true;
    weaveState.anchorPos = { x: Number(originPos.x || 0), z: Number(originPos.z || 0) };
    weaveState.anchorTime = { day: Number(originTime.day || 1), clock: Number(originTime.clock || 8) };
    return { ok: true, anchorPos: weaveState.anchorPos, anchorTime: weaveState.anchorTime };
}

export function exitTavern(weaveState, attemptedExitPos = null, forestEdgeRadius = 6600000) {
    if (!weaveState) return { ok: false, reason: 'No Weave state.' };
    const anchor = weaveState.anchorPos || { x: 0, z: 0 };
    const timeAnchor = weaveState.anchorTime || { day: 1, clock: 8 };
    const dev = attemptedExitPos ? Math.hypot((attemptedExitPos.x || 0) - anchor.x, (attemptedExitPos.z || 0) - anchor.z) : 0;

    weaveState.inTavern = false;
    if (attemptedExitPos && dev > 2.5) {
        weaveState.reboundCount += 1;
        weaveState.memorySuppressed = true;
        const rEdge = Number(forestEdgeRadius || 6600000);
        const reboundPos = { x: Math.round(rEdge * 0.707), z: Math.round(rEdge * 0.707) };
        return {
            ok: true, rebound: true, pos: reboundPos, time: timeAnchor,
            reason: 'REALITY REBOUND: Bi-directional Transit Conservation violated! Expelled to Dark Forest edge & memory suppressed.'
        };
    }
    return { ok: true, rebound: false, pos: { ...anchor }, time: { ...timeAnchor }, reason: 'Conservation Law upheld: exited to exact origin spot & moment.' };
}

export function scryThroughPurplePortal(weaveState, portal, viewer = { kind: 'player' }) {
    if (!weaveState || !portal || portal.type !== PORTAL_TYPES.PURPLE_POCKET) {
        return { ok: false, reason: 'Not a Purple Pocket-Storage portal.' };
    }
    if (!isPortalVisibleToViewer(portal, viewer)) {
        return { ok: false, reason: 'Purple portals are invisible to non-party observers.' };
    }
    return {
        ok: true,
        canSeeInto: true,
        canSeeOutOf: true,
        canEnter: false,
        storageItems: weaveState.pocketStorage,
        outsideCoords: { x: portal.x, z: portal.z }
    };
}

export function depositToPocketStorage(weaveState, portal, viewer, item) {
    const scry = scryThroughPurplePortal(weaveState, portal, viewer);
    if (!scry.ok) return scry;
    if (!item || !item.name) return { ok: false, reason: 'Invalid storage item.' };
    const existing = weaveState.pocketStorage.find(i => i.id === item.id || i.name === item.name);
    if (existing) existing.qty += Math.max(1, Number(item.qty || 1));
    else weaveState.pocketStorage.push({ id: item.id || `item_${weaveState.nextId++}`, name: item.name, qty: Math.max(1, Number(item.qty || 1)), category: item.category || 'CARGO' });
    return { ok: true, pocketStorage: weaveState.pocketStorage };
}

export function withdrawFromPocketStorage(weaveState, portal, viewer, itemId, qty = 1) {
    const scry = scryThroughPurplePortal(weaveState, portal, viewer);
    if (!scry.ok) return scry;
    const idx = weaveState.pocketStorage.findIndex(i => i.id === itemId);
    if (idx < 0) return { ok: false, reason: 'Item not found in Pocket Storage.' };
    const rec = weaveState.pocketStorage[idx];
    const take = Math.min(rec.qty, Math.max(1, Number(qty || 1)));
    rec.qty -= take;
    if (rec.qty <= 0) weaveState.pocketStorage.splice(idx, 1);
    return { ok: true, withdrawn: { ...rec, qty: take }, pocketStorage: weaveState.pocketStorage };
}

export function getWeaveTelemetry(weaveState) {
    if (!weaveState) return { unlocked: false, totalRandomDoors: 0, activeRandomDoors: 0, populatedDoors: 0, forestDoors: 0, bluePortals: 0, purplePortals: 0, pocketItems: 0 };
    const activeDoors = weaveState.randomDoors.filter(d => d.active);
    return {
        unlocked: weaveState.tavernUnlocked,
        hasAncientTome: weaveState.hasAncientTome,
        totalRandomDoors: weaveState.randomDoors.length,
        activeRandomDoors: activeDoors.length,
        populatedDoors: weaveState.randomDoors.filter(d => d.zone === 'POPULATED').length,
        forestDoors: weaveState.randomDoors.filter(d => d.zone === 'FOREST').length,
        bluePortals: weaveState.playerPortals.filter(p => p.type === PORTAL_TYPES.BLUE_TAVERN).length,
        purplePortals: weaveState.playerPortals.filter(p => p.type === PORTAL_TYPES.PURPLE_POCKET).length,
        pocketItems: weaveState.pocketStorage.reduce((acc, it) => acc + (it.qty || 1), 0),
        inTavern: weaveState.inTavern,
        reboundCount: weaveState.reboundCount
    };
}

export const WeaveEngine = {
    WEAVE_RANDOM_DOOR_COUNT, WEAVE_POPULATED_BIAS, WEAVE_INNKEEPER_SKILL_ID, WEAVE_UNLOCK_POINTS, ANCIENT_TOME_ITEM_ID, PORTAL_TYPES,
    createWeaveState, evaluateTavernUnlock, stepRandomDoors, spawnPlayerPortal, isPortalVisibleToViewer,
    allowKnownActor, disallowKnownActor, evaluatePortalEntry, enterTavern, exitTavern,
    scryThroughPurplePortal, depositToPocketStorage, withdrawFromPocketStorage, getWeaveTelemetry
};
export default WeaveEngine;


