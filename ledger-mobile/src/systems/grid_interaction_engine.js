/**
 * ============================================================================
 * Dark Forest Engine — 8-Bit Grid Interaction, Crime Witness & Focus Bridge
 * File: src/systems/grid_interaction_engine.js
 *
 * Bridges the 20x20 8-bit tactical grid directly to flagship gameplay loops:
 * 1. Careers Board & Merchant Liaison Quests (5x Proficiency + Log Book)
 * 2. Vision-Cone Witnessed Crimes, GTA6 Pursuit & Wanted Poster Tear-Downs
 * 3. RDR2/GTA6 Eagle-Eye Focus Mode POI & Lost-Actor Scanning
 * 4. In-world Relic/Supply/Lost-Actor Grid Interactions
 *
 * Zero-DOM & Mobile-Safe: resolves canonical systems via rootScope with
 * deterministic built-in fallbacks when running standalone in ledger-mobile.
 * ============================================================================
 */

import { VisionEngine } from './vision_engine.js';
import { PrisonQuarryEngine } from './prison_quarry.js';
import { UniversalActorEngine } from './universal_actor_engine.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

function getBountyEngine(jurisdictionId = null) {
    const recKey = jurisdictionId ? `${jurisdictionId}::player` : null;
    const candidates = [rootScope.BountyEngine, rootScope.SovereignCrimeAndBountyEngine, rootScope._mobileBountyFallback];
    if (recKey) {
        const hit = candidates.find(eng => eng?.offenderRecords?.get?.(recKey));
        if (hit) return hit;
    }
    if (rootScope.SovereignCrimeAndBountyEngine) return rootScope.SovereignCrimeAndBountyEngine;
    if (rootScope.BountyEngine) return rootScope.BountyEngine;
    if (!rootScope._mobileBountyFallback) {
        const records = new Map();
        const HEAT_PER_POSTER = 10;
        const INFAMY = 400;
        const TIERS = [
            { tier: 0, minHeat: 0, id: 'CLEAR', guardBehavior: 'PATROL_NORMAL' },
            { tier: 1, minHeat: 1, id: 'NOTICE_AND_SHADOW', guardBehavior: 'FOLLOW_AND_QUESTION' },
            { tier: 2, minHeat: 100, id: 'DETENTION_CORDON', guardBehavior: 'SURROUND_AND_ARREST' },
            { tier: 3, minHeat: 250, id: 'LETHAL_HOUSE_ENFORCERS', guardBehavior: 'LETHAL_CROSSFIRE_ROADBLOCKS' },
            { tier: 4, minHeat: 400, id: 'INFAMY_4_STAR_LOCKDOWN', guardBehavior: 'CHANCERY_WIDE_MANHUNT' },
            { tier: 5, minHeat: 550, id: 'OPEN_ADVENTURERS_GUILD_CONTRACT', guardBehavior: 'GLOBAL_GUILD_HUNTER_CONVERGENCE' }
        ];
        rootScope._mobileBountyFallback = {
            offenderRecords: records,
            getPursuitTierForHeat(heat = 0) {
                const h = Math.max(0, Number(heat) || 0);
                for (let i = TIERS.length - 1; i >= 0; i--) {
                    if (h >= TIERS[i].minHeat) return TIERS[i];
                }
                return TIERS[0];
            },
            recordCrimeAndRaiseHeat({ jurisdictionId = 'House Oakheart', actorId = 'player', actorName = 'Player', crimeType = 'THEFT', heatAdded = 80 } = {}) {
                const key = `${jurisdictionId}::${actorId}`;
                let rec = records.get(key);
                if (!rec) {
                    rec = {
                        key, jurisdictionId, actorId, actorName, isPlayer: true,
                        currentHeat: 0, previousEveningHeatCheckpoint: 0,
                        postedWantedPosters: 0, previousEveningLoggedPosters: 0,
                        crimesCommitted: [], specialOutfitConcessionRemaining: 1
                    };
                    records.set(key, rec);
                }
                const delta = Math.max(1, Math.floor(Number(heatAdded) || 10));
                rec.currentHeat += delta;
                rec.previousEveningHeatCheckpoint = Math.max(rec.previousEveningHeatCheckpoint, rec.currentHeat);
                rec.postedWantedPosters += Math.max(1, Math.floor(delta / HEAT_PER_POSTER));
                rec.previousEveningLoggedPosters = Math.max(rec.previousEveningLoggedPosters, rec.postedWantedPosters);
                rec.crimesCommitted.push(crimeType);
                return { ok: true, record: rec, pursuitTier: this.getPursuitTierForHeat(rec.currentHeat), visualWantedPostersInVillage: rec.postedWantedPosters };
            },
            tearDownWantedPoster(jurisdictionId = 'House Oakheart', actorId = 'player') {
                const key = `${jurisdictionId}::${actorId}`;
                const rec = records.get(key);
                if (!rec || rec.postedWantedPosters <= 0) return { ok: false, reason: 'No active Wanted Posters found to tear down.' };
                if (rec.currentHeat >= INFAMY) return { ok: false, blockedByInfamyThreshold: true, currentHeat: rec.currentHeat, heatReduced: 0, reason: `Infamy Threshold Reached (${rec.currentHeat} >= ${INFAMY}): poster tear-downs ineffective.` };
                rec.postedWantedPosters = Math.max(0, rec.postedWantedPosters - 1);
                const prev = rec.currentHeat;
                rec.currentHeat = Math.max(0, rec.currentHeat - HEAT_PER_POSTER);
                return { ok: true, currentHeat: rec.currentHeat, heatReduced: prev - rec.currentHeat, remainingPostersOnWalls: rec.postedWantedPosters };
            },
            performSunsetScribeAudit(jurisdictionId = 'House Oakheart', actorId = 'player') {
                const rec = records.get(`${jurisdictionId}::${actorId}`);
                if (!rec) return { ok: false, reason: 'No offender record found for Scribe audit.' };
                const countedAtSunset = rec.postedWantedPosters;
                const previousLogged = rec.previousEveningLoggedPosters;
                if (countedAtSunset === 0 && previousLogged > 0) {
                    rec.postedWantedPosters = previousLogged;
                    rec.currentHeat = rec.previousEveningHeatCheckpoint;
                    return { ok: true, auditOutcome: 'ALL_TORN_DOWN_FULL_LOGGED_QUOTA_RESTORED', countedAtSunset: 0, replenishedPostersCount: rec.postedWantedPosters, recoveredHeat: rec.currentHeat, checkpointHeat: rec.previousEveningHeatCheckpoint };
                }
                if (countedAtSunset > 0 && countedAtSunset < previousLogged) {
                    rec.previousEveningLoggedPosters = countedAtSunset;
                    rec.postedWantedPosters = countedAtSunset;
                    rec.previousEveningHeatCheckpoint = countedAtSunset * HEAT_PER_POSTER;
                    rec.currentHeat = rec.previousEveningHeatCheckpoint;
                    return { ok: true, auditOutcome: 'PARTIAL_TEARDOWN_CHECKPOINT_RATCHETED_DOWN', countedAtSunset, replenishedPostersCount: rec.postedWantedPosters, recoveredHeat: rec.currentHeat, checkpointHeat: rec.previousEveningHeatCheckpoint };
                }
                rec.postedWantedPosters = previousLogged;
                rec.currentHeat = rec.previousEveningHeatCheckpoint;
                return { ok: true, auditOutcome: 'MAINTAINED_PREVIOUS_EVENING_COUNT', countedAtSunset, replenishedPostersCount: rec.postedWantedPosters, recoveredHeat: rec.currentHeat, checkpointHeat: rec.previousEveningHeatCheckpoint };
            },
            useSpecialOutfitChangeConcession(jurisdictionId = 'House Oakheart', actorId = 'player', newOutfit = 'ASHEN_TRAVELER_DISGUISE') {
                const rec = records.get(`${jurisdictionId}::${actorId}`);
                if (!rec) return { ok: false, reason: 'No active heat record for actor.' };
                if (rec.specialOutfitConcessionRemaining <= 0) return { ok: false, concessionExhausted: true, reason: 'You have already used your ONE special outfit-change concession!' };
                const clearedHeat = rec.currentHeat;
                rec.specialOutfitConcessionRemaining = 0;
                rec.currentOutfit = newOutfit;
                rec.currentHeat = 0;
                rec.previousEveningHeatCheckpoint = 0;
                rec.postedWantedPosters = 0;
                rec.previousEveningLoggedPosters = 0;
                return { ok: true, actorId, newOutfit, clearedHeat, currentHeat: 0, specialOutfitConcessionRemaining: 0 };
            }
        };
    }
    return rootScope._mobileBountyFallback;
}

function getLogBookSystem() {
    if (rootScope.LogBookSystem) return rootScope.LogBookSystem;
    if (!rootScope._mobileLogBookFallback) {
        const entries = new Map();
        const entryOrder = [];
        let nextId = 1;
        rootScope._mobileLogBookFallback = {
            entries,
            recordTask(spec = {}) {
                const entryId = spec.questId || `log_entry_${nextId++}`;
                const entry = {
                    entryId,
                    questId: entryId,
                    villageId: spec.villageId || 'oakhaven',
                    villageName: spec.villageName || 'Oakhaven',
                    careerId: spec.careerId || 'hunter',
                    careerName: spec.careerName || 'Hunter',
                    merchantName: spec.merchantName || 'Settlement Factor',
                    title: spec.title || 'Settlement Task',
                    objectiveDescription: spec.objectiveDescription || '',
                    targetItem: spec.targetItem || null,
                    targetSector: spec.targetSector || null,
                    status: spec.status || 'IN_FIELD',
                    hasObjectiveItem: Boolean(spec.hasObjectiveItem),
                    adviceReceived: spec.initialAdvice ? [{ speaker: spec.merchantName || 'Board', advice: spec.initialAdvice }] : []
                };
                entries.set(entryId, entry);
                if (!entryOrder.includes(entryId)) entryOrder.push(entryId);
                return entry;
            },
            updateTaskStatus(questId, status, adviceNote = null, patch = {}) {
                const entry = entries.get(questId);
                if (!entry) return null;
                entry.status = status;
                Object.assign(entry, patch);
                if (adviceNote) entry.adviceReceived.push({ speaker: 'Field Log', advice: adviceNote });
                return entry;
            },
            getLastTaskReminder() {
                for (let i = entryOrder.length - 1; i >= 0; i--) {
                    const e = entries.get(entryOrder[i]);
                    if (e) return e;
                }
                return null;
            },
            getActiveTasks() {
                return entryOrder.map(id => entries.get(id)).filter(e => e && e.status !== 'COMPLETED' && e.status !== 'STOLEN_AND_REDEEMED_BY_HUNTER');
            }
        };
    }
    return rootScope._mobileLogBookFallback;
}

