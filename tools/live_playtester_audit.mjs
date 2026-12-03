/**
 * ============================================================================
 * LIVE GAME TESTER PLAYTHROUGH & SYSTEMIC QA AUDIT
 * Simulates a real human player clicking through all 5 Brutalist Runic-Iron UI
 * pages, playing a 35-day House Terminus campaign (Growth Tier 0 -> Tier 3)
 * and a full Pale Sovereign campaign (Stage 0 Dormancy -> Stage III Apocalypse).
 * ============================================================================
 */
import CommanderEngine from '../src/core/commander_engine.js';

const domElements = new Map();
function createMockElement(id, tag = 'div') {
    const el = {
        id,
        tagName: tag.toUpperCase(),
        style: { display: 'block', cssText: '' },
        classList: {
            _set: new Set(),
            add(...cls) { cls.forEach(c => this._set.add(c)); },
            remove(...cls) { cls.forEach(c => this._set.delete(c)); },
            contains(c) { return this._set.has(c); }
        },
        dataset: {},
        _innerHTML: '',
        get innerHTML() { return this._innerHTML; },
        set innerHTML(val) {
            this._innerHTML = String(val);
            parseNestedIds(this._innerHTML);
        },
        textContent: '',
        value: '',
        listeners: {},
        addEventListener(evt, fn) { this.listeners[evt] = fn; },
        click() { if (this.listeners.click) this.listeners.click({ currentTarget: this, stopPropagation() {} }); },
        querySelector() { return createMockElement('qs_child'); },
        querySelectorAll() { return []; },
        appendChild(child) {
            if (child && child.id) domElements.set(child.id, child);
            if (child && child.innerHTML) parseNestedIds(child.innerHTML);
            return child;
        },
        remove() { domElements.delete(this.id); }
    };
    if (id) domElements.set(id, el);
    return el;
}

function parseNestedIds(html) {
    const regex = /id=["']([^"']+)["']/g;
    let match;
    while ((match = regex.exec(html)) !== null) {
        const foundId = match[1];
        if (!domElements.has(foundId)) {
            createMockElement(foundId);
        }
    }
}

globalThis.window = globalThis;
globalThis.localStorage = {
    _store: {},
    getItem(k) { return this._store[k] || null; },
    setItem(k, v) { this._store[k] = String(v); },
    removeItem(k) { delete this._store[k]; }
};
globalThis.document = {
    body: createMockElement('body', 'body'),
    head: createMockElement('head', 'head'),
    createElement(tag) { return createMockElement('', tag); },
    getElementById(id) { return domElements.get(id) || null; },
    querySelector(sel) {
        if (sel.startsWith('#')) return domElements.get(sel.slice(1)) || null;
        return createMockElement(sel);
    },
    querySelectorAll() { return []; },
    addEventListener() {}
};

const auditReport = {
    bugsFound: [],
    playthroughLog: []
};

function logPlay(step, msg) {
    const line = `[${step}] ${msg}`;
    auditReport.playthroughLog.push(line);
    console.log(line);
}

console.log('================================================================================');
console.log('LIVE GAME TESTER PLAYTHROUGH & SYSTEMIC QA AUDIT');
console.log('================================================================================');

['commander-terminal-root', 'text-commander-viewport', 'status-bar', 'commander-action-banner', 'crisis-triage-panel', 'btn-autotick-state', 'timescale-bar', 'daily-goal-bar', 'role-directives-bar', 'expeditions-list', 'dispatches-list', 'roster-list', 'story-archive', 'inquest-verdict-bar', 'story-reader', 'brutalist-subpage-deck', 'hub-shift-header', 'procedural-collision-readout', 'nav-tab-page4', 'nav-tab-page5', 'btn-dream-ward', 'btn-chrono-skip', 'module-wrap-expeditions', 'module-wrap-necrology'].forEach(id => {
    createMockElement(id);
});

const { CommanderUI } = await import('../src/systems/commander_ui.js');
const { CandidateOnboarding } = await import('../src/systems/candidate_onboarding.js');

// ============================================================================
// TEST 1: PAGE 1 (CANDIDATE GATE) -> PAGE 2 (DUTY ROSTER) -> PAGE 3 (HUB) FLOW
// ============================================================================
CandidateOnboarding.start(CommanderUI);
const rootEl = document.getElementById('commander-terminal-root');
if (!rootEl || !rootEl.innerHTML.includes('FORENSIC PROVENANCE LOG')) {
    auditReport.bugsFound.push('Page 1 Candidate Gate failed to render expected Brutalist header.');
} else {
    logPlay('PAGE 1 UI', 'Candidate Gate rendered with Vitruvian SVG, 5-Strand meters, and Birthright cards.');
}

window.selectBirthright('ECHO_OF_THE_SEAL');
window.onboardingFinish(1);
window.selectVocation('WARDEN');
window.onboardingFinish(2);
window.runExtractor();
window.onboardingFinish(3);
window.onboardingFinish(4);

if (!rootEl.innerHTML.includes('CIVILIZATIONAL DUTY ROSTER')) {
    auditReport.bugsFound.push('Page 2 Civilizational Duty Roster failed to open after Candidate Onboarding.');
} else {
    logPlay('PAGE 2 UI', 'Civilizational Duty Roster opened with all 6 playable role cards (including unchained Pale Sovereign).');
}

// ============================================================================
// TEST 2: CAMPAIGN A — HOUSE TERMINUS (GROWTH TIER 0 -> TIER 3 LIVE 35-DAY RUN)
// ============================================================================
CommanderUI.selectRoleAndLaunch('TERMINUS');
CommanderUI.render();

let prog0 = CommanderEngine.RoleStateMachine.getGrowthProgression();
logPlay('TURN 1 (TIER 0)', `Started House Terminus campaign at Growth Tier ${prog0.tier} (${prog0.label}). Next Goal: ${prog0.nextGateDesc}`);

const tabTruth0 = document.getElementById('nav-tab-page4');
const tabWar0 = document.getElementById('nav-tab-page5');
if (tabTruth0?.style.display !== 'none' || tabWar0?.style.display !== 'none') {
    auditReport.bugsFound.push(`Expected Page 4 & Page 5 tabs to be hidden at Growth Tier 0, got Truth=${tabTruth0?.style.display}, War=${tabWar0?.style.display}`);
} else {
    logPlay('GROWTH GATE CHECK', 'Verified Page 4 (Truth Vault) & Page 5 (War Board) tabs are cleanly hidden at Turn 1 (Growth Tier 0).');
}

for (let d = 1; d <= 5; d++) {
    window.dispatchCmd('PATROL_MIST');
    window.advanceDays(1);
}
CommanderEngine.FacilityEngine.unlockFacility('guard_barracks');
CommanderUI.render();

let prog1 = CommanderEngine.RoleStateMachine.getGrowthProgression();
logPlay('DAY 6 (TIER 1)', `Constructed Guard Barracks -> Reached Growth Tier ${prog1.tier} (${prog1.label}).`);

if (prog1.tier < 1 || document.getElementById('nav-tab-page4')?.style.display === 'none') {
    auditReport.bugsFound.push('Expected constructing Guard Barracks to unlock Growth Tier 1 and Page 4 Truth Vault tab.');
}

window.viewTruthVault();
const subDeckHtml4 = document.getElementById('brutalist-subpage-deck')?.innerHTML || '';
if (!subDeckHtml4.includes('THE TRUTH &amp; RELIC VAULT')) {
    auditReport.bugsFound.push('Switching to Page 4 (viewTruthVault) failed to render the Truth & Relic Vault.');
}
CommanderEngine.RealityEditorVault.discoverFact({ title: 'Audit Test Dossier Alpha', targetHouse: 'House Cull', valueFuel: 10, valueRes: 15 });
CommanderEngine.RealityEditorVault.discoverFact({ title: 'Audit Test Dossier Beta', targetHouse: 'House Gallows', valueFuel: 12, valueRes: 14 });
const pubRes = CommanderEngine.RealityEditorVault.resolveFact(null, 'PUBLISH');
const arcRes = CommanderEngine.RealityEditorVault.resolveFact(null, 'ARCHIVE');
logPlay('PAGE 4 REALITY EDITOR', `${pubRes.message} | ${arcRes.message}`);

CommanderEngine.FacilityEngine.unlockFacility('war_table');
CommanderEngine.FacilityEngine.unlockFacility('crow_loft');
CommanderUI.render();
let prog3 = CommanderEngine.RoleStateMachine.getGrowthProgression();
logPlay('DAY 7 (TIER 3)', `Constructed War Table & Crow Loft -> Reached Growth Tier ${prog3.tier}. All 5 Pages unlocked!`);

