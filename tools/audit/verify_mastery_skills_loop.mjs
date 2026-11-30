// ============================================================================
// Dark Forest Engine - Village Mastery Levels, 75% of 200 Ceiling & Job/Combat Proficiency Verification
// File: tools/audit/verify_mastery_skills_loop.mjs
// ============================================================================

import assert from 'node:assert/strict';
import {
    VillageMasteryEngine,
    MAX_POINT_CEILING,
    TRUE_MASTER_MAX_POINTS
} from '../../src/systems/mastery_engine.js';
import {
    CareerSkillsProficiencySystem,
    JOB_SKILL_CATALOG
} from '../../src/systems/career_skills.js';
import {
    CombatSkillsProficiencySystem,
    CORE_ATTRIBUTE_CATALOG,
    COMBAT_SKILL_PROFICIENCY_CATALOG
} from '../../src/systems/combat_skills.js';

console.log('=== [VERIFY] VILLAGE MASTERY LEVELS, 75% OF 200 CEILING (150/200) & JOB/COMBAT SKILLS ===');

const masteryEngine = new VillageMasteryEngine();
const careerSkills = new CareerSkillsProficiencySystem({ masteryEngine });
const combatSkills = new CombatSkillsProficiencySystem({ masteryEngine });

// 1. Verify 200-Point Max Ceiling & 75% True Master Ceiling (150 points)
assert.equal(MAX_POINT_CEILING, 200, 'Global maximum ceiling must be 200 points');
assert.equal(TRUE_MASTER_MAX_POINTS, 150, 'True Master training limit must be 75% of 200 (150 points)');

// 2. Verify Full Job Skills & Combat Skills Proficiency Lists
assert.equal(Object.keys(JOB_SKILL_CATALOG).length, 34, 'All 34 canonical Job/Career skills across Tiers 1-6 must be defined');
assert.equal(Object.keys(CORE_ATTRIBUTE_CATALOG).length, 10, 'All 10 Core Attributes (including FOCUS) must be defined on the 200-point scale');
assert.equal(Object.keys(COMBAT_SKILL_PROFICIENCY_CATALOG).length, 12, 'All 12 canonical Combat Skill Proficiencies must be defined');
console.log('[1] Full Job Skills (34), Combat Proficiencies (12) & Core Attributes (10, including FOCUS) Lists Verified.');

// 3. Verify Asymmetric Village Mastery Levels (Must Travel to Find True Master)
// Try training Blacksmithing at Oakhaven (Not the True Master of Blacksmithing -> Grimsby is)
const nonMasterCheck = masteryEngine.getVillageMasteryForDiscipline('oakhaven', 'blacksmith');
assert.equal(nonMasterCheck.isTrueMaster, false, 'Oakhaven must not be the True Master of Blacksmithing');
assert.ok(nonMasterCheck.maxTrainablePoints < 150, 'Non-True-Master village must cap below 150');

const trainLocal1 = careerSkills.trainJobSkillAtVillage('oakhaven', 'blacksmith', 200);
assert.equal(trainLocal1.ok, true);
assert.equal(trainLocal1.newPoints, nonMasterCheck.maxTrainablePoints, 'Training at Oakhaven must stop at local village mastery cap');

const trainLocalBlocked = careerSkills.trainJobSkillAtVillage('oakhaven', 'blacksmith', 10);
assert.equal(trainLocalBlocked.ok, false);
assert.equal(trainLocalBlocked.cappedByLocalVillageMastery, true);
assert.equal(trainLocalBlocked.trueMasterVillage.villageId, 'grimsby', 'Must direct player to travel to Grimsby (House Grim) to find the Blacksmith True Master');
console.log(`[2] Village Mastery Travel Requirement Verified: Oakhaven capped at ${nonMasterCheck.maxTrainablePoints}/200; directed to True Master at ${trainLocalBlocked.trueMasterVillage.villageName}.`);

// 4. Travel to Grimsby (True Master of Blacksmithing & Heavy Cleaver Mastery) -> Train up to 75% of 200 (150 points)
const trainTrueMaster = careerSkills.trainJobSkillAtVillage('grimsby', 'blacksmith', 100);
assert.equal(trainTrueMaster.ok, true);
assert.equal(trainTrueMaster.isTrueMasterVillage, true);
assert.equal(trainTrueMaster.newPoints, 150, 'True Master at Grimsby must train player up to 150/200 (75%)');

// Verify even the True Master cannot train past 150/200 (75%)
const overMasterAttempt = careerSkills.trainJobSkillAtVillage('grimsby', 'blacksmith', 10);
assert.equal(overMasterAttempt.ok, false);
assert.equal(overMasterAttempt.cappedByTrueMasterLimit, true);
assert.equal(overMasterAttempt.newPoints, 150);

// Verify the same 75% (150/200) True Master Cap applies to Core Attributes and Combat Skills
const attrMasterRes = combatSkills.trainAttributeAtVillage('duskendale', 'MELEE_ATT', 200);
assert.equal(attrMasterRes.ok, true);
assert.equal(attrMasterRes.newPoints, 150, 'Attribute training with True Master at Duskendale must cap at 150/200 (75%)');
const attrBlocked = combatSkills.trainAttributeAtVillage('duskendale', 'MELEE_ATT', 10);
assert.equal(attrBlocked.ok, false);
assert.equal(attrBlocked.cappedByTrueMasterLimit, true);

const combatMasterRes = combatSkills.trainCombatSkillAtVillage('grimsby', 'heavy_cleaver_mastery', 200);
assert.equal(combatMasterRes.ok, true);
assert.equal(combatMasterRes.newPoints, 150, 'Combat skill training with True Master at Grimsby must cap at 150/200 (75%)');
const combatBlocked = combatSkills.trainCombatSkillAtVillage('grimsby', 'heavy_cleaver_mastery', 10);
assert.equal(combatBlocked.ok, false);
assert.equal(combatBlocked.cappedByTrueMasterLimit, true);
console.log('[3] Hard 75% True Master Training Cap (150 / 200 Points) Verified across Job Skills, Combat Skills & Core Attributes.');

// 5. Verify Final 25% (151 -> 200) Unlock via Live Field Crucibles & 5x Career Quest Multipliers
const questBreakthrough = careerSkills.gainJobSkillFromCareerQuest('blacksmith', 10); // 10 * 5x = +50 -> 200/200!
assert.equal(questBreakthrough.ok, true);
assert.equal(questBreakthrough.multiplierApplied, 5.0);
assert.equal(questBreakthrough.newPoints, 200);

const crucibleBreakthrough = combatSkills.applyLiveCombatCrucibleGain('heavy_cleaver_mastery', 50);
assert.equal(crucibleBreakthrough.ok, true);
assert.equal(crucibleBreakthrough.newPoints, 200);
assert.equal(crucibleBreakthrough.reached200Ceiling, true);
console.log('[4] Final 25% Field Crucible & 5x Career Contract Breakthrough (150 -> 200 Ceiling) Verified.');
console.log('=== ALL VILLAGE MASTERY, 75% CEILING & JOB/COMBAT PROFICIENCY CHECKS PASSED (100%) ===');