function getCareerBoardSystem() {
    if (rootScope.CareerBoardSystem) return rootScope.CareerBoardSystem;
    if (!rootScope._mobileCareerBoardFallback) {
        const activeContracts = new Map();
        let nextContract = 1;
        const logBook = getLogBookSystem();
        const TIER1 = ['hunter', 'gatherer', 'trapper', 'farmer', 'scribe', 'teacher', 'lorekeeper', 'registrar'];
        rootScope._mobileCareerBoardFallback = {
            activeContracts,
            ensureVillageCareerBoard(villageId = 'oakhaven', villageName = 'Oakhaven') {
                return { villageId, villageName, boardTitle: `${villageName} Village Careers Board`, availableCareers: TIER1 };
            },
            getGatedCareersForPlayer() {
                return { unlockedStandardCareers: TIER1, unlockedHybrids: [] };
            },
            selectCareerOnBoard(villageId, careerId = 'hunter', playerActor = { id: 'player', name: 'Player' }, villageName = 'Oakhaven') {
                const entry = logBook.recordTask({
                    villageId, villageName, careerId, careerName: careerId.toUpperCase(),
                    merchantName: `Master ${careerId} Factor of ${villageName}`,
                    title: `Report to Master ${careerId} Factor`,
                    objectiveDescription: `Seek the ${careerId} Merchant Liaison in ${villageName} for a 5x proficiency contract.`,
                    initialAdvice: `Completing a Career Board contract grants 5x Career Proficiency Points.`,
                    status: 'DIRECTED_TO_MERCHANT'
                });
                return { ok: true, villageId, careerId, directedToMerchant: { careerId, merchantName: entry.merchantName }, logBookEntry: entry };
            },
            acceptCareerQuestFromMerchant(villageId, careerId = 'hunter', playerActor = { id: 'player', name: 'Player' }, targetSector = 'Nearby Ruins', villageName = 'Oakhaven') {
                const contractId = `career_contract_${nextContract++}_${careerId}`;
                const contract = {
                    contractId, villageId, villageName, careerId, careerName: careerId.toUpperCase(),
                    merchantName: `Master ${careerId} Factor of ${villageName}`,
                    title: `${careerId.toUpperCase()} Contract: Recover Monopoly Relic`,
                    targetItemDisplayName: `${careerId} Canonical Specimen`,
                    targetSector, baseProficiencyXP: 60, proficiencyMultiplier: 5.0, expectedProficiencyXP: 300,
                    hasContractDocument: true, hasObjectiveItem: false, status: 'IN_FIELD'
                };
                activeContracts.set(contractId, contract);
                const logEntry = logBook.recordTask({
                    questId: contractId, villageId, villageName, careerId, careerName: contract.careerName,
                    merchantName: contract.merchantName, title: contract.title,
                    objectiveDescription: `Recover [${contract.targetItemDisplayName}] at ${targetSector} and return to ${contract.merchantName}.`,
                    targetItem: contract.targetItemDisplayName, targetSector,
                    initialAdvice: `Watch out for Contract Hunters once you secure the specimen.`, status: 'IN_FIELD'
                });
                return { ok: true, contract, logEntry };
            },
            completeQuestObjectiveInField(contractId) {
                const contract = activeContracts.get(contractId);
                if (!contract || contract.status !== 'IN_FIELD') return { ok: false, reason: 'Contract not in field.' };
                contract.hasObjectiveItem = true;
                contract.status = 'OBJECTIVE_ACQUIRED';
                const logEntry = logBook.updateTaskStatus(contractId, 'OBJECTIVE_ACQUIRED', `Secured [${contract.targetItemDisplayName}]! Return to ${contract.merchantName}.`, { hasObjectiveItem: true });
                return { ok: true, contract, logEntry };
            },
            redeemCareerQuestAtMerchant(contractId) {
                const contract = activeContracts.get(contractId);
                if (!contract || !contract.hasObjectiveItem || contract.status === 'COMPLETED') return { ok: false, reason: 'Cannot redeem contract.' };
                contract.status = 'COMPLETED';
                const awardedXP = contract.baseProficiencyXP * 5;
                const logEntry = logBook.updateTaskStatus(contractId, 'COMPLETED', `Delivered [${contract.targetItemDisplayName}] (+${awardedXP} Proficiency XP, 5x Multiplier).`);
                return { ok: true, contract, proficiencyReward: { awardedXP, multiplierApplied: 5.0 }, logEntry };
            }
        };
    }
    return rootScope._mobileCareerBoardFallback;
}

export function scanLocalPointsOfInterest(ltm, blip) {
    if (!ltm || !Array.isArray(ltm.grid) || !blip) return [];
    const pois = [];
    const focusSys = rootScope.FocusModeSystem;
    const focusAttr = rootScope.CombatSkillsProficiencySystem?.attributes?.get?.('FOCUS');
    const radius = Math.max(4, Math.min(8, 3 + Math.floor((focusAttr?.points || 20) / 40)));

    for (let gy = 0; gy < (ltm.gridHeight || 20); gy++) {
        for (let gx = 0; gx < (ltm.gridWidth || 20); gx++) {
            const dist = Math.hypot(gx - blip.gx, gy - blip.gy);
            if (dist > radius) continue;
            const cell = ltm.grid[gy]?.[gx];
            if (!cell) continue;
            if (cell.interiorLootCode || cell.tileType === 'BLUEPRINT_DOOR' || cell.tileType === 'BARBICAN_GATE' || cell.destructible) {
                const cat = cell.interiorLootCode === 'WANTED_POSTER'
                    ? 'WANTED_POSTER'
                    : (cell.interiorLootCode ? 'QUEST_RELIC' : (cell.destructible ? 'BREAKABLE_PROP' : 'ARCHWAY'));
                pois.push({
                    id: `poi_cell_${gx}_${gy}`,
                    gx, gy,
                    category: cat,
                    label: cell.interiorLootCode || cell.label || cat,
                    distance: Number(dist.toFixed(1))
                });
            }
        }
    }

    (ltm.lostActors || []).forEach(la => {
        if (la.status === 'LOST' && Math.hypot(la.gx - blip.gx, la.gy - blip.gy) <= radius + 2) {
            pois.push({ id: `poi_lost_${la.id}`, gx: la.gx, gy: la.gy, category: 'LOST_ACTOR', label: la.name, distance: Number(Math.hypot(la.gx - blip.gx, la.gy - blip.gy).toFixed(1)) });
        }
    });

    (ltm.villageActors || []).forEach(va => {
        if (va.alive && !va.isGuard && Math.hypot(va.gx - blip.gx, va.gy - blip.gy) <= radius) {
            pois.push({ id: `poi_npc_${va.id}`, gx: va.gx, gy: va.gy, category: 'MERCHANT_LIAISON', label: `${va.name} (${va.role})`, distance: Number(Math.hypot(va.gx - blip.gx, va.gy - blip.gy).toFixed(1)) });
        }
    });

    if (focusSys?.activateFocusMode) {
        focusSys.activateFocusMode(blip.gx, blip.gy);
    }
    return pois;
}

export function toggleLocalFocusMode(ltm, blip) {
    if (!ltm || !blip) return { ok: false, isActive: false, pois: [] };
    ltm.focusModeActive = !ltm.focusModeActive;
    if (ltm.focusModeActive) {
        const pois = scanLocalPointsOfInterest(ltm, blip);
        ltm.focusPoiHighlights = pois;
        return {
            ok: true,
            isActive: true,
            pois,
            message: `🦅👁️ [FOCUS MODE: EAGLE-EYE ACTIVE] Highlighted ${pois.length} Point(s) of Interest (Posters, Relics, Liaisons, Lost Actors) within scan radius.`
        };
    }
    rootScope.FocusModeSystem?.deactivateFocusMode?.();
    ltm.focusPoiHighlights = [];
    return {
        ok: true,
        isActive: false,
        pois: [],
        message: `👁️ [FOCUS MODE DISENGAGED] Restored normal lighting cycle.`
    };
}

export function evaluateCrimeWitnesses(ltm, suspectBlip) {
    if (!ltm || !suspectBlip) return [];
    const witnesses = [];
    const observers = [
        ...(ltm.villageActors || []).filter(a => a.alive),
        ...(ltm.roadTrafficActors || []).filter(r => r.alive),
        ...(ltm.enemyUnits || []).filter(e => e.alive && !e.isSupplyCache && !e.isBreakableUrn)
    ];
    observers.forEach(obs => {
        const seeRes = VisionEngine.canActorSeeTarget(obs, suspectBlip, ltm.grid);
        if (seeRes.canSee) {
            witnesses.push({
                id: obs.id,
                name: obs.name,
                role: obs.role,
                isGuard: Boolean(obs.isGuard),
                distance: Number(seeRes.distance.toFixed(2)),
                facing: obs.facing
            });
        }
    });
    return witnesses;
}

export function commitLocalCrime(ltm, blip, { crimeType = 'PILFER_SUPPLY', heatAdded = 80 } = {}) {
    if (!ltm || !blip) return { success: false, message: 'No active local tactical map or blip.' };
    const witnesses = evaluateCrimeWitnesses(ltm, blip);
    const jurisdictionId = ltm.enemyFaction || ltm.settlementName || 'House Oakheart';
    const bounty = getBountyEngine();

    if (witnesses.length === 0) {
        return {
            success: true,
            spotted: false,
            witnesses: [],
            heatAdded: 0,
            currentHeat: bounty.offenderRecords?.get?.(`${jurisdictionId}::player`)?.currentHeat || 0,
            message: `🥷🕶️ [UNSEEN CRIME (${crimeType})] ${blip.name} acted outside every Guard & Villager's Vision Cone! Zero witnesses -> 0 Heat raised.`
        };
    }

    const crimeRes = bounty.recordCrimeAndRaiseHeat({
        jurisdictionId,
        actorId: 'player',
        actorName: blip.name || 'Player',
        isPlayer: true,
        crimeType,
        heatAdded
    });
    if (crimeRes.record) crimeRes.record.activeHostileManhunt = true;
    const probationBroken = Boolean(ltm.probationMode?.active);
    if (probationBroken) {
        ltm.probationMode.active = false;
        ltm.pendingTerminusRemand = {
            jurisdiction: jurisdictionId,
            heat: crimeRes.record?.currentHeat || heatAdded,
            reason: `Supervised Crime (${crimeType}) under 4★+ Probation`
        };
    }
    ltm.stealthIntact = false;
    witnesses.forEach(w => {
        const va = (ltm.villageActors || []).find(a => a.id === w.id);
        if (va) {
            va.alertState = 'ALERTED';
            UniversalActorEngine.recordActorKnowledge(va, 'knownCrimes', {
                id: `${crimeType}_${blip.gx}_${blip.gy}`,
                crimeType,
                suspectName: blip.name,
                gx: blip.gx,
                gy: blip.gy
            });
            if (va.isGuard) {
                va.pursuitMode = crimeRes.pursuitTier?.guardBehavior || 'FOLLOW_AND_QUESTION';
                va.pursuitTarget = { gx: blip.gx, gy: blip.gy };
            }
        }
    });
    const companion = (ltm.squadBlips || []).find(b => b.blipId !== blip.blipId && b.alive !== false);
    if (companion) {
        const quip = UniversalActorEngine.generateContextualPawnQuip(companion, 'PURSUIT');
        if (quip && Array.isArray(ltm.tacticalLogs)) ltm.tacticalLogs.unshift(quip);
    }
    syncWantedPostersOnGrid(ltm);

    return {
        success: true,
        spotted: true,
        witnesses,
        heatAdded,
        currentHeat: crimeRes.record?.currentHeat || heatAdded,
        pursuitTier: crimeRes.pursuitTier,
        postedWantedPosters: crimeRes.visualWantedPostersInVillage,
        remandToTerminusQuarry: probationBroken,
        message: probationBroken
            ? `⛓️🚨 [PROBATION BREACHED -> REMANDED TO TERMINUS QUARRY!] Supervising Bailiffs caught ${blip.name} committing [${crimeType}]! Heat ${crimeRes.record?.currentHeat} -> Sent to House Terminus Subterranean Prison Quarry!`
            : `🚨👁️ [WITNESSED CRIME: ${crimeType}] Spotted in the Vision Cone of ${witnesses.map(w => `${w.name} (${w.facing})`).join(', ')}! Heat +${heatAdded} -> ${crimeRes.record?.currentHeat} [${crimeRes.pursuitTier?.id}] (${crimeRes.visualWantedPostersInVillage} Wanted Posters posted).`
    };
}

