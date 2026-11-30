// ============================================================================
// Dark Forest Engine - Adventurers Guild Cascade Search, Recovery & Investigation Quests
// File: src/systems/guild_quests.js
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

const FORBIDDEN_CIVILIAN_ROLES = new Set([
    'villager_militia',
    'VILLAGER',
    'FARMER',
    'BUILDER',
    'SCRIBE',
    'MERCHANT_CLERK',
    'CIVILIAN'
]);

export class AdventurerGuildQuestSystem {
    constructor() {
        this.quests = new Map();
        this.discoveredFactDossiers = new Map();
        this._nextQuestId = 1;
        this._nextFactId = 1;

        this.systemicTelemetry = {
            guildContractScalar: 40.0,
            truthDiscoveryScalar: 25.0,
            frameworkVectorPressure: 0.0
        };

        if (rootScope.EventBus?.on) {
            rootScope.EventBus.on('CASCADE_COMPLETE', (payload) => {
                if (payload?.cascade) {
                    this.issueCascadeContracts(payload.cascade);
                }
            });
        }
    }

    _applyEngineLaw5Nudge(scalarKey, deltaAmount) {
        const scalarFlux = deltaAmount * 0.70;
        const vectorPressure = Math.abs(deltaAmount) * 0.30;
        if (typeof this.systemicTelemetry[scalarKey] === 'number') {
            this.systemicTelemetry[scalarKey] = Math.max(0, Number((this.systemicTelemetry[scalarKey] + scalarFlux).toFixed(4)));
        }
        this.systemicTelemetry.frameworkVectorPressure = Number(
            (this.systemicTelemetry.frameworkVectorPressure + vectorPressure).toFixed(4)
        );
    }

    _validateAdventurerCareerIntegrity(operative = {}) {
        const roleKey = String(operative.role || operative.tilesetActorKey || '').trim();
        if (FORBIDDEN_CIVILIAN_ROLES.has(roleKey) || FORBIDDEN_CIVILIAN_ROLES.has(roleKey.toUpperCase())) {
            return {
                valid: false,
                reason: `Career Integrity Violation (Manifesto §7): Civilian/Garrison role "${roleKey}" cannot execute high-risk Adventurers Guild Cascade contracts.`
            };
        }
        return { valid: true };
    }

    getOpenQuests() {
        return Array.from(this.quests.values()).filter(q => q.status === 'OPEN');
    }

    issueCascadeContracts(cascadeRecord) {
        if (!cascadeRecord || !cascadeRecord.cascadeId) {
            return { ok: false, reason: 'Invalid cascadeRecord.' };
        }

        const existingForCascade = Array.from(this.quests.values()).filter(
            q => q.cascadeId === cascadeRecord.cascadeId
        );
        if (existingForCascade.length > 0) {
            return {
                ok: true,
                searchAndRecoveryQuests: existingForCascade.filter(q => q.questType === 'SEARCH_AND_RECOVERY'),
                investigationQuests: existingForCascade.filter(q => q.questType === 'CASCADE_INVESTIGATION')
            };
        }

        const searchAndRecoveryQuests = [];
        const investigationQuests = [];

        const displacedList = Array.isArray(cascadeRecord.displacedActors) ? cascadeRecord.displacedActors : [];
        for (const displaced of displacedList) {
            const questId = `quest_sar_${this._nextQuestId++}`;
            const sarQuest = {
                id: questId,
                cascadeId: cascadeRecord.cascadeId,
                questType: 'SEARCH_AND_RECOVERY',
                tier: 'HIGH_VALUE_PRIORITY',
                title: `Search & Recovery: Locate Missing ${displaced.actorName} (Alive or Dead)`,
                briefing: `${displaced.actorName} vanished when the broken fractal wall tore across Sector (${displaced.originTileKey}). Search the fractured zone (${cascadeRecord.spreadMetrics.affectedTileCount} shattered 5x5-mile tiles) and recover them alive or bring back their body and Rúnakefli tally shard.`,
                targetActorId: displaced.actorId,
                targetActorName: displaced.actorName,
                lastKnownTileKey: displaced.originTileKey,
                actualDisplacedTileKey: displaced.displacedToTileKey,
                actualDisplacedCoords: { ...displaced.displacedToCoords },
                acceptedConditions: ['RECOVER_ALIVE', 'RECOVER_DECEASED'],
                rewards: {
                    barrier_fuel: 14,
                    ironbark_dust: 18,
                    siphon_resin: 10,
                    guildCredibilityDelta: 0.15
                },
                acquisitionCost: {
                    rationsRequired: 6,
                    hazardRating: 72
                },
                status: 'OPEN',
                assignedAdventurerId: null,
                outcome: null
            };
            this.quests.set(questId, sarQuest);
            searchAndRecoveryQuests.push(sarQuest);
        }

        const invQuestId = `quest_inv_${this._nextQuestId++}`;
        const invQuest = {
            id: invQuestId,
            cascadeId: cascadeRecord.cascadeId,
            questType: 'CASCADE_INVESTIGATION',
            tier: 'HIGH_VALUE_MYSTERY_TIER_4',
            title: `Anomaly Forensics: Investigate the Fractal Cascade at Sector (${cascadeRecord.epicenter.tileKey})`,
            briefing: `Why did the forest shatter out of sequence on Day ${cascadeRecord.dayIn14DayCycle} of the 14-day cycle? Traverse the twisted fractal fault-lines converging on Sector (${cascadeRecord.epicenter.tileKey}) to determine how and why the Cascade erupted.`,
            epicenterTileKey: cascadeRecord.epicenter.tileKey,
            epicenterCoords: { ...cascadeRecord.epicenter },
            affectedTileCount: cascadeRecord.spreadMetrics.affectedTileCount,
            rewards: {
                basalt_tablets: 16,
                barrier_fuel: 18,
                siphon_resin: 12,
                mintsFactDossier: true
            },
            acquisitionCost: {
                rationsRequired: 9,
                hazardRating: 85
            },
            status: 'OPEN',
            assignedAdventurerId: null,
            outcome: null,
            _hiddenForensicContext: cascadeRecord._hiddenForensicContext || {
                concentratedMortalityCount: 25,
                causes: ['MASS_ENGAGEMENT'],
                involvedFactions: ['CONTESTED']
            }
        };
        Object.defineProperty(invQuest, '_hiddenForensicContext', { enumerable: false });
        this.quests.set(invQuestId, invQuest);
        investigationQuests.push(invQuest);

        this._applyEngineLaw5Nudge('guildContractScalar', 6.0 + searchAndRecoveryQuests.length * 2.0);

        rootScope.EventBus?.emit?.(
            'UI_LOG',
            `📜 [ADVENTURERS GUILD] Issued ${searchAndRecoveryQuests.length} High-Value Search & Recovery contract(s) (Alive or Dead) and 1 High-Value Cascade Investigation contract following the Sector (${cascadeRecord.epicenter.tileKey}) Fractal Shatter.`
        );

        return { ok: true, searchAndRecoveryQuests, investigationQuests };
    }

