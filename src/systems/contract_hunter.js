// ============================================================================
// Dark Forest Engine - Contract Hunter Stalk, Ambush & Contract Theft System
// File: src/systems/contract_hunter.js
// Implements the rival Contract Hunter lifecycle:
// 1. WATCH: Watches the player collect/pick a quest at the Village Careers Board or Merchant.
// 2. STALK & TRACK: Follows the player step-by-step across the forest while remaining unseen.
// 3. AMBUSH AT CLIMAX: Waits until the player completes the quest objective (collects the quest item),
//    then attacks and attempts to kill the player.
// 4. LOOT & REDEEM: If the Contract Hunter kills/defeats the player, they take the player's
//    quest contract and quest item and redeem it at the merchant for themselves!
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

const HUNTER_ARCHETYPES = [
    { name: 'Varek the Crow-Skinner', weapon: 'Siphon-Poisond Halberd', martial: 22, stealth: 26 },
    { name: 'Morwen of the Ash-Tally', weapon: 'Gloom-Glass Dirk & Garrote', martial: 20, stealth: 29 },
    { name: 'Kaelen the Claim-Jumper', weapon: 'Ironbark Crossbow & Cleaver', martial: 25, stealth: 23 },
    { name: 'Sable Hound Draven', weapon: 'Runic Hook-Spear', martial: 24, stealth: 25 }
];