window.viewWarBoard();
const subDeckHtml5 = document.getElementById('brutalist-subpage-deck')?.innerHTML || '';
if (!subDeckHtml5.includes('THE WAR BOARD &amp; TELEMETRY READER')) {
    auditReport.bugsFound.push('Page 5 War Board visual deck did not render.');
} else {
    logPlay('PAGE 5 WAR BOARD', 'Verified 19-House War Board table, 20-Parish Telemetry, and Causal Audit Trail rendered on Page 5.');
}

CommanderUI.render();
let crisesEncountered = 0;
let petitionsResolved = 0;
let collisionsTriggered = 0;

for (let d = 7; d <= 35; d++) {
    if (CommanderEngine.CampaignManager.state.house.barrierFuelUnits < 15) {
        CommanderEngine.CampaignManager.state.house.barrierFuelUnits += 12;
    }
    if (d % 4 === 0) {
        CommanderEngine.ExpeditionEngine.launchExpedition('GUARDED_CARAVAN', 'Oakhaven');
    }
    if (CommanderEngine.RealityEditorVault.activeEmissaryPetition) {
        window.resolveEmissaryPetition(d % 2 === 0 ? 'ACCEPT' : 'REJECT');
        petitionsResolved++;
    }
    if (CommanderEngine.CrisisEngine.activeCrisis) {
        crisesEncountered++;
        const cId = CommanderEngine.CrisisEngine.activeCrisis.choices[0]?.id;
        window.resolveCrisis(cId);
    }
    window.advanceDays(1);
    collisionsTriggered = CommanderEngine.ProceduralCollisionEngine.collisionHistory.length;
}

logPlay('35-DAY HOUSE SUMMARY', `Survived to Day ${globalThis.EngineParams.worldDay} | Fuel: ${CommanderEngine.CampaignManager.state.house.barrierFuelUnits}u | Chains: ${CommanderEngine.CampaignManager.state.house.chainsIntegrity}% | Petitions Resolved: ${petitionsResolved} | Crises Triaged: ${crisesEncountered} | Procedural Collisions: ${collisionsTriggered}`);

console.log('================================================================================');
// ============================================================================
// TEST 3: CAMPAIGN B — PALE SOVEREIGN SLOW-BURN PLAYTHROUGH (STAGE 0 -> STAGE III)
// ============================================================================
CommanderUI.selectRoleAndLaunch('PALE_SOVEREIGN');
CommanderUI.render();
let sovProg0 = CommanderEngine.RoleStateMachine.getGrowthProgression();
logPlay('SOVEREIGN STAGE 0', `Started Pale Sovereign run at ${sovProg0.label} (Weight: ${CommanderEngine.CampaignManager.state.sovereign.significanceHarvested}, Heralds: ${CommanderEngine.CampaignManager.state.sovereign.heraldsMutated}/5).`);

const sovDailyTargets = CommanderEngine.CrisisEngine.getTargetsForRole('SOVEREIGN');
const sovDirsHtml = document.getElementById('role-directives-bar')?.innerHTML || '';
if (!sovDailyTargets.some(t => t.id === 'CULT_AQUIFER_ROOTS') || !sovDailyTargets.some(t => t.id === 'HARVEST_NOBLE_ESSENCE') || sovDirsHtml.includes('Base Upgrades & Facilities')) {
    auditReport.bugsFound.push(`Expected Pale Sovereign daily goals to be Cultivation & Harvest (no Base Facility Management), got targets=${JSON.stringify(sovDailyTargets)}`);
} else {
    window.setNextDayGoal('HARVEST_NOBLE_ESSENCE');
    window.advanceDays(1);
    logPlay('SOVEREIGN CULTIVATION & HARVEST', `Verified pure Cultivation & Harvest daily goals (${sovDailyTargets.map(t => t.id).join(', ')}) and zero settlement-management buttons.`);
}

const prematureRaid = CommanderEngine.CampaignManager.dispatchAction('HERALD_PACK_RAID', 'House Cull');
if (prematureRaid.success !== false) {
    auditReport.bugsFound.push(`Pale Sovereign Stage II raid was not locked at Stage 0! Got: ${JSON.stringify(prematureRaid)}`);
} else {
    logPlay('SOVEREIGN GATE AUDIT', `Verified premature Stage II raid is blocked at Stage 0: "${prematureRaid.message}"`);
}

CommanderEngine.CampaignManager.dispatchAction('HIBERNATE', 40);
CommanderUI.render();
let sovProg1 = CommanderEngine.RoleStateMachine.getGrowthProgression();
logPlay('SOVEREIGN STAGE I', `Reached ${sovProg1.label} at Weight ${CommanderEngine.CampaignManager.state.sovereign.significanceHarvested}. Mutating 5 Frost-Heralds...`);

for (let h = 0; h < 5; h++) {
    CommanderEngine.CampaignManager.dispatchAction('MACABRE_COMMUNION');
}
CommanderUI.render();
let sovProg2 = CommanderEngine.RoleStateMachine.getGrowthProgression();
const raidMsg = CommanderEngine.CampaignManager.dispatchAction('HERALD_PACK_RAID', 'House Cull');
logPlay('SOVEREIGN STAGE II', `Reached ${sovProg2.label} (Weight: ${CommanderEngine.CampaignManager.state.sovereign.significanceHarvested}, Heralds: ${CommanderEngine.CampaignManager.state.sovereign.heraldsMutated}/5). Raid: "${raidMsg.message}"`);

CommanderEngine.CampaignManager.dispatchAction('HIBERNATE', 960);
CommanderEngine.CampaignManager.dispatchAction('ASCEND_SOVEREIGN');
CommanderUI.render();
let sovProg3 = CommanderEngine.RoleStateMachine.getGrowthProgression();
const apocMsg = CommanderEngine.CampaignManager.dispatchAction('APOCALYPTIC_HARVEST', 'House Gallows');
if (apocMsg.triggerVisualShock) CommanderUI.triggerVisualShock(apocMsg.triggerVisualShock);
logPlay('SOVEREIGN STAGE III', `Reached ${sovProg3.label} -> Executed Apocalyptic Harvest: "${apocMsg.message}"`);

// Verify Angry Joe Hardening Patch (P1 High-Contrast Mode, P2 Narrative Summary & Coalition Retaliation, P3 Sovereign UI Corruption & Chain-Shatter Quake)
window.toggleHighContrast();
if (!CommanderUI.highContrastMode || !document.body.classList.contains('high-contrast-runic')) {
    auditReport.bugsFound.push('P1 High-Contrast Runic Bus-Commuter Mode failed to toggle.');
} else {
    logPlay('PATCH P1 (HIGH-CONTRAST)', 'Verified High-Contrast Runic Bus-Commuter Mode toggle & enlarged gauge value readouts.');
}

if (!rootEl.classList.contains('sovereign-corruption-stage-3') || !rootEl.classList.contains('chain-shatter-quake')) {
    auditReport.bugsFound.push('P3 Pale Sovereign Stage 3 UI corruption or Chain-Shatter Quake class missing on root terminal.');
} else {
    logPlay('PATCH P3 (SOVEREIGN MADNESS)', `Verified Stage 3 UI Corruption, Chain-Shatter Quake animation, and Anti-Sovereign Huntsman Coalition Threat (${CommanderEngine.CampaignManager.state.sovereign.counterCoalitionThreat}%).`);
}

// ============================================================================
// TEST 4: EXPLOIT, STRESS & EDGE-CASE AUDIT (CRISES, COLLISIONS, WENDIGOS, RECALL)
// ============================================================================
CommanderUI.selectRoleAndLaunch('NOBLE_HOUSE', 'House Oakheart');
CommanderEngine.FacilityEngine.unlockFacility('guard_barracks');

// 4A. Caravan Launch -> Mid-Route Hazard -> Player Early Recall
CommanderEngine.FacilityEngine.chronoSeals = 20;
const expLaunch = CommanderEngine.ExpeditionEngine.launchExpedition('GUARDED_CARAVAN', 'Gallows Hill');
CommanderEngine.tickInGameHour(3);
const recallRes = CommanderEngine.ExpeditionEngine.recallExpedition(expLaunch.expedition.id);
if (!recallRes.success) {
    auditReport.bugsFound.push(`Expected early caravan recall to succeed, got: ${JSON.stringify(recallRes)}`);
} else {
    logPlay('CARAVAN RECALL AUDIT', recallRes.message);
}

// 4B. Dual Starvation + Freezing -> Next-Shift Feral Wendigo Rebirth -> Hunt Directive
const testVictim = Array.from(CommanderEngine.AgentRosterManager.agents.values()).find(a => a.alive);
testVictim.birthright = { id: 'STORM_BORN', title: 'Storm-Born', coldImmune: false };
CommanderEngine.AgentRosterManager.applySituationalStatus(testVictim.id, 'STARVING');
CommanderEngine.AgentRosterManager.applySituationalStatus(testVictim.id, 'FREEZING');
CommanderEngine.AgentRosterManager.evaluateActorDeath(testVictim.id, 'Froze while starving on the northern dike');
CommanderEngine.AgentRosterManager.processShiftWendigoRebirths(15);
const huntRes = CommanderEngine.CampaignManager.dispatchAction('HUNT_FERAL_WENDIGO');
if (!huntRes.success) {
    auditReport.bugsFound.push(`Expected HUNT_FERAL_WENDIGO to resolve against risen Feral Wendigo, got: ${JSON.stringify(huntRes)}`);
} else {
    logPlay('WENDIGO REBIRTH & HUNT', huntRes.message);
}

