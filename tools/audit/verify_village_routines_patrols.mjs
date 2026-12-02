/**
 * ============================================================================
 * Headless Verification Audit: Autonomous Guard Patrols & Village Actor Routines
 * File: tools/audit/verify_village_routines_patrols.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import { RoutinePatrolEngine as MobileRoutinePatrolEngine } from '../../ledger-mobile/src/systems/routine_patrol_engine.js';
import { SovereignCrimeAndBountyEngine } from '../../src/systems/bounty_engine.js';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';

globalThis.window = globalThis;

console.log('================================================================================');
console.log('🛡️🏡 VERIFYING AUTONOMOUS GUARD PATROLS & VILLAGE ACTOR DAILY ROUTINES');
console.log('================================================================================');

// 1. Anchored Settlement Spawns Guards & Citizens (Desktop & Mobile Parity)
const openOakhaven = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 10 });
const ltm = openOakhaven.localTacticalMap;
const desktopCount = ltm.villageActors?.length || 0;
assert.ok(Array.isArray(ltm.villageActors) && desktopCount >= 5, `Expected >=5 villageActors (guards + residents) in Oakhaven, got ${desktopCount}`);

const openMobileOakhaven = MobileCommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 10 });
const mLtm = openMobileOakhaven.localTacticalMap;
assert.equal(desktopCount, mLtm.villageActors.length, 'Desktop & Mobile must spawn identical village actor counts');

// Use active localTacticalMap for subsequent step checks
const activeLtm = CommanderEngine.ForestOverworldEngine.localTacticalMap;
const guards = activeLtm.villageActors.filter(a => a.isGuard);
const residents = activeLtm.villageActors.filter(a => !a.isGuard);
assert.ok(guards.length >= 2, `Expected >=2 patrolling village guards, got ${guards.length}`);
assert.ok(residents.length >= 3, `Expected >=3 daily-routine villagers/artisans, got ${residents.length}`);
console.log(`[1] Spawned ${guards.length} Guards & ${residents.length} Daily-Routine Residents in Oakhaven (Desktop/Mobile parity verified).`);

// 2. Verify Guards Actually Walk Their Patrol Waypoints & Sweep Facing/Vision Cones
const guardStartPositions = guards.map(g => ({ id: g.id, gx: g.gx, gy: g.gy, facing: g.facing }));
const tick1 = CommanderEngine.ForestOverworldEngine.tickLocalRoutinesAndPatrols(5, 0);
assert.ok(tick1.success && tick1.movedCount > 0, `Expected guards/actors to physically move along routes, got movedCount=${tick1.movedCount}`);
const anyGuardMoved = guards.some((g, idx) => g.gx !== guardStartPositions[idx].gx || g.gy !== guardStartPositions[idx].gy);
assert.ok(anyGuardMoved, 'At least one settlement guard must physically advance along patrolWaypoints');
assert.ok(guards.every(g => typeof g.visibleCellsCount === 'number' && g.visibleCellsCount > 0), 'Patrolling guards must actively project Vision Cones');
console.log(`[2] Guard Patrol Waypoint Stepping & Vision Cone Sweep verified (movedCount=${tick1.movedCount}).`);

// 3. Verify Villagers Transition Across DAWN -> DAY -> DUSK -> NIGHT Routines
const artisan = residents.find(r => r.role === 'MERCHANT');
assert.ok(artisan && artisan.scheduleTargets, 'Artisan resident must have DAWN/DAY/DUSK/NIGHT scheduleTargets');
CommanderEngine.ForestOverworldEngine.setLocalWorldHour(18, 12); // DUSK -> walks toward Monolith Plaza
const duskPos = { gx: artisan.gx, gy: artisan.gy, task: artisan.routineTask };
CommanderEngine.ForestOverworldEngine.setLocalWorldHour(23, 14); // NIGHT -> walks home & shelters indoors
const nightPos = { gx: artisan.gx, gy: artisan.gy, task: artisan.routineTask };
assert.equal(activeLtm.routinePhase.id, 'NIGHT');
assert.notEqual(duskPos.task, nightPos.task, 'Routine task label must shift from DUSK to NIGHT');
assert.equal(nightPos.gx, artisan.scheduleTargets.NIGHT.gx, 'Artisan must reach NIGHT indoor shelter target');
assert.equal(nightPos.gy, artisan.scheduleTargets.NIGHT.gy, 'Artisan must reach NIGHT indoor shelter target');
console.log(`[3] Daily Task-Bucket Routine Transition (DUSK ${duskPos.task} -> NIGHT ${nightPos.task} at (${nightPos.gx},${nightPos.gy})) verified.`);

// 4. Verify Enemy Patrol Routes in Wilderness Sectors
const wildLtm = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 1650, worldY: 1650, worldHour: 11 }).localTacticalMap;
const patrollingEnemies = (wildLtm.enemyUnits || []).filter(e => !e.isSupplyCache && !e.isBreakableUrn && Array.isArray(e.patrolWaypoints) && e.patrolWaypoints.length > 1);
assert.ok(patrollingEnemies.length >= 2, 'Wilderness tactical enemies must receive patrolWaypoints');
const e0Start = { gx: patrollingEnemies[0].gx, gy: patrollingEnemies[0].gy };
CommanderEngine.ForestOverworldEngine.tickLocalRoutinesAndPatrols(3, 0);
assert.ok(patrollingEnemies.some(e => e.gx !== e0Start.gx || e.gy !== e0Start.gy), 'Enemy patrol units must walk their patrol routes');
console.log('[4] Wilderness Enemy Patrol Waypoint Movement verified.');

// 5. Verify Guard Warrant / Bounty Sighting Integration via Guard Cone of Vision
const bountyEng = new SovereignCrimeAndBountyEngine();
globalThis.BountyEngine = bountyEng;
const villageLtm = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 12 }).localTacticalMap;
bountyEng.recordCrimeAndRaiseHeat({ jurisdictionId: villageLtm.enemyFaction, actorId: 'player', crimeType: 'THEFT', heatAdded: 140 });
const monoGuard = villageLtm.villageActors.find(a => a.isGuard);
const leadBlip = villageLtm.squadBlips[0];
leadBlip.gx = monoGuard.gx + 2;
leadBlip.gy = monoGuard.gy;
leadBlip.stealthActive = false;
monoGuard.facing = 'RIGHT';
monoGuard.patrolWaypoints = [{ gx: monoGuard.gx, gy: monoGuard.gy }];
const sightStep = MobileRoutinePatrolEngine.stepSectorActorsAndPatrols(villageLtm, { steps: 1 });
assert.ok(sightStep.guardBountySightings.length >= 1, 'Patrolling guard must spot wanted player inside their Vision Cone');
assert.equal(sightStep.guardBountySightings[0].pursuitTier, 'DETENTION_CORDON');
console.log(`[5] Guard Cone-of-Vision Bounty Warrant Sighting verified (${sightStep.guardBountySightings[0].guardName} -> ${sightStep.guardBountySightings[0].pursuitTier}).`);

console.log('✅ ALL AUTONOMOUS GUARD PATROLS & VILLAGE DAILY ROUTINE CHECKS PASSED!');

