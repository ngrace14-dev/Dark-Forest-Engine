import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { RendererCore, UltraHD4KRenderer, ProceduralSurfaceManager, EnvMasterShaders, ENV_TECH_STANDARDS, LANDSCAPE_LAYER_DEFS, RigController, BODY_PLANS, AnimationClipRegistry, animateChassis, animateWithClipOrChassis, getRequiredNodesForPlan, InputManager, createInputManager, RuntimeLoop, createGameLoop, createHudDiffCache, Viewport3DCore, CameraRig3D, MotionRegistry, KinematicsBridge, buildStudioCharacterRig, WEAPON_CONFIGS, AssetRegistry, ASSET_MANIFEST, AAA_ENV_MANIFEST, BLOODLINE_TINTS, StructuralProjection, STRUCTURAL_SCALE, buildCapitalCoreLayout, projectGridTo64BitGroup, TomographicLayer1Atlas, TomographicLayer2GpuSlicer, TomographicPipeline, RenderHooks, PaletteManager } from '../../src/render_core/index.js';
import { AssetRegistry as MobileAssetRegistry } from '../../ledger-mobile/src/core/asset_registry.js';
import MobileRendererCore from '../../ledger-mobile/src/render_core/index.js';
import { MnemonicCalibration } from '../../src/systems/mnemonic_calibration.js';
import MobileMnemonicCalibration from '../../ledger-mobile/src/systems/mnemonic_calibration.js';
import { BetaGateway } from '../../src/systems/beta_gateway.js';
import MobileBetaGateway from '../../ledger-mobile/src/systems/beta_gateway.js';
import { MONOLITH_CATALOG, PRODUCTION_STATUS } from '../../monoliths/monolith_registry.js';
import CommanderEngine from '../../src/core/commander_engine.js';

console.log('================================================================================');
console.log('🎨🛡️ VERIFYING ISOLATED RENDER CORE, RIG CONTROLLER, 4K UHD & 4 OFFLINE MONOLITHS');
console.log('================================================================================');

// 1. Desktop & Mobile RenderCore + MnemonicCalibration Parity
assert.equal(RendererCore.version, MobileRendererCore.version);
assert.equal(MnemonicCalibration.computeCoherence(), MobileMnemonicCalibration.computeCoherence());
MnemonicCalibration.state.freq = MnemonicCalibration.state.targetFreq;
MnemonicCalibration.state.phase = MnemonicCalibration.state.targetPhase;
MnemonicCalibration.state.gain = MnemonicCalibration.state.targetGain;
assert.equal(MnemonicCalibration.computeCoherence(), 100, 'MnemonicCalibration must lock at 100% coherence when aligned');
assert.equal(PaletteManager.PAL.CYAN, '#00e8d8');
assert.ok(BODY_PLANS.DRAGON.tail && BODY_PLANS.QUADRUPED.tail && BODY_PLANS.ARACHNID.tail, 'All beast/dragon chassis must have tail enabled');
assert.deepEqual(getRequiredNodesForPlan('DRAGON', true).slice(0, 4), ['torso', 'head', 'left_arm', 'right_arm']);

// 1b. Headless Multi-Chassis RigController Verification (Dragon Wings, Universal Tail & Static Prop)
const mkNode = () => ({ position: { x: 0, y: 0, z: 0, copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; }, clone() { return { ...this }; } }, rotation: { x: 0, y: 0, z: 0, copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; }, clone() { return { ...this }; } } });
const dRefs = { torso: mkNode(), head: mkNode(), left_leg: mkNode(), right_leg: mkNode(), left_wing: mkNode(), right_wing: mkNode(), tail: mkNode() };
const dRest = Object.fromEntries(Object.entries(dRefs).map(([k, v]) => [k, { pos: v.position.clone(), rot: v.rotation.clone() }]));
animateChassis(dRefs, dRest, 'WALK', 0.5, 'DRAGON');
assert.ok(dRefs.left_wing.rotation.z > 0.45, 'Dragon wings must stay tucked during WALK');
assert.notEqual(dRefs.tail.rotation.y, 0, 'Dragon tail must sway during WALK');
animateChassis(dRefs, dRest, 'FLIGHT', 0.25, 'DRAGON');
assert.ok(dRefs.left_wing.rotation.z > 0.30, 'Dragon wings must flap during FLIGHT');
animateChassis(dRefs, dRest, 'DODGE_HOP', 0.25, 'DRAGON');
assert.ok(dRefs.torso.position.y > 0.05, 'Dragon wing dodge hop must elevate torso');
animateChassis(dRefs, dRest, 'WING_KNOCKBACK', 0.5, 'DRAGON');
assert.ok(Math.abs(dRefs.left_wing.rotation.y) > 0.1, 'Dragon wing knockback must sweep forward');
const propRef = { torso: mkNode() };
const propRest = { torso: { pos: propRef.torso.position.clone(), rot: propRef.torso.rotation.clone() } };
animateChassis(propRef, propRest, 'WALK', 1.0, 'PROP');
assert.equal(propRef.torso.position.y, 0, 'Static PROP must skip animateChassis');

// 1c. 8-Bit Capital -> 64-Bit Structural Projection Verification (Grid-Scaled 2.0u/tile, Decoupled Fluid Movement)
assert.equal(STRUCTURAL_SCALE.CELL_WORLD_SIZE, 2.0);
assert.equal(STRUCTURAL_SCALE.STAGE_SPECS[1].worldSize, 2000);
assert.equal(STRUCTURAL_SCALE.STAGE_SPECS[2].worldSize, 2900);
assert.equal(STRUCTURAL_SCALE.STAGE_SPECS[3].worldSize, 4100);
const capS1 = buildCapitalCoreLayout(1, { halfSpan: 34, ruined: false });
assert.equal(capS1.size, 69);
assert.equal(capS1.sliceWorldDiameter, 138);
assert.ok(capS1.tiles.includes(16) && capS1.tiles.includes(8) && capS1.tiles.includes(11), 'Capital slice must project MONOLITH_2X2, CURTAIN_WALL, and BARBICAN_GATE');

let hookFired = false;
RenderHooks.addHook('post-render', 'audit_test_hook', (_ctx, frame) => {
    if (frame?.tag === 'audit') hookFired = true;
});
RenderHooks.run('post-render', { fillStyle: '', fillRect() {} }, { width: 320, height: 240, tag: 'audit' });
assert.equal(hookFired, true, 'RenderHooks must execute registered post-render hooks');
RenderHooks.removeHook('post-render', 'audit_test_hook');