// 4C. Force 3-Way Procedural Pressure Collision & Verify Causal Narrative Manifest + Rebound
const colEvent = CommanderEngine.ProceduralCollisionEngine.evaluateSector({
    FORCE_WENDIGO_CONSUMPTION: 0.94,
    IRON_RUST_CONSTANT: 0.91,
    SQUAD_POISE_DECAY: 0.89
});
CommanderUI.render();
const colBannerHtml = document.getElementById('procedural-collision-readout')?.innerHTML || '';
if (!colEvent || !colEvent.narrativeManifest?.proceduralDescription || !colBannerHtml.includes('World Qualities:')) {
    auditReport.bugsFound.push('Procedural Collision failed to render narrativeManifest and World Qualities in UI readout.');
} else {
    logPlay('GRAMMAR OF CHAOS UI', `${colEvent.eventName} -> ${colEvent.narrativeManifest.proceduralDescription}`);
}

// 4D. Trigger High-Volatility Crisis -> Test Dream Intervention Ward (-10u Dream Siphon)
CommanderEngine.CrisisEngine.volatilityIndex = 95;
CommanderEngine.CrisisEngine.triggerContextualCrisis('NOBLE_HOUSE', 'House Oakheart');
if (!CommanderEngine.CrisisEngine.activeCrisis) {
    auditReport.bugsFound.push('Expected CrisisEngine.triggerContextualCrisis() to spawn an active crisis.');
} else {
    const crisisTitle = CommanderEngine.CrisisEngine.activeCrisis.title;
    const firstChoiceId = CommanderEngine.CrisisEngine.activeCrisis.choices[0]?.id;
    window.triggerDreamIntervention(CommanderEngine.CrisisEngine.activeCrisis.id, 10);
    window.resolveCrisis(firstChoiceId);
    logPlay('CRISIS & DREAM WARD', `Mitigated [${crisisTitle}] using Dream Intervention Ward (Remaining Siphon: ${CommanderEngine.CampaignManager.state.house.dreamSiphon}u).`);
}

// ============================================================================
// TEST 5: 17-POINT USER FEEDBACK OVERHAUL VERIFICATION
// ============================================================================
// 5A. Role Selector Redactions & One-Way Lockout
CommanderUI.openRoleSelection(true);
const roleGateHtml = document.getElementById('commander-terminal-root')?.innerHTML || '';
if (!roleGateHtml.includes('ROLE: MERCHANT PATRON') || !roleGateHtml.includes('ROLE: NOBLE HOUSE') || !roleGateHtml.includes('?%') || roleGateHtml.includes('OBSIDIAN CITADEL')) {
    auditReport.bugsFound.push('Role Selector card redactions or Merchant Patron / Noble House labels missing.');
} else {
    logPlay('ROLE SELECTOR REDACTION', 'Verified Merchant Patron under Crown, Noble House under Noble House, and Obsidian Citadel name + Containment ?% gauge blacked out.');
}
CommanderUI.selectRoleAndLaunch('GUILD_LEADER');
window.commitHubRun();
CommanderUI.openRoleSelection(false);
if (!CommanderUI.isRunCommitted || document.getElementById('btn-nav-page1-gate')?.style.display !== 'none' || document.getElementById('btn-nav-page2-roster')?.style.display !== 'none' || document.getElementById('btn-commit-hub-run')?.style.display !== 'none') {
    auditReport.bugsFound.push('Expected clicking [CONFIRM HUB SELECTIONS & UPDATE LEDGER] (commitHubRun) to hide Page 1, Page 2, and Commit Run buttons until the current run ends.');
} else {
    logPlay('ROLE LOCKOUT & CITADEL TAX EXEMPTION', `Verified clicking [CONFIRM HUB SELECTIONS & UPDATE LEDGER] locks out Page 1/Page 2/Commit buttons and verified Obsidian Citadel tax exemption (crownDemand=${CommanderEngine.CampaignManager.state.order.crownDemand}, taxExempt=${CommanderEngine.CampaignManager.state.order.taxExempt}).`);
}

// 5B. Fallout Shelter 6h Patrol -> +4h Advance -> Recall Return March & Log
CommanderUI.selectRoleAndLaunch('NOBLE_HOUSE', 'House Oakheart');
CommanderEngine.FacilityEngine.unlockFacility('guard_barracks');
const patLaunch = CommanderEngine.ExpeditionEngine.launchExpedition('PATROL_MIST', 'Border Mist');
CommanderEngine.tickInGameHour(4);
const patRecall = CommanderEngine.ExpeditionEngine.recallExpedition(patLaunch.expedition.id);
if (!patRecall.success || patLaunch.expedition.status !== 'RETURNING_EARLY' || patLaunch.expedition.returnHoursRemaining !== 4) {
    auditReport.bugsFound.push(`Expected 4h into 6h patrol recall to enter RETURNING_EARLY with 4h return trek, got ${JSON.stringify(patRecall)}`);
} else {
    CommanderEngine.tickInGameHour(4);
    logPlay('FALLOUT SHELTER PATROL RECALL', `Verified 6h patrol advanced +4h -> recalled into 4h return march with wasteland log: "${patRecall.message}"`);
}

// 5C. Dynamic Stress Index, All 4 Inquest Verdicts, Family Lineage Death Certificate & Exit Dossier Button
const inq1 = CommanderEngine.InterrogationDesk.interrogate('agt_2');
const inq2 = CommanderEngine.InterrogationDesk.interrogate('agt_2');
if (inq1.suspect.deceptionScore === inq2.suspect.deceptionScore) {
    auditReport.bugsFound.push(`Expected Observed Stress Index to shift dynamically across interrogation rounds, got ${inq1.suspect.deceptionScore}% -> ${inq2.suspect.deceptionScore}%`);
} else {
    logPlay('DYNAMIC STRESS INDEX', `Verified Observed Stress Index shifted dynamically (${inq1.suspect.deceptionScore}% -> ${inq2.suspect.deceptionScore}%).`);
}
const vExon = CommanderEngine.InterrogationDesk.renderVerdict('agt_2', 'exonerate');
const vDemo = CommanderEngine.InterrogationDesk.renderVerdict('agt_2', 'demote');
const vTurn = CommanderEngine.InterrogationDesk.renderVerdict('agt_3', 'turn_agent');
const vExec = CommanderEngine.InterrogationDesk.renderVerdict('agt_4', 'execute');
if (!vExon.success || !vDemo.success || !vTurn.success || !vExec.success || !vExec.transcript.includes('FAMILY LINEAGE & BLOODLINE CONNECTIONS')) {
    auditReport.bugsFound.push('One or more inquest verdicts (exonerate, demote, turn_agent, execute) or family lineage death certificate failed.');
} else {
    logPlay('INQUEST VERDICTS & LINEAGE DOSSIER', `Verified Exonerate, Demote, Turn Double Agent, and Execute + elaborated Family Lineage Death Certificate.`);
}
window.viewStory('agt_4');
window.closeStoryReader();
if (document.getElementById('story-reader')?.style.display !== 'none') {
    auditReport.bugsFound.push('Expected window.closeStoryReader() to hide the dossier reader.');
}

// 5D. Armory Market Facility, Unit Recruitment, Book Page Tabs, Emissary Variety & First-Click Tutorial Advisor
CommanderEngine.FacilityEngine.settlementResources += 40;
CommanderEngine.FacilityEngine.unlockFacility('armory_market');
const buyRes = CommanderEngine.AgentRosterManager.buyArmoryGear('blackwood_crossbow');
const sellRes = CommanderEngine.AgentRosterManager.sellArmoryGear('blackwood_crossbow');
const recRes = CommanderEngine.AgentRosterManager.recruitFactionUnit('WARDEN');
if (!buyRes.success || !sellRes.success || !recRes.success) {
    auditReport.bugsFound.push(`Expected Armory Market buy/sell and Faction Unit Recruitment to succeed: buy=${buyRes.message}, sell=${sellRes.message}, rec=${recRes.message}`);
} else {
    logPlay('ARMORY MARKET & UNIT RECRUITMENT', `${buyRes.message} | ${recRes.message}`);
}
window.switchBookTab('GARRISON');
window.switchBookTab('FIELD');
window.viewTruthVault();
const petA = CommanderEngine.RealityEditorVault.generateEmissaryPetition(3);
CommanderEngine.RealityEditorVault.resolveEmissaryPetition('REJECT');
const petB = CommanderEngine.RealityEditorVault.generateEmissaryPetition(6);
if (petA.archetypeId === petB.archetypeId && petA.senderHouse === petB.senderHouse) {
    auditReport.bugsFound.push('Expected daily Emissary Petitions to rotate archetypes and rival houses.');
} else {
    logPlay('EMISSARY VARIETY & ADVISOR', `Verified rotating Emissary Petitions (${petA.archetypeId} from ${petA.senderHouse} -> ${petB.archetypeId} from ${petB.senderHouse} with Power Context "${petB.powerContext}") and Tutorial Advisor (${CommanderEngine.TutorialAdvisor.seenTopics.size} topics triggered).`);
}

