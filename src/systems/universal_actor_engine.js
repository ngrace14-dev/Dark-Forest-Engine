// ============================================================================
// Dark Forest Engine - Universal Actor Birthrights, Stat Rolls, Inclinations & Knowledge
// File: src/systems/universal_actor_engine.js
// Symmetric Actor Architecture:
// 1. Every actor (Player Squad, Followers, Guards, Villagers, Enemies, Heralds)
//    rolls Birthrights, CA-13 Runic Carvings, Weibull Fractal Bloom variance,
//    and full 10-stat blocks through the exact same deterministic pipeline.
// 2. Dragon's Dogma 2–style Inclinations (KINDHEARTED, CALM, STRAIGHTFORWARD,
//    SIMPLE) & Knowledge Ledgers drive autonomous AI + contextual quips.
// 3. Player squad followers can toggle DIRECT vs AUTONOMOUS control anytime.
// ============================================================================

import { VisionEngine } from './vision_engine.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const UNIVERSAL_BIRTHRIGHTS = Object.freeze({
    STORM_BORN: { id: 'STORM_BORN', title: 'Storm-Born', desc: '+20% Void Resistance; immune to Void Tremors.', poiseBonus: 10, voidImmune: true },
    CHAMPION_KIN: { id: 'CHAMPION_KIN', title: 'Champion-Kin', desc: 'Poise floor 80; +15% Melee attack.', poiseBonus: 20, attackBonus: 15 },
    HOUSE_REMNANT: { id: 'HOUSE_REMNANT', title: 'House Remnant', desc: '+20 Starting Significance; high morale floor.', sigBonus: 20 },
    ECHO_OF_THE_SEAL: { id: 'ECHO_OF_THE_SEAL', title: 'Echo of the Seal', desc: 'Spatial prescience; +25% scouting efficiency.', scoutBonus: 25 },
    ASH_BOUND: { id: 'ASH_BOUND', title: 'Ash-Bound', desc: '-25% Food/Fatigue burn; immune to frostbite.', coldImmune: true, fatigueCostMult: 0.75 },
    DEEP_SIGHT: { id: 'DEEP_SIGHT', title: 'Deep-Sight', desc: '+20 Lore/Scribe affinity; deciphers ancient syntax.', loreBonus: 20 }
});

export const INCLINATION_CATALOG = Object.freeze({
    KINDHEARTED: {
        id: 'KINDHEARTED',
        label: 'Kindhearted',
        desc: 'Prioritizes aiding allies, recovering stamina/wounds, spotting Wanted Posters, and peaceful restitution.',
        weights: { assistAlly: 1.0, harvestNode: 0.45, engageHostile: 0.35, scavengeLoot: 0.50 },
        quips: {
            PURSUIT: 'Master, the Bailiffs tighten their cordon—shall we settle the fine or slip out quietly?',
            HARVEST: 'I will keep watch over your flank while we gather supplies.',
            FOCUS_POI: 'Stay sharp—my eyes caught a glint of interest nearby!',
            QUARRY: 'Hold fast; even beneath World\'s End Gate we can endure this sentence together.'
        }
    },
    CALM: {
        id: 'CALM',
        label: 'Calm',
        desc: 'Prioritizes defensive spacing, fatigue discipline, steady labor harvesting, and calculated evasion.',
        weights: { assistAlly: 0.55, harvestNode: 0.85, engageHostile: 0.40, scavengeLoot: 0.45 },
        quips: {
            PURSUIT: 'Keep out of their Vision Cones. Walls and doorways break their line of sight.',
            HARVEST: 'Steady swings conserve stamina and build true form.',
            FOCUS_POI: 'I have cataloged that landmark into our ledger.',
            QUARRY: 'Measure every pickaxe stroke; conserve breath until the shift turns.'
        }
    },
    STRAIGHTFORWARD: {
        id: 'STRAIGHTFORWARD',
        label: 'Straightforward',
        desc: 'Prioritizes aggressive engagement against spotted foes, frontline pressing, and bold defiance.',
        weights: { assistAlly: 0.30, harvestNode: 0.40, engageHostile: 1.0, scavengeLoot: 0.35 },
        quips: {
            PURSUIT: 'Let them come! My blade thirsts to break their cordon!',
            HARVEST: 'One strike after another—nothing stands unhewn before us.',
            FOCUS_POI: 'Target sighted! Say the word and I shall advance.',
            QUARRY: 'Why rot in chains when the North Gate lock begs to be cracked?'
        }
    },
    SIMPLE: {
        id: 'SIMPLE',
        label: 'Simple',
        desc: 'Prioritizes scavenging relics, autonomous resource harvesting, and curious exploration of POIs.',
        weights: { assistAlly: 0.40, harvestNode: 0.95, engageHostile: 0.45, scavengeLoot: 1.0 },
        quips: {
            PURSUIT: 'Whoa, lots of angry watchmen! Maybe tearing down their posters will help?',
            HARVEST: 'Ooh, an unworked Ironbark bough! I\'ll swing at it right away!',
            FOCUS_POI: 'Look there! Something shiny is tucked near that wall!',
            QUARRY: 'Rocks, rocks, and more basalt! At least my arms are getting stronger!'
        }
    }
});