// 2. Verify all offline-first monolith exports exist & contain zero external http(s) script/link CDNs
const exportsDir = path.resolve('monoliths/exports');
for (const file of ['beta_monolith.html', 'doom_voxel_world.html', 'grand_theft_barrier_fuel.html', 'fuel_crisis.html', 'dark_forest_64.html', 'rig_forge.html', 'terrain_forge.html', 'kinematics_lab.html']) {
    const html = fs.readFileSync(path.join(exportsDir, file), 'utf8');
    assert.ok(html.includes('[INDEXED_KEY]'), `${file} must have [INDEXED_KEY] header`);
    assert.equal(/<(script|link)[^>]+(src|href)=["']https?:\/\//i.test(html), false, `${file} must be 100% offline-first (zero CDNs)`);
}

// 2b. Verify BetaGateway parity, Beta Monolith Phase 2.3R VM execution, and Home Screen button order
assert.equal(BetaGateway.state.targetFile, MobileBetaGateway.state.targetFile);
assert.equal(PRODUCTION_STATUS?.phase, 'JULY_BETA_PUSH', 'Production status must officially flag JULY_BETA_PUSH');
assert.equal(PRODUCTION_STATUS?.betaLocked, true, 'Production status must enforce Beta Push lockdown');
const betaEntry = MONOLITH_CATALOG.find(m => m.id === 'beta_monolith');
assert.ok(betaEntry && betaEntry.rosterHidden === true && betaEntry.sunset === false && betaEntry.status === 'BETA_PUSH_ACTIVE', 'beta_monolith must be the sole active BETA_PUSH_ACTIVE flagship');
for (const nonBeta of MONOLITH_CATALOG.filter(m => m.id !== 'beta_monolith')) {
    assert.equal(nonBeta.sunset, true, `${nonBeta.id} must be flagged sunset: true during July Beta Push`);
    assert.equal(nonBeta.status, 'SUNSET', `${nonBeta.id} must carry status: SUNSET`);
}
for (const homePath of ['index.html', 'ledger-mobile/index.html']) {
    const homeHtml = fs.readFileSync(homePath, 'utf8');
    const betaIdx = homeHtml.indexOf('id="btn-begin-beta"');
    const archiveIdx = homeHtml.indexOf('monolith-actions-row');
    assert.ok(betaIdx !== -1 && archiveIdx !== -1 && betaIdx < archiveIdx, `${homePath} must place btn-begin-beta above monolith-actions-row`);
    assert.ok(homeHtml.includes('id="btn-rig-editor"'), `${homePath} must expose standalone Asset & Rig Editor menu button`);
}
const betaHtml = fs.readFileSync(path.join(exportsDir, 'beta_monolith.html'), 'utf8');
const betaIdxJson = JSON.parse(fs.readFileSync('monoliths/beta_monolith/monolith.index.json', 'utf8'));
const betaLines = betaHtml.split('\n');
const betaMods = betaIdxJson.modules.filter(m => m.file.startsWith('modules/'));
assert.equal(betaMods.length, 13, 'beta_monolith must compile all 13 Phase 3.4+ modules (including 05b_oblivion_master_menu.js)');
const betaSlice = [
    ...betaMods.flatMap(m => betaLines.slice(m.exportLineRange[0] - 1, m.exportLineRange[1])),
    '({ BetaMonolith, BetaUI, GameState, WORLD_SCALE, CHAINED_SETTLEMENTS_20, NOBLE_HOUSES_19, FUEL_PIPELINE_8, SANCTUARIES, FOLK_POEMS_11, SKILL_MATRIX_56, SkillEngine, RunicTallyEngine, CompactedHistoryEngine, TileGrid5x5, FloraSystem, FractalCascadeSystem, OrphicHydrology, GeometerSystem, MicroPhysicsAndVoid, TavernWhisperAndDossier, ContractHunterSystem, GuildAndPoliticsSystem, ActorHeatSystem, KorvanSystem, HuntsmanMantleSystem, Overworld4000System, TacticalSector20x20, FacilityGrid6Stage, AsymmetricTDSystem, CompanionSyncBridge, WorldNodesSystem, EntropyShadeSystem, RelativityTimeSystem, HeraldSeedLifecycle, TradeWindowSystem, DialogueRegistry, NavigationAgendaSystem, WorldCollisionSystem, ShiftWaveSystem, HostileThreatsSystem })'
].join('\n');
const betaVm = {
    window: {},
    document: { readyState: 'loading', getElementById: () => null, addEventListener: () => {} },
    addEventListener: () => {},
    performance: { now: () => 0 }
};
betaVm.window = betaVm;
const betaOut = vm.runInNewContext(betaSlice, betaVm);
assert.equal(betaOut.BetaMonolith.status, 'PHASE_2_6_ACTIVE');
assert.equal(betaOut.NOBLE_HOUSES_19.length, 19);
assert.equal(betaOut.CHAINED_SETTLEMENTS_20.length, 20, 'All 20 public surface settlements must populate');
assert.equal(betaOut.TileGrid5x5.roadLinks.length, 19, 'King\'s Chain must have exactly 19 sequential links across 20 settlements');
{
    const deg = {};
    for (const [a, b] of betaOut.TileGrid5x5.roadLinks) {
        deg[a] = (deg[a] || 0) + 1;
        deg[b] = (deg[b] || 0) + 1;
    }
    assert.ok(Object.values(deg).every(d => d <= 2), 'Village road chain must be strictly non-branching (degree <= 2)');
    assert.equal(deg.aethel, 1, 'Capital must be a chain endpoint (degree 1)');
    assert.equal(deg.terminus, 1, 'Terminus must be a chain endpoint (degree 1)');
}
for (const s of betaOut.CHAINED_SETTLEMENTS_20) {
    assert.ok(betaOut.WorldNodesSystem.actors.some(a => a.houseId === s.id && a.role === 'MERCHANT'), `${s.seat} must have a populated Merchant`);
    assert.ok(betaOut.WorldNodesSystem.actors.some(a => a.houseId === s.id && a.role === 'GUARD'), `${s.seat} must have a populated Guard`);
    const board = betaOut.WorldNodesSystem.questBoards.find(b => b.houseId === s.id);
    assert.ok(board, `${s.seat} must have a populated Job & Careers Board`);
    assert.ok(Math.hypot(board.x - s.x, board.z - s.z) <= 6.0, `${s.seat} Job Board must be placed in the village center`);
}
assert.equal(betaOut.WorldNodesSystem.findNearestNode(3.2, 3.2, 7.5)?.kind, 'BOARD', 'Standing at Citadel center Job Board must prioritize BOARD interaction');
assert.equal(betaOut.WORLD_SCALE.UNITS_PER_MILE, 18000, '1 mile at 30 u/s must take 10 minutes (18,000 units)');
assert.equal(betaOut.WORLD_SCALE.UNITS_PER_MILE / 30, 600, 'Travel time per mile at normal walk speed must be 600s (10 min)');
assert.equal(betaOut.WORLD_SCALE.FOREST_RADIUS, 7200000);
assert.equal(betaOut.WORLD_SCALE.MOUNTAIN_WIDTH, 1800000);
assert.equal(betaOut.RelativityTimeSystem.getBiome(0, 7164000), 'DARK_FOREST', 'Southern forest edge must remain open & traversable');
assert.equal(betaOut.RelativityTimeSystem.getBiome(0, -8100000), 'MOUNTAIN_RING', '100-mile Mountain Ring must span r = 7.2M..9.0M');
assert.equal(betaOut.RelativityTimeSystem.getBiome(0, -9360000), 'ENDLESS_DUNES', 'Endless Dunes must open beyond r = 9.0M');
{
    const atlas = betaOut.BetaUI.buildAsciiAtlas();
    assert.ok(atlas.includes('C') && atlas.includes('G') && atlas.includes('A') && atlas.includes('^') && atlas.includes('-'), 'Crow\'s Eye Atlas must render Capital, Terminus Gate, Aegis Rest, 100-Mi Mountains, and linear chain');
}
assert.equal(betaOut.NOBLE_HOUSES_19.filter(h => h.blessed10).length, 10);
assert.equal(betaOut.FUEL_PIPELINE_8.length, 8);
assert.equal(betaOut.FOLK_POEMS_11.length, 11);
assert.equal(betaOut.SKILL_MATRIX_56.length, 56);
assert.equal(betaOut.SANCTUARIES.aegis_rest.paragons.length, 4);

// Verify Day-1 Tier-1 Career Gating & Void-Navigator truth gating
const day1Careers = betaOut.SKILL_MATRIX_56.filter(s => betaOut.SkillEngine.canSeeCareerOnBoard(s, 1, betaOut.GameState.houseFavor));
assert.ok(day1Careers.length > 0 && day1Careers.every(s => s.tier === 1), 'Day 1 Careers Board must strictly expose Tier-1 careers only');
const voidNav = betaOut.SkillEngine.getSkill('void_navigator');
assert.equal(betaOut.SkillEngine.canSeeCareerOnBoard(voidNav, 5, betaOut.GameState.houseFavor), false, 'Void-Navigator must stay locked without 100+ Nav/Cart & truth');
betaOut.SkillEngine.getSkill('navigator').points = 110;
betaOut.SkillEngine.getSkill('cartographer').points = 110;
betaOut.GameState.witnessedCosmologicalTruth = true;
assert.equal(betaOut.SkillEngine.canSeeCareerOnBoard(voidNav, 5, betaOut.GameState.houseFavor), true, 'Void-Navigator must unlock once Nav/Cart >=100 & truth witnessed');

// Verify Differential >185 Atrophy (1.50/d Combat vs 0.20/d Practical) & >195 Breakthrough
const combatSk = betaOut.SkillEngine.getSkill('MELEE_ATT');
const practicalSk = betaOut.SkillEngine.getSkill('chef');
combatSk.points = 196; combatSk.lastUsedDay = 1;
practicalSk.points = 196; practicalSk.lastUsedDay = 1;
betaOut.SkillEngine.getSkill('FOCUS').points = 197;
betaOut.SkillEngine.evolveInField('LORE', 176); // 20 + 176 = 196 -> 3+ skills > 195
assert.equal(betaOut.GameState.perfectBreakthrough, true, '3+ skills >195 must trigger Perfect Cultivation Breakthrough');
betaOut.SkillEngine.applyDailyAtrophyRollover(3);
assert.equal(combatSk.points, 194.5, 'Combat skill >185 must decay at 1.50 pts/day');
assert.equal(practicalSk.points, 195.8, 'Practical skill >185 must decay at 0.20 pts/day');

// Verify RunicTallyEngine Stock/Foil checksums & CompactedHistoryEngine 5-stage erosion
const stick = betaOut.RunicTallyEngine.mintSplitTally('aethel', 'ISSUE', 'FUEL', 15);
assert.equal(betaOut.RunicTallyEngine.verifySplitTally(stick.stockShard, stick.foilShard).valid, true);
assert.equal(betaOut.RunicTallyEngine.verifySplitTally(stick.stockShard, { ...stick.foilShard, notches: '|' }).valid, false);
const pkt = betaOut.CompactedHistoryEngine.mintFactPacket('TEST', 'Test Event', 'Raw telemetry event');
assert.equal(pkt.stage, 0);
for (let i = 0; i < 4; i++) betaOut.CompactedHistoryEngine.erodeAllPackets();
assert.equal(pkt.stage, 4);

// Phase 2.4: 06:00 Dawn Shift, Flora Respawn, 10x Denary Drift, 1% LOST, 25-45% Cascade, Hydrology, Geometer (HOST_ONLY) & Weibull Void
assert.equal(betaOut.TileGrid5x5.computeDenaryDrift(0, 0), 1.0, 'Anchored Capital road/village must have 1.0x drift');
assert.equal(betaOut.TileGrid5x5.computeDenaryDrift(170, 170), 1.2, 'Off-road Churn with 110 Nav + 110 Cart must mitigate 10x Denary drift to 1.2x');
betaOut.SkillEngine.getSkill('navigator').points = 0;
betaOut.SkillEngine.getSkill('cartographer').points = 0;
assert.equal(betaOut.TileGrid5x5.computeDenaryDrift(170, 170), 10.0, 'Unmitigated off-road Churn must apply full 10x Denary drift');
assert.equal(betaOut.TileGrid5x5.evaluateTileEntry(10, 10, 0.001).spawnedLost, false, 'Road/Capital tile must block LOST spawn');
const wildRes = betaOut.TileGrid5x5.evaluateTileEntry(19, 19, 0.005);
assert.equal(wildRes.spawnedLost, true, 'Deep-wilderness tile < 0.01 roll must spawn LOST actor');

const prevDay = betaOut.GameState.day;
const cascade = betaOut.FractalCascadeSystem.recordTileMortality(8, 8, 5);
assert.ok(cascade && cascade.affectedRatio >= 0.25 && cascade.affectedRatio <= 0.45, 'Fractal Cascade must span 25%-45% adjacent tiles');
assert.equal(betaOut.GameState.day, prevDay, 'Fractal Cascade must NOT reset 14-day Shift clock');
assert.equal(betaOut.FractalCascadeSystem.guildContracts.length, 2, 'Cascade must mint Search & Recovery + Forensic Investigation contracts');

betaOut.GameState.day = 15; betaOut.GameState.clock = 6.0;
betaOut.BetaMonolith.advanceDayAndShift(0);
betaOut.BetaMonolith.triggerDawnShift0600();
assert.equal(betaOut.GameState.day, 1);
assert.ok(betaOut.FloraSystem.nodes.length >= 140);

assert.equal(betaOut.OrphicHydrology.tectonicVectors.length, 4);
betaOut.GeometerSystem.setDissonance(0.85);
assert.equal(betaOut.GeometerSystem.getHostVisibleState(true).visible, true, 'Geometer must be visible to HOST');
assert.equal(betaOut.GeometerSystem.getHostVisibleState(false).visible, false, 'Geometer must be hidden from non-HOST clients');
const slayRes = betaOut.GeometerSystem.slayGeometer();
assert.equal(slayRes.entropyMultiplier, 10.0);
assert.equal(slayRes.tidewaterSurgeMult, 2.5);
assert.equal(betaOut.OrphicHydrology.idealBlueprintActive, false);

assert.ok(betaOut.MicroPhysicsAndVoid.rollMaterialPermutation(1e-6), '1e-5 material permutation must trigger');
assert.ok(betaOut.MicroPhysicsAndVoid.rollPhaseShiftBreach(1e-8), '1e-7 phase-shift breach must trigger');
assert.equal(betaOut.MicroPhysicsAndVoid.corruptionZones[0].span, '5x5');
const voidRes = betaOut.MicroPhysicsAndVoid.addVoidTaint(1.0);
assert.equal(voidRes.shattered, true, '1.0 Void Taint must trigger Shatter Event');

// Phase 2.5: Tavern Whispers, 5 Guild Ranks & Anime Tropes, Hidden vs Blatant Bad Deals, 19-House Flip-Flop, Hunter Loot-Redeem, NPC Heat Parity, 24h Huntsman & Korvan
assert.ok(betaOut.TavernWhisperAndDossier.getDay1Whisper(0).includes('Careers Board'));
assert.equal(betaOut.TavernWhisperAndDossier.knownCharacters.length, 4);
betaOut.ContractHunterSystem.acceptLiaisonContract('gatherer', 'Pale-Cap Extract');
betaOut.ContractHunterSystem.collectObjective();
const lostAmbush = betaOut.ContractHunterSystem.resolveAmbush(false);
assert.equal(lostAmbush.outcome, 'STOLEN_AND_REDEEMED_BY_HUNTER');
assert.equal(lostAmbush.contract.lootedContract && lostAmbush.contract.lootedReagent && lostAmbush.contract.redeemedAtBoard, true);

const rankRes = betaOut.GuildAndPoliticsSystem.completeAnimeTrope('SUBJUGATION');
assert.ok(rankRes.rank.includes('Rank II'));
const hiddenRes = betaOut.GuildAndPoliticsSystem.executeHiddenBadDeal('crow', true);
assert.equal(hiddenRes.packet.stage, 0, 'Hidden Bad Deal exposure must mint Stage-0 Fact Dossier');
const blatantRes = betaOut.GuildAndPoliticsSystem.executeBlatantBadDeal('crow');
assert.equal(blatantRes.payTallies, 5);
assert.ok(blatantRes.newFavor > 40);
const flipRes = betaOut.GuildAndPoliticsSystem.flipAllegiance('terminus');
assert.equal(flipRes.currentHouseId, 'terminus');

const npc = betaOut.TavernWhisperAndDossier.knownCharacters[0];
const npcCrime = betaOut.ActorHeatSystem.applyCrime(npc, 560, 'Sabotage');
assert.equal(npcCrime.bountyOpen, true, 'Universal NPC Heat Parity must open Guild Bounty at 550+');
assert.equal(betaOut.ActorHeatSystem.remandUnitToQuarry(npc, 6).inQuarry, true);

const mc = betaOut.KorvanSystem.performMacabreCommunion('Commander Lys', 55);
assert.equal(mc.ok, true);
assert.equal(betaOut.HuntsmanMantleSystem.evaluateCandidate({ name: 'Refugee', stats: 200, isRefugee: true }).marked, false);
assert.equal(betaOut.HuntsmanMantleSystem.evaluateCandidate({ name: 'Ghost', stats: 200, sensoryVoid: true, storyDensity: 0 }).marked, false);
assert.equal(betaOut.HuntsmanMantleSystem.evaluateCandidate({ name: 'Lord', stats: 120, storyDensity: 20 }).marked, true);
const bd = betaOut.HuntsmanMantleSystem.inflictBeatdownAndScorn(betaOut.GameState);
assert.equal(bd.hpPct, 5);
assert.equal(bd.scornHoursRemaining, 24);

// Phase 2.6: 4000x4000 Overworld 3-Day Supplies + Auto-Return, 20x20 Cyan-Blip FoW & Kidnap, 6-Stage Facility/Inquest, Asymmetric TD & Companion Sync Bridge
const m1 = betaOut.Overworld4000System.marchTo(3400, 3400);
assert.ok(m1.suppliesDays < 3.0);
const m2 = betaOut.Overworld4000System.marchTo(200, 200);
assert.equal(m2.returningToCamp, true, 'Depleted 3-day supplies must trigger auto-return trek');
const trekDone = betaOut.Overworld4000System.stepReturnTrek(40);
assert.equal(trekDone.completed, true);
assert.equal(betaOut.Overworld4000System.suppliesDays, 3.0);

const sec = betaOut.TacticalSector20x20.openScoutSector();
assert.equal(sec.grid, 20);
assert.ok(sec.exploredCount > 0, 'Cyan Blip FoW must illuminate explored 20x20 cells');
const cf = betaOut.TacticalSector20x20.crossfireAttack('en_1');
assert.ok(cf.dmg >= 22);
const raid = betaOut.TacticalSector20x20.supplyRaid();
assert.equal(raid.fuelGained, 2);
const kid = betaOut.TacticalSector20x20.kidnapAdvancedUnit('en_1');
assert.equal(kid.ok, true);
const iq = betaOut.FacilityGrid6Stage.interrogatePrisoner(kid.prisoner.id);
assert.equal(iq.ok, true);
assert.ok(iq.blindSpotEntropy > 18);

assert.equal(betaOut.FacilityGrid6Stage.slots.length, 6);
const mobilized = betaOut.AsymmetricTDSystem.orderLayer.mobilizeWalls();
assert.ok(mobilized.every(s => s.mountHeightM > 0 && s.guardsAssigned >= 2));
const fuelRun = betaOut.AsymmetricTDSystem.orderLayer.dispatchAdventurerFuelRun();
assert.equal(fuelRun.expeditions, 1);
betaOut.AsymmetricTDSystem.sovereignLayer.spawnProbingWave();
const sovEv = betaOut.AsymmetricTDSystem.sovereignLayer.runMacabreHarvestEvolution(120);
assert.equal(sovEv.evolved, true);
assert.equal(sovEv.unit.to, 'BERZERKER');

assert.equal(betaOut.CompanionSyncBridge.toggleHudPerspective(), 'MOBILE_COMMANDER_GLOBAL');
const syncPkt = betaOut.CompanionSyncBridge.emitSyncPacket();
assert.equal(syncPkt.protocol, 'DFE-COMPANION-SYNC-1.0');

// Phase 3.1: Kenshi KO/Carry/Cage Kidnap, Kenshi Dialogue & Trade Window, Entropy Shade, 7-Day Mountain Time Dilation & Herald Seed Lifecycle
const sp = betaOut.WorldNodesSystem.getActor('npc_liaison_shadowfen');
assert.equal(betaOut.WorldNodesSystem.pickUpActor(sp.id).ok, false, 'Cannot pick up conscious actor');
betaOut.WorldNodesSystem.strikeNearestActor(sp.x, sp.z, 40);
const koStrike = betaOut.WorldNodesSystem.strikeNearestActor(sp.x, sp.z, 40);
assert.equal(koStrike.knockedOut, true, 'Actor at <=15% HP must enter isKO state');
assert.equal(betaOut.WorldNodesSystem.pickUpActor(sp.id).ok, true, 'Must pick up KO actor');
const cageLock = betaOut.WorldNodesSystem.lockCarriedInCage('cage_citadel_inquest');
assert.equal(cageLock.ok, true, 'Must lock carried actor inside physical Cage');
const cageInq = betaOut.FacilityGrid6Stage.interrogatePrisoner(sp.id);
assert.equal(cageInq.ok, true, 'Caged actor must be interrogatable in Inquest Chamber');

const crowMerch = betaOut.WorldNodesSystem.getActor('npc_broker_crow');
const dlg = betaOut.DialogueRegistry.openForActor(crowMerch);
assert.ok(dlg.currentOptions.some(o => o.label.includes('TRADE WINDOW')));
const sellRes = betaOut.TradeWindowSystem.sellFactDossier(crowMerch.id, 0);
assert.equal(sellRes.ok, true, 'Selling Fact Dossier via Trade Window must pay Tallies');

for (let d = 1; d <= 14; d++) betaOut.EntropyShadeSystem.step(d, 12);
assert.ok(betaOut.EntropyShadeSystem.mutationsTriggered >= 14, 'Entropy Shade must wander through villages across the 14-day Shift');

const relShift = betaOut.RelativityTimeSystem.onShiftTrigger(0, -8100000); // 100-Mile Mountain Ring
assert.equal(relShift.dilated, true);
assert.equal(betaOut.RelativityTimeSystem.dilationDaysRemaining, 7, 'Mountain Ring during Shift must grant +7 extra days');
const snapOut = betaOut.RelativityTimeSystem.checkForestReentry(0, 0);
assert.equal(snapOut.snapped, true);
assert.equal(snapOut.skippedDays, 7, 'Entering Forest during dilation must skip remaining days');

assert.equal(betaOut.HeraldSeedLifecycle.pickUpSeed(-115, 40).ok, true);
assert.equal(betaOut.HeraldSeedLifecycle.plantAtWorldTree(-95, -20).ok, true);
const bloomOut = betaOut.HeraldSeedLifecycle.step(11);
assert.equal(bloomOut.bloomed, true);
assert.equal(betaOut.GameState.heraldOfSeed, true);

// Phase 3.2: Autonomous Caravans, Procedural Coward/Snitch Agency, Shade Collisions -> FactPacket & Physical Shift Wave
betaOut.ShiftWaveSystem.active = false;
const conv = betaOut.WorldNodesSystem.getActor('caravan_aethel_crow');
assert.ok(conv && conv.agenda === 'CARAVAN_TRADE', 'Caravan must have active CARAVAN_TRADE agenda');
const startX = conv.x, startZ = conv.z;
betaOut.NavigationAgendaSystem.stepAgendas(1.0, 0, 0);
assert.ok(conv.x !== startX || conv.z !== startZ, 'Caravan must physically move along road waypoints');

// Force Caravan <-> Entropy Shade collision -> automatic FactPacket minting
conv.x = betaOut.EntropyShadeSystem.x; conv.z = betaOut.EntropyShadeSystem.z; conv.shadeCooldown = 0;
const colEvts = betaOut.WorldCollisionSystem.evaluateCollisions();
assert.ok(colEvts.some(e => e.kind === 'SHADE_COLLISION'), 'Agent-Shade collision must mint live FactPacket');

// Knock out Caravan, loot inventory -> Procedural Agency SEEK_GUARD -> Guard snitch (+35 Heat)
betaOut.WorldNodesSystem.strikeNearestActor(conv.x, conv.z, 90);
const lootRes = betaOut.NavigationAgendaSystem.lootActor(conv.id);
assert.equal(lootRes.ok, true, 'Must loot KO caravan inventory');
assert.ok(conv.agenda === 'SEEK_GUARD' || conv.agenda === 'COWARD_FLEE', 'Robbed actor must mutate agenda via procedural agency');
conv.isKO = false; conv.agenda = 'SEEK_GUARD';
const grd = betaOut.WorldNodesSystem.getActor('npc_guard_citadel');
conv.x = grd.x; conv.z = grd.z; conv.targetGuardId = grd.id;
betaOut.GameState.heat = 40;
const snitchesBefore = betaOut.NavigationAgendaSystem.snitchCount;
betaOut.NavigationAgendaSystem.stepAgendas(0.5, 99, 99);
assert.equal(betaOut.NavigationAgendaSystem.snitchCount, snitchesBefore + 1, 'SEEK_GUARD actor reaching guard must trigger snitchCount increment');
assert.equal(betaOut.GameState.heat, 75, 'SEEK_GUARD actor reaching guard must snitch and raise Heat by +35');

// Physical Shift Wave: safe inside Citadel Dome (0,0) vs sheared in unanchored Churn (72,72)
betaOut.ShiftWaveSystem.triggerWave();
const safeWave = betaOut.ShiftWaveSystem.step(0.5, 0, 0);
assert.equal(safeWave.outcome, 'SAFE_ANCHORED', 'Player inside Bedrock Dome must survive Shift Wave unharmed');
betaOut.ShiftWaveSystem.triggerWave();
const churnWave = betaOut.ShiftWaveSystem.step(2.5, 72, 72);
assert.equal(churnWave.outcome, 'SHEARED_IN_CHURN', 'Player in unanchored Churn must suffer Spatial Shear from Shift Wave');

// Phase 3.3: 3-Layer Tomographic Pipeline (Layer 1 Atlas, Layer 2 GPU/Headless Slicer, Layer 3 Manifest & baked JSON)
assert.ok(TomographicLayer1Atlas && TomographicLayer2GpuSlicer && TomographicPipeline, 'Render Core must export 3-Layer Tomographic Pipeline');
const l1Citadel = TomographicLayer1Atlas.bakeArchetypeSlices('obsidian_citadel', 32, 16);
assert.equal(l1Citadel.sliceCount, 32);
assert.ok(l1Citadel.nonEmptyVoxels > 200, 'Layer 1 Obsidian Citadel atlas must contain volumetric voxels');
const l2Headless = TomographicLayer2GpuSlicer.captureDynamicSlices({ mock: true }, null, 16, 64);
assert.equal(l2Headless.mode, 'HEADLESS_PROXY');
assert.equal(l2Headless.slices.length, 16);
const l3Manifest = TomographicPipeline.buildRenderStateManifest({ shiftShear: 0.85, voidTaint: 0.4, entropyLevel: 10 });
assert.equal(l3Manifest.protocol, 'TOMOGRAPHIC-3-LAYER-1.0');
assert.equal(l3Manifest.entropyLevel, 10);
const bakedAtlas = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'assets', 'tomographic_atlas.json'), 'utf8'));
assert.equal(bakedAtlas.protocol, 'TOMOGRAPHIC-LAYER1-ATLAS-1.0');
assert.ok(bakedAtlas.archetypeCount >= 22, 'Baked Layer 1 tomographic_atlas.json must cover >= 22 archetypes');