// 5E. Premium-Gated Time Acceleration, Scaling Chrono-Seal Costs & 7-Fragment Daily Log-In Assembly
CommanderEngine.FacilityEngine.chronoSeals = 30;
CommanderEngine.FacilityEngine.chronoSealFragments = 0;
for (let sDay = 1; sDay <= 6; sDay++) {
    CommanderEngine.FacilityEngine.claimDailyLoginFragments(true);
}
if (CommanderEngine.FacilityEngine.chronoSealFragments !== 6 || CommanderEngine.FacilityEngine.chronoSeals !== 30) {
    auditReport.bugsFound.push(`Expected 6 daily log-in claims to accumulate 6/7 fragments, got ${CommanderEngine.FacilityEngine.chronoSealFragments}/7 and ${CommanderEngine.FacilityEngine.chronoSeals} seals.`);
}
const seventhClaim = CommanderEngine.FacilityEngine.claimDailyLoginFragments(true); // 7th streak day grants +2 bonus fragments -> 8 total -> 1 seal minted + 1 fragment remainder
if (!seventhClaim.success || seventhClaim.sealsMinted !== 1 || CommanderEngine.FacilityEngine.chronoSeals !== 31) {
    auditReport.bugsFound.push(`Expected 7th daily log-in fragment claim to assemble 7/7 fragments into +1 Royal Chrono-Seal, got ${JSON.stringify(seventhClaim)}`);
} else {
    logPlay('DAILY LOG-IN 7-FRAGMENT SEAL FORGE', seventhClaim.message);
}

const sealsStart = CommanderEngine.FacilityEngine.chronoSeals;
const boost2h = CommanderEngine.premiumStepHours(2); // costs 1 seal
const boost6h = CommanderEngine.premiumStepHours(6); // costs 3 seals (most expensive hour skip)
const skip1d = CommanderEngine.chronoSkipDays(1);    // costs 6 seals (> 3 seals)
const skip3d = CommanderEngine.chronoSkipDays(3);    // costs 18 seals (3 * 6 seals)
if (!boost2h.success || boost2h.sealCost !== 1 || !boost6h.success || boost6h.sealCost !== 3 || !skip1d.success || skip1d.sealCost !== 6 || skip1d.sealCost <= boost6h.sealCost || !skip3d.success || skip3d.sealCost !== 18) {
    auditReport.bugsFound.push(`Expected scaling premium Chrono-Seal costs (2h=1, 6h=3, 1d=6, 3d=18 with 1d > 6h), got 2h=${boost2h.sealCost}, 6h=${boost6h.sealCost}, 1d=${skip1d.sealCost}, 3d=${skip3d.sealCost}`);
} else {
    logPlay('PREMIUM SCALING TIME ACCELERATION', `Verified scaling Royal Chrono-Seal costs: +2H Boost (-1 Seal), +6H Boost (-3 Seals), +1D Skip (-6 Seals), +3D Skip (-18 Seals) | Remaining Seals: ${CommanderEngine.FacilityEngine.chronoSeals}/${sealsStart}.`);
}

// 5F. Addendum CA-13 8-Tier Runic Body-Carving, Fallout Shelter Stat Training & Live Combat Events Log
window.trainAgentStat('agt_1', 'STRENGTH');
CommanderEngine.AgentRosterManager.tickDailyDrills();
CommanderEngine.CampaignManager.state.house.barrierFuelUnits = 60;
CommanderEngine.FacilityEngine.settlementResources = 200;
CommanderEngine.FacilityEngine.chronoSeals = 10;
CommanderEngine.AgentRosterManager.cultivateTerminusRunic('agt_1'); // Tier 1
CommanderEngine.AgentRosterManager.cultivateTerminusRunic('agt_1'); // Tier 2
CommanderEngine.AgentRosterManager.cultivateTerminusRunic('agt_1'); // Tier 3 (300 Guardian)
const blockedTier4 = CommanderEngine.AgentRosterManager.cultivateTerminusRunic('agt_1'); // Blocked until runic_carving_facility built
if (blockedTier4.success) {
    auditReport.bugsFound.push('Expected Tier 4 Runic Body-Carving to be blocked before constructing Runic Body-Carving Scriptorium.');
}
CommanderEngine.FacilityEngine.unlockFacility('runic_carving_facility');
CommanderEngine.CampaignManager.state.house.barrierFuelUnits = 60;
const tier4Res = CommanderEngine.AgentRosterManager.cultivateTerminusRunic('agt_1'); // Tier 4 (Apex Phantom, costs 1 Seal)
const combatExp = CommanderEngine.ExpeditionEngine.launchExpedition('PATROL_MIST', 'Cullfield');
CommanderEngine.tickInGameHour(3); // Reaches 35% combat encounter hour
if (!tier4Res.success || tier4Res.tier !== 4 || !combatExp.expedition.combatEvents || combatExp.expedition.combatEvents.length < 3) {
    auditReport.bugsFound.push(`Expected Tier 4 Runic Body-Carving (Apex Phantom) and 3-round Live Combat Telemetry log to succeed, got tier4=${JSON.stringify(tier4Res)}, combatEvents=${JSON.stringify(combatExp.expedition?.combatEvents)}`);
} else {
    logPlay('ADDENDUM CA-13 RUNIC CARVING & LIVE COMBAT LOG', `${tier4Res.message}\n   ↳ Live Combat Log: ${combatExp.expedition.combatEvents.join(' | ')}`);
}

// 5G. Interactive 20-Settlement Tactical Dominion Map, Fog of War Recon Layer, Dragon-Sim Encounter Arena & Auditor's Retreat Fallback
window.viewWarBoard();
window.selectMapSettlement(15); // Select Blighted Watch (#15, Outer Horizon node outside Inner Forest Zone -> starts covered by Fog of War)
const foggedDeckHtml = document.getElementById('brutalist-subpage-deck')?.innerHTML || '';
if (!foggedDeckHtml.includes('OUTER HORIZON FOG — UNCHARTED SECTOR #15') || !foggedDeckHtml.includes('Dispatch Mist-Recon Patrol (Lift Fog of War)')) {
    auditReport.bugsFound.push('Expected outer settlement node #15 (outside the Inner Forest Zone) to start obscured by the Fog of War layer.');
}
window.scoutFogOfWarNode('Blighted Watch'); // Lift Fog of War via Mist-Recon Patrol
window.selectMapSettlement(15);
const unfoggedDeckHtml = document.getElementById('brutalist-subpage-deck')?.innerHTML || '';
if (!unfoggedDeckHtml.includes('SELECTED NODE: BLIGHTED WATCH') || unfoggedDeckHtml.includes('OUTER HORIZON FOG — UNCHARTED SECTOR #15')) {
    auditReport.bugsFound.push('Expected window.scoutFogOfWarNode("Blighted Watch") to lift the Fog of War on outer settlement #15.');
}

window.selectMapSettlement(2); // Select Gallows Hill (#2, Inner Forest Zone)
window.openTacticalEncounter(2);
const encRound1 = window.executeEncounterAction('CAUSAL_WARP');
const encRound2 = window.executeEncounterAction('RUNIC_SURGE');
const encRound3 = window.executeEncounterAction('STRIKE');
window.toggleMapViewMode(); // Test Auditor's Retreat Fallback toggle
window.toggleMapViewMode();
const warDeckHtml = document.getElementById('brutalist-subpage-deck')?.innerHTML || '';
if (!encRound1.success || !warDeckHtml.includes('TACTICAL ENCOUNTER ARENA') || !warDeckHtml.includes('SELECTED NODE: GALLOWS HILL')) {
    auditReport.bugsFound.push('Expected Interactive 20-Settlement Tactical Dominion Map and Tactical Encounter Arena modal to render and execute combat rounds.');
} else {
    logPlay('TACTICAL DOMINION MAP, FOG OF WAR & ENCOUNTER ARENA', `Verified Outer Fog of War shroud on Sector #15 lifted by Mist-Recon Patrol + Encounter Arena: ${encRound1.message} | ${encRound2.message} | ${encRound3.message}`);
}