function findNearbyPropCell(ltm, blip, maxDist = 1.5) {
    if (!ltm?.grid || !blip) return null;
    const hits = [];
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            const dist = Math.hypot(dx, dy);
            if (dist > maxDist) continue;
            const gx = blip.gx + dx;
            const gy = blip.gy + dy;
            const cell = ltm.grid[gy]?.[gx];
            if (cell && (cell.isCareersBoard || cell.tileType === 'POSTER_BOARD' || cell.interiorLootCode || cell.structureCode === 'anchor_stone_monolith')) {
                const priority = (cell.isCareersBoard || cell.tileType === 'POSTER_BOARD') ? 3 : (cell.interiorLootCode ? 2 : 1);
                hits.push({ gx, gy, cell, dist, priority });
            }
        }
    }
    if (hits.length === 0) return null;
    hits.sort((a, b) => (a.dist - b.dist) || (b.priority - a.priority));
    return { gx: hits[0].gx, gy: hits[0].gy, cell: hits[0].cell };
}

export function interactAtLocalBlip(ltm, blip, options = {}) {
    if (!ltm || !blip) return { success: false, message: 'No active local tactical map or blip.' };
    const villageId = ltm.settlementId !== null && ltm.settlementId !== undefined ? `village_${ltm.settlementId}` : 'village_oakhaven';
    const villageName = ltm.settlementName || 'Oakhaven';
    const jurisdictionId = ltm.enemyFaction || villageName;
    const careerBoard = getCareerBoardSystem();
    const logBook = getLogBookSystem();
    const bounty = getBountyEngine();
    const playerActor = { id: 'player', name: blip.name || 'Player' };

    const lostMatch = (ltm.lostActors || []).find(a => a.status === 'LOST' && Math.hypot(a.gx - blip.gx, a.gy - blip.gy) <= 1.5);
    if (lostMatch) {
        lostMatch.status = 'ALIVE';
        rootScope.ActorStatusTrackerSystem?.recoverLostActor?.(lostMatch.id, `${villageName} Sector`);
        return {
            success: true,
            interactionType: 'LOST_ACTOR_RESCUED',
            lostActor: lostMatch,
            message: `🕯️🧭 [LOST ACTOR RECOVERED] Rescued [${lostMatch.name}] at (${lostMatch.gx}, ${lostMatch.gy}) and guided them back toward safety!`
        };
    }

    if (ltm.isPrisonQuarry) {
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const c = ltm.grid?.[blip.gy + dy]?.[blip.gx + dx];
                if (c?.isPrisonBed) {
                    if (options.cotChoice) {
                        return PrisonQuarryEngine.interactPrisonCot(ltm, blip, options.cotChoice);
                    }
                    ltm.activePrisonCotModal = {
                        cotCoords: { gx: c.gx, gy: c.gy },
                        sentenceHoursRemaining: ltm.prisonState?.sentenceHoursRemaining || 0
                    };
                    return {
                        success: true,
                        interactionType: 'PRISON_COT_MODAL_OPENED',
                        activePrisonCotModal: ltm.activePrisonCotModal,
                        message: `🛏️⛓️ [PRISONER COT] Choose [Serve Sentence] (${ltm.prisonState?.sentenceHoursRemaining}h left -> Clear Warrant) or [Just Sleep] (Recover Fatigue 0%).`
                    };
                }
                if (c?.isQuarryEscapeGate) {
                    return PrisonQuarryEngine.attemptQuarryLockpickEscape(ltm, blip, options);
                }
            }
        }
    }

    const nearCaravan = (ltm.roadTrafficActors || []).find(c => c.alive && c.isMerchantCaravan && Math.hypot(c.gx - blip.gx, c.gy - blip.gy) <= 1.8);
    if (nearCaravan && rootScope.CaravanLogisticsEngine) {
        if (options.assault) {
            nearCaravan.alive = false;
            return rootScope.CaravanLogisticsEngine.assaultCaravan(nearCaravan, { name: blip.name, isPlayer: true });
        }
        const tRes = rootScope.CaravanLogisticsEngine.tradeWithCaravan(nearCaravan.sourceCaravanId || nearCaravan.id, options);
        if (tRes?.success) return { ...tRes, interactionType: 'CARAVAN_TRADE' };
    }

    const propHit = findNearbyPropCell(ltm, blip, 1.5);
    const rec = bounty.offenderRecords?.get?.(`${jurisdictionId}::player`);
    const hasWantedPosterToTear = Boolean(
        propHit
        && (propHit.cell.interiorLootCode === 'WANTED_POSTER' || propHit.cell.tileType === 'POSTER_BOARD' || options.action === 'TEAR_POSTER')
        && rec && rec.postedWantedPosters > 0
    );

    if (hasWantedPosterToTear) {
        const tearRes = bounty.tearDownWantedPoster(jurisdictionId, 'player');
        if (tearRes.ok) {
            if (propHit.cell.isDynamicWantedPoster) {
                propHit.cell.isDynamicWantedPoster = false;
                if (!propHit.cell.isCareersBoard) propHit.cell.interiorLootCode = null;
            }
            return {
                success: true,
                interactionType: 'POSTER_TORN_DOWN',
                ...tearRes,
                message: `📜✊ [WANTED POSTER TORN DOWN] Pulled down a ${jurisdictionId} warrant notice at (${propHit.gx}, ${propHit.gy})! Heat -${tearRes.heatReduced} -> ${tearRes.currentHeat} (${tearRes.remainingPostersOnWalls} posters remaining).`
            };
        }
        return { success: false, interactionType: 'POSTER_BLOCKED_BY_INFAMY', ...tearRes, message: `🚫📜 ${tearRes.reason}` };
    }

    if (propHit && propHit.cell.isCareersBoard && !options.preferNpc) {
        if (options.careerId) {
            return selectLocalBoardCareer(ltm, blip, options.careerId);
        }
        return openLocalCareersBoardModal(ltm, blip);
    }

    const nearNpc = (ltm.villageActors || []).find(a => a.alive && !a.isGuard && (a.role === 'MERCHANT' || a.role === 'SCRIBE' || a.assignedCareerId) && Math.hypot(a.gx - blip.gx, a.gy - blip.gy) <= 1.8);
    if (nearNpc) {
        const activeContracts = Array.from(careerBoard.activeContracts?.values?.() || []);
        const readyToRedeem = activeContracts.find(c => c.status === 'OBJECTIVE_ACQUIRED');
        if (readyToRedeem) {
            const redRes = careerBoard.redeemCareerQuestAtMerchant(readyToRedeem.contractId, playerActor);
            if (redRes.ok) {
                return {
                    success: true,
                    interactionType: 'CAREER_QUEST_REDEEMED',
                    ...redRes,
                    message: `🏆💼 [5x CAREER QUEST REDEEMED] Delivered [${readyToRedeem.targetItemDisplayName}] to ${nearNpc.name}! Earned +${redRes.proficiencyReward?.awardedXP} Proficiency XP (5x Multiplier)!`
                };
            }
        }
        const careerId = options.careerId || nearNpc.assignedCareerId || (nearNpc.role === 'SCRIBE' ? 'scribe' : 'hunter');
        const questRes = careerBoard.acceptCareerQuestFromMerchant(villageId, careerId, playerActor, `Sector ${ltm.sectorCode || 'SEC-22:21'}`, villageName);
        if (questRes.ok) {
            ltm.directedMerchantPin = null;
            rootScope.FocusModeSystem?.registerItemOfInterest?.({
                label: questRes.contract.targetItemDisplayName,
                category: 'QUEST_ITEM',
                tileX: Math.min(18, blip.gx + 3),
                tileZ: Math.max(1, blip.gy - 2),
                questId: questRes.contract.contractId
            });
            const gridHunter = spawnGridContractHunter(ltm, questRes.contract, blip);
            return {
                success: true,
                interactionType: 'CAREER_QUEST_ACCEPTED',
                ...questRes,
                contractHunter: gridHunter,
                message: `📜💼 [CAREER QUEST ACCEPTED FROM ${nearNpc.name.toUpperCase()}] ${questRes.contract.title} (5x Proficiency Reward: ${questRes.contract.expectedProficiencyXP} XP — Advice: "${questRes.contract.advice || 'Stay sharp.'}" — logged in Log Book). 🗡️ Rival [${gridHunter?.name || 'Contract Hunter'}] began stalking you!`
            };
        }
    }

    if (propHit && (propHit.cell.interiorLootCode === 'WANTED_POSTER' || propHit.cell.tileType === 'POSTER_BOARD' || propHit.cell.isCareersBoard)) {
        if (options.careerId) {
            return selectLocalBoardCareer(ltm, blip, options.careerId);
        }
        return openLocalCareersBoardModal(ltm, blip);
    }

    return completePropOrLogFallback(ltm, propHit, careerBoard, logBook, playerActor, blip);
}