    executeSearchAndRecoveryQuest(questId, adventurer = {}, options = {}) {
        const quest = this.quests.get(questId);
        if (!quest || quest.questType !== 'SEARCH_AND_RECOVERY') {
            return { ok: false, reason: `Search & Recovery quest "${questId}" not found.` };
        }
        if (quest.status === 'COMPLETED') {
            return { ok: false, reason: `Quest "${questId}" is already completed.` };
        }

        const careerCheck = this._validateAdventurerCareerIntegrity(adventurer);
        if (!careerCheck.valid) return { ok: false, reason: careerCheck.reason };

        const rationsAvailable = adventurer.supplies ?? adventurer.rations ?? quest.acquisitionCost.rationsRequired;
        if (rationsAvailable < quest.acquisitionCost.rationsRequired) {
            return {
                ok: false,
                reason: `Hostility of Acquisition (Manifesto §5): Insufficient rations (${rationsAvailable}/${quest.acquisitionCost.rationsRequired}) to search the fractured zone.`
            };
        }

        const fieldActor = rootScope.FractalCascadeSystem?.fieldActors?.get?.(quest.targetActorId);
        let recoveredAlive = true;
        if (options.forceSurvivalState === 'DECEASED') recoveredAlive = false;
        else if (options.forceSurvivalState === 'ALIVE') recoveredAlive = true;
        else if (fieldActor && fieldActor.alive === false) recoveredAlive = false;
        else recoveredAlive = Number(adventurer.survival || adventurer.level || 15) >= 10;

        const resolutionState = recoveredAlive ? 'RECOVERED_ALIVE' : 'RECOVERED_DECEASED';
        quest.status = 'COMPLETED';
        quest.assignedAdventurerId = adventurer.id || 'player_adventurer';
        quest.outcome = {
            resolutionState,
            targetActorId: quest.targetActorId,
            targetActorName: quest.targetActorName,
            foundAtTileKey: quest.actualDisplacedTileKey,
            foundAtCoords: { ...quest.actualDisplacedCoords },
            rationsConsumed: quest.acquisitionCost.rationsRequired,
            recoveredEffects: recoveredAlive
                ? 'Living operative extracted from fractal fault-pocket and stabilized.'
                : 'Corpse and split Rúnakefli tally shard recovered from crystalized fractal briars for lineage verification.',
            rewardsGranted: { ...quest.rewards }
        };

        if (fieldActor) {
            fieldActor.isDisplacedByCascade = false;
            fieldActor.alive = recoveredAlive;
            if (fieldActor.activeStatusVisuals?.FRACTAL_CASCADE_DISPLACED) {
                delete fieldActor.activeStatusVisuals.FRACTAL_CASCADE_DISPLACED;
            }
        }

        this._applyEngineLaw5Nudge('guildContractScalar', 10.0);
        rootScope.EventBus?.emit?.('CASCADE_ACTOR_RECOVERED', { questId: quest.id, cascadeId: quest.cascadeId, outcome: quest.outcome });
        return { ok: true, quest, outcome: quest.outcome };
    }