// Verify TomographicPipeline bundled inside beta_monolith's src/render_core/ bundle
assert.ok(betaOut && typeof betaOut === 'object');
const betaSharedCoreMod = betaIdxJson.modules.find(m => m.file === 'src/render_core/');
assert.ok(betaSharedCoreMod, 'beta_monolith must bundle src/render_core/');
const betaCoreText = betaLines.slice(betaSharedCoreMod.exportLineRange[0] - 1, betaSharedCoreMod.exportLineRange[1]).join('\n');
assert.ok(betaCoreText.includes('TomographicLayer1Atlas') && betaCoreText.includes('TomographicPipeline'), 'beta_monolith render core bundle must include TomographicPipeline');

// Verify Grand Theft Barrier Fuel <-> Headless CommanderEngine Bridge
const gtbfHtml = fs.readFileSync(path.join(process.cwd(), 'monoliths', 'exports', 'grand_theft_barrier_fuel.html'), 'utf8');
const gtbfLines = gtbfHtml.split(/\r?\n/);
const gtbfIdx = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'monoliths', 'grand_theft_barrier_fuel', 'monolith.index.json'), 'utf8'));
const gtbfBridgeMod = gtbfIdx.modules.find(m => m.file === 'modules/00_commander_engine_bridge.js');
assert.ok(gtbfBridgeMod, 'grand_theft_barrier_fuel must compile modules/00_commander_engine_bridge.js');
const gtbfBridgeCode = [
    ...gtbfLines.slice(gtbfBridgeMod.exportLineRange[0] - 1, gtbfBridgeMod.exportLineRange[1]),
    '({ CommanderBridge })'
].join('\n');
const gtbfBridgeOut = vm.runInNewContext(gtbfBridgeCode, { console, Math, Date, JSON, Array, Object, window: undefined, BroadcastChannel: undefined, location: undefined });
assert.equal(gtbfBridgeOut.CommanderBridge.protocol, 'DFE-COMMANDER-BRIDGE-1.0');
assert.equal(gtbfBridgeOut.CommanderBridge.attachEngine(CommanderEngine), true);
const fuelBefore = CommanderEngine.CampaignManager.state.house.barrierFuelUnits;
gtbfBridgeOut.CommanderBridge.syncFromGame({ day: 5, perceivedYear: 12000, blindSpotEntropy: 42, p: { fuelCrates: 4, heat: 180, storyDensity: 25, dossiers: 2 } });
assert.equal(CommanderEngine.CampaignManager.state.house.barrierFuelUnits, fuelBefore + 4, 'GTBF fuelCrates must sync into headless CommanderEngine barrierFuelUnits');
assert.ok(CommanderEngine.CampaignManager.state.house.crownScrutiny >= 30, 'GTBF heat must sync into CommanderEngine crownScrutiny');
gtbfBridgeOut.CommanderBridge.emitEvent('GTBF_CRIME', { summary: 'Convoy Hijack (+40 Heat)' });
assert.ok(CommanderEngine.LogDispatchManager.dispatches[0].includes('[GTBF BRIDGE] GTBF_CRIME'), 'GTBF events must emit live CommanderEngine dispatches');