export function openLocalCareersBoardModal(ltm, blip = null) {
    if (!ltm) return { success: false, message: 'No active local tactical map.' };
    const villageId = ltm.settlementId !== null && ltm.settlementId !== undefined ? `village_${ltm.settlementId}` : 'village_oakhaven';
    const villageName = ltm.settlementName || 'Oakhaven';
    const careerBoard = getCareerBoardSystem();
    const board = careerBoard.ensureVillageCareerBoard(villageId, villageName);
    const gated = careerBoard.getGatedCareersForPlayer?.(villageId, {}, {}) || { unlockedStandardCareers: ['hunter', 'gatherer', 'trapper', 'farmer', 'scribe', 'teacher', 'lorekeeper', 'registrar'], unlockedHybrids: [] };

    const unlockedList = (gated.unlockedStandardCareers || []).map(cid => {
        const m = board.merchantsByCareer?.get?.(cid);
        const residentMatch = (ltm.villageActors || []).find(a => a.alive && !a.isGuard && a.assignedCareerId === cid);
        return {
            careerId: cid,
            careerName: m?.careerName || cid.toUpperCase(),
            merchantName: residentMatch?.name || m?.merchantName || `Master ${cid} Factor of ${villageName}`,
            locationQuarter: residentMatch?.locationQuarter || m?.locationQuarter || 'Market Quarter',
            proficiencyMultiplier: m?.proficiencyMultiplier || 5.0,
            expectedXP: (m?.baseProficiencyXP || 55) * (m?.proficiencyMultiplier || 5.0)
        };
    });

    ltm.activeCareerBoardModal = {
        villageId,
        villageName,
        boardTitle: board.boardTitle || `${villageName} Village Careers Board`,
        careers: unlockedList,
        unlockedHybrids: gated.unlockedHybrids || []
    };
    return {
        success: true,
        interactionType: 'CAREER_BOARD_OPENED',
        modal: ltm.activeCareerBoardModal,
        message: `📋 [${ltm.activeCareerBoardModal.boardTitle}] Showing ${unlockedList.length} unlocked career paths (5x Proficiency Contracts).`
    };
}

export function closeLocalCareersBoardModal(ltm) {
    if (ltm) ltm.activeCareerBoardModal = null;
    return { success: true };
}

export function selectLocalBoardCareer(ltm, blip, careerId = 'hunter') {
    if (!ltm) return { success: false, message: 'No active local tactical map.' };
    const villageId = ltm.settlementId !== null && ltm.settlementId !== undefined ? `village_${ltm.settlementId}` : 'village_oakhaven';
    const villageName = ltm.settlementName || 'Oakhaven';
    const careerBoard = getCareerBoardSystem();
    const playerActor = { id: 'player', name: blip?.name || 'Player' };
    const boardRes = careerBoard.selectCareerOnBoard(villageId, careerId, playerActor, villageName);
    ltm.activeCareerBoardModal = null;

    if (!boardRes.ok) {
        return { success: false, message: boardRes.reason || 'Could not select career.' };
    }

    const liaisons = (ltm.villageActors || []).filter(a => a.alive && !a.isGuard);
    const targetNpc = liaisons.find(a => a.assignedCareerId === careerId)
        || liaisons.find(a => a.role === 'MERCHANT')
        || liaisons[0]
        || null;
    if (targetNpc) {
        ltm.directedMerchantPin = {
            npcId: targetNpc.id,
            npcName: targetNpc.name,
            careerId,
            gx: targetNpc.gx,
            gy: targetNpc.gy,
            locationQuarter: targetNpc.locationQuarter || boardRes.directedToMerchant?.locationQuarter || 'Artisan Quarter'
        };
    }

    return {
        success: true,
        interactionType: 'CAREER_BOARD_SELECTED',
        ...boardRes,
        directedMerchantPin: ltm.directedMerchantPin || null,
        message: `📋💼 [VILLAGE CAREERS BOARD] Selected [${careerId.toUpperCase()}] on ${villageName}'s Board! Directed to ${targetNpc?.name || boardRes.directedToMerchant?.merchantName} at (${ltm.directedMerchantPin?.gx ?? '?'}, ${ltm.directedMerchantPin?.gy ?? '?'}) — logged in Log Book.`
    };
}

function getContractHunterSystem() {
    if (rootScope.ContractHunterSystem) return rootScope.ContractHunterSystem;
    if (!rootScope._mobileContractHunterFallback) {
        const activeHunters = new Map();
        const redeemedByHuntersLedger = [];
        let nextId = 1;
        const logBook = getLogBookSystem();
        const NAMES = ['Varek the Crow-Skinner', 'Morwen of the Ash-Tally', 'Kaelen the Claim-Jumper', 'Sable Hound Draven'];
        rootScope._mobileContractHunterFallback = {
            activeHunters,
            redeemedByHuntersLedger,
            spawnHunterWatchingContract(contract, playerActor = { id: 'player', name: 'Player' }) {
                if (!contract?.contractId) return null;
                if (activeHunters.has(contract.contractId)) return activeHunters.get(contract.contractId);
                const hunter = {
                    hunterId: `contract_hunter_${nextId++}`,
                    name: NAMES[nextId % NAMES.length],
                    martial: 22, stealth: 25, hp: 135, maxHp: 135,
                    targetContractId: contract.contractId,
                    targetCareerId: contract.careerId,
                    targetItemDisplayName: contract.targetItemDisplayName,
                    state: 'WATCHING_BOARD',
                    hasStolenContract: false, hasStolenItem: false
                };
                activeHunters.set(contract.contractId, hunter);
                return hunter;
            },
            notifyObjectiveCompleted(contractId) {
                const h = activeHunters.get(contractId);
                if (h && h.state !== 'DEFEATED') h.state = 'AMBUSH_READY';
                return h || null;
            },
            executeHunterAmbush(contractId, playerActor = { id: 'player', name: 'Player', hp: 100 }, options = {}) {
                const h = activeHunters.get(contractId);
                if (!h) return { ok: false, reason: 'No active Contract Hunter.' };
                const contract = getCareerBoardSystem().activeContracts?.get?.(contractId);
                const hunterWins = options.forceOutcome === 'HUNTER_KILLS_PLAYER'
                    ? true
                    : (options.forceOutcome === 'PLAYER_DEFEATED_HUNTER' ? false : (Number(playerActor.hp ?? 100) <= 25));
                if (hunterWins) {
                    h.hasStolenContract = true;
                    h.hasStolenItem = true;
                    h.state = 'REDEEMED_STOLEN_CONTRACT';
                    if (contract) {
                        contract.hasContractDocument = false;
                        contract.hasObjectiveItem = false;
                        contract.status = 'STOLEN_AND_REDEEMED_BY_HUNTER';
                    }
                    logBook.updateTaskStatus?.(contractId, 'STOLEN_BY_HUNTER', `Ambushed by ${h.name}, who stole your contract & item!`, { hasObjectiveItem: false });
                    const rec = { hunterId: h.hunterId, hunterName: h.name, contractId, bountyClaimedByHunter: true };
                    redeemedByHuntersLedger.push(rec);
                    return { ok: true, ambushTriggered: true, outcome: 'HUNTER_KILLED_PLAYER_AND_REDEEMED_CONTRACT', hunter: h, redemptionRecord: rec };
                }
                h.hp = 0;
                h.state = 'DEFEATED';
                logBook.updateTaskStatus?.(contractId, 'OBJECTIVE_ACQUIRED', `Repelled ambush by ${h.name} and protected your contract.`);
                return { ok: true, ambushTriggered: true, outcome: 'PLAYER_DEFEATED_HUNTER_KEPT_CONTRACT', hunter: h };
            }
        };
    }
    return rootScope._mobileContractHunterFallback;
}

function spawnGridContractHunter(ltm, contract, blip) {
    if (!ltm || !contract) return null;
    const chSys = getContractHunterSystem();
    const hunter = chSys.spawnHunterWatchingContract(contract, { id: 'player', name: blip?.name || 'Player' });
    if (!hunter) return null;
    ltm.enemyUnits = ltm.enemyUnits || [];
    const existing = ltm.enemyUnits.find(e => e.isContractHunter && e.targetContractId === contract.contractId);
    if (existing) return existing;

    const sx = (blip?.gx ?? 10) < 10 ? 18 : 1;
    const sy = (blip?.gy ?? 10) < 10 ? 18 : 1;
    const unit = {
        id: `grid_${hunter.hunterId}`,
        hunterId: hunter.hunterId,
        name: `${hunter.name} (Contract Hunter)`,
        faction: 'Rival Contract Hunters',
        role: 'CONTRACT_HUNTER',
        isContractHunter: true,
        targetContractId: contract.contractId,
        hunterState: 'STALKING_AND_TRACKING',
        modelId: 'the_huntsman',
        gx: sx,
        gy: sy,
        facing: VisionEngine.facingFromDelta((blip?.gx ?? 10) - sx, (blip?.gy ?? 10) - sy, 'UP'),
        fovDegrees: 115,
        sightRadius: 6,
        alertState: 'SUSPICIOUS',
        detectedBlipIds: [],
        hp: hunter.hp || 135,
        maxHp: hunter.maxHp || 135,
        poise: 85,
        maxPoise: 100,
        power: 46,
        alertLevel: 40,
        alive: true
    };
    ltm.enemyUnits.push(unit);
    return unit;
}

function activateGridContractHunterAmbush(ltm, contract) {
    if (!ltm || !contract) return null;
    const chSys = getContractHunterSystem();
    chSys.notifyObjectiveCompleted?.(contract.contractId);
    const unit = (ltm.enemyUnits || []).find(e => e.isContractHunter && e.targetContractId === contract.contractId && e.alive);
    if (unit) {
        unit.hunterState = 'AMBUSH_READY';
        unit.alertState = 'ALERTED';
    }
    return unit || null;
}

export function resolveContractHunterAmbush(ltm, blip, options = {}) {
    if (!ltm || !blip) return { success: false, message: 'No active local tactical map.' };
    const pending = ltm.pendingHunterAmbush;
    const unit = (ltm.enemyUnits || []).find(e => e.isContractHunter && e.alive && (!pending || e.id === pending.hunterUnitId));
    if (!unit) return { success: false, message: 'No active Contract Hunter ambush pending.' };

    const chSys = getContractHunterSystem();
    const playerActor = {
        id: 'player',
        name: blip.name || 'Player',
        hp: blip.hp ?? 100,
        martial: Math.round((blip.combatPower || 28) * 0.75),
        survival: 12,
        alive: true
    };
    const res = chSys.executeHunterAmbush(unit.targetContractId, playerActor, options);
    ltm.pendingHunterAmbush = null;

    if (res.outcome === 'HUNTER_KILLED_PLAYER_AND_REDEEMED_CONTRACT') {
        unit.hunterState = 'REDEEMED_STOLEN_CONTRACT';
        unit.alive = false; // Hunter exits sector to redeem stolen contract
        blip.hp = Math.max(1, Math.round((blip.maxHp || 100) * 0.15)); // Incapacitated & stripped in 8-bit game
        return {
            success: true,
            ...res,
            message: `🗡️💀 [AMBUSH LOST — CONTRACT STOLEN!] ${unit.name} overwhelmed ${blip.name}, seized your contract and objective item, and redeemed the reward for themselves!`
        };
    }

    unit.hp = 0;
    unit.alive = false;
    unit.hunterState = 'DEFEATED';
    return {
        success: true,
        ...res,
        message: `⚔️🛡️ [CONTRACT HUNTER REPELLED!] ${blip.name} defeated [${unit.name}] and kept possession of the contract and objective item!`
    };
}

