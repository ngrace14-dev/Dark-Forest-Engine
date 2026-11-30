import assert from 'node:assert/strict';
import { LogBookSystem } from '../../src/systems/log_book.js';
import { ActorStatusTrackerSystem } from '../../src/systems/actor_census.js';
import { TavernWhisperSystem } from '../../src/systems/tavern_whisperer.js';
import {
    LostActorWildernessSpawnSystem,
    WILDERNESS_LOST_ACTOR_SPAWN_CHANCE
} from '../../src/systems/lost_found_engine.js';
import { FocusModeSystem } from '../../src/systems/focus_mode.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

rootScope.EventBus = {
    _handlers: new Map(),
    on(evt, fn) {
        if (!this._handlers.has(evt)) this._handlers.set(evt, []);
        this._handlers.get(evt).push(fn);
    },
    emit(evt, payload) {
        const list = this._handlers.get(evt) || [];
        for (const fn of list) fn(payload);
    }
};

rootScope.EngineParams = { worldDay: 1, worldEpoch: 1 };

console.log('=== [VERIFY] DAY 1 TAVERN WHISPERS, KNOWN CHARACTERS DOSSIER, ACTOR STATUS TRACKER, 1% WILDERNESS LOST SPAWN & FOCUS MODE ===');

const logBook = new LogBookSystem();
const actorTracker = new ActorStatusTrackerSystem();
rootScope.LogBookSystem = logBook;
rootScope.ActorStatusTrackerSystem = actorTracker;

const tavernSystem = new TavernWhisperSystem({ logBook, actorTracker });
const lostSpawnSystem = new LostActorWildernessSpawnSystem({ actorTracker });
const focusMode = new FocusModeSystem({ scanRadiusTiles: 1 });
rootScope.LostActorWildernessSpawnSystem = lostSpawnSystem;
rootScope.FocusModeSystem = focusMode;

// 1. Verify Day 1 Spawn Task ("Get your bearings and head to the local tavern")
const spawnRes = tavernSystem.triggerDayOneSpawn('oakhaven', 'Oakhaven');
assert.equal(spawnRes.ok, true);
const day1Reminder = logBook.getLastTaskReminder();
assert.equal(day1Reminder.title, 'Get your bearings and head to the local tavern');
assert.equal(day1Reminder.status, 'ACTIVE_DAY_ONE');

// 2. Verify Visiting Tavern Keep Drops Flavored Whisper & Populates Known Characters Dossier
const whisperRes = tavernSystem.visitTavernAndHearWhisper('oakhaven', 'Oakhaven');
assert.equal(whisperRes.ok, true);
assert.ok(whisperRes.flavoredWhisper.includes('Careers Board'));

const dossier = logBook.getKnownCharactersDossier();
assert.equal(dossier.length, 3);
const trainerEntry = dossier.find(c => c.isTrainer);
assert.ok(trainerEntry);
assert.equal(trainerEntry.trainerDiscipline, 'evasive_footwork_skirmish');
assert.equal(trainerEntry.status, 'ALIVE');
assert.ok(trainerEntry.whereToFindThem.includes('Oakhaven'));
console.log('[1] Day 1 Tavern Spawn, Tavern Keep Whisper Hints & Known Characters Dossier Verified.');

// 3. Verify Live Actor Status Tracker (ALIVE / DEAD / LOST) & Live Dossier Sync
actorTracker.setActorStatus(trainerEntry.id, 'LOST', { reason: 'Swept into Fractal Cascade at Sector (14,14)' });
assert.equal(actorTracker.getActorStatus(trainerEntry.id), 'LOST');
assert.equal(logBook.knownCharactersDossier.get(trainerEntry.id).status, 'LOST');
console.log('[2] Actor Status Tracker (ALIVE / DEAD / LOST) & Log Book Dossier Live Sync Verified.');

// 4. Verify 1% Wilderness Lost-Actor Spawn & Strict Village/Path Touching Exclusion Rule
assert.equal(WILDERNESS_LOST_ACTOR_SPAWN_CHANCE, 0.01);

lostSpawnSystem.registerVillageTile(8, 8);
lostSpawnSystem.registerVillagePathTile(8, 9);

const onVillage = lostSpawnSystem.onPlayerEnterTile(8, 8, { deterministicRoll: 0.001 });
assert.equal(onVillage.eligibleTile, false);
assert.equal(onVillage.spawned, false);

const touchingVillage = lostSpawnSystem.onPlayerEnterTile(7, 8, { deterministicRoll: 0.001 });
assert.equal(touchingVillage.eligibleTile, false);
assert.equal(touchingVillage.spawned, false);

const onPath = lostSpawnSystem.onPlayerEnterTile(8, 9, { deterministicRoll: 0.001 });
assert.equal(onPath.eligibleTile, false);
assert.equal(onPath.spawned, false);

const touchingPath = lostSpawnSystem.onPlayerEnterTile(9, 10, { deterministicRoll: 0.001 });
assert.equal(touchingPath.eligibleTile, false);
assert.equal(touchingPath.spawned, false);

const wildMiss = lostSpawnSystem.onPlayerEnterTile(15, 15, { deterministicRoll: 0.50 });
assert.equal(wildMiss.eligibleTile, true);
assert.equal(wildMiss.spawned, false);

const wildHit = lostSpawnSystem.onPlayerEnterTile(15, 15, { deterministicRoll: 0.005 });
assert.equal(wildHit.eligibleTile, true);
assert.equal(wildHit.spawned, true);
assert.equal(wildHit.spawnedActor.id, trainerEntry.id);
console.log('[3] 1% Wilderness Lost-Actor Spawn & Strict Non-Village / Non-Path Touching Rule Verified.');

// 5. Verify RDR2 / GTA 6 Focus Mode Boilerplate & Recovery of Lost Actor Outside Quest
focusMode.registerItemOfInterest({
    id: 'poi_alembic_1',
    label: 'Gloom-Glass Alembic of Pale Cap Extract',
    category: 'QUEST_ITEM',
    tileX: 15,
    tileZ: 15
});

const focusActive = focusMode.activateFocusMode(15, 15);
assert.equal(focusActive.ok, true);
assert.equal(focusActive.lightingState, 'focusModeEagleEye');
assert.equal(focusActive.highlightedTargets.length, 2);
assert.ok(focusActive.highlightedTargets.some(t => t.category === 'QUEST_ITEM'));
assert.ok(focusActive.highlightedTargets.some(t => t.category === 'LOST_ACTOR'));

const recoverRes = actorTracker.recoverLostActor(trainerEntry.id, {
    foundMode: 'FOUND_IN_WILDERNESS_OUTSIDE_QUEST',
    foundAtTileKey: '15,15'
});
assert.equal(recoverRes.ok, true);
assert.equal(actorTracker.getActorStatus(trainerEntry.id), 'ALIVE');
assert.equal(logBook.knownCharactersDossier.get(trainerEntry.id).status, 'ALIVE');

const focusOff = focusMode.deactivateFocusMode();
assert.equal(focusOff.lightingState, 'normalCycle');
console.log('[4] RDR2/GTA6 Focus Mode POI Highlighting & Wilderness Lost-Actor Recovery Verified.');
console.log('=== ALL DAY 1 TAVERN, DOSSIER, ACTOR TRACKER, 1% WILDERNESS SPAWN & FOCUS MODE CHECKS PASSED (100%) ===');