function hashSeed32(str) {
    const s = String(str || 'actor_seed');
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
}

function makeDeterministicRng(seedInput) {
    let state = (typeof seedInput === 'number' ? (seedInput >>> 0) : hashSeed32(seedInput)) || 1337;
    return () => {
        state = (Math.imul(state ^ (state >>> 15), 0x85ebca6b) + 0x9e3779b9) >>> 0;
        return (state & 0x0fffffff) / 0x10000000;
    };
}

function rollWeibullSpike(voidTaint = 0.25, uRoll = 0.85) {
    const taint = Math.max(0.05, Math.min(0.95, Number(voidTaint) || 0.25));
    const u = Math.max(0.001, Math.min(0.999, Number(uRoll)));
    const k = 0.72;
    const lambda = 4.5 + taint * 14.0;
    return Number(Math.max(1.5, Math.min(28.0, lambda * Math.pow(-Math.log(1 - u), 1 / k))).toFixed(2));
}

const HOUSE_AFFINITY_MAP = {
    'House Terminus': { preferredBirthright: 'CHAMPION_KIN', bonusStats: { toughness: 3, meleeDef: 3 }, baseCa13: 2 },
    'House Aethel': { preferredBirthright: 'HOUSE_REMNANT', bonusStats: { lore: 3, survival: 2 }, baseCa13: 1 },
    'House Crow': { preferredBirthright: 'ECHO_OF_THE_SEAL', bonusStats: { stealth: 3, dodge: 3 }, baseCa13: 1 },
    'House Oakheart': { preferredBirthright: 'ASH_BOUND', bonusStats: { strength: 2, survival: 3 }, baseCa13: 1 },
    'House Grim': { preferredBirthright: 'CHAMPION_KIN', bonusStats: { strength: 3, meleeAtt: 2 }, baseCa13: 1 },
    'House Gloom': { preferredBirthright: 'DEEP_SIGHT', bonusStats: { focus: 4, lore: 2 }, baseCa13: 1 }
};