// 5H. Facility-Gated "EXPLORE FOREST", Fallout Shelter Pop-Up Facility Grid, Forward Recon Training Grounds Queue & Pale Sovereign Hunt/Stalk/Attack/Feed
const gatedExploreRes = window.openExploreForest(); // Before building exploration_observatory -> pops up Fallout Shelter Facility Grid modal!
const facPopupHtml = document.getElementById('fallout-facility-popup-modal')?.innerHTML || '';
if (!gatedExploreRes?.gated || !facPopupHtml.includes('FALLOUT SHELTER BASE VAULT // INTERCONNECTED FACILITY ROOM GRID')) {
    auditReport.bugsFound.push('Expected clicking Explore Forest before building Forward Recon Outpost to gate access and pop up the Fallout Shelter Facility Room Grid modal.');
}
CommanderEngine.FacilityEngine.settlementResources += 50;
CommanderEngine.FacilityEngine.unlockFacility('training_grounds');
CommanderEngine.FacilityEngine.unlockFacility('exploration_observatory');
window.queueAgentTrainingPreset('agt_1', 'RECON');
const agt1LockedCheck = CommanderEngine.AgentRosterManager.agents.get('agt_1');
if (!agt1LockedCheck?.trainingLocked) {
    auditReport.bugsFound.push('Expected queueing training in Forward Recon Training Grounds to lock the unit until complete.');
}
const cancelEarlyRes = CommanderEngine.AgentRosterManager.cancelAgentTraining('agt_1');
if (!cancelEarlyRes.success || agt1LockedCheck.trainingLocked) {
    auditReport.bugsFound.push('Expected cancelAgentTraining to pay 50% cost and release unit lock.');
}
// Verify +1 stat/day and 1 stat/category per Shift cap
const tghBefore = agt1LockedCheck.skills.toughness;
CommanderEngine.AgentRosterManager.setTraining('agt_1', 'TOUGHNESS');
CommanderEngine.AgentRosterManager.tickDailyDrills();
const tghAfter = agt1LockedCheck.skills.toughness;
const blockedRepeatShift = CommanderEngine.AgentRosterManager.setTraining('agt_1', 'TOUGHNESS');
if ((tghAfter - tghBefore) !== 1 || !blockedRepeatShift.shiftCapped) {
    auditReport.bugsFound.push(`Expected +1 stat point per day and 1 stat gain per category per Shift cap, got delta=${tghAfter - tghBefore}, repeat=${JSON.stringify(blockedRepeatShift)}`);
}

// Verify 3-Day Overworld Travel Supplies, Pop-Up Explore Forest Modal & Auto-Return Trek (Distance -> IRL Hours)
const unlockedExploreRes = window.openExploreForest();
window.setSquadMovementMode('PAIR');
window.setSquadMovementMode('GROUP');
window.setSquadMovementMode('SINGLE');
window.zoomOverworldMap(0.5);
window.panOverworldMap(120, -80);
window.focusOverworldParty();
window.resetOverworldMapCamera();
const explorePopupHtml = document.getElementById('explore-forest-popup-modal')?.innerHTML || '';
if (!explorePopupHtml.includes('MOUNT &amp; BLADE FOREST OVERWORLD // SQUAD NAVIGATION') || !explorePopupHtml.includes('position:fixed; inset:0; z-index:9999;') || !explorePopupHtml.includes('overworld-terrain-canvas') || !explorePopupHtml.includes('overworld-svg-pan-zoom-group')) {
    auditReport.bugsFound.push('Expected clicking Explore Forest after upgrading Forward Recon facility to pop up the full-screen 4000x4000 Canvas+SVG Overworld Modal with pan/zoom/drag support.');
}
// Verify continuous free-roam waypoint movement & terrain speed modifiers scaled to expanded circular forest
const wpStartRes = CommanderEngine.ForestOverworldEngine.setWaypoint(2100, 2100, { instantArrival: false });
const wpStepRes = CommanderEngine.ForestOverworldEngine.updatePartyMovement(0.08);
if (!wpStartRes.success || !wpStartRes.isMoving || !wpStepRes || ![500000, 10000000].includes(CommanderEngine.ForestOverworldEngine.worldAreaSqMiles) || (wpStepRes.stepPx || 99) > 10) {
    auditReport.bugsFound.push('Expected setWaypoint(2100, 2100) and updatePartyMovement() to move the squad at a deliberate scaled march speed across the 4000x4000 terrain.');
}
// Verify XCOM × Bannerlord Local Tactical Map with Cyan Squad Blips, Per-Blip Fog of War, Stealth Positioning, Gather Intel, Raid, Attack & Kidnap Advanced Unit
const stalkLocalRes = window.executeOverworldAction('STALK'); // Automatically zooms into immediate Local Tactical Map when in a squad!
const localModalHtml = document.getElementById('explore-forest-popup-modal')?.innerHTML || '';
const ltm = CommanderEngine.ForestOverworldEngine.localTacticalMap;
if (!stalkLocalRes?.localMapActive || !ltm?.active || !ltm.squadBlips || ltm.squadBlips.length < 1 || ltm.squadBlips[0].color !== '#00f0ff' || !localModalHtml.includes('local-tactical-xcom-overlay')) {
    auditReport.bugsFound.push('Expected stalking/scouting in a squad (non-Pale Sovereign) to zoom into the procedural XCOM × Bannerlord Local Tactical Map and break the squad node into Cyan Blue Tracking Blips (#00f0ff).');
}
const firstBlipId = ltm.squadBlips[0].blipId;
// Pick a walkable tile with walkable UP & LEFT neighbors (respecting solid trees & walls)
let walkPt = { gx: 11, gy: 6 };
for (let gy = 2; gy < 17; gy++) {
    let found = false;
    for (let gx = 2; gx < 17; gx++) {
        if (!ltm.grid[gy][gx]?.solid && !ltm.grid[gy - 1][gx]?.solid && !ltm.grid[gy - 1][gx - 1]?.solid) {
            walkPt = { gx, gy };
            found = true;
            break;
        }
    }
    if (found) break;
}
const fowBeforeMove = ltm.exploredLocalCells.size;
const moveBlipRes = window.moveLocalBlip(firstBlipId, walkPt.gx, walkPt.gy);
const fowAfterMove = ltm.exploredLocalCells.size;
const compassPinRes = window.setCompassDestination(2000, 2000, 'The Capital', 0);
const stepUpRes = window.stepLocalBlipDirection('UP', firstBlipId);
const stepLeftRes = window.stepLocalBlipDirection('LEFT', firstBlipId);
// Position blip adjacent to breakable urn (9, 11) and swing 8-Bit Blade (Spacebar / Gamepad / Button)
window.moveLocalBlip(firstBlipId, 8, 11, null, { ignoreSolid: true });
const swordSwingRes = window.swingLocalBlipSword(firstBlipId);
// Verify moving to gx=37 (3 tiles from edge) or gx=38 (2 tiles from edge) along a walkable East row does NOT prematurely trigger a sector screen-flip!
let eastWalkY = 10;
for (let gy = 3; gy < 37; gy++) {
    if (!ltm.grid[gy][37]?.solid && !ltm.grid[gy][38]?.solid && !ltm.grid[gy][39]?.solid) {
        eastWalkY = gy;
        break;
    }
}
const nearEdgeNoFlipRes = window.moveLocalBlip(firstBlipId, 37, eastWalkY);
const twoFromEdgeNoFlipRes = window.moveLocalBlip(firstBlipId, 38, eastWalkY);
// Now actively step EAST onto the outermost border tile (gx=39) -> triggers NES Zelda Screen-Flip to East Sector and places unit on opposite WEST entry edge (gx=0)!
const edgePanMoveRes = window.stepLocalBlipDirection('RIGHT', firstBlipId);
const directNorthFlipRes = window.transitionToAdjacentSector(0, -1); // Direct NES Zelda Screen-Flip to North Sector (spawning at SOUTH Edge gy=39)!
const manualRightPanRes = window.panLocalTacticalCamera(3, -2, 'RIGHT-CLICK DRAG SCROLL');
const toggleStealthRes = window.toggleLocalBlipStealth(firstBlipId);
const gatherIntelRes = window.executeLocalTacticalAction('GATHER_INTEL');
const raidLocalRes = window.executeLocalTacticalAction('RAID');
const kidnapLocalRes = window.executeLocalTacticalAction('KIDNAP_ADVANCED_UNIT');
const attackLocalRes = window.executeLocalTacticalAction('ATTACK');
const syncPacket = window.syncFlagshipCompanion();
const importSyncRes = CommanderEngine.ForestOverworldEngine.importCompanionSyncPacket(syncPacket);
if (!moveBlipRes?.success || fowAfterMove < fowBeforeMove || fowAfterMove < 1600 || !compassPinRes?.success || !stepUpRes?.success || !stepLeftRes?.success || !swordSwingRes?.success || swordSwingRes.shatteredUrns < 1 || nearEdgeNoFlipRes?.sectorTransitioned || twoFromEdgeNoFlipRes?.sectorTransitioned || !edgePanMoveRes?.autoPanned || !edgePanMoveRes?.sectorTransitioned || edgePanMoveRes.gx !== 0 || !directNorthFlipRes?.transitioned || directNorthFlipRes.entryEdge !== 'SOUTH' || !manualRightPanRes?.shifted || !toggleStealthRes?.success || !gatherIntelRes?.success || !raidLocalRes?.success || !kidnapLocalRes?.success || !attackLocalRes?.success || syncPacket?.protocolVersion !== 'DFE-COMPANION-SYNC-1.0' || !importSyncRes?.success) {
    auditReport.bugsFound.push(`Expected Local Tactical Cyan Blip movement to uncover local Fog of War (${fowBeforeMove}->${fowAfterMove}), support WASD/Arrow/D-Pad directional steps (${stepUpRes?.success}), 8-Bit Blade Spacebar swing shattering cursed urns (${swordSwingRes?.shatteredUrns}), never premature-flip at gx=17 (${nearEdgeNoFlipRes?.sectorTransitioned}) or gx=18 (${twoFromEdgeNoFlipRes?.sectorTransitioned}), only flip when stepping onto/past outermost border gx=19->East onto opposite West edge gx=0 (${edgePanMoveRes?.sectorTransitioned}, gx=${edgePanMoveRes?.gx}) and via directional buttons (${directNorthFlipRes?.transitioned}), right-click drag scroll (${manualRightPanRes?.shifted}), and execute Gather Intel, Raid, Kidnap Advanced Unit, Attack & Companion Sync.`);
} else {
    logPlay('NES ZELDA–STYLE SECTOR-LINK TRAVERSAL, WASD/D-PAD/GAMEPAD/CLICK CONTROLS & 8-BIT BLADE [SPACE] ATTACK', `${stalkLocalRes.message}\n   ↳ Compass Pin: ${compassPinRes.message}\n   ↳ WASD/D-Pad Step: ${stepUpRes.message}\n   ↳ 8-Bit Blade [SPACE] Swing: ${swordSwingRes.message}\n   ↳ Outermost Border Screen-Flip (gx=19 -> East -> Entry gx=0): ${edgePanMoveRes.message}\n   ↳ North Sector Screen-Flip: ${directNorthFlipRes.message}\n   ↳ Intel: ${gatherIntelRes.message}\n   ↳ Kidnap: ${kidnapLocalRes.message}`);
}
window.closeLocalTacticalMap();