// Phase 3.4: Physical Contract Hunter (Vesper), Roaming Wendigos & Kenshi Cage Dialogue
betaOut.ContractHunterSystem.acceptLiaisonContract('gatherer', 'Siphon-Vine Cold Resin');
betaOut.HostileThreatsSystem.step(0.5, 0, 0);
const vesper = betaOut.HostileThreatsSystem.threats.find(t => t.id === 'vesper_contract_hunter');
assert.equal(vesper.active, true, 'Accepting Liaison contract must activate physical Vesper threat');
betaOut.ContractHunterSystem.collectObjective();
vesper.x = 2; vesper.z = 2;
betaOut.HostileThreatsSystem.strikeNearestThreat(0, 0, 120);
assert.equal(vesper.isKO, true, 'Slaying physical Vesper threat must resolve ambush');
assert.equal(betaOut.ContractHunterSystem.activeContract, null, 'Slaying Vesper must auto-redeem active contract');

const cageObj = betaOut.WorldNodesSystem.cages.find(c => c.id === 'cage_citadel_inquest');
const cageDlg = betaOut.DialogueRegistry.openForCage(cageObj);
assert.ok(cageDlg.currentOptions.some(o => o.label.includes('RANSOM / RELEASE')), 'Occupied Cage must offer Kenshi Ransom/Release options');

// Wendigo Mountain / End-Game Gating
const wendigo1 = betaOut.HostileThreatsSystem.threats.find(t => t.id === 'probing_wendigo_1');
betaOut.GameState.storyDensity = 20; betaOut.GameState.shiftCount = 1; betaOut.GameState.wendigoForm = false;
betaOut.HostileThreatsSystem.step(0.2, 0, 0);
assert.equal(wendigo1.active, false, 'Wendigos must remain dormant in early-game Dark Forest');
betaOut.HostileThreatsSystem.step(0.2, -1368000, -7632000);
assert.equal(wendigo1.active, true, 'Wendigos must activate when entering Mountain Ring (r > FOREST_RADIUS)');
betaOut.HostileThreatsSystem.step(0.2, 0, 0);
assert.equal(wendigo1.active, false, 'Wendigos deactivate when leaving Mountains before end-game');
betaOut.GameState.storyDensity = 125;
betaOut.HostileThreatsSystem.step(0.2, 0, 0);
assert.equal(wendigo1.active, true, 'Wendigos must activate near end-game (storyDensity >= 120)');

// 2c. Verify doom_voxel_world renders pixels cleanly onto 320x240 framebuffer with controller.js wired
const dvHtml = fs.readFileSync(path.join(exportsDir, 'doom_voxel_world.html'), 'utf8');
const dvIdx = JSON.parse(fs.readFileSync('monoliths/doom_voxel_world/monolith.index.json', 'utf8'));
const dvLines = dvHtml.split('\n');
const dvMods = dvIdx.modules.filter(m => m.file.startsWith('modules/'));
assert.ok(dvMods.some(m => m.file === 'modules/controller.js'), 'doom_voxel_world must bundle controller.js');
const dvSlice = [
    ...dvMods.flatMap(m => dvLines.slice(m.exportLineRange[0] - 1, m.exportLineRange[1])),
    '({ RendererEngine: window.RendererEngine, VoxelController: window.VoxelController, FloraEngine: window.FloraEngine })'
].join('\n');
let dvPixelsPut = false;
const dvCtx = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: (img) => { dvPixelsPut = img.data.some(v => v > 0); },
    fillRect() {}, strokeRect() {}, fillText() {}, fillStyle: '', strokeStyle: '', font: ''
};
const dvCanvas = { width: 0, height: 0, getContext: () => dvCtx };
const dvVm = { window: {}, document: undefined, requestAnimationFrame: () => {} };
dvVm.window = dvVm;
const dvOut = vm.runInNewContext(dvSlice, dvVm);
dvVm.document = { getElementById: (id) => (id === 'gameCanvas' ? dvCanvas : null), readyState: 'complete', addEventListener() {} };
assert.equal(dvOut.RendererEngine.init('gameCanvas'), true);
dvOut.VoxelController.handleMovement({ dx: 2, dz: -2 });
dvOut.RendererEngine.renderFrame(1.0);
assert.equal(dvPixelsPut, true, 'doom_voxel_world RendererEngine must draw non-zero framebuffer pixels');
assert.ok(dvOut.FloraEngine.trees.length > 0, 'doom_voxel_world FloraEngine must populate chunk trees');