export function resolveGuardIntercept(ltm, blip, choice = 'PAY_FINE') {
    if (!ltm || !blip) return { success: false, message: 'No active local tactical map.' };
    const intercept = ltm.pendingGuardIntercept;
    const jurisdictionId = intercept?.jurisdiction || ltm.enemyFaction || ltm.settlementName || 'House Oakheart';
    const bounty = getBountyEngine();
    const act = String(choice || 'PAY_FINE').toUpperCase();
    ltm.pendingGuardIntercept = null;

    if (act === 'PAY_FINE' || act === 'SUBMIT_FINE') {
        const rec = bounty.offenderRecords?.get?.(`${jurisdictionId}::player`);
        const clearedHeat = rec?.currentHeat || 0;
        if (rec) {
            rec.currentHeat = 0;
            rec.previousEveningHeatCheckpoint = 0;
            rec.postedWantedPosters = 0;
            rec.previousEveningLoggedPosters = 0;
        }
        (ltm.villageActors || []).forEach(g => {
            if (g.isGuard) {
                g.alertState = 'UNAWARE';
                g.pursuitTarget = null;
                g.pursuitMode = null;
            }
        });
        return {
            success: true,
            choice: 'PAY_FINE',
            clearedHeat,
            message: `⚖️🪙 [BAILIFF FINE SETTLED] Paid restitution to ${intercept?.guardName || 'Town Bailiff'}. Cleared ${clearedHeat} Heat and suspended Guard Cordon.`
        };
    }

    if (act === 'SURRENDER_TO_PRISON' || act === 'REMAND_PRISON') {
        const rec = bounty.offenderRecords?.get?.(`${jurisdictionId}::player`);
        const heat = rec?.currentHeat || intercept?.heat || 400;
        ltm.pendingTerminusRemand = {
            jurisdiction: jurisdictionId,
            heat,
            reason: `Surrendered to ${intercept?.guardName || 'Bailiff'}`
        };
        return {
            success: true,
            choice: 'SURRENDER_TO_PRISON',
            remandToTerminusQuarry: true,
            jurisdiction: jurisdictionId,
            heat,
            message: `⛓️⛏️ [REMANDED TO HOUSE TERMINUS PRISON QUARRY] Surrendered to ${intercept?.guardName || 'Bailiff'} (${jurisdictionId}, ${heat} Heat).`
        };
    }

    // RESIST_ESCAPE: escalate pursuit to LETHAL_PURSUIT
    const crimeRes = bounty.recordCrimeAndRaiseHeat({
        jurisdictionId,
        actorId: 'player',
        actorName: blip.name || 'Player',
        isPlayer: true,
        crimeType: 'RESISTING_BAILIFF_ARREST',
        heatAdded: 110
    });
    (ltm.villageActors || []).forEach(g => {
        if (g.isGuard) {
            g.alertState = 'ALERTED';
            g.pursuitMode = crimeRes.pursuitTier?.guardBehavior || 'LETHAL_CROSSFIRE_ROADBLOCKS';
            g.pursuitTarget = { gx: blip.gx, gy: blip.gy };
        }
    });
    return {
        success: true,
        choice: 'RESIST_ESCAPE',
        currentHeat: crimeRes.record?.currentHeat || 0,
        pursuitTier: crimeRes.pursuitTier,
        message: `⚔️🚨 [RESISTED ARREST!] Broke free of ${intercept?.guardName || 'Bailiff'}'s cordon! Heat escalated to ${crimeRes.record?.currentHeat} [${crimeRes.pursuitTier?.id}]!`
    };
}

const FATIGUE_EXHAUSTION_THRESHOLD = 0.70; // Mirrors PersonhoodConstants.FATIGUE_MISHAP_THRESHOLD