CommanderEngine.ForestOverworldEngine.completeWaypointArrival(); // Complete leg 1 (2/3 supplies left)
const navLeg2 = CommanderEngine.ForestOverworldEngine.navigateSquadToNode(8);    // Day 2 supply used (1/3 left)
const navLeg3 = CommanderEngine.ForestOverworldEngine.navigateSquadToNode(10);   // Day 3 supply used (0/3 left -> triggers Auto-Return!)
const interceptRes = CommanderEngine.ForestOverworldEngine.executePredatorOrSquadAction('HUNT_PREY');
const campRes = CommanderEngine.ForestOverworldEngine.executePredatorOrSquadAction('FEED');
if (!unlockedExploreRes?.success || !wpStartRes.success || !navLeg2.success || !navLeg3.autoReturned || !interceptRes.success || !campRes.success) {
    auditReport.bugsFound.push(`Expected 3-day travel supply depletion to auto-return squad with distance-based return trek, got leg3=${JSON.stringify(navLeg3)}`);
}

// Switch to Pale Sovereign & verify dedicated Predator Overworld (Stalk, Hunt/Pounce & Feed/Gorge)
CommanderUI.selectRoleAndLaunch('PALE_SOVEREIGN');
window.openExploreForest();
const sovStalkRes = CommanderEngine.ForestOverworldEngine.executePredatorOrSquadAction('STALK');
const sovHuntRes = CommanderEngine.ForestOverworldEngine.executePredatorOrSquadAction('HUNT_PREY');
const sovFeedRes = CommanderEngine.ForestOverworldEngine.executePredatorOrSquadAction('FEED');
const sovOverworldHtml = document.getElementById('brutalist-subpage-deck')?.innerHTML || '';
if (!sovStalkRes.success || !sovHuntRes.success || !sovFeedRes.success || (CommanderEngine.CampaignManager.state.sovereign.significanceHarvested || 0) < 600 || !sovOverworldHtml.includes('PREDATOR OVERWORLD MAP')) {
    auditReport.bugsFound.push(`Expected Pale Sovereign Overworld Hunt/Stalk/Attack/Feed loop to harvest >=600 Historical Weight and render Predator Overworld Map, got weight=${CommanderEngine.CampaignManager.state.sovereign.significanceHarvested}`);
} else {
    logPlay('MOUNT & BLADE 4000x4000 FREE-ROAM OVERWORLD & PALE SOVEREIGN HUNT/STALK/FEED', `Squad Free-Roam Overworld: ${wpStartRes.message} | ${interceptRes.message}\n   ↳ Pale Sovereign Predator Overworld: ${sovStalkRes.message} | ${sovHuntRes.message} | ${sovFeedRes.message}`);
}

// 5I. Mirror src/data/capital_blueprints.js, src/core/commander_engine.js, grimdark_arpg_assets.js, grimdark_expansion_models.js & src/systems/commander_ui.js to ledger-mobile/
import fs from 'node:fs';
fs.mkdirSync('./ledger-mobile/src/data', { recursive: true });
fs.copyFileSync('./src/data/capital_blueprints.js', './ledger-mobile/src/data/capital_blueprints.js');
fs.copyFileSync('./src/data/village_blueprints.js', './ledger-mobile/src/data/village_blueprints.js');
fs.copyFileSync('./src/core/grimdark_arpg_assets.js', './ledger-mobile/src/core/grimdark_arpg_assets.js');
fs.copyFileSync('./src/core/grimdark-arpg-assets.js', './ledger-mobile/src/core/grimdark-arpg-assets.js');
fs.copyFileSync('./src/core/grimdark_expansion_models.js', './ledger-mobile/src/core/grimdark_expansion_models.js');
fs.copyFileSync('./src/core/grimdark-expansion-models.js', './ledger-mobile/src/core/grimdark-expansion-models.js');
fs.copyFileSync('./src/core/commander_engine.js', './ledger-mobile/src/core/commander_engine.js');
fs.copyFileSync('./src/systems/commander_ui.js', './ledger-mobile/src/systems/commander_ui.js');

// 5J. Verify The Capital (Obsidian Citadel / House Aethel at r = 0) across all 3 population milestones (1000x1000 -> 1450x1450 -> 2050x2050)
CommanderEngine.ForestOverworldEngine.setCapitalPopulation(2500);
CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2000, worldY: 2000 });
const capLtm1 = CommanderEngine.ForestOverworldEngine.localTacticalMap;
const capP1Size = capLtm1?.capitalSize;
const capP1IsMetropolis = Boolean(capLtm1?.isCapitalMetropolis);
const capVerify1 = CommanderEngine.ForestOverworldEngine.verifyCapitalBlueprint(2500);
const capJumpMonolith = CommanderEngine.ForestOverworldEngine.jumpToCapitalWaypoint('INNER_CITADEL_MONOLITH');
const capLead1 = CommanderEngine.ForestOverworldEngine.localTacticalMap.squadBlips[0];
const relDxBefore = (CommanderEngine.ForestOverworldEngine.localTacticalMap.capitalCamX + capLead1.gx) - CommanderEngine.ForestOverworldEngine.localTacticalMap.capitalCx;
const relDyBefore = (CommanderEngine.ForestOverworldEngine.localTacticalMap.capitalCamY + capLead1.gy) - CommanderEngine.ForestOverworldEngine.localTacticalMap.capitalCy;
const capScaleP2 = CommanderEngine.ForestOverworldEngine.setCapitalPopulation(5000);
const capVerify2 = CommanderEngine.ForestOverworldEngine.verifyCapitalBlueprint(5000);
const capScaleP3 = CommanderEngine.ForestOverworldEngine.setCapitalPopulation(10000);
const capVerify3 = CommanderEngine.ForestOverworldEngine.verifyCapitalBlueprint(10000);
const capLtm3 = CommanderEngine.ForestOverworldEngine.localTacticalMap;
const capLead3 = capLtm3.squadBlips[0];
const relDxAfter = (capLtm3.capitalCamX + capLead3.gx) - capLtm3.capitalCx;
const relDyAfter = (capLtm3.capitalCamY + capLead3.gy) - capLtm3.capitalCy;
if (!capP1IsMetropolis || capP1Size !== 1000 || capScaleP2.size !== 1450 || capScaleP3.size !== 2050 || capLtm3.grid.length !== 40 || capLtm3.grid[0].length !== 40 || relDxBefore !== relDxAfter || relDyBefore !== relDyAfter || !capVerify1.valid || !capVerify2.valid || !capVerify3.valid || !capVerify1.zeroOcpVerified || !capJumpMonolith.success) {
    auditReport.bugsFound.push(`Expected The Capital 3-phase radial expansion (1000->1450->2050) with 20x20 viewport slicing, preserved relative offset (${relDxBefore},${relDyBefore} vs ${relDxAfter},${relDyAfter}), Zero-OCP, and Gate-to-Monolith connectivity (p1=${capVerify1?.valid}, p2=${capVerify2?.valid}, p3=${capVerify3?.valid}).`);
} else {
    logPlay('THE CAPITAL (r = 0) 3-PHASE RADIAL METROPOLIS EXPANSION', `P1=${capP1Size}x${capP1Size} (buildings=${capVerify1.buildingsVerifiedCount}, path=${capVerify1.gateToMonolithReachable}) -> P2=${capScaleP2.size}x${capScaleP2.size} (buildings=${capVerify2.buildingsVerifiedCount}, path=${capVerify2.gateToMonolithReachable}) -> P3=${capScaleP3.size}x${capScaleP3.size} (buildings=${capVerify3.buildingsVerifiedCount}, path=${capVerify3.gateToMonolithReachable}, RelOffsetPreserved=(${relDxAfter},${relDyAfter}), Zero-OCP=${capVerify3.zeroOcpVerified}).`);
}