// 2d. Verify Meshy .GLB AssetRegistry Fallback Chain, Bloodlines (13) & RigController Vertex Shader / Box3 Normalization
assert.equal(Object.keys(ASSET_MANIFEST).length, 18);
assert.equal(Object.keys(BLOODLINE_TINTS).length, 13);
assert.equal(Object.keys(MobileAssetRegistry.ASSET_MANIFEST).length, 18);
assert.equal(AssetRegistry.LOCAL_ASSET_ROOT, './assets-local');
assert.ok(AssetRegistry.getLocalAssetCandidates('dragon_western').includes('./assets-local/models/dragon_western.glb'));
assert.ok(AssetRegistry.getLocalAssetCandidates('TRN_WAT_01').includes('./assets-local/env/TRN_WAT_01.glb'));
{
    const probePath = path.join(process.cwd(), 'assets-local', 'models', '_audit_probe.glb');
    fs.mkdirSync(path.dirname(probePath), { recursive: true });
    fs.writeFileSync(probePath, Buffer.from([1, 2, 3, 4]));
    const localRes = await AssetRegistry.resolveAssetSource('_audit_probe');
    assert.equal(localRes.sourceType, 'LOCAL_FILESYSTEM', 'assets-local/models/*.glb must resolve via LOCAL_FILESYSTEM');
    fs.unlinkSync(probePath);
}
const fbRes = await AssetRegistry.resolveAssetSource('dragon_western');
assert.equal(fbRes.sourceType, 'PROCEDURAL_FALLBACK');
await AssetRegistry.saveGlbOverride('dragon_western', new Uint8Array([1, 2, 3, 4]).buffer, {
    rotationYDeg: 90, scale: 4.5, bloodline: 'CRIMSON_WYRM', titanStage: 7,
    boneMapping: { hips: 'RootHips', tail: 'Tail_01' },
    glbOffsets: { legPitch: 0.12 },
    weaponOffset: { x: 0.05 },
    isQuadruped: true, hasWings: true
});
const idbRes = await AssetRegistry.resolveAssetSource('dragon_western');
assert.equal(idbRes.sourceType, 'INDEXED_DB');
assert.equal(idbRes.override.rotationYDeg, 90);
assert.equal(idbRes.override.boneMapping.tail, 'Tail_01');
assert.equal(idbRes.override.isQuadruped, true);
assert.equal(idbRes.override.hasWings, true);
await AssetRegistry.deleteGlbOverride('dragon_western');
assert.equal((await AssetRegistry.resolveAssetSource('dragon_western')).sourceType, 'PROCEDURAL_FALLBACK');

// 3. Verify bundled Three.js + Addons + UltraHD4KRenderer + RigController inside rig_forge.html & dark_forest_64.html execute cleanly in headless VM
const rfHtml = fs.readFileSync(path.join(exportsDir, 'rig_forge.html'), 'utf8');
const rfIdx = JSON.parse(fs.readFileSync('monoliths/rig_forge/monolith.index.json', 'utf8'));
const rfThree = rfIdx.modules.find(m => m.file === 'node_modules/three/' && m.summary.includes('WebGL runtime'));
const rfAddons = rfIdx.modules.find(m => m.summary.includes('OrbitControls'));
const rfCore = rfIdx.modules.find(m => m.file === 'src/render_core/');
assert.ok(rfThree && rfAddons && rfCore, 'rig_forge index must track Three.js, Three addons, and src/render_core/');
const rfLines = rfHtml.split('\n');
const rfSlice = [
    ...rfLines.slice(rfThree.exportLineRange[0] - 1, rfThree.exportLineRange[1]),
    ...rfLines.slice(rfAddons.exportLineRange[0] - 1, rfAddons.exportLineRange[1]),
    ...rfLines.slice(rfCore.exportLineRange[0] - 1, rfCore.exportLineRange[1]),
    '({ OrbitControls, GLTFExporter, GLTFLoader, RigController, StructuralProjection, THREE })'
].join('\n');
const rfSandbox = { window: undefined, self: undefined };
rfSandbox.window = rfSandbox; rfSandbox.self = rfSandbox;
const rfOut = vm.runInNewContext(rfSlice, rfSandbox);
assert.equal(typeof rfOut.OrbitControls, 'function', 'Bundled OrbitControls must exist');
assert.equal(typeof rfOut.GLTFExporter, 'function', 'Bundled GLTFExporter must exist');
assert.equal(typeof rfOut.GLTFLoader, 'function', 'Bundled GLTFLoader must exist');
assert.equal(typeof rfOut.RigController.animateChassis, 'function', 'Bundled RigController.animateChassis must exist');
const projectedCapital = rfOut.StructuralProjection.projectGridTo64BitGroup(rfOut.THREE, capS1, { cellSize: 2.0 });
assert.ok(projectedCapital.stats.mergedMeshes < projectedCapital.stats.rawTiles, 'Greedy horizontal run-merging must condense Capital tile draw calls');
assert.ok(projectedCapital.colliders.length > 20, 'Projected Capital walls & towers must emit solid colliders');

// 3a. Verify bundled Meshy .GLB Normalization, Vertex Shader Injection & Bloodline Tinting inside rig_forge.html & beta_monolith.html
assert.ok(rfHtml.includes('id="meshyDropZone"'), 'rig_forge.html must include Meshy Drag-and-Drop zone');
assert.ok(betaHtml.includes('id="btn-forge"') && betaHtml.includes('GLTFLoader'), 'beta_monolith.html must bundle GLTFLoader & Asset Forge UI');
const dummyDragon = new rfOut.THREE.Mesh(new rfOut.THREE.BoxGeometry(10, 4, 8), new rfOut.THREE.MeshStandardMaterial({ color: 0xffffff }));
const meshyBound = rfOut.RigController.bindMeshyGlb(rfOut.THREE, { scene: dummyDragon, animations: [] }, {
    chassis: 'DRAGON', scale: 3.0, rotationYDeg: 90, bloodlineTint: BLOODLINE_TINTS.CRIMSON_WYRM, titanStage: 7
});
assert.equal(meshyBound.hitboxes.length, 6, 'Dragon Meshy .GLB must attach 6 Kenshi anatomy hitboxes');
assert.ok(meshyBound.creatureUniforms && meshyBound.creatureUniforms.uTitanGlow.value > 0, 'Stage VII Titan Dragon must enable glowing creatureUniforms');
assert.equal(dummyDragon.material.color.getHexString(), 'b91c1c', 'Bloodline tint must recolor neutral PBR material cleanly');

// 3. Verify bundled Three.js + UltraHD4KRenderer inside dark_forest_64.html executes cleanly in headless VM
const df64Html = fs.readFileSync(path.join(exportsDir, 'dark_forest_64.html'), 'utf8');
const idxJson = JSON.parse(fs.readFileSync('monoliths/dark_forest_64/monolith.index.json', 'utf8'));
const threeMod = idxJson.modules.find(m => m.file === 'node_modules/three/');
const coreMod = idxJson.modules.find(m => m.file === 'src/render_core/');
assert.ok(threeMod && coreMod, 'dark_forest_64 index must track bundled Three.js and src/render_core/');

const lines = df64Html.split('\n');
const threeAndCoreSlice = [
    ...lines.slice(threeMod.exportLineRange[0] - 1, threeMod.exportLineRange[1]),
    ...lines.slice(coreMod.exportLineRange[0] - 1, coreMod.exportLineRange[1]),
    '({ THREE, UltraHD4KRenderer, RendererCore, RenderHooks })'
].join('\n');

const sandbox = { window: undefined, self: undefined };
sandbox.window = sandbox;
sandbox.self = sandbox;
const ctxObj = vm.runInNewContext(threeAndCoreSlice, sandbox);

assert.equal(typeof ctxObj.THREE.WebGLRenderer, 'function', 'Bundled THREE.WebGLRenderer must exist');
assert.equal(typeof ctxObj.THREE.ShaderMaterial, 'function', 'Bundled THREE.ShaderMaterial must exist');
assert.notEqual(ctxObj.THREE.ACESFilmicToneMapping, undefined, 'ACESFilmicToneMapping must be exported for 4K UHD');

// 3b. Verify dark_forest_64 unified Forest -> Mountain -> Dunes heightfield continuity (zero detached plane)
const loreMod = idxJson.modules.find(m => m.file === 'modules/02_world_and_lore_data.js');
const heightSlice = [
    ...lines.slice(loreMod.exportLineRange[0] - 1, loreMod.exportLineRange[1]),
    '({ getTerrainHeight })'
].join('\n');
const hOut = vm.runInNewContext(heightSlice, {});
assert.ok(Math.abs(hOut.getTerrainHeight(0, -135) - hOut.getTerrainHeight(0, -136)) < 1.0, 'Forest->Mountain boundary must be continuous');
assert.ok(Math.abs(hOut.getTerrainHeight(0, -395) - hOut.getTerrainHeight(0, -397)) < 1.5, 'Mountain->Dunes boundary must be continuous');
assert.ok(hOut.getTerrainHeight(0, -245) > hOut.getTerrainHeight(0, -100), 'Mountain hills must rise smoothly above forest floor');

// 4. Test 4K Ultra-HD Quality Preset Switching headlessly
const uhdDims = UltraHD4KRenderer.compute4KTargetDimensions(2560, 1440, 1, 1.5);
assert.equal(uhdDims.width, 3840);
assert.equal(uhdDims.height, 2160);

const mockRenderer = {
    pixelRatio: 1,
    shadowMap: { enabled: false, type: null },
    toneMapping: 0,
    toneMappingExposure: 1.0,
    capabilities: { getMaxAnisotropy: () => 16 },
    setPixelRatio(r) { this.pixelRatio = r; }
};
const mockPostMat = {
    uniforms: {
        tDiffuse: { value: null },
        uResolution: { value: { x: 480, y: 270, set(x, y) { this.x = x; this.y = y; } } },
        uUltraHD: { value: 0.0 }
    }
};
const mockSun = { castShadow: false, shadow: { mapSize: { width: 512, height: 512 }, camera: { near: 1, far: 100, left: -10, right: 10, top: 10, bottom: -10 }, bias: 0 } };
const mockRt64 = { width: 480, height: 270, texture: 'tex64' };
const mockRt4K = { width: 1920, height: 1080, texture: 'tex4k', setSize(w, h) { this.width = w; this.height = h; } };
const mockTex = { magFilter: null, minFilter: null, anisotropy: 1, needsUpdate: false };

globalThis.THREE = ctxObj.THREE;
UltraHD4KRenderer.applyQualityPreset({
    ultraHD: true, renderer: mockRenderer, rt64: mockRt64, rt4K: mockRt4K,
    postMat: mockPostMat, sunLight: mockSun, textures: { t: mockTex }
});
assert.equal(mockPostMat.uniforms.uUltraHD.value, 1.0, 'uUltraHD shader uniform must enable in 4K mode');
assert.equal(mockRenderer.shadowMap.enabled, true, '4K mode must enable PCFSoftShadowMap');
assert.equal(mockSun.castShadow, true, '4K mode must enable directional sun shadows');
assert.equal(mockTex.anisotropy, 16, '4K mode must enable max anisotropic texture filtering');

UltraHD4KRenderer.applyQualityPreset({
    ultraHD: false, renderer: mockRenderer, rt64: mockRt64, rt4K: mockRt4K,
    postMat: mockPostMat, sunLight: mockSun, textures: { t: mockTex }
});
assert.equal(mockPostMat.uniforms.uUltraHD.value, 0.0, '64-Bit mode must disable uUltraHD');
assert.equal(mockRenderer.shadowMap.enabled, false, '64-Bit mode must disable soft shadows');