export function rollActorBirthrightAndStats(actorSpec = {}, options = {}) {
    const id = actorSpec.id || actorSpec.blipId || actorSpec.agentId || `actor_${Math.floor(Math.random() * 10000)}`;
    const seed = options.seed ?? `${id}::${actorSpec.name || ''}::${actorSpec.faction || actorSpec.house || ''}`;
    const rng = makeDeterministicRng(seed);

    const birthrightKeys = Object.keys(UNIVERSAL_BIRTHRIGHTS);
    const houseName = actorSpec.faction || actorSpec.assignedHouseId || actorSpec.house || '';
    const houseAffinity = HOUSE_AFFINITY_MAP[houseName] || null;

    let birthright = actorSpec.birthright && UNIVERSAL_BIRTHRIGHTS[actorSpec.birthright.id]
        ? UNIVERSAL_BIRTHRIGHTS[actorSpec.birthright.id]
        : null;
    if (!birthright) {
        if (houseAffinity && rng() < 0.45) {
            birthright = UNIVERSAL_BIRTHRIGHTS[houseAffinity.preferredBirthright];
        } else {
            birthright = UNIVERSAL_BIRTHRIGHTS[birthrightKeys[Math.floor(rng() * birthrightKeys.length)]];
        }
    }

    const incKeys = Object.keys(INCLINATION_CATALOG);
    const inclinationId = actorSpec.inclinationId && INCLINATION_CATALOG[actorSpec.inclinationId]
        ? actorSpec.inclinationId
        : incKeys[Math.floor(rng() * incKeys.length)];

    const isEliteOrHerald = Boolean(actorSpec.isAdvancedUnit || actorSpec.isGuildBountyHunter || actorSpec.isQuarryWarden || actorSpec.isHerald || String(actorSpec.role || '').includes('CAPTAIN'));
    const statFloor = houseAffinity ? 3 : 2;
    const rollStat = (base = statFloor) => Math.max(1, Math.round(base + rng() * 4 + (isEliteOrHerald ? 3 : 0)));

    const stats = {
        strength: rollStat(statFloor + (houseAffinity?.bonusStats?.strength || 0)),
        toughness: rollStat(statFloor + (houseAffinity?.bonusStats?.toughness || 0)),
        athletics: rollStat(statFloor),
        dodge: rollStat(statFloor + (houseAffinity?.bonusStats?.dodge || 0)),
        meleeAtt: rollStat(statFloor + (houseAffinity?.bonusStats?.meleeAtt || 0)),
        meleeDef: rollStat(statFloor + (houseAffinity?.bonusStats?.meleeDef || 0)),
        stealth: rollStat(statFloor + (houseAffinity?.bonusStats?.stealth || 0)),
        lore: rollStat(statFloor + (houseAffinity?.bonusStats?.lore || 0)) + (birthright.loreBonus ? 2 : 0),
        survival: rollStat(statFloor + (houseAffinity?.bonusStats?.survival || 0)),
        focus: rollStat(statFloor + (houseAffinity?.bonusStats?.focus || 0))
    };

    if (actorSpec.skills) {
        Object.keys(stats).forEach(k => {
            if (Number.isFinite(Number(actorSpec.skills[k]))) {
                stats[k] = Math.max(stats[k], Number(actorSpec.skills[k]));
            }
        });
    }

    const ca13CarvingTier = actorSpec.ca13CarvingTier !== undefined
        ? Number(actorSpec.ca13CarvingTier)
        : (isEliteOrHerald ? Math.max(1, (houseAffinity?.baseCa13 || 1)) : (rng() < 0.25 ? 1 : 0));
    const ca13BodyRunes = ca13CarvingTier * 3;
    if (ca13CarvingTier > 0) {
        stats.toughness += ca13CarvingTier;
        stats.meleeDef += ca13CarvingTier;
    }

    const bloomRoll = options.forceWeibullBloom ? 0.99 : rng();
    let voidTaint = Number(actorSpec.voidTaint || 0);
    let fractalBloomApplied = false;
    let fractalBloomSpike = 0;
    if (bloomRoll >= 0.96 && !birthright.voidImmune) {
        voidTaint = Math.max(voidTaint, Number((0.18 + rng() * 0.25).toFixed(2)));
        fractalBloomSpike = rollWeibullSpike(voidTaint, 0.78 + rng() * 0.18);
        stats.meleeAtt = Number((stats.meleeAtt + fractalBloomSpike * 0.5).toFixed(1));
        stats.lore = Number((stats.lore + fractalBloomSpike * 0.4).toFixed(1));
        fractalBloomApplied = true;
    }

    const basePoise = 60 + (birthright.poiseBonus || 0) + (ca13CarvingTier * 8);
    const poise = birthright.id === 'CHAMPION_KIN' ? Math.max(80, basePoise) : basePoise;
    const maxHp = Math.round((actorSpec.maxHp || 100) + (stats.toughness * 4) + (ca13CarvingTier * 15));
    const attackMult = 1 + ((birthright.attackBonus || 0) / 100);
    const combatPower = Math.round((16 + stats.meleeAtt * 5 + stats.toughness * 4 + ca13CarvingTier * 10) * attackMult);
    const sightBonus = (birthright.scoutBonus ? 1 : 0) + (birthright.loreBonus ? 1 : 0);

    return {
        ...actorSpec,
        birthright,
        inclinationId,
        inclination: INCLINATION_CATALOG[inclinationId],
        stats,
        ca13CarvingTier,
        ca13BodyRunes,
        voidTaint,
        fractalBloomApplied,
        fractalBloomSpike,
        poise,
        maxHp,
        hp: actorSpec.hp ? Math.min(maxHp, actorSpec.hp) : maxHp,
        combatPower,
        fatigueCostMult: birthright.fatigueCostMult || 1.0,
        sightRadius: (actorSpec.isPlayer || actorSpec.unobstructedViewport)
            ? Math.max(20, Number(actorSpec.sightRadius || 20))
            : Math.max(3, Math.min(8, Number(actorSpec.sightRadius || 5) + sightBonus)),
        controlMode: actorSpec.controlMode || (actorSpec.isPlayerSquad ? 'DIRECT' : 'AUTONOMOUS'),
        knowledgeLedger: actorSpec.knowledgeLedger || { knownPOIs: [], knownCrimes: [], knownContracts: [], knownWeaknesses: [] }
    };
}

