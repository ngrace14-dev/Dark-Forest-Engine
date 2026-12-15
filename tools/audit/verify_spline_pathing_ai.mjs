import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import SplinePathingEngine, {
    TEMPER_PROFILES,
    buildBypassSpline,
    scanRadarCone,
    evaluateJunctionGap,
    evaluateOnFootNavigation
} from '../../src/systems/spline_pathing_engine.js';

console.log('================================================================================');
console.log('🚦🚶 VERIFYING SPLINE PATHING AI, ON-FOOT PEDESTRIAN AI & BETA COMBAT PARITY');
console.log('================================================================================');

// 1. Catmull-Rom Bypass Spline smoothness & obstacle clearance
const bypass = buildBypassSpline({ x: 1.85, z: -4.2 }, 0, { x: 2.2, z: 2.2 }, 2.6, 6.5);
const midPt = bypass.curve.getPoint(0.45);
const endPt = bypass.curve.getPoint(1.0);
assert.ok(midPt.x < 0.8, `Expected bypass curve to swing left around obstacle (got x=${midPt.x.toFixed(2)})`);
assert.ok(Math.abs(endPt.x - 1.85) < 0.25, `Expected bypass curve to merge back into lane x=1.85 (got x=${endPt.x.toFixed(2)})`);

// 2. Speed-Scan Radar Cone (HOLD RED when fast traffic approaches, CLEAR GREEN when empty)
const scanner = { id: 'ego', x: 1.85, z: -4.2, heading: 0, speed: 0 };
const fastThreat = { id: 'fast_1', x: -1.85, z: -9.5, heading: 0, speed: 12.5, isMoving: true };
const scanRed = scanRadarCone(scanner, [fastThreat], { headingOffset: -Math.PI * 0.76, range: 14, halfFov: 0.68 });
assert.equal(scanRed.blocked, true, 'Speed-Scan Radar must detect approaching traffic in passing lane');
assert.equal(scanRed.status, 'RED');

const scanGreen = scanRadarCone(scanner, [{ id: 'far', x: -1.85, z: -40, heading: 0, speed: 12.5, isMoving: true }], { headingOffset: -Math.PI * 0.76, range: 14, halfFov: 0.68 });
assert.equal(scanGreen.blocked, false, 'Speed-Scan Radar must clear GREEN when lane is open');
assert.equal(scanGreen.status, 'GREEN');

// 3. Unprotected Left Junction Gap-Timing & Driver Temper Profiles (12m vs 38m)
assert.equal(TEMPER_PROFILES.IMPATIENT_COURIER.gapThresholdM, 12);
assert.equal(TEMPER_PROFILES.CAUTIOUS_HAULER.brakeDistanceM, 38);
const egoWait = { id: 'j_ego', x: 1.85, z: -4.0, heading: 0, speed: 0, temperProfile: 'IMPATIENT_COURIER' };
const jRed = evaluateJunctionGap(egoWait, [{ id: 'on_1', x: -1.5, z: 5.0, heading: Math.PI, speed: 9.5, isMoving: true }]);
assert.equal(jRed.safeToTurn, false, 'Junction AI must hold when oncoming car is inside 12m gap');
const jGreen = evaluateJunctionGap(egoWait, [{ id: 'on_1', x: -1.5, z: 22.0, heading: Math.PI, speed: 9.5, isMoving: true }]);
assert.equal(jGreen.safeToTurn, true, 'Junction AI must commit to turn when gap >= 12m opens');

// 4. Vehicle Caravan stepAgent: Holds RED -> Launches BYPASS_SPLINE when clear
const caravan = { id: 'c1', role: 'CARAVAN', locomotionMode: 'VEHICLE_CART', x: 1.85, z: -4.2, heading: 0, speed: 6.0 };
const stalledCart = { id: 'obs', role: 'CARAVAN', locomotionMode: 'VEHICLE_CART', x: 1.95, z: 2.0, heading: 0, speed: 0, isMoving: false };
const held = SplinePathingEngine.stepAgent(caravan, 1.85, 20, 6.0, 0.1, { forceFullPhysics: true, neighbors: [stalledCart, fastThreat] });
assert.equal(held.pathState, 'SCAN_HOLD', 'Caravan must hold when passing lane has close approaching traffic');

const passStep = SplinePathingEngine.stepAgent(caravan, 1.85, 20, 6.0, 0.25, { forceFullPhysics: true, neighbors: [stalledCart] });
assert.equal(passStep.pathState, 'BYPASS_SPLINE', 'Caravan must launch Catmull-Rom bypass spline when passing lane clears');