// 5. Verify Unified Player-Facing Layer (InputManager, RuntimeLoop + HudDiffCache, CameraRig3D & AnimationClipRegistry)
let blockedFlag = false;
let actionHits = 0;
const fakeListeners = {};
const fakeWin = {
    addEventListener(t, fn) { (fakeListeners[t] = fakeListeners[t] || []).push(fn); },
    removeEventListener(t, fn) { if (fakeListeners[t]) fakeListeners[t] = fakeListeners[t].filter(f => f !== fn); }
};
const inpMgr = createInputManager({ isBlocked: () => blockedFlag })
    .bindAction('KeyF', () => { actionHits++; })
    .attachWindowListeners(fakeWin, null);
fakeListeners.keydown[0]({ code: 'KeyW', preventDefault() {} });
fakeListeners.keydown[0]({ code: 'KeyF', preventDefault() {} });
assert.equal(actionHits, 1, 'InputManager must fire bound action once on initial keydown');
assert.equal(inpMgr.consumePress('KeyW'), true, 'InputManager must record edge-triggered press');
assert.equal(inpMgr.consumePress('KeyW'), false, 'consumePress must clear edge flag');
assert.equal(inpMgr.getMoveVector().rawY, -1, 'InputManager getMoveVector must normalize WASD/Arrow keys');
blockedFlag = true;
fakeListeners.keydown[0]({ code: 'KeyF', preventDefault() {} });
assert.equal(actionHits, 1, 'InputManager must suppress non-whitelisted actions while modal blocked');
inpMgr.dispose();
assert.equal(fakeListeners.keydown.length, 0, 'InputManager dispose() must remove all attached listeners');

let hudWrites = 0;
const fakeEl = { _t: '', get textContent() { return this._t; }, set textContent(v) { hudWrites++; this._t = v; }, style: {} };
const hudCache = createHudDiffCache();
hudCache.setText(fakeEl, 'DAY 1/14');
hudCache.setText(fakeEl, 'DAY 1/14');
assert.equal(hudWrites, 1, 'HudDiffCache must skip redundant DOM writes for identical text');

let updateSteps = 0, hudSteps = 0;
const gameLoop = createGameLoop({
    onUpdate: () => { updateSteps++; },
    onRender: () => {},
    onHudSync: () => { hudSteps++; },
    hudHz: 10
});
gameLoop.stepOnce(100);
gameLoop.stepOnce(116);
gameLoop.stepOnce(132);
assert.equal(updateSteps, 3, 'GameLoop must step simulation on every frame');
assert.equal(hudSteps, 0, 'GameLoop must throttle HUD syncs below hudHz interval');
gameLoop.stepOnce(250);
assert.equal(hudSteps, 1, 'GameLoop must fire HUD sync once interval elapses');

AnimationClipRegistry.register('WALK_TEST_STUDIO', {
    chassis: 'HUMANOID',
    duration: 1.0,
    loop: true,
    tracks: {
        left_leg: { rx: [[0, 0], [0.5, 0.8], [1.0, 0]] },
        right_leg: { rx: [[0, 0], [0.5, -0.8], [1.0, 0]] }
    }
});
const aliasRig = { thigh_L: mkNode(), thigh_R: mkNode() };
animateWithClipOrChassis(aliasRig, null, 'WALK', 0.25, 'HUMANOID', { clipId: 'WALK_TEST_STUDIO' });
assert.ok(Math.abs(aliasRig.thigh_L.rotation.x - 0.4) < 0.01, 'AnimationClipRegistry must interpolate keyframes & resolve thigh_L alias');

const mockCam = { fov: 60, position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, updateProjectionMatrix() {}, lookAt() {} };
CameraRig3D.applyFollowCamera(mockCam, { mode: 'ISO', targetX: 10, targetZ: 20 });
assert.equal(mockCam.fov, 25, 'CameraRig3D ISO mode must enforce 25deg FOV');
assert.ok(Math.abs(mockCam.position.x - 32) < 1e-4 && Math.abs(mockCam.position.z - 42) < 1e-4, 'CameraRig3D ISO mode must offset camera symmetrically');
CameraRig3D.applyFollowCamera(mockCam, { mode: 'OTS', targetX: 0, targetZ: 0, heading: Math.PI, shoulderOffset: 0.36, pitchOffset: 0.1 });
assert.equal(mockCam.fov, 60, 'CameraRig3D OTS mode must enforce 60deg FOV');
assert.ok(mockCam.position.x > 0.3 && mockCam.position.z > 3.5, 'CameraRig3D OTS mode must position behind character and right shoulder');

// 6. Verify Modular KinematicsBridge, MotionRegistry & Studio Character Rig in Headless Three.js
assert.ok(MotionRegistry.list().includes('studio_ik_v1'), 'MotionRegistry must register studio_ik_v1 default');
assert.ok(MotionRegistry.list().includes('combat_juice_v2'), 'MotionRegistry must register combat_juice_v2 weapon animation source');
assert.equal(MotionRegistry.weaponSource, 'master_keyframes_v3', 'Master Keyframes v3 must be the canonical source of motion animations');
const kScene = new ctxObj.THREE.Scene();
const kCtrl = KinematicsBridge.createController(ctxObj.THREE, { scene: kScene, weaponType: 'sword_2h', stance: 'athletic' });
assert.equal(kCtrl.rig.root.name, 'studio_seeker_rig', 'Studio character rig must instantiate cleanly');
assert.equal(Object.keys(WEAPON_CONFIGS).length, 11, 'All 11 Studio weapon/unarmed presets must be available');
const telWalk = kCtrl.stepFromInput(0.016, { fwdInput: 1, turnInput: 0, isRunning: false });
assert.ok(telWalk.speed > 0, 'stepFromInput must accelerate forward velocity');
const telExt = kCtrl.stepFromExternal(0.016, { x: 0.4, z: 14.2, yaw: 0.5, isRunning: true });
assert.ok(telExt.pelvisPct > 0 && kCtrl.rig.pelvis.position.y > 0.4, 'stepFromExternal must drive pelvis and 2-bone IK limbs');
const sw2h1 = kCtrl.triggerAction();
assert.ok(sw2h1 === 'heavy_overhead_cleave' || sw2h1 === 'heavy_horizontal_sweep', '2H sword triggerAction must use Master Keyframes attack');
assert.equal(kCtrl.state.actionAttack.active, true, 'triggerAction must initiate Master Keyframes actionAttack');
const dir1 = kCtrl.state.combo.swingDir;
kCtrl.stopActionAttack(); kCtrl.state.combo.recoveryTimer = 0;
const sw2h2 = kCtrl.triggerAction();
assert.notEqual(sw2h2, sw2h1, 'Subsequent 2H Master Keyframe swings must alternate cleave and sweep');
assert.equal(kCtrl.state.combo.swingDir, -dir1, 'Subsequent swings must alternate swingDir');
kCtrl.stopActionAttack(); kCtrl.state.combo.recoveryTimer = 0;
assert.equal(kCtrl.triggerDodge(-1, 'auto', false), 'roll', 'Master Keyframes default auto dodge must enter Souls Dodge Roll');
const dgTel = kCtrl.stepFromInput(0.20, {});
assert.ok(dgTel.gaitLabel.includes('Roll:'), 'Master Dodge Roll telemetry must report active Roll phase');
kCtrl.state.dodge.active = false;
assert.equal(kCtrl.triggerDodge(-1, 'side', false), 'side', 'Explicit side dodge must still be reachable');
kCtrl.state.dodge.active = false;
assert.equal(kCtrl.triggerDodge(0, 'back', true), 'back', 'triggerDodge with back flag must enter backstep');
kCtrl.state.dodge.active = false;
assert.equal(kCtrl.triggerParkour(false), true, 'triggerParkour must initiate 5-phase wall run & ledge climb');
const pkTel = kCtrl.stepFromInput(0.05, {});
assert.ok(pkTel.gaitLabel.includes('Parkour:'), 'Parkour telemetry must report active phase');
kCtrl.state.parkour.active = false;

// 6a. Verify Single-Source Juicy Combat Weapon Animations & Biomechanical Locomotion Upgrades
kCtrl.setWeapon('sword_1h');
kCtrl.setOffHand('scabbard');
kCtrl.setCarryStyle('low_carry');
const telSheathed = kCtrl.stepFromInput(0.016, { fwdInput: 0, cameraYaw: 0.6 });
assert.equal(telSheathed.swordIsSheathed, true, '1H sword with scabbard in low_carry must sheathe cleanly');
assert.equal(kCtrl.triggerAction(), 'juicy_batto', '1H sword + scabbard triggerAction must launch Juicy Batto Draw');
kCtrl.stepFromInput(0.03, {});
assert.equal(kCtrl.state.combo.phase, 'unlatch');
for (let i = 0; i < 6; i++) kCtrl.stepFromInput(0.04, {});
assert.equal(kCtrl.state.combo.phase, 'batto_draw', 'Juicy Batto Draw must snap into saya-biki draw slash');
kCtrl.state.combo.active = false; kCtrl.state.combo.recoveryTimer = 0; kCtrl.snapTo(0, 0, 0);

kCtrl.setInjuredGait(true);
const injTel = kCtrl.stepFromInput(0.05, { fwdInput: 1, rightInput: 0.5, cameraYaw: 0.65 });
assert.equal(injTel.injuredGait, true);
assert.ok(injTel.gaitLabel.includes('Injured') && injTel.phaseLabel === 'Limp', 'Injured gait must report Injured Hurried Pace & Limp phase');
kCtrl.setInjuredGait(false);

kCtrl.setWeapon('crossbow');
assert.equal(kCtrl.triggerAction(), 'juicy_firearm');
for (let i = 0; i < 6; i++) kCtrl.stepFromInput(0.04, {});
assert.equal(kCtrl.state.boltLoaded, false, 'Crossbow fire phase must unload bolt');
for (let i = 0; i < 24; i++) kCtrl.stepFromInput(0.04, {});
assert.equal(kCtrl.state.boltLoaded, true, 'Crossbow reload phase must restore boltLoaded');
kCtrl.state.combo.active = false; kCtrl.state.combo.recoveryTimer = 0;
kCtrl.setWeapon('warhammer_2h');
const whKind = kCtrl.triggerAction();
assert.ok(whKind === 'heavy_overhead_cleave' || whKind === 'heavy_horizontal_sweep', 'Master Keyframes 2H must override relic hammer swing');
kCtrl.stepFromInput(0.05, {});
assert.equal(kCtrl.state.actionAttack.active, true);
kCtrl.stopActionAttack();
kCtrl.setWeapon('sword_2h');

kCtrl.setWeapon('unarmed');
assert.equal(kCtrl.rig.twoHandWeaponRoot.visible, false);
assert.equal(kCtrl.rig.oneHandWeaponRoot.visible, false);
assert.equal(kCtrl.triggerAction(), 'juicy_unarmed', 'Unarmed triggerAction must launch juicy_unarmed');
kCtrl.stepFromInput(0.04, {});
assert.ok(kCtrl.state.combo.phase === 'jab' || kCtrl.state.combo.phase === 'cross', 'Juicy unarmed must snap into alternating jab/cross');
kCtrl.state.combo.active = false; kCtrl.state.combo.recoveryTimer = 0;