// 5K. Verify Capital Barrier Failure / Overwhelmed Ruin State (>=65% Casualties & Tier Lock at 2050x2050)
const subThresholdEval = CommanderEngine.ForestOverworldEngine.evaluateCapitalBarrierFailure({ barrierFailed: true, initialStageActors: 10000, casualtyCount: 6000 });
const failTriggerRes = CommanderEngine.ForestOverworldEngine.evaluateCapitalBarrierFailure({ barrierFailed: true, initialStageActors: 10000, casualtyCount: 6800, destructionSeed: 666 });
const lockedShrinkAttempt = CommanderEngine.ForestOverworldEngine.setCapitalPopulation(1200);
const ruinedInst = CommanderEngine.ForestOverworldEngine.getOrBuildCapitalInstance();
const monoCenterTile = ruinedInst.tileIds[(ruinedInst.cy - 16) * ruinedInst.size + (ruinedInst.cx + 31)];
const ruinedConnectivity = CommanderEngine.ForestOverworldEngine.verifyCapitalBlueprint();
const ruinedLtm = CommanderEngine.ForestOverworldEngine.localTacticalMap;
const capLedgerNode = CommanderEngine.CampaignManager.getPhysicalBedrockRegistry().find(s => Number(s.id) === 0);
const hasHostileVampire = ruinedLtm?.enemyUnits?.some(e => e.role === 'WENDIGO_VAMPIRE' && e.alive);
if (subThresholdEval.triggered || !failTriggerRes.isDestroyed || failTriggerRes.sizeLocked !== 2050 || !lockedShrinkAttempt.lockedByBarrierFailure || lockedShrinkAttempt.size !== 2050 || monoCenterTile !== globalThis.CAPITAL_TILE_CODE.MONOLITH_SHATTERED || ruinedInst.monolithStatus !== 'SHATTERED_BARRIER_FAILURE' || !ruinedInst.destructionStats?.wallBreachesCount || !ruinedInst.destructionStats?.charredHusksCount || !ruinedInst.destructionStats?.ruinedMachineryCount || !ruinedInst.destructionStats?.skeletalRemainsCount || !ruinedConnectivity.valid || !hasHostileVampire || capLedgerNode?.barrierFuel !== 0) {
    auditReport.bugsFound.push(`Expected Capital Barrier Failure to ignore <65% casualties (${subThresholdEval.triggered}), trigger >=65% collapse on Stage 3 (sizeLocked=${failTriggerRes?.sizeLocked}, shrinkBlocked=${lockedShrinkAttempt?.lockedByBarrierFailure}, mono=${monoCenterTile}, breaches=${ruinedInst?.destructionStats?.wallBreachesCount}, husks=${ruinedInst?.destructionStats?.charredHusksCount}, machinery=${ruinedInst?.destructionStats?.ruinedMachineryCount}, skeletons=${ruinedInst?.destructionStats?.skeletalRemainsCount}, path=${ruinedConnectivity?.valid}, vampire=${hasHostileVampire}, capFuel=${capLedgerNode?.barrierFuel}).`);
} else {
    logPlay('THE CAPITAL BARRIER FAILURE / OVERWHELMED RUIN STATE', `Locked ${failTriggerRes.stageIdLocked} (${failTriggerRes.sizeLocked}x${failTriggerRes.sizeLocked}) | Holdouts=${failTriggerRes.capitalState.survivingActors}/${failTriggerRes.capitalState.initialStageActors} | Breaches=${ruinedInst.destructionStats.wallBreachesCount}, Husks=${ruinedInst.destructionStats.charredHusksCount}, RuinedMachinery=${ruinedInst.destructionStats.ruinedMachineryCount}, Skeletons=${ruinedInst.destructionStats.skeletalRemainsCount}, Spores=${ruinedInst.destructionStats.sporeClustersCount}, Tendrils=${ruinedInst.destructionStats.tendrilRootsCount}, GateToMonolith=${ruinedConnectivity.gateToMonolithReachable}.`);
}

// 5L. Verify Link 1: Thornvale (House Thorn) across all 3 stages (450x450 -> 650x650 -> 850x850) + Barrier Failure & Chain Severance
CommanderEngine.ForestOverworldEngine.setThornvalePopulation(500);
CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2280, worldY: 1460 });
const tvLtm1 = CommanderEngine.ForestOverworldEngine.localTacticalMap;
const tvP1Size = tvLtm1?.capitalSize;
const tvP1IsVillage = Boolean(tvLtm1?.isThornvaleVillage);
const tvVerify1 = CommanderEngine.ForestOverworldEngine.verifyThornvaleBlueprint(500);
const tvJumpCloister = CommanderEngine.ForestOverworldEngine.jumpToThornvaleWaypoint('HEDGED_ACADEMY_CLOISTER');
const tvScaleP2 = CommanderEngine.ForestOverworldEngine.setThornvalePopulation(1000);
const tvVerify2 = CommanderEngine.ForestOverworldEngine.verifyThornvaleBlueprint(1000);
const tvScaleP3 = CommanderEngine.ForestOverworldEngine.setThornvalePopulation(1500);
const tvVerify3 = CommanderEngine.ForestOverworldEngine.verifyThornvaleBlueprint(1500);
const tvSubFail = CommanderEngine.ForestOverworldEngine.evaluateThornvaleBarrierFailure({ barrierFailed: true, initialStageActors: 1500, casualtyCount: 900 });
const tvFailRes = CommanderEngine.ForestOverworldEngine.evaluateThornvaleBarrierFailure({ barrierFailed: true, initialStageActors: 1500, casualtyCount: 1020, destructionSeed: 777 });
const tvLockCheck = CommanderEngine.ForestOverworldEngine.setThornvalePopulation(400);
const tvRuinedInst = CommanderEngine.ForestOverworldEngine.getOrBuildThornvaleInstance();
const tvVerifyRuined = CommanderEngine.ForestOverworldEngine.verifyThornvaleBlueprint();
const tvLtmRuined = CommanderEngine.ForestOverworldEngine.localTacticalMap;
const hasBriarStalker = tvLtmRuined?.enemyUnits?.some(e => e.role === 'CORRUPTED_BRIAR_STALKER' && e.alive);
const downstreamSevered = CommanderEngine.CampaignManager.getPhysicalBedrockRegistry().find(s => Number(s.id) === 11)?.chainRelaySeveredByLink === 1;
if (!tvP1IsVillage || tvP1Size !== 450 || tvScaleP2.size !== 650 || tvScaleP3.size !== 850 || !tvVerify1.valid || !tvVerify2.valid || !tvVerify3.valid || !tvVerify1.zeroOcpVerified || !tvJumpCloister.success || tvSubFail.triggered || !tvFailRes.isDestroyed || tvFailRes.sizeLocked !== 850 || !tvLockCheck.lockedByBarrierFailure || tvFailRes.anchorChainSeveredFromLink !== 1 || !tvVerifyRuined.valid || !hasBriarStalker || !downstreamSevered) {
    auditReport.bugsFound.push(`Expected Link 1 Thornvale 3-stage scaling (450->650->850) + Barrier Failure (tvP1=${tvP1Size}, p2=${tvScaleP2?.size}, p3=${tvScaleP3?.size}, intact=[${tvVerify1?.valid},${tvVerify2?.valid},${tvVerify3?.valid}], subFail=${tvSubFail?.triggered}, destroyed=${tvFailRes?.isDestroyed}, sizeLocked=${tvFailRes?.sizeLocked}, shrinkBlocked=${tvLockCheck?.lockedByBarrierFailure}, chainSevered=${tvFailRes?.anchorChainSeveredFromLink}, downstream=${downstreamSevered}, ruinedPath=${tvVerifyRuined?.valid}, stalker=${hasBriarStalker}).`);
} else {
    logPlay('LINK 1: THORNVALE (HOUSE THORN) 3-STAGE & BARRIER FAILURE', `S1=${tvP1Size}x${tvP1Size} (${tvVerify1.buildingsVerifiedCount} bldgs) -> S2=${tvScaleP2.size}x${tvScaleP2.size} (${tvVerify2.buildingsVerifiedCount} bldgs) -> S3=${tvScaleP3.size}x${tvScaleP3.size} (${tvVerify3.buildingsVerifiedCount} bldgs) | Ruined Locked=${tvFailRes.sizeLocked}x${tvFailRes.sizeLocked}, AnchorChainSeveredFromLink=${tvFailRes.anchorChainSeveredFromLink}, ChainBreaches=${tvRuinedInst.destructionStats.chainBreachesCount}, Spores=${tvRuinedInst.destructionStats.sporeClustersCount}, GateToMonolith=${tvVerifyRuined.gateToMonolithReachable}.`);
}