function findAdjacentHarvestableTile(ltm, blip) {
    if (!ltm?.grid || !blip) return null;
    const facingVec = VisionEngine.FACING_VECTORS[VisionEngine.normalizeFacing(blip.facing || 'UP')] || VisionEngine.FACING_VECTORS.UP;
    const frontX = blip.gx + facingVec.dx;
    const frontY = blip.gy + facingVec.dy;
    const frontCell = ltm.grid[frontY]?.[frontX];
    if (frontCell?.harvestable) return { gx: frontX, gy: frontY, cell: frontCell };

    const dirs = [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (const [ox, oy] of dirs) {
        const gx = blip.gx + ox;
        const gy = blip.gy + oy;
        const c = ltm.grid[gy]?.[gx];
        if (c?.harvestable) return { gx, gy, cell: c };
    }
    return null;
}

export function startLocalHarvest(ltm, blip, targetGX = null, targetGY = null) {
    if (!ltm || !blip) return { success: false, message: 'No active local tactical map.' };
    let hit = null;
    if (targetGX !== null && targetGX !== undefined && targetGY !== null && targetGY !== undefined) {
        const c = ltm.grid?.[targetGY]?.[targetGX];
        if (c?.harvestable && Math.hypot(targetGX - blip.gx, targetGY - blip.gy) <= 1.8) {
            hit = { gx: targetGX, gy: targetGY, cell: c };
        }
    } else {
        hit = findAdjacentHarvestableTile(ltm, blip);
    }
    if (!hit) {
        return { success: false, message: 'No harvestable resource node within reach.' };
    }

    blip.facing = VisionEngine.facingFromDelta(hit.gx - blip.gx, hit.gy - blip.gy, blip.facing);
    if (!Number.isFinite(Number(hit.cell.harvestHitsRemaining))) {
        hit.cell.harvestHitsMax = hit.cell.harvestHitsMax || 3;
        hit.cell.harvestHitsRemaining = hit.cell.harvestHitsMax;
    }
    blip.laborState = {
        active: true,
        targetGX: hit.gx,
        targetGY: hit.gy,
        tool: hit.cell.harvestTool || 'pickaxe',
        skillId: hit.cell.harvestSkillId || 'gatherer',
        yieldResource: hit.cell.harvestYieldResource || 'Ironbark Dust',
        swingsCompleted: 0,
        yieldsCollected: 0,
        stoppedReason: null
    };
    return executeSingleLaborSwing(ltm, blip);
}

export function executeSingleLaborSwing(ltm, blip) {
    if (!ltm || !blip || !blip.laborState?.active) {
        return { success: false, active: false, message: 'No active labor lock-on.' };
    }
    const labor = blip.laborState;
    const fatigueNow = Number(blip.fatigue || 0);
    if (fatigueNow >= FATIGUE_EXHAUSTION_THRESHOLD) {
        labor.active = false;
        labor.stoppedReason = 'EXHAUSTED_FATIGUE_THRESHOLD';
        return {
            success: false,
            interactionType: 'LABOR_EXHAUSTED',
            exhausted: true,
            stoppedReason: 'EXHAUSTED_FATIGUE_THRESHOLD',
            fatigue: fatigueNow,
            message: `😴⚡ [KENSHI LABOR EXHAUSTED (${Math.round(fatigueNow * 100)}%)] ${blip.name} reached the ${Math.round(FATIGUE_EXHAUSTION_THRESHOLD * 100)}% Fatigue threshold and halted harvesting. Rest to recover!`
        };
    }

    const tile = ltm.grid?.[labor.targetGY]?.[labor.targetGX];
    if (!tile || !tile.harvestable || (tile.harvestHitsRemaining ?? 0) <= 0) {
        labor.active = false;
        labor.stoppedReason = 'NODE_DEPLETED';
        return { success: false, active: false, stoppedReason: 'NODE_DEPLETED', message: 'Resource node already harvested.' };
    }

    ltm.activeToolSwingArc = {
        blipId: blip.blipId,
        gx: blip.gx,
        gy: blip.gy,
        targetGX: labor.targetGX,
        targetGY: labor.targetGY,
        facing: blip.facing,
        tool: labor.tool,
        timestampMs: Date.now()
    };

    const hasTool = blip.laborTools ? (blip.laborTools[labor.tool] !== false) : true;
    const toolMult = hasTool ? 1.0 : 0.5;
    const store = getPlayerDisciplinePointsStore();
    const skillPts = store.get(labor.skillId) ?? 20;
    const swingDamage = Math.max(1, Math.round((1 + Math.floor(skillPts / 55)) * toolMult));

    const evo = rootScope.EvolutionEngine;
    const skillDelta = Number((1.5 * toolMult).toFixed(2));
    const toughDelta = Number((0.8 * toolMult).toFixed(2));
    const meleeDelta = Number((0.5 * toolMult).toFixed(2));
    const nextSkillPts = Math.min(200, Number((skillPts + skillDelta).toFixed(2)));
    const nextToughPts = Math.min(200, Number(((store.get('TOUGHNESS') ?? 20) + toughDelta).toFixed(2)));
    const nextMeleePts = Math.min(200, Number(((store.get('MELEE_ATT') ?? 20) + meleeDelta).toFixed(2)));
    store.set(labor.skillId, nextSkillPts);
    store.set('TOUGHNESS', nextToughPts);
    store.set('MELEE_ATT', nextMeleePts);

    if (evo?.applyKenshiActionGrowth) {
        const attrT = rootScope.CombatSkillsProficiencySystem?.attributes?.get?.('TOUGHNESS');
        const jobS = rootScope.CareerSkillsProficiencySystem?.proficiencies?.get?.(labor.skillId);
        if (attrT) evo.applyKenshiActionGrowth(attrT, { baseActionXP: toughDelta });
        if (jobS) evo.applyKenshiActionGrowth(jobS, { baseActionXP: skillDelta });
    }

    const fatigueGain = Math.max(0.05, Number((0.10 - skillPts * 0.0003).toFixed(3)));
    blip.fatigue = Math.min(1.0, Number((fatigueNow + fatigueGain).toFixed(3)));
    labor.swingsCompleted += 1;

    tile.harvestHitsRemaining = Math.max(0, (tile.harvestHitsRemaining ?? 3) - swingDamage);
    let depleted = false;
    if (tile.harvestHitsRemaining <= 0) {
        depleted = true;
        labor.active = false;
        labor.stoppedReason = 'NODE_DEPLETED';
        labor.yieldsCollected += 3;
        const oldName = tile.label || labor.yieldResource;
        tile.tileType = 'OPEN_GROUND';
        tile.assetTile = 'o';
        tile.assetId = 40;
        tile.solid = false;
        tile.harvestable = false;
        tile.destructible = false;
        tile.sightBlock = 0;
        tile.coverBonus = 5;
        tile.label = `Harvested Remnant (${oldName})`;
        if (rootScope.FacilityEngine) {
            rootScope.FacilityEngine.settlementResources = (rootScope.FacilityEngine.settlementResources || 0) + 3;
        }
        VisionEngine.evaluateSectorVision(ltm);
    }

    const quarryProgress = (ltm.isPrisonQuarry && tile.isQuarryRockPile)
        ? PrisonQuarryEngine.applyQuarryLaborProgress(ltm, 0.5, depleted)
        : null;

    const statusTag = depleted ? `DEPLETED (+3 ${labor.yieldResource})` : `${tile.harvestHitsRemaining}/${tile.harvestHitsMax || 3} hits left`;
    return {
        success: true,
        interactionType: depleted ? 'HARVEST_NODE_DEPLETED' : 'HARVEST_SWING_PROGRESS',
        tool: labor.tool,
        skillId: labor.skillId,
        swingsCompleted: labor.swingsCompleted,
        depleted,
        fatigue: blip.fatigue,
        skillPointsAfter: nextSkillPts,
        toughnessAfter: nextToughPts,
        activeToolSwingArc: ltm.activeToolSwingArc,
        quarryProgress,
        message: `⛏️🌿 [STARDEW SWING × KENSHI LABOR (${labor.tool.toUpperCase()})] ${blip.name} swung at (${labor.targetGX},${labor.targetGY}) -> ${statusTag} | +${skillDelta} ${labor.skillId}, +${toughDelta} TOUGHNESS | Fatigue: ${Math.round(blip.fatigue * 100)}%${quarryProgress ? ` | Sentence: ${quarryProgress.sentenceHoursRemaining}h` : ''}`
    };
}

export function restLocalSquad(ltm) {
    if (!ltm) return { success: false, message: 'No active local tactical map.' };
    (ltm.squadBlips || []).forEach(b => {
        b.fatigue = 0;
        if (b.laborState) b.laborState.active = false;
        b.hp = Math.min(b.maxHp || 100, (b.hp || 100) + 15);
    });
    return {
        success: true,
        fatigue: 0,
        message: `⛺😴 [SQUAD RESTED] Recovered Fatigue to 0% and tended wounds (+15 HP). Ready for work!`
    };
}

function completePropOrLogFallback(ltm, propHit, careerBoard, logBook, playerActor, blip) {
    if (propHit && propHit.cell.interiorLootCode) {
        const activeContracts = Array.from(careerBoard.activeContracts?.values?.() || []);
        const fieldContract = activeContracts.find(c => c.status === 'IN_FIELD');
        if (fieldContract) {
            const compRes = careerBoard.completeQuestObjectiveInField(fieldContract.contractId, playerActor);
            if (compRes.ok) {
                const hunterUnit = activateGridContractHunterAmbush(ltm, fieldContract);
                const ambushWarning = hunterUnit ? ` ⚠️ [${hunterUnit.name}] is closing in for an AMBUSH!` : '';
                return {
                    success: true,
                    interactionType: 'QUEST_OBJECTIVE_SECURED',
                    ...compRes,
                    contractHunter: hunterUnit,
                    message: `📦✅ [QUEST OBJECTIVE SECURED] Recovered [${fieldContract.targetItemDisplayName}] at (${propHit.gx}, ${propHit.gy})! Return to ${fieldContract.merchantName} to claim 5x Proficiency!${ambushWarning}`
                };
            }
        }
        const lootName = propHit.cell.interiorLootCode;
        propHit.cell.interiorLootCode = null;
        return {
            success: true,
            interactionType: 'INTERIOR_RELIC_COLLECTED',
            lootCode: lootName,
            message: `✨📦 [RELIC COLLECTED] Examined and secured [${lootName}] at (${propHit.gx}, ${propHit.gy}).`
        };
    }

    const harvestHit = findAdjacentHarvestableTile(ltm, blip);
    if (harvestHit) {
        return startLocalHarvest(ltm, blip, harvestHit.gx, harvestHit.gy);
    }

    const lastTask = logBook.getLastTaskReminder?.() || logBook.getLastTask?.() || null;
    return {
        success: true,
        interactionType: 'LOG_BOOK_INSPECTED',
        lastTask,
        message: lastTask
            ? `📖 [LOG BOOK] Current Objective: ${lastTask.title} (${lastTask.status})`
            : `🖐️ Nothing directly interactable within 1 tile of (${blip.gx}, ${blip.gy}). Move beside a Wanted Poster, Merchant NPC, or Doorway Relic.`
    };
}

export function syncWantedPostersOnGrid(ltm) {
    if (!ltm || !Array.isArray(ltm.grid)) return 0;
    const jurisdictionId = ltm.enemyFaction || ltm.settlementName || 'House Oakheart';
    const bounty = getBountyEngine(jurisdictionId);
    const rec = bounty.offenderRecords?.get?.(`${jurisdictionId}::player`);
    const wantedCount = Math.max(0, rec?.postedWantedPosters || 0);

    // Clear previously scattered dynamic posters first
    for (let gy = 0; gy < ltm.grid.length; gy++) {
        for (let gx = 0; gx < (ltm.grid[gy]?.length || 0); gx++) {
            const c = ltm.grid[gy][gx];
            if (c?.isDynamicWantedPoster) {
                c.isDynamicWantedPoster = false;
                if (!c.isCareersBoard) c.interiorLootCode = null;
            }
        }
    }

    if (wantedCount <= 0 || ltm.settlementId === null || ltm.settlementId === undefined) return 0;

    // Scatter up to min(10, wantedCount) posters on walkable tiles adjacent to building walls
    const wallNeighbors = [];
    for (let gy = 1; gy < ltm.grid.length - 1; gy++) {
        for (let gx = 1; gx < (ltm.grid[gy]?.length || 0) - 1; gx++) {
            const c = ltm.grid[gy]?.[gx];
            if (!c || c.solid || c.interiorLootCode || c.isCareersBoard || c.tileType === 'BLUEPRINT_DOOR' || c.tileType === 'BARBICAN_GATE') continue;
            const touchesWall = [[0, -1], [1, 0], [0, 1], [-1, 0]].some(([ox, oy]) => {
                const nb = ltm.grid[gy + oy]?.[gx + ox];
                return nb && (nb.tileType === 'BLUEPRINT_WALL' || nb.tileType === 'ROWHOUSE_SOLID' || nb.tileType === 'CURTAIN_WALL');
            });
            if (touchesWall) wallNeighbors.push(c);
        }
    }

    const toPlace = Math.min(10, wantedCount, wallNeighbors.length);
    for (let i = 0; i < toPlace; i++) {
        const idx = Math.floor((i * wallNeighbors.length) / toPlace);
        const cell = wallNeighbors[idx];
        if (cell) {
            cell.isDynamicWantedPoster = true;
            cell.interiorLootCode = 'WANTED_POSTER';
            cell.interactive = true;
        }
    }
    return toPlace;
}

export function runSunsetScribeAudit(ltm) {
    if (!ltm) return { ok: false, reason: 'No active local tactical map.' };
    const jurisdictionId = ltm.enemyFaction || ltm.settlementName || 'House Oakheart';
    const bounty = getBountyEngine(jurisdictionId);
    const res = bounty.performSunsetScribeAudit(jurisdictionId, 'player');
    if (res.ok) {
        const placed = syncWantedPostersOnGrid(ltm);
        ltm.lastSunsetAuditSummary = {
            ...res,
            jurisdictionId,
            placedOnGrid: placed
        };
    }
    return res;
}

export function useLocalOutfitChangeConcession(ltm, blip, newOutfit = 'ASHEN_TRAVELER_DISGUISE') {
    if (!ltm) return { ok: false, reason: 'No active local tactical map.' };
    const jurisdictionId = ltm.enemyFaction || ltm.settlementName || 'House Oakheart';
    const bounty = getBountyEngine(jurisdictionId);
    const res = bounty.useSpecialOutfitChangeConcession(jurisdictionId, 'player', newOutfit);
    if (!res.ok) return res;

    if (blip) blip.currentOutfit = newOutfit;
    ltm.pendingGuardIntercept = null;
    (ltm.villageActors || []).forEach(g => {
        if (g.isGuard) {
            g.alertState = 'UNAWARE';
            g.pursuitMode = null;
            g.pursuitTarget = null;
        }
    });
    syncWantedPostersOnGrid(ltm);
    return {
        ...res,
        message: `🎭🧥 [ONE-TIME OUTFIT CHANGE CONCESSION USED] Changed into [${newOutfit}]! Dropped ${res.clearedHeat} Heat in ${jurisdictionId} and removed all active Wanted Posters!`
    };
}

const SETTLEMENT_ID_TO_MASTERY_KEY = Object.freeze({
    0: 'obsidian_citadel', 1: 'oakhaven', 2: 'gallows_hill', 3: 'mires_edge',
    4: 'iron_slag_engine', 5: 'hollow_creek', 6: 'ashen_hold', 7: 'obsidian_citadel',
    8: 'the_rookery', 9: 'widows_web', 10: 'thornvale', 11: 'gloomhaven',
    12: 'duskendale', 13: 'grimsby', 14: 'iron_retort', 15: 'scorched_bastion',
    16: 'bleakmire', 17: 'drowned_keep', 18: 'cullfield', 19: 'worlds_end_gate',
    20: 'aegis_rest'
});

const TRACKED_TRAINABLE_DISCIPLINES = [
    { id: 'evasive_footwork_skirmish', label: 'Evasive Footwork & Mist Skirmish', kind: 'COMBAT' },
    { id: 'heavy_cleaver_mastery', label: 'Heavy Cleaver & Great-Blade', kind: 'COMBAT' },
    { id: 'FOCUS', label: "Seeker's Sensory Focus (Eagle-Eye)", kind: 'ATTRIBUTE' },
    { id: 'MELEE_ATT', label: 'Melee Attack Precision', kind: 'ATTRIBUTE' },
    { id: 'STEALTH', label: 'Shadow Concealment & Stealth', kind: 'ATTRIBUTE' },
    { id: 'hunter', label: 'Apex Hunting & Flaying', kind: 'CAREER' },
    { id: 'alchemist', label: 'Pre-Fuel Matrix Alchemy', kind: 'CAREER' },
    { id: 'blacksmith', label: 'Anchor-Chain Blacksmithing', kind: 'CAREER' }
];

function getMasteryEngine() {
    if (rootScope.VillageMasteryEngine) return rootScope.VillageMasteryEngine;
    if (!rootScope._mobileMasteryFallback) {
        const TRUE_SEATS = {
            oakhaven: ['evasive_footwork_skirmish'],
            grimsby: ['blacksmith', 'heavy_cleaver_mastery'],
            gloomhaven: ['FOCUS', 'cartographer', 'scholar'],
            duskendale: ['MELEE_ATT', 'dueling_blade_riposte'],
            the_rookery: ['STEALTH', 'DODGE', 'info_broker'],
            cullfield: ['hunter', 'SURVIVAL'],
            iron_retort: ['alchemist', 'merchant'],
            obsidian_citadel: ['LORE', 'POISE', 'registrar']
        };
        const NAMES = {
            obsidian_citadel: 'Obsidian Citadel', oakhaven: 'Oakhaven', grimsby: 'Grimsby',
            gloomhaven: 'Gloomhaven', duskendale: 'Duskendale', the_rookery: 'The Rookery',
            cullfield: 'Cullfield', iron_retort: 'The Iron Retort'
        };
        rootScope._mobileMasteryFallback = {
            findTrueMasterVillage(disciplineId) {
                for (const [vid, list] of Object.entries(TRUE_SEATS)) {
                    if (list.includes(disciplineId)) return { found: true, villageId: vid, villageName: NAMES[vid] || vid, house: 'Seat House', maxTrainablePoints: 150 };
                }
                return { found: true, villageId: 'obsidian_citadel', villageName: 'Obsidian Citadel', house: 'House Aethel', maxTrainablePoints: 150 };
            },
            getVillageMasteryForDiscipline(villageId, disciplineId) {
                if (TRUE_SEATS[villageId]?.includes(disciplineId)) return { villageId, villageName: NAMES[villageId] || villageId, isTrueMaster: true, tierLabel: 'True Master of the Realm (75% Cap)', maxTrainablePoints: 150, globalMaxCeiling: 200 };
                const caps = [60, 95, 125];
                const hash = Array.from(`${villageId}:${disciplineId}`).reduce((a, c) => a + c.charCodeAt(0), 0);
                const cap = caps[hash % caps.length];
                return { villageId, villageName: NAMES[villageId] || villageId, isTrueMaster: false, tierLabel: cap === 125 ? 'Master Artisan' : (cap === 95 ? 'Journeyman Lodge' : 'Apprentice Hall'), maxTrainablePoints: cap, globalMaxCeiling: 200 };
            },
            trainWithVillageMaster(villageId, disciplineId, currentPoints = 0, pointsRequested = 10) {
                const cur = Math.max(0, Math.min(200, Number(currentPoints) || 0));
                const m = this.getVillageMasteryForDiscipline(villageId, disciplineId);
                const tm = this.findTrueMasterVillage(disciplineId);
                if (cur >= 150) return { ok: false, cappedByTrueMasterLimit: true, currentPoints: cur, newPoints: cur, pointsGained: 0, trueMasterCap: 150, reason: `True Master Ceiling Reached (150/200 — 75%): Final 25% (151–200) requires live Field Crucibles.` };
                if (cur >= m.maxTrainablePoints) return { ok: false, cappedByLocalVillageMastery: true, currentPoints: cur, newPoints: cur, pointsGained: 0, villageCap: m.maxTrainablePoints, trueMasterVillage: tm, reason: `Local Village Mastery Cap Reached (${m.maxTrainablePoints}/200): Travel to ${tm.villageName} to train up to 150.` };
                const next = Math.min(m.maxTrainablePoints, cur + Math.max(1, Number(pointsRequested) || 1));
                return { ok: true, villageId, disciplineId, isTrueMasterVillage: m.isTrueMaster, currentPoints: cur, newPoints: next, pointsGained: next - cur, villageCap: m.maxTrainablePoints, trueMasterCap: 150, trueMasterVillage: tm };
            },
            applyFieldExperienceBeyondMasterCap(disciplineId, currentPoints = 150, fieldGain = 8) {
                const cur = Math.max(0, Math.min(200, Number(currentPoints) || 0));
                const next = Math.min(200, cur + Math.max(1, Number(fieldGain) || 1));
                return { ok: true, disciplineId, previousPoints: cur, newPoints: next, pointsGained: next - cur, exceededTrueMasterCap: next > 150, reached200Ceiling: next === 200 };
            }
        };
    }
    return rootScope._mobileMasteryFallback;
}

function getPlayerDisciplinePointsStore() {
    if (!rootScope._playerDisciplinePoints) {
        rootScope._playerDisciplinePoints = new Map();
    }
    return rootScope._playerDisciplinePoints;
}

export function openLocalTrainerModal(ltm, blip = null) {
    if (!ltm) return { success: false, message: 'No active local tactical map.' };
    const mastery = getMasteryEngine();
    const villageKey = SETTLEMENT_ID_TO_MASTERY_KEY[Number(ltm.settlementId ?? 1)] || 'oakhaven';
    const store = getPlayerDisciplinePointsStore();
    const disciplines = TRACKED_TRAINABLE_DISCIPLINES.map(d => {
        const pts = store.get(d.id) ?? 20;
        const info = mastery.getVillageMasteryForDiscipline(villageKey, d.id);
        const tm = mastery.findTrueMasterVillage(d.id);
        return {
            ...d,
            points: pts,
            maxCeiling: 200,
            trueMasterCap: 150,
            localCap: info.maxTrainablePoints,
            tierLabel: info.tierLabel,
            isTrueMasterHere: Boolean(info.isTrueMaster),
            trueMasterVillageName: tm.villageName,
            requiresCrucible: pts >= 150
        };
    });
    ltm.activeTrainerModal = {
        villageKey,
        villageName: ltm.settlementName || 'Oakhaven',
        disciplines,
        lastMessage: ltm.activeTrainerModal?.lastMessage || null
    };
    return { success: true, modal: ltm.activeTrainerModal, message: `🎓 [${ltm.activeTrainerModal.villageName} Mastery & Trainers] Loaded ${disciplines.length} disciplines (True Master Cap: 150/200).` };
}

export function closeLocalTrainerModal(ltm) {
    if (ltm) ltm.activeTrainerModal = null;
    return { success: true };
}

export function trainDisciplineAtCurrentVillage(ltm, blip, disciplineId = 'evasive_footwork_skirmish', pointsRequested = 25) {
    if (!ltm) return { success: false, message: 'No active local tactical map.' };
    const mastery = getMasteryEngine();
    const villageKey = SETTLEMENT_ID_TO_MASTERY_KEY[Number(ltm.settlementId ?? 1)] || 'oakhaven';
    const store = getPlayerDisciplinePointsStore();
    const current = store.get(disciplineId) ?? 20;
    const res = mastery.trainWithVillageMaster(villageKey, disciplineId, current, pointsRequested);
    if (res.ok) {
        store.set(disciplineId, res.newPoints);
        const msg = `🎓✅ [TRAINED ${disciplineId.toUpperCase()}] ${current} ➔ ${res.newPoints}/200 (Local Cap: ${res.villageCap}/200${res.isTrueMasterVillage ? ' — TRUE MASTER SEAT' : ` • True Master at ${res.trueMasterVillage?.villageName}`}).`;
        openLocalTrainerModal(ltm, blip);
        if (ltm.activeTrainerModal) ltm.activeTrainerModal.lastMessage = msg;
        return { success: true, ...res, message: msg };
    }
    const errMsg = `🔒🎓 ${res.reason}`;
    openLocalTrainerModal(ltm, blip);
    if (ltm.activeTrainerModal) ltm.activeTrainerModal.lastMessage = errMsg;
    return { success: false, ...res, message: errMsg };
}

export function applyFieldCrucibleBreakthrough(ltm, blip, disciplineId = 'evasive_footwork_skirmish', crucibleLabel = 'Fractal Cascade / Hunter Crucible', gain = 15) {
    const mastery = getMasteryEngine();
    const store = getPlayerDisciplinePointsStore();
    const current = store.get(disciplineId) ?? 150;
    const res = mastery.applyFieldExperienceBeyondMasterCap(disciplineId, current, gain);
    if (res.ok) {
        store.set(disciplineId, res.newPoints);
        const msg = `🔥⚔️ [FIELD CRUCIBLE BREAKTHROUGH (${crucibleLabel})] ${disciplineId.toUpperCase()} forged beyond 75% Master Cap: ${current} ➔ ${res.newPoints}/200!`;
        if (ltm?.activeTrainerModal) {
            openLocalTrainerModal(ltm, blip);
            ltm.activeTrainerModal.lastMessage = msg;
        }
        return { success: true, ...res, message: msg };
    }
    return { success: false, ...res };
}

function getGuildQuestSystem(ltm) {
    if (rootScope.AdventurerGuildQuestSystem) {
        if (rootScope.AdventurerGuildQuestSystem.getOpenQuests().length === 0) {
            rootScope.AdventurerGuildQuestSystem.issueCascadeContracts({
                cascadeId: `cascade_local_${ltm?.seed || 101}`,
                dayIn14DayCycle: 7,
                epicenter: { tileKey: ltm?.sectorCode || 'SEC-22:21', gx: 14, gy: 5 },
                spreadMetrics: { affectedTileCount: 32 },
                displacedActors: [
                    { actorId: 'disp_wayfarer_1', actorName: 'Lost Surveyor Thorne', originTileKey: 'SEC-21:20', displacedToTileKey: ltm?.sectorCode || 'SEC-22:21', displacedToCoords: { gx: 16, gy: 14 } }
                ]
            });
        }
        return rootScope.AdventurerGuildQuestSystem;
    }
    if (!rootScope._mobileGuildQuestFallback) {
        const quests = new Map();
        const seedSec = ltm?.sectorCode || 'SEC-22:21';
        quests.set('guild_sar_local_1', {
            id: 'guild_sar_local_1', questType: 'SEARCH_AND_RECOVERY', status: 'OPEN',
            title: 'Search & Recovery: Locate Missing Surveyor Thorne (Alive or Dead)',
            briefing: `Vanished during a Fractal Cascade near ${seedSec}. Recover alive or retrieve tally shard.`,
            rewards: { barrier_fuel: 14, ironbark_dust: 18 }
        });
        quests.set('guild_inv_local_1', {
            id: 'guild_inv_local_1', questType: 'CASCADE_INVESTIGATION', status: 'OPEN',
            title: `Anomaly Forensics: Investigate Fractal Shear at ${seedSec}`,
            briefing: `Survey the shattered epicenter to mint a 5-Property Fact Dossier for the Editor of Reality.`,
            rewards: { basalt_tablets: 16, barrier_fuel: 18, mintsFactDossier: true }
        });
        rootScope._mobileGuildQuestFallback = {
            quests,
            getOpenQuests() { return Array.from(quests.values()).filter(q => q.status === 'OPEN'); },
            executeSearchAndRecoveryQuest(qid) {
                const q = quests.get(qid);
                if (!q || q.status === 'COMPLETED') return { ok: false, reason: 'Quest not open.' };
                q.status = 'COMPLETED';
                return { ok: true, quest: q, outcome: { resolutionState: 'RECOVERED_ALIVE', rewardsGranted: q.rewards } };
            },
            executeCascadeInvestigationQuest(qid) {
                const q = quests.get(qid);
                if (!q || q.status === 'COMPLETED') return { ok: false, reason: 'Quest not open.' };
                q.status = 'COMPLETED';
                const factDossier = rootScope.RealityEditorVault?.discoverFact?.({
                    title: `Forensic Anomaly Dossier: Fractal Shear (${seedSec})`,
                    source: `Adventurers Guild Field Forensics (${seedSec})`,
                    valueFuel: 18, valueRes: 16,
                    riskDesc: 'Exposes mass-mortality triggers behind out-of-cycle Fractal Cascades.'
                }) || { id: `fact_guild_${Date.now()}`, title: `Forensic Anomaly Dossier: Fractal Shear (${seedSec})` };
                return { ok: true, quest: q, factDossier, rewardsGranted: q.rewards };
            }
        };
    }
    return rootScope._mobileGuildQuestFallback;
}

export function openLocalGuildBoardModal(ltm) {
    if (!ltm) return { success: false, message: 'No active local tactical map.' };
    const guild = getGuildQuestSystem(ltm);
    const openQuests = guild.getOpenQuests?.() || [];
    ltm.activeGuildBoardModal = {
        settlementName: ltm.settlementName || 'Guild Outpost',
        openQuests: openQuests.map(q => ({
            id: q.id, questType: q.questType, title: q.title, briefing: q.briefing, status: q.status, rewards: q.rewards
        })),
        lastMessage: ltm.activeGuildBoardModal?.lastMessage || null
    };
    return { success: true, modal: ltm.activeGuildBoardModal, message: `⚔️📜 [ADVENTURERS GUILD BOARD] ${openQuests.length} open contract(s) ready.` };
}

export function closeLocalGuildBoardModal(ltm) {
    if (ltm) ltm.activeGuildBoardModal = null;
    return { success: true };
}

export function executeLocalGuildContract(ltm, blip, questId) {
    if (!ltm) return { success: false, message: 'No active local tactical map.' };
    const guild = getGuildQuestSystem(ltm);
    const q = guild.quests?.get?.(questId);
    if (!q) return { success: false, message: `Guild contract ${questId} not found.` };
    const adventurer = { id: blip?.agentId || 'player_adventurer', name: blip?.name || 'Adventurer', role: 'adventurer_dispatch', survival: 18, supplies: 20 };
    const res = q.questType === 'CASCADE_INVESTIGATION'
        ? guild.executeCascadeInvestigationQuest(questId, adventurer)
        : guild.executeSearchAndRecoveryQuest(questId, adventurer);
    if (res.ok && res.factDossier && rootScope.RealityEditorVault && !rootScope.RealityEditorVault.facts?.some(f => f.id === res.factDossier.id)) {
        rootScope.RealityEditorVault.discoverFact({
            id: res.factDossier.id,
            title: res.factDossier.title,
            source: res.factDossier.source?.originType || 'Guild Forensics',
            valueFuel: 18, valueRes: 16,
            riskDesc: res.factDossier.risk?.consequenceIfPublished || 'Exposes hidden Cascade forensics.'
        });
    }
    const msg = res.ok
        ? `⚔️✅ [GUILD CONTRACT COMPLETE] ${q.title}${res.factDossier ? ` — Minted Fact Dossier [${res.factDossier.title}] to Truth Vault!` : ` — Outcome: ${res.outcome?.resolutionState}`}`
        : `🚫 ${res.reason}`;
    openLocalGuildBoardModal(ltm);
    if (ltm.activeGuildBoardModal) ltm.activeGuildBoardModal.lastMessage = msg;
    return { success: Boolean(res.ok), ...res, message: msg };
}

export function openLocalTruthVaultModal(ltm) {
    if (!ltm) return { success: false, message: 'No active local tactical map.' };
    const vault = rootScope.RealityEditorVault;
    const facts = (vault?.facts || []).map(f => ({
        id: f.id, title: f.title, source: f.source, owner: f.owner,
        targetHouse: f.targetHouse, valueFuel: f.valueFuel, valueRes: f.valueRes,
        costPaid: f.costPaid, riskDesc: f.riskDesc, credibility: f.credibility
    }));
    ltm.activeTruthVaultModal = {
        facts,
        resolvedCount: vault?.resolvedHistory?.length || 0,
        worldQualities: { ...(vault?.worldQualities || {}) },
        lastMessage: ltm.activeTruthVaultModal?.lastMessage || null
    };
    return { success: true, modal: ltm.activeTruthVaultModal, message: `👁️📜 [TRUTH VAULT] ${facts.length} 5-Property Fact Dossier(s) ready for Editor of Reality action.` };
}

export function closeLocalTruthVaultModal(ltm) {
    if (ltm) ltm.activeTruthVaultModal = null;
    return { success: true };
}

export function resolveLocalFactDossier(ltm, factId, verb = 'ARCHIVE') {
    if (!ltm) return { success: false, message: 'No active local tactical map.' };
    const vault = rootScope.RealityEditorVault;
    if (!vault?.resolveFact) return { success: false, message: 'RealityEditorVault unavailable.' };
    const res = vault.resolveFact(factId, verb);
    openLocalTruthVaultModal(ltm);
    if (ltm.activeTruthVaultModal && res?.message) ltm.activeTruthVaultModal.lastMessage = res.message;
    return res;
}

export function toggleBlipControlMode(ltm, blipId = null) {
    if (!ltm) return { success: false, message: 'No active tactical sector.' };
    const id = blipId || ltm.selectedBlipId;
    const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
    if (!blip) return { success: false, message: 'No squad actor found.' };
    blip.controlMode = blip.controlMode === 'AUTONOMOUS' ? 'DIRECT' : 'AUTONOMOUS';
    const modeDesc = blip.controlMode === 'AUTONOMOUS'
        ? `🤖 AUTONOMOUS (${blip.inclination?.label || 'Kindhearted'} AI active)`
        : '🎮 DIRECT CONTROL (Manual input)';
    return {
        success: true,
        blipId: blip.blipId,
        controlMode: blip.controlMode,
        message: `🔁 [${blip.name}] switched to ${modeDesc}.`
    };
}

export function openLocalFollowerRiftModal(ltm) {
    if (!ltm) return { success: false, message: 'No active tactical sector.' };
    const pool = (Array.isArray(ltm.riftFollowerPool) && ltm.riftFollowerPool.length > 0)
        ? ltm.riftFollowerPool
        : UniversalActorEngine.generateRiftFollowerPool(ltm, 3);
    ltm.activeFollowerRiftModal = {
        settlementName: ltm.settlementName || 'Wilderness Camp',
        houseName: ltm.enemyFaction || 'Free Company',
        candidates: pool,
        lastMessage: null
    };
    return { success: true, modal: ltm.activeFollowerRiftModal };
}

export function closeLocalFollowerRiftModal(ltm) {
    if (ltm) ltm.activeFollowerRiftModal = null;
    return { success: true };
}

export function recruitLocalRiftFollower(ltm, followerId) {
    if (!ltm) return { success: false, message: 'No active tactical sector.' };
    const pool = ltm.riftFollowerPool || UniversalActorEngine.generateRiftFollowerPool(ltm, 3);
    const candidate = pool.find(c => c.id === followerId) || pool[0];
    if (!candidate) return { success: false, message: 'Follower candidate unavailable.' };
    const res = UniversalActorEngine.recruitFollowerIntoSquad(ltm, candidate);
    if (res.success && ltm.activeFollowerRiftModal) {
        ltm.activeFollowerRiftModal.lastMessage = res.message;
        ltm.activeFollowerRiftModal.candidates = pool.filter(c => c.id !== candidate.id);
        ltm.riftFollowerPool = ltm.activeFollowerRiftModal.candidates;
    }
    return res;
}

export function getGridHudSummary(ltm) {
    const jurisdictionId = ltm?.enemyFaction || ltm?.settlementName || 'House Oakheart';
    const bounty = getBountyEngine(jurisdictionId);
    const rec = bounty.offenderRecords?.get?.(`${jurisdictionId}::player`);
    const heat = rec?.currentHeat || 0;
    const tier = bounty.getPursuitTierForHeat(heat);
    const tierNum = tier?.tier ?? 0;
    const starDisplay = '★'.repeat(tierNum) + '☆'.repeat(Math.max(0, 5 - tierNum));
    const logBook = getLogBookSystem();
    const lastTask = logBook.getLastTaskReminder?.() || logBook.getLastTask?.() || null;
    return {
        jurisdictionId,
        heat,
        pursuitTier: tier?.id || 'CLEAR',
        pursuitTierNumber: tierNum,
        starDisplay,
        infamyLocked: heat >= 400,
        postedWantedPosters: rec?.postedWantedPosters || 0,
        previousEveningHeatCheckpoint: rec?.previousEveningHeatCheckpoint || 0,
        specialOutfitConcessionRemaining: rec?.specialOutfitConcessionRemaining ?? 1,
        lastSunsetAuditSummary: ltm?.lastSunsetAuditSummary || null,
        focusModeActive: Boolean(ltm?.focusModeActive),
        focusPoiCount: (ltm?.focusPoiHighlights || []).length,
        pendingHunterAmbush: ltm?.pendingHunterAmbush || null,
        pendingGuardIntercept: ltm?.pendingGuardIntercept || null,
        activeCareerBoardModal: ltm?.activeCareerBoardModal || null,
        activeTrainerModal: ltm?.activeTrainerModal || null,
        activeGuildBoardModal: ltm?.activeGuildBoardModal || null,
        activeTruthVaultModal: ltm?.activeTruthVaultModal || null,
        activeFollowerRiftModal: ltm?.activeFollowerRiftModal || null,
        directedMerchantPin: ltm?.directedMerchantPin || null,
        probationMode: ltm?.probationMode || null,
        isPrisonQuarry: Boolean(ltm?.isPrisonQuarry),
        prisonState: ltm?.prisonState || null,
        activePrisonCotModal: ltm?.activePrisonCotModal || null,
        pendingTerminusRemand: ltm?.pendingTerminusRemand || null,
        fatiguePct: Math.round(((ltm?.squadBlips || []).find(b => b.blipId === ltm?.selectedBlipId)?.fatigue || 0) * 100),
        activeLaborState: (ltm?.squadBlips || []).find(b => b.blipId === ltm?.selectedBlipId)?.laborState || null,
        lastTaskTitle: lastTask?.title || 'Explore & Survey Sector',
        lastTaskStatus: lastTask?.status || 'READY'
    };
}

export const GridInteractionEngine = {
    scanLocalPointsOfInterest,
    toggleLocalFocusMode,
    evaluateCrimeWitnesses,
    commitLocalCrime,
    syncWantedPostersOnGrid,
    runSunsetScribeAudit,
    useLocalOutfitChangeConcession,
    interactAtLocalBlip,
    startLocalHarvest,
    executeSingleLaborSwing,
    restLocalSquad,
    openLocalCareersBoardModal,
    closeLocalCareersBoardModal,
    selectLocalBoardCareer,
    openLocalTrainerModal,
    closeLocalTrainerModal,
    trainDisciplineAtCurrentVillage,
    applyFieldCrucibleBreakthrough,
    openLocalGuildBoardModal,
    closeLocalGuildBoardModal,
    executeLocalGuildContract,
    openLocalTruthVaultModal,
    closeLocalTruthVaultModal,
    resolveLocalFactDossier,
    resolveContractHunterAmbush,
    resolveGuardIntercept,
    toggleBlipControlMode,
    openLocalFollowerRiftModal,
    closeLocalFollowerRiftModal,
    recruitLocalRiftFollower,
    getGridHudSummary
};

rootScope.GridInteractionEngine = GridInteractionEngine;
export default GridInteractionEngine;