// 5. On-Foot Pedestrian AI: Crosswalk Hold, Scurry Evade & Social Separation
const pedCrossing = { id: 'p_cross', role: 'CITIZEN', locomotionMode: 'ON_FOOT', x: -3.2, z: 0, heading: Math.PI * 0.5, speed: 2.1, isMoving: true };
const rushingCart = { id: 'v_rush', role: 'CARAVAN', locomotionMode: 'VEHICLE_CART', x: 0.0, z: -4.5, heading: 0, speed: 9.5, isMoving: true };
const cwRes = evaluateOnFootNavigation(pedCrossing, [rushingCart], null, Math.PI * 0.5, 2.1);
assert.equal(cwRes.pathState, 'CROSSWALK_WAIT', 'Pedestrian must pause at crosswalk when fast caravan sweeps crossing corridor');

const pedScurry = { id: 'p_scurry', role: 'CITIZEN', locomotionMode: 'ON_FOOT', x: 1.5, z: 1.0, heading: Math.PI * 0.5, speed: 2.1, isMoving: true };
const scurryRes = evaluateOnFootNavigation(pedScurry, [{ id: 'v_fast', role: 'CARAVAN', locomotionMode: 'VEHICLE_CART', x: 0.2, z: -3.0, heading: 0, speed: 10.5, isMoving: true }], null, Math.PI * 0.5, 2.1);
assert.equal(scurryRes.pathState, 'SCURRY_EVADE', 'Pedestrian near oncoming cart path must scurry evade');
assert.equal(scurryRes.scurryActive, true);

const pedA = { id: 'pa', role: 'CITIZEN', x: 10, z: 10 };
const pedB = { id: 'pb', role: 'CITIZEN', x: 10.4, z: 10.1, isMoving: false };
const sepRes = evaluateOnFootNavigation(pedA, [pedB], null, 0, 2.0);
assert.equal(sepRes.pathState, 'SOCIAL_SEPARATE', 'Pedestrians closer than 1.65u must apply social separation');

// 6. Local Ring LOD partitioning
const lod = SplinePathingEngine.partitionLocalRingLOD([
    { id: 'in_1', x: 10, z: 10 },
    { id: 'in_2', x: -25, z: 30 },
    { id: 'out_1', x: 250, z: 250 },
    { id: 'out_2', x: -400, z: 120 }
], 0, 0, 115);
assert.equal(lod.fullPhys, 2);
assert.equal(lod.macroRail, 2);
assert.ok(lod.cpuSavedPct > 30, `Expected >30% CPU saved from macro-rail LOD, got ${lod.cpuSavedPct}%`);

// 7. Verify compiled beta_monolith.html has SplinePathingEngine + lodStats + BetaSFX combat audio
const betaHtml = fs.readFileSync(new URL('../../monoliths/exports/beta_monolith.html', import.meta.url), 'utf8');
const match = betaHtml.match(/<script>([\s\S]*)<\/script>/);
assert.ok(match, 'beta_monolith.html missing <script> payload');
const ctx = {
    console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
    ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
    performance: { now: () => 0 },
    localStorage: { getItem: () => null, setItem: () => {} },
    setTimeout, clearTimeout
};
ctx.globalThis = ctx;
ctx.window = ctx;
const vmCtx = vm.createContext(ctx);
vm.runInContext(match[1], vmCtx);

const betaGlobals = vm.runInContext('({ BetaSFX, NavigationAgendaSystem })', vmCtx);
assert.ok(ctx.SplinePathingEngine, 'Expected SplinePathingEngine bundled inside beta_monolith.html');
assert.ok(typeof betaGlobals.BetaSFX?.playSwing === 'function' && typeof betaGlobals.BetaSFX?.playWhack === 'function', 'Expected juicy combat audio hooks in BetaSFX');
const evts = betaGlobals.NavigationAgendaSystem.stepAgendas(0.25, 0, 14);
assert.ok(Array.isArray(evts));
assert.ok(betaGlobals.NavigationAgendaSystem.lodStats.fullPhys >= 1, 'Expected Local Ring LOD fullPhys actors near Capital');
assert.ok(betaGlobals.NavigationAgendaSystem.lodStats.macroRail >= 1, 'Expected Local Ring LOD macroRail actors outside 115u ring');

console.log(`✅ All Spline Pathing, On-Foot AI & Beta Monolith checks passed! (Ring LOD: ${betaGlobals.NavigationAgendaSystem.lodStats.fullPhys} Full / ${betaGlobals.NavigationAgendaSystem.lodStats.macroRail} Macro, ${betaGlobals.NavigationAgendaSystem.lodStats.cpuSavedPct}% CPU Saved)`);