export function recordActorKnowledge(actor, category = 'knownPOIs', entry = {}) {
    if (!actor) return false;
    actor.knowledgeLedger ??= { knownPOIs: [], knownCrimes: [], knownContracts: [], knownWeaknesses: [] };
    const list = actor.knowledgeLedger[category] || (actor.knowledgeLedger[category] = []);
    const key = entry.id || entry.label || `${entry.gx},${entry.gy}`;
    if (!list.some(x => (x.id || x.label || `${x.gx},${x.gy}`) === key)) {
        list.push({ ...entry, recordedAtTick: Date.now() });
        return true;
    }
    return false;
}

export function mergeFollowerKnowledge(follower, ltm) {
    if (!follower?.knowledgeLedger) return { mergedPOIs: 0 };
    let mergedPOIs = 0;
    const logBook = rootScope.LogBookSystem;
    (follower.knowledgeLedger.knownPOIs || []).forEach(poi => {
        if (ltm) {
            ltm.focusPoiHighlights = ltm.focusPoiHighlights || [];
            if (!ltm.focusPoiHighlights.some(p => p.gx === poi.gx && p.gy === poi.gy)) {
                ltm.focusPoiHighlights.push({ ...poi, source: `Follower:${follower.name}` });
                mergedPOIs++;
            }
        }
        logBook?.recordAdvice?.(null, `[Pawn Memory Merge - ${follower.name}] Shared POI: ${poi.label || 'Landmark'} at (${poi.gx},${poi.gy}).`);
    });
    return { mergedPOIs };
}

export function generateContextualPawnQuip(actor, eventType = 'HARVEST') {
    if (!actor) return null;
    const inc = INCLINATION_CATALOG[actor.inclinationId] || INCLINATION_CATALOG.KINDHEARTED;
    const line = inc.quips?.[eventType] || inc.quips?.FOCUS_POI;
    if (!line) return null;
    return `💬 [${actor.name} · ${inc.label} · ${actor.birthright?.title || 'Wanderer'}]: "${line}"`;
}

function stepOneTileToward(actor, targetGX, targetGY, grid) {
    if (!actor || !grid) return false;
    const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    let best = null;
    let bestDist = Math.hypot(targetGX - actor.gx, targetGY - actor.gy);
    for (const [dx, dy] of dirs) {
        const nx = actor.gx + dx;
        const ny = actor.gy + dy;
        const cell = grid[ny]?.[nx];
        if (!cell || cell.solid) continue;
        const d = Math.hypot(targetGX - nx, targetGY - ny);
        if (d < bestDist) {
            bestDist = d;
            best = { gx: nx, gy: ny, dx, dy };
        }
    }
    if (!best) return false;
    actor.gx = best.gx;
    actor.gy = best.gy;
    actor.facing = VisionEngine.facingFromDelta(best.dx, best.dy, actor.facing);
    return true;
}