    executeCascadeInvestigationQuest(questId, adventurer = {}) {
        const quest = this.quests.get(questId);
        if (!quest || quest.questType !== 'CASCADE_INVESTIGATION') {
            return { ok: false, reason: `Cascade Investigation quest "${questId}" not found.` };
        }
        if (quest.status === 'COMPLETED') {
            return { ok: false, reason: `Quest "${questId}" is already completed.` };
        }

        const careerCheck = this._validateAdventurerCareerIntegrity(adventurer);
        if (!careerCheck.valid) return { ok: false, reason: careerCheck.reason };

        const rationsAvailable = adventurer.supplies ?? adventurer.rations ?? quest.acquisitionCost.rationsRequired;
        if (rationsAvailable < quest.acquisitionCost.rationsRequired) {
            return {
                ok: false,
                reason: `Hostility of Acquisition (Manifesto §5): Insufficient rations (${rationsAvailable}/${quest.acquisitionCost.rationsRequired}) for epicenter forensics.`
            };
        }

        const forensic = quest._hiddenForensicContext || {
            concentratedMortalityCount: 25,
            causes: ['MASS_ENGAGEMENT'],
            involvedFactions: ['CONTESTED']
        };

        const factId = `fact_cascade_forensics_${this._nextFactId++}`;
        const discovererId = adventurer.id || 'adventurer_investigator';
        const discovererName = adventurer.name || 'Guild Field Investigator';

        const factDossier = {
            id: factId,
            cascadeId: quest.cascadeId,
            title: `Forensic Anomaly Dossier: The Blood-Shear of Sector (${quest.epicenterTileKey})`,
            summary: `Field survey at the fractal epicenter (${quest.epicenterTileKey}) reveals that the out-of-cycle fractal wall did not originate from the Forest Core. It erupted directly over a 5-mile by 5-mile killing ground where concentrated slaughter (${forensic.causes.join(', ')}) tore the local 4D tissue.`,
            source: {
                discovererId,
                discovererName,
                originType: 'ADVENTURER_FORENSIC_EXPEDITION',
                epicenterTileKey: quest.epicenterTileKey,
                credibility: Number((adventurer.credibility || 0.78).toFixed(2))
            },
            owner: {
                holderId: discovererId,
                holderName: discovererName,
                exclusivity: 'EXCLUSIVE_PRIVATE_LEDGER'
            },
            value: {
                truthScore: 0.95,
                scarcity: 1.0,
                significance: 88,
                monopolyFavorEquivalent: 45,
                rivalHouseBid: 'High — Noble Houses warring on 5x5 border tiles will pay heavily to suppress proof that their mass slaughters trigger fractal reality ruptures.'
            },
            cost: {
                rationsConsumed: quest.acquisitionCost.rationsRequired,
                hazardEndured: quest.acquisitionCost.hazardRating,
                expeditionHours: 18
            },
            risk: {
                institutionalImpact: 'HIGH_SCHISM_POTENTIAL',
                consequenceIfPublished: 'Exposes that unbridled battlefield slaughter on a single 5x5-mile sector triggers out-of-cycle Fractal Cascades, inciting panic and weaponized attrition doctrines.',
                storyDensityBeaconDelta: 22
            },
            editorActionsAvailable: ['PUBLISH', 'LEAK', 'SELL', 'ARCHIVE', 'SUPPRESS', 'DESTROY']
        };

        this.discoveredFactDossiers.set(factId, factDossier);

        quest.status = 'COMPLETED';
        quest.assignedAdventurerId = discovererId;
        quest.outcome = { factId: factDossier.id, factDossier, rewardsGranted: { ...quest.rewards } };

        this._applyEngineLaw5Nudge('truthDiscoveryScalar', 16.0);
        rootScope.EventBus?.emit?.('CASCADE_INVESTIGATION_COMPLETED', { questId: quest.id, cascadeId: quest.cascadeId, factDossier });
        return { ok: true, quest, factDossier };
    }
}

rootScope.AdventurerGuildQuestSystem = rootScope.AdventurerGuildQuestSystem || new AdventurerGuildQuestSystem();
export default rootScope.AdventurerGuildQuestSystem;