kCtrl.setWeapon('spear');
assert.equal(kCtrl.triggerAction(), 'spear_piston_thrust', 'Master Keyframes Spear must override relic spear lunge');
kCtrl.stepFromInput(0.04, {});
assert.equal(kCtrl.state.actionAttack.moveId, 'spear_piston_thrust');
kCtrl.stopActionAttack();
kCtrl.setWeapon('dagger_1h');
assert.equal(kCtrl.rig.oneHandMeshes.dagger_1h.visible, true, 'dagger_1h mesh must display when equipped');
kCtrl.setWeapon('sword_1h');
kCtrl.setCarryStyle('ready');
let menTel = null;
for (let i = 0; i < 6; i++) menTel = kCtrl.stepFromInput(0.05, { fwdInput: 0.7, cameraYaw: 0 });
assert.ok(menTel.phaseLabel === 'Menace' && menTel.gaitLabel === 'Menacing Drawn Walk', 'Walking with drawn 1H sword in ready stance must engage Menacing Drawn Walk');
kCtrl.setCarryStyle('low_carry');
kCtrl.setWeapon('sword_2h');
assert.ok(kCtrl.rig.scarfSegs.length === 4 && kCtrl.rig.sashSegs.length === 3, 'Sculpted studio rig must include 4-segment scarf and 3-segment sash');
kCtrl.setPalette('crimson');
assert.equal(kCtrl.rig.materials.primary.color.getHex(), 0x881337, 'setPalette must recolor primary armor material');
const encHeavy = kCtrl.setGearSlots({ head: 'strawhat', chest: 'dustcoat', pack: 'trader', legs: 'plated' });
assert.ok(kCtrl.rig.gearMeshes.strawHatGroup.visible && kCtrl.rig.gearMeshes.traderPackGroup.visible && kCtrl.rig.gearMeshes.dustcoatTails.visible, 'Kenshi gear slots must toggle sculpted headgear, dustcoat & backpack meshes');
assert.ok(encHeavy.totalKg > 25 && encHeavy.encumbranceMult < 0.9, 'Heavy trader pack + legplates must apply encumbrance penalty');
kCtrl.setGearSlots({ head: 'kabuto', chest: 'plate', pack: 'none', legs: 'hakama' });
kCtrl.setPalette('teal');
kCtrl.setCarryStyle('back_stowed');
kCtrl.stepFromInput(0.016, {});
assert.ok(kCtrl.rig.twoHandWeaponRoot.position.z < kCtrl.rig.chest.getWorldPosition(new ctxObj.THREE.Vector3()).z + 0.5, 'back_stowed must mount weapon onto back');
kCtrl.setCarryStyle('low_carry');

// 6c. Verify Kenshi-Style Limb Loss, Physical Drop, Weapon Downgrade, Limp/Crawl & Prosthetics
const sevArm = kCtrl.damageLimb('L_ARM', 210);
assert.equal(sevArm.severed, true, 'Overkill limb damage past -100 must sever L_ARM');
assert.equal(kCtrl.rig.leftArm.shoulder.visible, false, 'Severed L_ARM bone hierarchy must hide');
assert.ok(kCtrl.state.damage.stumpMeshes.L_ARM, 'Severed L_ARM must spawn stump cap mesh');
assert.equal(kCtrl.state.damage.droppedLimbs.length, 1, 'Severed L_ARM must spawn physical dropped limb');
assert.equal(kCtrl.rig.twoHandWeaponRoot.visible, false, 'Severing L_ARM must drop 2H weapon');
assert.equal(kCtrl.rig.oneHandWeaponRoot.visible, true, 'Severing L_ARM with intact R_ARM must fall back to 1H weapon');

kCtrl.severLimb('L_LEG');
const limpTel = kCtrl.stepFromInput(0.05, { fwdInput: 1 });
assert.ok(limpTel.gaitLabel.includes('Limping'), 'Losing 1 leg must switch gait to Limping');
assert.ok(limpTel.mobility.speedMult < 0.6, 'Losing 1 leg must halve movement speed');

kCtrl.severLimb('R_LEG');
const crawlTel = kCtrl.stepFromInput(0.05, { fwdInput: 1 });
assert.ok(crawlTel.gaitLabel.includes('Crawl'), 'Losing both legs must drop rig into ground Crawl');
assert.ok(kCtrl.rig.pelvis.position.y < 0.45, 'Crawling pelvis must drop near ground');

const prosRes = kCtrl.attachProsthetic('L_ARM', 'IRON_RUNIC');
assert.equal(prosRes.ok, true, 'attachProsthetic must re-enable severed limb');
assert.equal(kCtrl.rig.leftArm.shoulder.visible, true, 'Prosthetic must restore arm visibility');
assert.equal(kCtrl.rig.twoHandWeaponRoot.visible, true, 'Prosthetic L_ARM must restore 2H weapon usage');
kCtrl.attachProsthetic('L_LEG', 'RESTORE_FLESH');
kCtrl.attachProsthetic('R_LEG', 'RESTORE_FLESH');

// 6b. Verify Desktop <-> Mobile kinematics/ byte-for-byte parity & kinematics_lab.html VM execution
for (const kf of ['solver.js', 'presets.js', 'studio_rig_builder.js', 'maneuvers.js', 'damage.js', 'glb_retargeter.js', 'huntsman_swarm_rig.js', 'bridge.js', 'index.js']) {
    const a = fs.readFileSync(path.join('src/render_core/kinematics', kf), 'utf8');
    const b = fs.readFileSync(path.join('ledger-mobile/src/render_core/kinematics', kf), 'utf8');
    assert.equal(a, b, `Desktop/Mobile parity mismatch in kinematics/${kf}`);
}

// 6d. Verify Quadrupeds (wolf/horse/winged_griffin) & Winged Valkyrie Flight Mode
kCtrl.setArchetype('winged_valkyrie');
assert.equal(kCtrl.rig.wings.left.root.visible, true, 'Winged Valkyrie must reveal articulated wings');
assert.equal(kCtrl.triggerAction(), 'valkyrie_gust');
kCtrl.state.combo.active = false;
kCtrl.setFlightMode(true);
let flyTel = null;
for (let i = 0; i < 12; i++) flyTel = kCtrl.stepFromInput(0.05, { fwdInput: 1, isRunning: true });
assert.equal(flyTel.gaitLabel, 'Soaring Flight', 'Winged Valkyrie in Flight Mode must report Soaring Flight');
kCtrl.setFlightMode(false);
kCtrl.setArchetype('wolf');
assert.equal(kCtrl.quadRig.root.visible, true, 'Wolf archetype must switch to Quadruped rig');
assert.equal(kCtrl.triggerAction(), 'wolf_lunge');
kCtrl.state.combo.active = false;
const quadTel = kCtrl.stepFromInput(0.05, { fwdInput: 1, isRunning: true });
assert.ok(quadTel.gaitLabel.includes('Quadruped'), 'Wolf movement must report Quadruped Trot/Gallop');
kCtrl.setArchetype('horse');
assert.equal(kCtrl.triggerAction(), 'horse_stomp');
kCtrl.state.combo.active = false;
kCtrl.setArchetype('winged_griffin');
assert.equal(kCtrl.quadRig.wings.left.root.visible, true, 'Winged Griffin must reveal quadruped wings');
assert.equal(kCtrl.triggerAction(), 'griffin_dive');
kCtrl.state.combo.active = false;
kCtrl.setArchetype('samurai');

// 6d2. Verify Huntsman / Leafborn 17-Bone Swarm Rig (Black Smoke & Campfire GLSL Fire + 7-Step Lightning + Leaves + Morphs)
const hmInfo = kCtrl.setArchetype('huntsman');
assert.equal(hmInfo.isHuntsman, true, 'Huntsman archetype must activate 17-bone swarm rig');
assert.equal(kCtrl.huntsmanRig.state.surfaceMode, 'smoke_fire', 'Huntsman default surfaceMode must be Black Smoke & Campfire Fire');
assert.equal(kCtrl.huntsmanRig.rig.bodyMesh.count, 2400, 'Huntsman body InstancedMesh must allocate 2,400 instances');
assert.equal(kCtrl.huntsmanRig.rig.wakeMesh.count, 360, 'Huntsman wake InstancedMesh must allocate 360 instances');
kCtrl.triggerJump();
const hmSpinTel = kCtrl.stepFromInput(0.05, { fwdInput: 1, isRunning: false });
assert.equal(hmSpinTel.gaitLabel, 'Huntsman: Spin-Ball', 'KinematicsBridge.triggerJump must engage Huntsman: Spin-Ball morph');
kCtrl.huntsmanRig.state.testJumpTimer = 0; kCtrl.huntsmanRig.state.spinBallFactor = 0; kCtrl.state.isJump = false; kCtrl.state.jumpTimer = 0;
kCtrl.setHuntsmanSurfaceMode('lightning');
assert.equal(kCtrl.huntsmanRig.state.surfaceMode, 'lightning');
kCtrl.setHuntsmanSurfaceMode('leaves');
assert.equal(kCtrl.huntsmanRig.state.surfaceMode, 'leaves');
kCtrl.triggerHuntsmanWraithSprint();
const hmWraithTel = kCtrl.stepFromInput(0.05, { fwdInput: 1, isRunning: true });
assert.equal(kCtrl.huntsmanRig.state.surfaceMode, 'smoke_fire', 'triggerHuntsmanWraithSprint must force surfaceMode to smoke_fire instead of leaves');
assert.equal(hmWraithTel.gaitLabel, 'Huntsman: Wraith Sprint', 'triggerHuntsmanWraithSprint must engage Huntsman: Wraith Sprint');
kCtrl.huntsmanRig.state.testWraithTimer = 0; kCtrl.huntsmanRig.state.wraithFactor = 0;
kCtrl.setHuntsmanSurfaceMode('smoke_fire');
assert.equal(kCtrl.triggerAction(), 'huntsman_flock_slam', 'Huntsman triggerAction must launch Flock Slam Explosion');
const hmSlamTel = kCtrl.stepFromInput(0.05, { fwdInput: 0 });
assert.equal(hmSlamTel.gaitLabel, 'Huntsman: Flock Slam');
kCtrl.huntsmanRig.state.slamTimer = 0; kCtrl.state.combo.active = false;
kCtrl.setArchetype('samurai');

