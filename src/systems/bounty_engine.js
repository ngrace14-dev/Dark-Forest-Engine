// ============================================================================
// Dark Forest Engine - GTA 6–Style Guard Pursuit, Universal Actor Parity Bounties,
// Wanted Poster Tear-Downs, Nightly Scribe Sunset Audit & Outfit Concession Engine
// File: src/systems/bounty_engine.js
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const INFAMY_HEAT_THRESHOLD = 400; // 4+ Stars in GTA terms: poster tear-downs stop working
export const OPEN_GUILD_BOUNTY_HEAT_THRESHOLD = 550; // Tier 5: Open Adventurers Guild Contract placed on actor
export const HEAT_PER_WANTED_POSTER = 10;

export const GTA6_GUARD_PURSUIT_TIERS = [
    { tier: 0, minHeat: 0, maxHeat: 0, id: 'CLEAR', label: 'No Active Warrant', guardBehavior: 'PATROL_NORMAL' },
    { tier: 1, minHeat: 1, maxHeat: 99, id: 'NOTICE_AND_SHADOW', label: 'Watchman Notice & Shadowing', guardBehavior: 'FOLLOW_AND_QUESTION' },
    { tier: 2, minHeat: 100, maxHeat: 249, id: 'DETENTION_CORDON', label: 'Bailiff Detention Cordon & Wanted Posters', guardBehavior: 'SURROUND_AND_ARREST' },
    { tier: 3, minHeat: 250, maxHeat: 399, id: 'LETHAL_HOUSE_ENFORCERS', label: 'Lethal House Enforcer Hunt', guardBehavior: 'LETHAL_CROSSFIRE_ROADBLOCKS' },
    { tier: 4, minHeat: 400, maxHeat: 549, id: 'INFAMY_4_STAR_LOCKDOWN', label: 'Infamous Enemy of the House (Tear-Downs Ineffective)', guardBehavior: 'CHANCERY_WIDE_MANHUNT' },
    { tier: 5, minHeat: 550, maxHeat: 99999, id: 'OPEN_ADVENTURERS_GUILD_CONTRACT', label: 'Open Adventurers Guild Bounty Contract', guardBehavior: 'GLOBAL_GUILD_HUNTER_CONVERGENCE' }
];

export class SovereignCrimeAndBountyEngine {
    constructor() {
        this.offenderRecords = new Map();
        this.openGuildBountyContracts = new Map();
        this._nextBountyId = 1;
    }

    _getRecordKey(jurisdictionId, actorId) {
        return `${jurisdictionId}::${actorId}`;
    }

    getPursuitTierForHeat(heat = 0) {
        const h = Math.max(0, Number(heat) || 0);
        for (let i = GTA6_GUARD_PURSUIT_TIERS.length - 1; i >= 0; i--) {
            if (h >= GTA6_GUARD_PURSUIT_TIERS[i].minHeat) {
                return GTA6_GUARD_PURSUIT_TIERS[i];
            }
        }
        return GTA6_GUARD_PURSUIT_TIERS[0];
    }

    getJurisdictionEnforcementState(jurisdictionId = 'House Grim', actorId = 'player') {
        const key = this._getRecordKey(jurisdictionId, actorId);
        const rec = this.offenderRecords.get(key) || null;
        const heat = rec?.currentHeat || 0;
        const tier = this.getPursuitTierForHeat(heat);
        const isProbationarySupervision = heat >= INFAMY_HEAT_THRESHOLD && !rec?.activeHostileManhunt;
        return {
            jurisdictionId,
            actorId,
            heat,
            tier,
            isProbationarySupervision,
            supervisingGuardCount: isProbationarySupervision ? 2 : 0,
            activeHostileManhunt: Boolean(rec?.activeHostileManhunt),
            inTerminusPrison: Boolean(rec?.inTerminusPrison)
        };
    }

    clearJurisdictionWarrant(jurisdictionId = 'House Grim', actorId = 'player') {
        const key = this._getRecordKey(jurisdictionId, actorId);
        const rec = this.offenderRecords.get(key);
        if (!rec) return { ok: true, clearedHeat: 0 };
        const clearedHeat = rec.currentHeat || 0;
        rec.currentHeat = 0;
        rec.previousEveningHeatCheckpoint = 0;
        rec.postedWantedPosters = 0;
        rec.previousEveningLoggedPosters = 0;
        rec.activeHostileManhunt = false;
        rec.inTerminusPrison = false;
        return { ok: true, clearedHeat };
    }