export function stepAutonomousActorDecision(actor, ltm) {
    if (!actor || !ltm || actor.alive === false) return null;
    const grid = ltm.grid;
    const leadBlip = (ltm.squadBlips || []).find(b => b.blipId === ltm.selectedBlipId) || (ltm.squadBlips || [])[0];
    if (leadBlip && actor !== leadBlip) {
        actor.isCrouched = Boolean(leadBlip.isCrouched);
        actor.combatPosture = actor.isCrouched ? 'CROUCH_STEALTH' : 'STANDING';
        const aTile = grid?.[actor.gy]?.[actor.gx];
        actor.hiddenInBush = Boolean(actor.isCrouched && (aTile?.isBush || aTile?.tileType === 'MIST_BRUSH' || aTile?.tileType === 'SIPHON_VINE_BUSH' || aTile?.assetTile === 'k'));
    }
    if (actor.controlMode !== 'AUTONOMOUS') return null;

    const incId = actor.inclinationId || 'KINDHEARTED';

    if (incId === 'STRAIGHTFORWARD') {
        const hostile = (ltm.enemyUnits || []).find(e => e.alive && !e.isSupplyCache && !e.isBreakableUrn && VisionEngine.canActorSeeTarget(actor, e, grid).canSee);
        if (hostile) {
            const dist = Math.hypot(hostile.gx - actor.gx, hostile.gy - actor.gy);
            if (dist <= 1.8) {
                const dmg = Math.max(8, Math.round((actor.combatPower || 20) * 0.4));
                hostile.hp = Math.max(0, (hostile.hp || 100) - dmg);
                if (hostile.hp <= 0) hostile.alive = false;
                return { action: 'ENGAGE_HOSTILE', actorId: actor.blipId || actor.id, targetId: hostile.id, dmg, message: `⚔️🤖 [${actor.name} · STRAIGHTFORWARD] Struck [${hostile.name}] for ${dmg} DMG!` };
            }
            if (stepOneTileToward(actor, hostile.gx, hostile.gy, grid)) {
                return { action: 'ADVANCE_ON_HOSTILE', actorId: actor.blipId || actor.id, targetId: hostile.id };
            }
        }
    }

    if ((incId === 'SIMPLE' || incId === 'CALM') && (actor.fatigue || 0) < (incId === 'CALM' ? 0.50 : 0.70)) {
        if (!actor.laborState?.active) {
            let nearestNode = null;
            let bestD = 5.5;
            for (let gy = Math.max(0, actor.gy - 4); gy <= Math.min(19, actor.gy + 4); gy++) {
                for (let gx = Math.max(0, actor.gx - 4); gx <= Math.min(19, actor.gx + 4); gx++) {
                    const c = grid?.[gy]?.[gx];
                    if (c?.harvestable) {
                        const d = Math.hypot(gx - actor.gx, gy - actor.gy);
                        if (d < bestD) { bestD = d; nearestNode = c; }
                    }
                }
            }
            if (nearestNode) {
                if (bestD <= 1.8 && rootScope.GridInteractionEngine?.startLocalHarvest) {
                    const hRes = rootScope.GridInteractionEngine.startLocalHarvest(ltm, actor, nearestNode.gx, nearestNode.gy);
                    return { action: 'AUTONOMOUS_HARVEST', actorId: actor.blipId || actor.id, result: hRes };
                }
                if (stepOneTileToward(actor, nearestNode.gx, nearestNode.gy, grid)) {
                    return { action: 'APPROACH_RESOURCE', actorId: actor.blipId || actor.id, target: { gx: nearestNode.gx, gy: nearestNode.gy } };
                }
            }
        }
    }

    if (incId === 'KINDHEARTED' && leadBlip && leadBlip !== actor) {
        if ((leadBlip.hp || 100) < (leadBlip.maxHp || 100)) {
            leadBlip.hp = Math.min(leadBlip.maxHp || 100, (leadBlip.hp || 100) + 8);
            return { action: 'ASSIST_HEAL', actorId: actor.blipId || actor.id, targetId: leadBlip.blipId, message: `💚🤝 [${actor.name} · KINDHEARTED] Tended ${leadBlip.name}'s wounds (+8 HP)!` };
        }
        if (Math.hypot(leadBlip.gx - actor.gx, leadBlip.gy - actor.gy) > 2.2) {
            stepOneTileToward(actor, leadBlip.gx, leadBlip.gy, grid);
            return { action: 'SHADOW_LEADER', actorId: actor.blipId || actor.id };
        }
    }

    if (leadBlip && leadBlip !== actor && Math.hypot(leadBlip.gx - actor.gx, leadBlip.gy - actor.gy) > 3.0) {
        stepOneTileToward(actor, leadBlip.gx, leadBlip.gy, grid);
        return { action: 'REGROUP_FORMATION', actorId: actor.blipId || actor.id };
    }
    return null;
}

