// ============================================================================
// Dark Forest Engine - Live Actor Status Tracker (ALIVE / DEAD / LOST)
// File: src/systems/actor_census.js
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const ACTOR_LIFE_STATES = {
    ALIVE: 'ALIVE',
    DEAD: 'DEAD',
    LOST: 'LOST'
};

export class ActorStatusTrackerSystem {
    constructor() {
        this.actors = new Map();

        if (rootScope.EventBus?.on) {
            rootScope.EventBus.on('ENTITY_DEATH', (payload) => {
                const victimId = payload?.victim?.id || payload?.actorId;
                if (victimId && this.actors.has(victimId)) {
                    this.setActorStatus(victimId, ACTOR_LIFE_STATES.DEAD, { reason: payload?.cause || 'Perished in the forest' });
                }
            });

            rootScope.EventBus.on('CASCADE_COMPLETE', (payload) => {
                const displaced = payload?.cascade?.displacedActors || [];
                for (const d of displaced) {
                    const newStatus = d.aliveAtDisplacement === false ? ACTOR_LIFE_STATES.DEAD : ACTOR_LIFE_STATES.LOST;
                    if (!this.actors.has(d.actorId)) {
                        this.registerActor({
                            id: d.actorId,
                            name: d.actorName,
                            whatTheyDo: d.role || 'Field Operative',
                            status: newStatus,
                            currentTileKey: d.displacedToTileKey
                        });
                    } else {
                        this.setActorStatus(d.actorId, newStatus, {
                            currentTileKey: d.displacedToTileKey,
                            reason: `Displaced by Fractal Cascade (${payload.cascade.cascadeId})`
                        });
                    }
                }
            });

            rootScope.EventBus.on('CASCADE_ACTOR_RECOVERED', (payload) => {
                const outcome = payload?.outcome;
                if (outcome?.targetActorId && this.actors.has(outcome.targetActorId)) {
                    const finalStatus = outcome.resolutionState === 'RECOVERED_ALIVE'
                        ? ACTOR_LIFE_STATES.ALIVE
                        : ACTOR_LIFE_STATES.DEAD;
                    this.setActorStatus(outcome.targetActorId, finalStatus, {
                        reason: `Recovered via Adventurers Guild Search & Recovery (${outcome.resolutionState})`
                    });
                }
            });
        }
    }

    registerActor(actorSpec = {}) {
        if (!actorSpec || !actorSpec.id) return null;
        const existing = this.actors.get(actorSpec.id) || {};
        const status = actorSpec.status || existing.status || ACTOR_LIFE_STATES.ALIVE;

        const record = {
            id: actorSpec.id,
            name: actorSpec.name || existing.name || `NPC ${actorSpec.id}`,
            whatTheyDo: actorSpec.whatTheyDo || actorSpec.role || existing.whatTheyDo || 'Settlement Artisan',
            careerId: actorSpec.careerId || existing.careerId || null,
            isTrainer: Boolean(actorSpec.isTrainer ?? existing.isTrainer),
            trainerDiscipline: actorSpec.trainerDiscipline || existing.trainerDiscipline || null,
            trainerMasteryCap: actorSpec.trainerMasteryCap ?? existing.trainerMasteryCap ?? (actorSpec.isTrainer ? 150 : null),
            isTrueMaster: Boolean(actorSpec.isTrueMaster ?? existing.isTrueMaster),
            homeVillageId: actorSpec.homeVillageId || existing.homeVillageId || 'oakhaven',
            homeVillageName: actorSpec.homeVillageName || existing.homeVillageName || 'Oakhaven',
            whereToFindThem: actorSpec.whereToFindThem || existing.whereToFindThem || 'Oakhaven — Artisan Quarter',
            currentTileKey: actorSpec.currentTileKey || existing.currentTileKey || '8,8',
            status,
            lostSinceDay: status === ACTOR_LIFE_STATES.LOST ? (actorSpec.lostSinceDay ?? (rootScope.EngineParams?.worldDay || 1)) : null,
            lastStatusReason: actorSpec.lastStatusReason || existing.lastStatusReason || 'Active in settlement',
            recoveryCount: existing.recoveryCount || 0
        };

        this.actors.set(record.id, record);
        rootScope.LogBookSystem?.syncKnownCharacterFromCensus?.(record);
        return record;
    }

    setActorStatus(actorId, newStatus, metadata = {}) {
        const actor = this.actors.get(actorId);
        if (!actor) return null;
        if (!Object.values(ACTOR_LIFE_STATES).includes(newStatus)) {
            throw new Error(`Invalid actor status "${newStatus}". Must be ALIVE, DEAD, or LOST.`);
        }

        actor.status = newStatus;
        if (metadata.currentTileKey) actor.currentTileKey = metadata.currentTileKey;
        if (metadata.whereToFindThem) actor.whereToFindThem = metadata.whereToFindThem;
        if (metadata.reason) actor.lastStatusReason = metadata.reason;

        if (newStatus === ACTOR_LIFE_STATES.LOST) {
            actor.lostSinceDay = rootScope.EngineParams?.worldDay || 1;
        } else if (newStatus === ACTOR_LIFE_STATES.ALIVE) {
            actor.lostSinceDay = null;
        }

        rootScope.LogBookSystem?.syncKnownCharacterFromCensus?.(actor);
        rootScope.EventBus?.emit?.('ACTOR_STATUS_CHANGED', { actorId, status: newStatus, actor });
        return actor;
    }

    getActorStatus(actorId) {
        return this.actors.get(actorId)?.status || null;
    }

    getLostActors() {
        return Array.from(this.actors.values()).filter(a => a.status === ACTOR_LIFE_STATES.LOST);
    }

    recoverLostActor(actorId, { foundMode = 'FOUND_IN_WILDERNESS_OUTSIDE_QUEST', foundAtTileKey = null } = {}) {
        const actor = this.actors.get(actorId);
        if (!actor || actor.status !== ACTOR_LIFE_STATES.LOST) {
            return { ok: false, reason: `Actor "${actorId}" is not currently LOST.` };
        }

        actor.status = ACTOR_LIFE_STATES.ALIVE;
        actor.lostSinceDay = null;
        actor.recoveryCount += 1;
        actor.lastStatusReason = `Returned to ${actor.homeVillageName} (${foundMode}${foundAtTileKey ? ` @ Tile ${foundAtTileKey}` : ''})`;

        rootScope.LogBookSystem?.syncKnownCharacterFromCensus?.(actor);
        rootScope.EventBus?.emit?.('LOST_ACTOR_RECOVERED', { actorId, actor, foundMode, foundAtTileKey });
        return { ok: true, actor, foundMode, foundAtTileKey };
    }
}

rootScope.ActorStatusTrackerSystem = rootScope.ActorStatusTrackerSystem || new ActorStatusTrackerSystem();
export default rootScope.ActorStatusTrackerSystem;