// 6e. Verify Mounted Steed, Parry & Hurdle Vaulting
kCtrl.setMounted(true);
assert.ok(kCtrl.rig.root.visible && kCtrl.quadRig.root.visible, 'Mounted mode must display both rider and warhorse steed');
const mntTel = kCtrl.stepFromInput(0.05, { fwdInput: 1, isRunning: true });
assert.ok(mntTel.gaitLabel.includes('Mounted'), 'Mounted movement must report Mounted Trot/Gallop');
kCtrl.setMounted(false);
assert.equal(kCtrl.triggerParry(), true);
assert.equal(kCtrl.stepFromInput(0.05, {}).gaitLabel, 'Parry Guard');
kCtrl.state.parry.active = false;
assert.equal(kCtrl.triggerVault({ x: 0, z: 3.4, halfW: 1.35, halfD: 0.22, h: 0.58 }), true);
assert.equal(kCtrl.stepFromInput(0.05, {}).gaitLabel, 'Parkour: Hurdle Vault');
kCtrl.state.vault.active = false;

// 6f. Verify 3-Hit Chained Juicy Sword Combo (Input Buffering -> 2/3 Rising Cut -> 3/3 Whirlwind Finisher, DD2 Pacing + Anti-Mash)
kCtrl.setWeapon('sword_1h'); kCtrl.setOffHand('scabbard'); kCtrl.setCarryStyle('low_carry');
assert.equal(kCtrl.triggerAction(), 'juicy_batto');
assert.equal(kCtrl.triggerAction(), false, 'Immediate button-mash during early windup must be rejected');
for (let i = 0; i < 6; i++) kCtrl.stepFromInput(0.05, {});
kCtrl.triggerAction(); // Buffer step 2
assert.equal(kCtrl.state.combo.queuedNext, true);
assert.equal(kCtrl.triggerAction(), false, 'Duplicate mash while step 2 already queued must be ignored');
for (let i = 0; i < 10; i++) kCtrl.stepFromInput(0.05, {});
assert.equal(kCtrl.state.combo.step, 2);
assert.equal(kCtrl.state.combo.phase, '2/3_rising_crosscut');
for (let i = 0; i < 4; i++) kCtrl.stepFromInput(0.05, {});
kCtrl.triggerAction(); // Buffer step 3
for (let i = 0; i < 10; i++) kCtrl.stepFromInput(0.05, {});
assert.equal(kCtrl.state.combo.step, 3);
assert.equal(kCtrl.state.combo.phase, '3/3_whirlwind_cleave');
kCtrl.state.combo.active = false; kCtrl.state.combo.recoveryTimer = 0; kCtrl.setWeapon('sword_2h');

const klHtml = fs.readFileSync(path.join(exportsDir, 'kinematics_lab.html'), 'utf8');
const klMatch = klHtml.match(/<script>([\s\S]*)<\/script>/);
assert.ok(klMatch, 'kinematics_lab.html missing <script> payload');
const klMockEl = () => ({
    innerHTML: '', textContent: '', style: {}, value: '1.95',
    classList: { add() {}, remove() {}, toggle() {} },
    appendChild() {}, addEventListener() {}, removeEventListener() {},
    getAttribute() { return null; }
});
const klCtx = {
    console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
    ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
    performance: { now: () => 0 },
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
    setTimeout, clearTimeout,
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    addEventListener() {}, removeEventListener() {},
    document: {
        readyState: 'loading',
        getElementById: () => klMockEl(),
        createElement: () => ({ width: 64, height: 64, getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillStyle: '', fillRect() {} }) }),
        querySelectorAll: () => [],
        addEventListener() {}
    }
};
klCtx.globalThis = klCtx; klCtx.window = klCtx; klCtx.self = klCtx;
const klVm = vm.createContext(klCtx);
vm.runInContext(klMatch[1], klVm);
const klOut = vm.runInContext(`
    Object.defineProperty(THREE, 'WebGLRenderer', {
        configurable: true,
        value: class {
            constructor() { this.domElement = { style: {}, addEventListener() {}, removeEventListener() {} }; this.shadowMap = {}; }
            setSize() {} setPixelRatio() {} render() {} dispose() {}
        }
    });
    LabScene.init();
    LabRig.init();
    LabUI.init();
    const t1 = LabRig.ctrl.stepFromInput(0.016, { fwdInput: 1, turnInput: 0.5, isRunning: true });
    LabRig.ctrl.triggerAction();
    const t2 = LabRig.ctrl.stepFromInput(0.016, { fwdInput: 0, turnInput: 0, isRunning: false });
    LabRig.updateVfxAndDebug(0.016);
    LabUI.syncHud();
    ({ t1, t2, rigName: LabRig.ctrl.rig.root.name });
`, klVm);
assert.equal(klOut.rigName, 'studio_seeker_rig', 'kinematics_lab.html must instantiate studio_seeker_rig');
assert.ok(klOut.t1.speed > 0 && klOut.t2.gaitLabel.includes('Sequence:') && klOut.t2.actionLabel === 'juicy_batto', 'kinematics_lab.html VM loop must step gait & Juicy Batto Draw combo cleanly');
const cjsHtml = fs.readFileSync(path.join(exportsDir, 'combat_juice_studio.html'), 'utf8');
assert.ok(cjsHtml.includes('evaluateJuicyWeaponSwing') && cjsHtml.includes('JUICY_WEAPON_ANIMS'), 'combat_juice_studio.html must use shared JUICY_WEAPON_ANIMS single source of truth');

// Verify beta_monolith.html camera-relative movement (ISO NE top-down + OTS camera look direction) in Node VM
const bmHtml = fs.readFileSync(path.join(exportsDir, 'beta_monolith.html'), 'utf8');
const bmMatch = bmHtml.match(/<script>([\s\S]*)<\/script>/);
assert.ok(bmMatch, 'beta_monolith.html missing <script> payload');
const bmCtx = {
    console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
    ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
    performance: { now: () => 0 }, localStorage: { getItem: () => null, setItem: () => {} }, setTimeout, clearTimeout
};
bmCtx.globalThis = bmCtx; bmCtx.window = bmCtx;
const bmVm = vm.createContext(bmCtx);
vm.runInContext(bmMatch[1], bmVm);
vm.runInContext(`
    GameState.camMode = 'ISO'; keys.KeyW = true; stepSimulation(0.05);
    if (!(GameState.vx < -0.5 && GameState.vz < -0.5)) throw new Error('ISO KeyW must move along NE camera look (-X,-Z)');
    keys.KeyW = false; keys.KeyD = true; stepSimulation(0.05);
    if (!(GameState.vx > 0.5 && GameState.vz < -0.5)) throw new Error('ISO KeyD must move screen-right (+X,-Z)');
    keys.KeyD = false; toggleCamMode();
    GameState.camYaw = Math.PI * 0.5;
    keys.KeyW = true; stepSimulation(0.05);
    if (!(GameState.vx > 1.5 && Math.abs(GameState.vz) < 0.2)) throw new Error('OTS KeyW must move along camYaw (+X)');
    keys.KeyW = false; keys.KeyS = true; stepSimulation(0.05);
    if (!(GameState.vx < -1.5 && Math.abs(GameState.vz) < 0.2)) throw new Error('OTS KeyS must move opposite camYaw (-X)');
    keys.KeyS = false;
`, bmVm);

assert.equal(ctxObj.THREE.GLSL3 !== undefined && ProceduralSurfaceManager.version === '1.0.0', true, 'ProceduralSurfaceManager must be exported');
const cobbleMat1 = ProceduralSurfaceManager.createWetCobbleMaterial(ctxObj.THREE, { tileScale: 9.5 });
const cobbleMat2 = ProceduralSurfaceManager.createWetCobbleMaterial(ctxObj.THREE, { tileScale: 9.5 });
assert.equal(cobbleMat1, cobbleMat2, 'ProceduralSurfaceManager must cache wet cobblestone ShaderMaterial across villages');
assert.ok(cobbleMat1.fragmentShader.includes('perturbNormalFromHeight') && cobbleMat1.uniforms.uLanternPos, 'Wet cobblestone shader must include height-derivative normal perturbation & lantern uniforms');
ProceduralSurfaceManager.syncVillageGroundUniforms(cobbleMat1, { lanternPos: { x: 12, y: 2.2, z: -8 } });
assert.equal(cobbleMat1.uniforms.uLanternPos.value.x, 12, 'syncVillageGroundUniforms must track player/lantern coordinates');

// 7. Verify AAA Environment Manifest, 8 Landscape Layers & EnvMasterShaders
const aaaJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'assets', 'blueprints', 'aaa_environment_manifest.json'), 'utf8'));
assert.equal(aaaJson.landscapeLayers.length, 8, 'AAA manifest must define all 8 TRN_MAT_01..08 layers');
assert.ok(Object.keys(aaaJson.assets).length >= 70, 'AAA manifest must register all environment, structure, folklore & V1 tactical slots');
assert.equal(Object.keys(AAA_ENV_MANIFEST).length, Object.keys(aaaJson.assets).length, 'AssetRegistry.AAA_ENV_MANIFEST must stay 1:1 with aaa_environment_manifest.json');
assert.equal(Object.keys(MobileAssetRegistry.AAA_ENV_MANIFEST).length, Object.keys(AAA_ENV_MANIFEST).length);
assert.equal(LANDSCAPE_LAYER_DEFS.length, 8);
assert.equal(ENV_TECH_STANDARDS.albedoCalibrationSRGB.minFloor, 35);
const bogMat = EnvMasterShaders.createBlackwaterBogMaterial(ctxObj.THREE, { shoreRadius: 120 });
assert.ok(bogMat.fragmentShader.includes('iridescence') && bogMat.uniforms.uPlayerPos, 'TRN_WAT_01 Blackwater Bog shader must include iridescence & player wake');
const vpStoneMat = EnvMasterShaders.createGrimdarkVertexPaintMaterial(ctxObj.THREE, { layerId: 'TRN_MAT_06' });
assert.ok(vpStoneMat.userData.vertexPaintSpec.R.includes('Moss') && vpStoneMat.userData.vertexPaintSpec.B.includes('Ash'));
EnvMasterShaders.injectHierarchicalWindAndBend(vpStoneMat, { maxHeight: 14 });
assert.equal(vpStoneMat.userData.hierarchicalWind, true);
EnvMasterShaders.updateFrameUniforms(ctxObj.THREE, { time: 2.5, playerPos: { x: 18, y: 0, z: -9 }, shiftFactor: 0.5 });
assert.equal(EnvMasterShaders._sharedUniforms.uPlayerPos.value.x, 18);
await AssetRegistry.saveGlbOverride('STR_STN_01', new Uint8Array([7, 8, 9]).buffer, { scale: 1.25 });
const stnSrc = await AssetRegistry.resolveAssetSource('STR_STN_01');
assert.equal(stnSrc.sourceType, 'INDEXED_DB');
await AssetRegistry.deleteGlbOverride('STR_STN_01');

console.log('✅ ALL RENDER CORE, 4K UHD PIPELINE & 3 OFFLINE MONOLITH CHECKS PASSED!');