const FOLLOWER_NAMES = ['Sera Vane', 'Torin Ash-Hand', 'Mireille Crow', 'Bramwell Flint', 'Lyra Hollow', 'Corvus Thorne', 'Kaelen Reed'];

export function generateRiftFollowerPool(ltm, count = 3) {
    const house = ltm?.enemyFaction || ltm?.settlementName || 'House Oakheart';
    const seedBase = (ltm?.seed || 1337) + (ltm?.worldX || 2200);
    const pool = [];
    for (let i = 0; i < count; i++) {
        const name = FOLLOWER_NAMES[(seedBase + i) % FOLLOWER_NAMES.length];
        const rolled = rollActorBirthrightAndStats({
            id: `rift_follower_${seedBase}_${i}`,
            name,
            role: i % 2 === 0 ? 'WARDEN' : 'SCOUT',
            faction: house,
            isPlayerSquad: true,
            controlMode: 'AUTONOMOUS',
            hireFuelCost: 4 + (i * 2),
            hireResCost: 6 + (i * 3)
        }, { seed: `${seedBase}::rift::${i}` });

        if (ltm?.grid) {
            for (let gy = 1; gy < 19; gy++) {
                for (let gx = 1; gx < 19; gx++) {
                    const cell = ltm.grid[gy]?.[gx];
                    if (cell?.isCareersBoard || cell?.interiorLootCode) {
                        recordActorKnowledge(rolled, 'knownPOIs', { gx, gy, label: cell.label || cell.interiorLootCode || 'Settlement Landmark' });
                        break;
                    }
                }
                if (rolled.knowledgeLedger.knownPOIs.length >= 2) break;
            }
        }
        pool.push(rolled);
    }
    if (ltm) ltm.riftFollowerPool = pool;
    return pool;
}

export function recruitFollowerIntoSquad(ltm, followerSpec) {
    if (!ltm || !followerSpec) return { success: false, message: 'No active tactical sector or follower.' };
    const lead = (ltm.squadBlips || [])[0] || { gx: 10, gy: 10 };
    const pos = { gx: Math.min(18, Math.max(1, lead.gx + 1)), gy: lead.gy };
    const newBlip = {
        ...followerSpec,
        blipId: `blip_${followerSpec.id}`,
        agentId: followerSpec.id,
        gx: pos.gx,
        gy: pos.gy,
        facing: lead.facing || 'UP',
        color: '#00f0ff',
        ringColor: '#38bdf8',
        stealthActive: true,
        stealthRating: Math.min(98, 48 + (followerSpec.stats?.stealth || 3) * 6),
        ap: 3,
        maxAp: 3,
        fatigue: 0,
        laborTools: { axe: true, pickaxe: true, sickle: true },
        laborState: null,
        controlMode: 'AUTONOMOUS'
    };
    ltm.squadBlips = ltm.squadBlips || [];
    if (!ltm.squadBlips.some(b => b.agentId === newBlip.agentId)) {
        ltm.squadBlips.push(newBlip);
    }
    const mergeRes = mergeFollowerKnowledge(newBlip, ltm);
    const quip = generateContextualPawnQuip(newBlip, 'FOCUS_POI');
    if (quip && Array.isArray(ltm.tacticalLogs)) ltm.tacticalLogs.unshift(quip);
    return {
        success: true,
        follower: newBlip,
        mergedPOIs: mergeRes.mergedPOIs,
        message: `🌀🤝 [HOUSE LINK FORGED] Recruited ${newBlip.name} [${newBlip.birthright?.title} · ${newBlip.inclination?.label} · CA-13 T${newBlip.ca13CarvingTier}${newBlip.fractalBloomApplied ? ' · VOID-BLOOM' : ''}] (Merged ${mergeRes.mergedPOIs} POI(s) into Log Book)!`
    };
}

export const UniversalActorEngine = {
    UNIVERSAL_BIRTHRIGHTS,
    INCLINATION_CATALOG,
    rollActorBirthrightAndStats,
    recordActorKnowledge,
    mergeFollowerKnowledge,
    generateContextualPawnQuip,
    stepAutonomousActorDecision,
    generateRiftFollowerPool,
    recruitFollowerIntoSquad
};

rootScope.UniversalActorEngine = UniversalActorEngine;
export default UniversalActorEngine;