    recordCrimeAndRaiseHeat({
        jurisdictionId = 'House Grim',
        actorId = 'player',
        actorName = 'Player',
        isPlayer = true,
        crimeType = 'SMUGGLING_CONTRABAND',
        heatAdded = 120
    } = {}) {
        const key = this._getRecordKey(jurisdictionId, actorId);
        let rec = this.offenderRecords.get(key);
        if (!rec) {
            rec = {
                key,
                jurisdictionId,
                actorId,
                actorName,
                isPlayer: Boolean(isPlayer),
                currentHeat: 0,
                previousEveningHeatCheckpoint: 0,
                postedWantedPosters: 0,
                previousEveningLoggedPosters: 0,
                crimesCommitted: [],
                specialOutfitConcessionRemaining: 1,
                currentOutfit: 'DEFAULT_TRAVEL_CLOAK',
                openGuildBountyId: null
            };
            this.offenderRecords.set(key, rec);
        }

        const delta = Math.max(1, Math.floor(Number(heatAdded) || 10));
        rec.currentHeat += delta;
        rec.previousEveningHeatCheckpoint = Math.max(rec.previousEveningHeatCheckpoint, rec.currentHeat);

        const postersToAdd = Math.max(1, Math.floor(delta / HEAT_PER_WANTED_POSTER));
        rec.postedWantedPosters += postersToAdd;
        rec.previousEveningLoggedPosters = Math.max(rec.previousEveningLoggedPosters, rec.postedWantedPosters);
        rec.crimesCommitted.push(crimeType);

        const tierSpec = this.getPursuitTierForHeat(rec.currentHeat);
        let openGuildContract = null;
        if (rec.currentHeat >= OPEN_GUILD_BOUNTY_HEAT_THRESHOLD) {
            openGuildContract = this._ensureOpenAdventurersGuildBounty(rec);
        }

        return {
            ok: true,
            record: rec,
            pursuitTier: tierSpec,
            visualWantedPostersInVillage: rec.postedWantedPosters,
            openGuildContract
        };
    }

    _ensureOpenAdventurersGuildBounty(rec) {
        if (rec.openGuildBountyId && this.openGuildBountyContracts.has(rec.openGuildBountyId)) {
            const existing = this.openGuildBountyContracts.get(rec.openGuildBountyId);
            existing.bountyHeat = rec.currentHeat;
            return existing;
        }

        const bountyId = `guild_open_bounty_${this._nextBountyId++}_${rec.actorId}`;
        const contract = {
            bountyId,
            contractType: 'OPEN_ADVENTURERS_GUILD_BOUNTY_CONTRACT',
            issuingJurisdiction: rec.jurisdictionId,
            targetActorId: rec.actorId,
            targetActorName: rec.actorName,
            targetIsPlayer: rec.isPlayer,
            bountyHeat: rec.currentHeat,
            wantedPostersPosted: rec.postedWantedPosters,
            reward: { barrier_fuel: 35, ironbark_dust: 40, basalt_tablets: 20 },
            status: 'OPEN_FOR_ANY_HUNTER'
        };

        rec.openGuildBountyId = bountyId;
        this.openGuildBountyContracts.set(bountyId, contract);
        return contract;
    }

    tearDownWantedPoster(jurisdictionId = 'House Grim', actorId = 'player') {
        const key = this._getRecordKey(jurisdictionId, actorId);
        const rec = this.offenderRecords.get(key);
        if (!rec || rec.postedWantedPosters <= 0) {
            return { ok: false, reason: 'No active Wanted Posters found to tear down.' };
        }

        if (rec.currentHeat >= INFAMY_HEAT_THRESHOLD) {
            return {
                ok: false,
                blockedByInfamyThreshold: true,
                currentHeat: rec.currentHeat,
                infamyThreshold: INFAMY_HEAT_THRESHOLD,
                heatReduced: 0,
                reason: `Infamy Threshold Reached (Heat ${rec.currentHeat} >= ${INFAMY_HEAT_THRESHOLD} / 4+ Stars): Your face is too infamous; tearing down posters no longer slows identification or lowers Heat.`
            };
        }

        rec.postedWantedPosters = Math.max(0, rec.postedWantedPosters - 1);
        const prevHeat = rec.currentHeat;
        rec.currentHeat = Math.max(0, rec.currentHeat - HEAT_PER_WANTED_POSTER);

        return {
            ok: true,
            jurisdictionId,
            actorId,
            previousHeat: prevHeat,
            currentHeat: rec.currentHeat,
            heatReduced: prevHeat - rec.currentHeat,
            remainingPostersOnWalls: rec.postedWantedPosters,
            previousEveningHeatCheckpoint: rec.previousEveningHeatCheckpoint,
            previousEveningLoggedPosters: rec.previousEveningLoggedPosters
        };
    }