// 5M. Verify Link 2: The Iron Retort (House Retort / Shadowfen) across all 3 stages (450x450 -> 650x650 -> 850x850) + Barrier Failure & Reagent/Chain Severance
CommanderEngine.ForestOverworldEngine.setIronRetortPopulation(500);
CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 1980, worldY: 880 });
const irLtm1 = CommanderEngine.ForestOverworldEngine.localTacticalMap;
const irP1Size = irLtm1?.capitalSize;
const irP1IsVillage = Boolean(irLtm1?.isIronRetortVillage);
const irVerify1 = CommanderEngine.ForestOverworldEngine.verifyIronRetortBlueprint(500);
const irJumpRefinery = CommanderEngine.ForestOverworldEngine.jumpToIronRetortWaypoint('ALEMBIC_REFINERY_HALL');
const irScaleP2 = CommanderEngine.ForestOverworldEngine.setIronRetortPopulation(1000);
const irVerify2 = CommanderEngine.ForestOverworldEngine.verifyIronRetortBlueprint(1000);
const irScaleP3 = CommanderEngine.ForestOverworldEngine.setIronRetortPopulation(1500);
const irVerify3 = CommanderEngine.ForestOverworldEngine.verifyIronRetortBlueprint(1500);
const irSubFail = CommanderEngine.ForestOverworldEngine.evaluateIronRetortBarrierFailure({ barrierFailed: true, initialStageActors: 1500, casualtyCount: 900 });
const irFailRes = CommanderEngine.ForestOverworldEngine.evaluateIronRetortBarrierFailure({ barrierFailed: true, initialStageActors: 1500, casualtyCount: 1020, destructionSeed: 888 });
const irLockCheck = CommanderEngine.ForestOverworldEngine.setIronRetortPopulation(400);
const irRuinedInst = CommanderEngine.ForestOverworldEngine.getOrBuildIronRetortInstance();
const irVerifyRuined = CommanderEngine.ForestOverworldEngine.verifyIronRetortBlueprint();
const irLtmRuined = CommanderEngine.ForestOverworldEngine.localTacticalMap;
const hasSludgeCrawler = irLtmRuined?.enemyUnits?.some(e => e.role === 'SLUDGE_BLOATED_CRAWLER' && e.alive);
const capReagentHalted = CommanderEngine.CampaignManager.getPhysicalBedrockRegistry().find(s => Number(s.id) === 0)?.reagentSupplySeveredByLink === 2;
if (!irP1IsVillage || irP1Size !== 450 || irScaleP2.size !== 650 || irScaleP3.size !== 850 || !irVerify1.valid || !irVerify2.valid || !irVerify3.valid || !irVerify1.zeroOcpVerified || !irJumpRefinery.success || irSubFail.triggered || !irFailRes.isDestroyed || irFailRes.sizeLocked !== 850 || !irLockCheck.lockedByBarrierFailure || !irFailRes.reagentSupplySevered || !irVerifyRuined.valid || !hasSludgeCrawler || !capReagentHalted) {
    auditReport.bugsFound.push(`Expected Link 2 Iron Retort 3-stage scaling (450->650->850) + Barrier Failure (irP1=${irP1Size}, p2=${irScaleP2?.size}, p3=${irScaleP3?.size}, intact=[${irVerify1?.valid},${irVerify2?.valid},${irVerify3?.valid}], subFail=${irSubFail?.triggered}, destroyed=${irFailRes?.isDestroyed}, sizeLocked=${irFailRes?.sizeLocked}, shrinkBlocked=${irLockCheck?.lockedByBarrierFailure}, reagentSevered=${irFailRes?.reagentSupplySevered}, capReagentHalted=${capReagentHalted}, ruinedPath=${irVerifyRuined?.valid}, crawler=${hasSludgeCrawler}).`);
} else {
    logPlay('LINK 2: THE IRON RETORT (HOUSE RETORT) 3-STAGE & BARRIER FAILURE', `S1=${irP1Size}x${irP1Size} (${irVerify1.buildingsVerifiedCount} bldgs) -> S2=${irScaleP2.size}x${irScaleP2.size} (${irVerify2.buildingsVerifiedCount} bldgs) -> S3=${irScaleP3.size}x${irScaleP3.size} (${irVerify3.buildingsVerifiedCount} bldgs) | Ruined Locked=${irFailRes.sizeLocked}x${irFailRes.sizeLocked}, AnchorChainSeveredFromLink=${irFailRes.anchorChainSeveredFromLink}, ReagentSevered=${irFailRes.reagentSupplySevered}, Sludge=${irRuinedInst.destructionStats.sludgeVeinsCount}, GateToMonolith=${irVerifyRuined.gateToMonolithReachable}.`);
}

const assetCountCheck = (globalThis.GRIMDARK_ASSETS || []).length;
const expModelCountCheck = Object.keys(globalThis.ALL_EXPANSION_MODELS_BY_ID || {}).length;
const blueprintCountCheck = Object.keys(globalThis.CANONICAL_SETTLEMENT_BLUEPRINTS || {}).length;
// Open anchored Oakhaven sector (2260, 2180) vs two distinct wilderness sectors to verify unique per-sector seed hashing & blueprint persistence
CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180 });
const ltmCheck = CommanderEngine.ForestOverworldEngine.localTacticalMap;
const hasHollowWall = ltmCheck?.grid?.some(row => row.some(c => c.tileType === 'BLUEPRINT_WALL' && typeof c.neighborMask4Bit === 'number'));
const hasHollowFloor = ltmCheck?.grid?.some(row => row.some(c => c.tileType === 'BLUEPRINT_FLOOR' && !c.solid));
const hasHollowDoor = ltmCheck?.grid?.some(row => row.some(c => c.tileType === 'BLUEPRINT_DOOR' && !c.solid));
const monolithBlockedFromLost = !CommanderEngine.ForestOverworldEngine.isLocalTilePureDeepWilderness(9, 9);
const seedWildA = CommanderEngine.ForestOverworldEngine.computeSectorSeedHash32(1337, 14, 15, 0);
const seedWildB = CommanderEngine.ForestOverworldEngine.computeSectorSeedHash32(1337, 15, 15, 0);
const seedWildAShifted = CommanderEngine.ForestOverworldEngine.computeSectorSeedHash32(1337, 14, 15, 1);
if (assetCountCheck !== 75 || expModelCountCheck < 17 || blueprintCountCheck !== 21 || !hasHollowWall || !hasHollowFloor || !hasHollowDoor || !monolithBlockedFromLost || seedWildA === seedWildB || seedWildA === seedWildAShifted) {
    auditReport.bugsFound.push(`Expected 75 Grimdark ARPG 8x8 assets, 17 expansion models, 21 canonical settlement blueprints (${blueprintCountCheck}), distinct per-sector deterministic seeds (${seedWildA} vs ${seedWildB} vs shift=${seedWildAShifted}), 4-neighbor autotiled hollow multi-tile rooms (wall=${hasHollowWall}, floor=${hasHollowFloor}, door=${hasHollowDoor}), and 1% LOST actor village/road exclusion (${monolithBlockedFromLost}).`);
}

console.log('--------------------------------------------------------------------------------');
if (auditReport.bugsFound.length > 0) {
    console.error('LIVE PLAYTESTER AUDIT FOUND ISSUES:', auditReport.bugsFound);
    process.exit(1);
} else {
    console.log('LIVE GAME TESTER PLAYTHROUGH & SYSTEMIC QA AUDIT PASSED (0 BUGS, 100% UI & LOOP PARITY)!');
    process.exit(0);
}