export class ContractHunterSystem {
    constructor(options = {}) {
        this.activeHunters = new Map();
        this.redeemedByHuntersLedger = [];
        this._nextHunterId = 1;
        this.logBook = options.logBook || rootScope.LogBookSystem || null;

        this.systemicTelemetry = {
            hunterPredationScalar: 30.0,
            frameworkVectorPressure: 0.0
        };

        if (rootScope.EventBus?.on) {
            rootScope.EventBus.on('CAREER_CONTRACT_ACCEPTED', (payload) => {
                if (payload?.contract) {
                    this.spawnHunterWatchingContract(payload.contract, payload.playerActor);
                }
            });
            rootScope.EventBus.on('CAREER_OBJECTIVE_ACQUIRED', (payload) => {
                if (payload?.contract) {
                    this.notifyObjectiveCompleted(payload.contract.contractId, payload.playerActor);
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

    spawnHunterWatchingContract(contract, playerActor = { id: 'player', name: 'Player' }) {
        if (!contract || !contract.contractId) return null;
        if (this.activeHunters.has(contract.contractId)) {
            return this.activeHunters.get(contract.contractId);
        }

        const archetypeIdx = this._nextHunterId % HUNTER_ARCHETYPES.length;
        const archetype = HUNTER_ARCHETYPES[archetypeIdx];
        const hunterId = `contract_hunter_${this._nextHunterId++}`;

        const hunter = {
            hunterId,
            name: archetype.name,
            weapon: archetype.weapon,
            martial: archetype.martial,
            stealth: archetype.stealth,
            hp: 135,
            maxHp: 135,
            targetContractId: contract.contractId,
            targetPlayerId: playerActor?.id || 'player',
            targetCareerId: contract.careerId,
            targetItemKey: contract.targetItemKey,
            targetItemDisplayName: contract.targetItemDisplayName,
            state: 'WATCHING_BOARD',
            stalkStepsCompleted: 0,
            trackedSectors: [contract.villageName || 'Village Board'],
            hasStolenContract: false,
            hasStolenItem: false
        };

        this.activeHunters.set(contract.contractId, hunter);
        return hunter;
    }

    stalkAndTrackPlayer(contractId, playerSectorOrCoords = 'Deep Forest Trail') {
        const hunter = this.activeHunters.get(contractId);
        if (!hunter || hunter.state === 'DEFEATED' || hunter.state === 'REDEEMED_STOLEN_CONTRACT') {
            return { ok: false, reason: 'No active Contract Hunter tracking this contract.' };
        }

        if (hunter.state === 'WATCHING_BOARD') {
            hunter.state = 'STALKING_AND_TRACKING';
        }
        hunter.stalkStepsCompleted += 1;
        hunter.trackedSectors.push(String(playerSectorOrCoords));

        const lb = this.logBook || rootScope.LogBookSystem;
        if (lb && hunter.stalkStepsCompleted === 1) {
            lb.addAdvice(
                contractId,
                'Field Warning: snapped twigs and a cold shadow trail your march. A Contract Hunter watched you take this contract—they will wait until you secure the objective before striking!',
                'Trail Omen'
            );
        }

        return {
            ok: true,
            hunterId: hunter.hunterId,
            hunterName: hunter.name,
            state: hunter.state,
            stalkStepsCompleted: hunter.stalkStepsCompleted,
            attackingNow: false
        };
    }

    notifyObjectiveCompleted(contractId) {
        const hunter = this.activeHunters.get(contractId);
        if (!hunter || hunter.state === 'DEFEATED') return null;
        hunter.state = 'AMBUSH_READY';
        return hunter;
    }

    executeHunterAmbush(contractId, playerActor = { id: 'player', name: 'Player', hp: 100, martial: 18 }, options = {}) {
        const hunter = this.activeHunters.get(contractId);
        if (!hunter) {
            return { ok: false, reason: `No Contract Hunter tracking contract "${contractId}".` };
        }

        const contract = rootScope.CareerBoardSystem?.activeContracts?.get?.(contractId);
        if (contract && !contract.hasObjectiveItem) {
            return {
                ok: false,
                reason: 'Contract Hunter waits in the shadows—they only attack after the player has collected the quest objective!'
            };
        }

        hunter.state = 'AMBUSHING';
        const lb = this.logBook || rootScope.LogBookSystem;

        let hunterWins = false;
        if (options.forceOutcome === 'HUNTER_KILLS_PLAYER') {
            hunterWins = true;
        } else if (options.forceOutcome === 'PLAYER_DEFEATS_HUNTER') {
            hunterWins = false;
        } else {
            const playerPower = Number(playerActor.martial || 15) + Number(playerActor.survival || 10);
            const hunterPower = hunter.martial + Math.floor(hunter.stealth * 0.5);
            hunterWins = hunterPower > playerPower || (playerActor.hp !== undefined && playerActor.hp <= 25);
        }

        if (hunterWins) {
            if (playerActor) {
                playerActor.hp = 0;
                playerActor.alive = false;
            }
            hunter.hasStolenContract = true;
            hunter.hasStolenItem = true;
            hunter.state = 'REDEEMED_STOLEN_CONTRACT';

            if (contract) {
                contract.hasContractDocument = false;
                contract.hasObjectiveItem = false;
                contract.status = 'STOLEN_AND_REDEEMED_BY_HUNTER';
                contract.holderId = hunter.hunterId;
                contract.holderName = hunter.name;
            }

            if (lb) {
                lb.updateTaskStatus(
                    contractId,
                    'STOLEN_BY_HUNTER',
                    `Ambushed and slain by Contract Hunter ${hunter.name}, who looted your contract and [${hunter.targetItemDisplayName}] and redeemed the bounty at the merchant for themselves!`,
                    { hasContractDocument: false, hasObjectiveItem: false }
                );
            }

            const redemptionRecord = {
                redemptionId: `stolen_redeem_${this.redeemedByHuntersLedger.length + 1}`,
                hunterId: hunter.hunterId,
                hunterName: hunter.name,
                contractId,
                careerId: hunter.targetCareerId,
                stolenFromPlayerId: playerActor?.id || 'player',
                redeemedItem: hunter.targetItemDisplayName,
                bountyClaimedByHunter: true
            };
            this.redeemedByHuntersLedger.push(redemptionRecord);
            this._applyEngineLaw5Nudge('hunterPredationScalar', 15.0);

            rootScope.EventBus?.emit?.('UI_LOG', `🗡️💀 [CONTRACT HUNTER] ${hunter.name} ambushed you after you secured [${hunter.targetItemDisplayName}], took your contract and item, and redeemed the reward for themselves!`);
            return {
                ok: true,
                ambushTriggered: true,
                outcome: 'HUNTER_KILLED_PLAYER_AND_REDEEMED_CONTRACT',
                hunter,
                redemptionRecord
            };
        }

        hunter.hp = 0;
        hunter.state = 'DEFEATED';
        if (lb) {
            lb.updateTaskStatus(
                contractId,
                'OBJECTIVE_ACQUIRED',
                `Repelled ambush by Contract Hunter ${hunter.name} and kept possession of your contract and [${hunter.targetItemDisplayName}]. Return to ${contract?.merchantName || 'the Merchant'} to redeem your 5x proficiency reward.`
            );
        }
        this._applyEngineLaw5Nudge('hunterPredationScalar', -8.0);
        rootScope.EventBus?.emit?.('UI_LOG', `⚔️🛡️ [CONTRACT HUNTER FOUGHT OFF] You defeated stalking Contract Hunter ${hunter.name} and protected your contract and [${hunter.targetItemDisplayName}]!`);

        return {
            ok: true,
            ambushTriggered: true,
            outcome: 'PLAYER_DEFEATED_HUNTER_KEPT_CONTRACT',
            hunter
        };
    }
}

rootScope.ContractHunterSystem = rootScope.ContractHunterSystem || new ContractHunterSystem();
export default rootScope.ContractHunterSystem;