    performSunsetScribeAudit(jurisdictionId = 'House Grim', actorId = 'player') {
        const key = this._getRecordKey(jurisdictionId, actorId);
        const rec = this.offenderRecords.get(key);
        if (!rec) return { ok: false, reason: 'No offender record found for Scribe audit.' };

        const countedAtSunset = rec.postedWantedPosters;
        const previousLogged = rec.previousEveningLoggedPosters;

        if (countedAtSunset === 0 && previousLogged > 0) {
            rec.postedWantedPosters = previousLogged;
            rec.currentHeat = rec.previousEveningHeatCheckpoint;

            return {
                ok: true,
                auditOutcome: 'ALL_TORN_DOWN_FULL_LOGGED_QUOTA_RESTORED',
                countedAtSunset: 0,
                replenishedPostersCount: rec.postedWantedPosters,
                recoveredHeat: rec.currentHeat,
                checkpointHeat: rec.previousEveningHeatCheckpoint
            };
        }

        if (countedAtSunset > 0 && countedAtSunset < previousLogged) {
            rec.previousEveningLoggedPosters = countedAtSunset;
            rec.postedWantedPosters = countedAtSunset;
            rec.previousEveningHeatCheckpoint = countedAtSunset * HEAT_PER_WANTED_POSTER;
            rec.currentHeat = rec.previousEveningHeatCheckpoint;

            return {
                ok: true,
                auditOutcome: 'PARTIAL_TEARDOWN_CHECKPOINT_RATCHETED_DOWN',
                countedAtSunset,
                replenishedPostersCount: rec.postedWantedPosters,
                recoveredHeat: rec.currentHeat,
                checkpointHeat: rec.previousEveningHeatCheckpoint
            };
        }

        rec.postedWantedPosters = previousLogged;
        rec.currentHeat = rec.previousEveningHeatCheckpoint;
        return {
            ok: true,
            auditOutcome: 'MAINTAINED_PREVIOUS_EVENING_COUNT',
            countedAtSunset,
            replenishedPostersCount: rec.postedWantedPosters,
            recoveredHeat: rec.currentHeat,
            checkpointHeat: rec.previousEveningHeatCheckpoint
        };
    }

    useSpecialOutfitChangeConcession(jurisdictionId = 'House Grim', actorId = 'player', newOutfit = 'ASHEN_TRAVELER_DISGUISE') {
        const key = this._getRecordKey(jurisdictionId, actorId);
        const rec = this.offenderRecords.get(key);
        if (!rec) return { ok: false, reason: 'No active heat record for actor.' };

        if (rec.specialOutfitConcessionRemaining <= 0) {
            return {
                ok: false,
                concessionExhausted: true,
                reason: 'You have already used your ONE special outfit-change concession!'
            };
        }

        const clearedHeat = rec.currentHeat;
        rec.specialOutfitConcessionRemaining = 0;
        rec.currentOutfit = newOutfit;
        rec.currentHeat = 0;
        rec.previousEveningHeatCheckpoint = 0;
        rec.postedWantedPosters = 0;
        rec.previousEveningLoggedPosters = 0;

        return {
            ok: true,
            actorId,
            newOutfit,
            clearedHeat,
            currentHeat: rec.currentHeat,
            specialOutfitConcessionRemaining: rec.specialOutfitConcessionRemaining
        };
    }
}

rootScope.SovereignCrimeAndBountyEngine = rootScope.SovereignCrimeAndBountyEngine || new SovereignCrimeAndBountyEngine();
export default rootScope.SovereignCrimeAndBountyEngine;
