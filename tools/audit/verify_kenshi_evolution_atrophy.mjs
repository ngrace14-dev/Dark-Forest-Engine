import assert from 'node:assert/strict';
import {
    EvolutionEngine,
    LEGENDARY_ATROPHY_FLOOR,
    ATROPHY_RATES_BY_PRACTICALITY
} from '../../src/systems/evolution_engine.js';
import { VillageMasteryEngine } from '../../src/systems/mastery_engine.js';
import { CombatSkillsProficiencySystem } from '../../src/systems/combat_skills.js';
import { CareerSkillsProficiencySystem } from '../../src/systems/career_skills.js';
import { FocusModeSystem } from '../../src/systems/focus_mode.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;
rootScope.EngineParams = { worldDay: 12, worldEpoch: 1 };

console.log('=== [VERIFY] KENSHI-STYLE EVOLUTION, FOCUS CORE STAT, 185 ATROPHY FLOOR & PERFECT CULTIVATION ===');

const masteryEngine = new VillageMasteryEngine();
const evolutionEngine = new EvolutionEngine();
const combatSkills = new CombatSkillsProficiencySystem({ masteryEngine });
const careerSkills = new CareerSkillsProficiencySystem({ masteryEngine });
const focusMode = new FocusModeSystem({ scanRadiusTiles: 1 });

rootScope.VillageMasteryEngine = masteryEngine;
rootScope.EvolutionEngine = evolutionEngine;
rootScope.CombatSkillsProficiencySystem = combatSkills;
rootScope.CareerSkillsProficiencySystem = careerSkills;
rootScope.FocusModeSystem = focusMode;

// 1. Verify FOCUS is a Core Attribute (0-200 Ceiling, 150 True Master Cap at Gloomhaven) & Evolves by Using Focus Mode
const focusAttr = combatSkills.attributes.get('FOCUS');
assert.ok(focusAttr, 'FOCUS must exist as a core attribute');
assert.equal(focusAttr.maxCeiling, 200);
assert.equal(focusAttr.trueMasterCap, 150);
assert.equal(focusAttr.trueMasterVillageId, 'gloomhaven');

const initialFocus = focusAttr.points;
const focusUseRes = focusMode.activateFocusMode(10, 10, { baseActionXP: 4.0, pressureMultiplier: 2.0 });
assert.equal(focusUseRes.ok, true);
assert.ok(focusAttr.points > initialFocus, 'Using Focus Mode must evolve the core FOCUS stat in Kenshi style');
console.log(`[1] FOCUS Core Attribute (True Master: Gloomhaven, 150/200 Cap) & Kenshi Action Evolution (${initialFocus} -> ${focusAttr.points}) Verified.`);

// 2. Verify Kenshi-Style Experiential Evolution Across Core Stats, Combat Skills & Job Skills
const toughnessBefore = combatSkills.attributes.get('TOUGHNESS').points;
combatSkills.evolveByAction('TOUGHNESS', { baseActionXP: 5.0, pressureMultiplier: 2.5, opponentPowerRatio: 1.5 });
assert.ok(combatSkills.attributes.get('TOUGHNESS').points > toughnessBefore);

combatSkills.evolveByAction('heavy_cleaver_mastery', { baseActionXP: 6.0, pressureMultiplier: 2.0 });
assert.ok(combatSkills.combatSkills.get('heavy_cleaver_mastery').points > 0);
console.log('[2] Kenshi-Style Experiential Evolution Under Pressure Verified.');

// 3. Verify Strict 185 Legendary Atrophy Threshold & Floor:
// - Never drops at or below 185
// - Only starts dropping above 185 (> 185) and never drops below 185
const cleaver = combatSkills.combatSkills.get('heavy_cleaver_mastery');
const chef = careerSkills.proficiencies.get('chef');

cleaver.points = 180; // Below 185
const belowFloorCheck = combatSkills.applyIdleAtrophy('heavy_cleaver_mastery', 10);
assert.equal(belowFloorCheck.atrophied, false);
assert.equal(cleaver.points, 180, 'Skills below 185 must NEVER lose points to atrophy');

cleaver.points = 185; // Exactly at 185
const atFloorCheck = combatSkills.applyIdleAtrophy('heavy_cleaver_mastery', 10);
assert.equal(atFloorCheck.atrophied, false);
assert.equal(cleaver.points, 185, 'Skills at 185 must NEVER drop below 185');

// 4. Verify Combat Skills Degrade Faster Than Practical Skills Like Cooking (Chef) in the 186-200 Zone
cleaver.points = 198;
chef.points = 198;

const combatDecay4Days = combatSkills.applyIdleAtrophy('heavy_cleaver_mastery', 4); // 4 * 1.50 = 6.0 lost -> 192
const cookingDecay4Days = careerSkills.applyIdleAtrophy('chef', 4); // 4 * 0.20 = 0.8 lost -> 197.2

assert.ok(
    combatDecay4Days.pointsLost > cookingDecay4Days.pointsLost,
    `Combat skill decay (${combatDecay4Days.pointsLost}) must be faster than cooking skill decay (${cookingDecay4Days.pointsLost})`
);
assert.equal(cleaver.points, 192);
assert.equal(chef.points, 197.2);

// Verify massive idle period (100 days) clamps strictly at 185 and NEVER drops below 185
combatSkills.applyIdleAtrophy('heavy_cleaver_mastery', 100);
careerSkills.applyIdleAtrophy('chef', 100);
assert.equal(cleaver.points, LEGENDARY_ATROPHY_FLOOR, 'Must clamp strictly at 185 floor');
assert.equal(chef.points, LEGENDARY_ATROPHY_FLOOR, 'Must clamp strictly at 185 floor');
console.log(`[3] 185 Atrophy Floor & Practicality Decay Rates (Combat: -${combatDecay4Days.decayPerIdleDay}/day vs. Cooking/Chef: -${cookingDecay4Days.decayPerIdleDay}/day) Verified.`);

// 5. Verify Perfect Cultivation Breakthrough Challenge
// While cleaver is atrophied to 185, a 195-threshold Perfect Cultivation Breakthrough fails
const failedBreakthrough = evolutionEngine.evaluatePerfectCultivationBreakthrough([cleaver, chef], 195);
assert.equal(failedBreakthrough.ready, false);

// Actively push both back into the 196+ peak window via Kenshi field action
combatSkills.evolveByAction('heavy_cleaver_mastery', { baseActionXP: 6.0, pressureMultiplier: 2.0 });
careerSkills.evolveByAction('chef', { baseActionXP: 6.0, pressureMultiplier: 2.0 });
const readyBreakthrough = evolutionEngine.evaluatePerfectCultivationBreakthrough([cleaver, chef], 195);
assert.equal(readyBreakthrough.ready, true);
console.log('[4] Perfect Cultivation Breakthrough Synchronization Challenge Verified.');
console.log('=== ALL KENSHI EVOLUTION, FOCUS STAT, 185 ATROPHY FLOOR & CULTIVATION CHECKS PASSED (100%) ===');
