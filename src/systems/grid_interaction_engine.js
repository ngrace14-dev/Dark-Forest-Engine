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
    ltm.stealthIntact = false;
    witnesses.forEach(w => {
        const va = (ltm.villageActors || []).find(a => a.id === w.id);
        if (va) {
            va.alertState = 'ALERTED';
            if (va.isGuard) {
                va.pursuitMode = crimeRes.pursuitTier?.guardBehavior || 'FOLLOW_AND_QUESTION';
                va.pursuitTarget = { gx: blip.gx, gy: blip.gy };
            }
        }
    });
    syncWantedPostersOnGrid(ltm);

    return {
        success: true,
        spotted: true,
        witnesses,
        heatAdded,
        currentHeat: crimeRes.record?.currentHeat || heatAdded,
        pursuitTier: crimeRes.pursuitTier,
        postedWantedPosters: crimeRes.visualWantedPostersInVillage,
        message: `🚨👁️ [WITNESSED CRIME: ${crimeType}] Spotted in the Vision Cone of ${witnesses.map(w => `${w.name} (${w.facing})`).join(', ')}! Heat +${heatAdded} -> ${crimeRes.record?.currentHeat} [${crimeRes.pursuitTier?.id}] (${crimeRes.visualWantedPostersInVillage} Wanted Posters posted).`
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
        directedMerchantPin: ltm?.directedMerchantPin || null,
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
    openLocalCareersBoardModal,
    closeLocalCareersBoardModal,
    selectLocalBoardCareer,
    resolveContractHunterAmbush,
    resolveGuardIntercept,
    getGridHudSummary
};

rootScope.GridInteractionEngine = GridInteractionEngine;
export default GridInteractionEngine;

