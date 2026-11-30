// ============================================================================
// Dark Forest Engine - Fleshed-Out Combat Skills & Core Attributes Proficiency System
// File: src/systems/combat_skills.js
// ============================================================================

import VillageMasteryEngine, { MAX_POINT_CEILING, TRUE_MASTER_MAX_POINTS } from './mastery_engine.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const CORE_ATTRIBUTE_CATALOG = {
    MELEE_ATT: { id: 'MELEE_ATT', name: 'Melee Attack Precision', maxCeiling: MAX_POINT_CEILING, trueMasterCap: TRUE_MASTER_MAX_POINTS, trueMasterVillageId: 'duskendale' },
    MELEE_DEF: { id: 'MELEE_DEF', name: 'Melee Parry & Guard Defense', maxCeiling: MAX_POINT_CEILING, trueMasterCap: TRUE_MASTER_MAX_POINTS, trueMasterVillageId: 'worlds_end_gate' },
    RANGED: { id: 'RANGED', name: 'Ranged Marksmanship & Ballistics', maxCeiling: MAX_POINT_CEILING, trueMasterCap: TRUE_MASTER_MAX_POINTS, trueMasterVillageId: 'drowned_keep' },
    TOUGHNESS: { id: 'TOUGHNESS', name: 'Physical Toughness & Bleed Resistance', maxCeiling: MAX_POINT_CEILING, trueMasterCap: TRUE_MASTER_MAX_POINTS, trueMasterVillageId: 'worlds_end_gate' },
    DODGE: { id: 'DODGE', name: 'Evasive Reflex & Footwork', maxCeiling: MAX_POINT_CEILING, trueMasterCap: TRUE_MASTER_MAX_POINTS, trueMasterVillageId: 'the_rookery' },
    STEALTH: { id: 'STEALTH', name: 'Shadow Concealment & Noise Discipline', maxCeiling: MAX_POINT_CEILING, trueMasterCap: TRUE_MASTER_MAX_POINTS, trueMasterVillageId: 'the_rookery' },
    SURVIVAL: { id: 'SURVIVAL', name: 'Wilderness & Frost-Starvation Survival', maxCeiling: MAX_POINT_CEILING, trueMasterCap: TRUE_MASTER_MAX_POINTS, trueMasterVillageId: 'cullfield' },
    LORE: { id: 'LORE', name: 'Runic Syntax & Epistemic Lore', maxCeiling: MAX_POINT_CEILING, trueMasterCap: TRUE_MASTER_MAX_POINTS, trueMasterVillageId: 'obsidian_citadel' },
    POISE: { id: 'POISE', name: 'Will-to-Live Poise & Panic Resistance', maxCeiling: MAX_POINT_CEILING, trueMasterCap: TRUE_MASTER_MAX_POINTS, trueMasterVillageId: 'obsidian_citadel' },
    FOCUS: { id: 'FOCUS', name: "Seeker's Sensory Focus & Eagle-Eye Clarity", maxCeiling: MAX_POINT_CEILING, trueMasterCap: TRUE_MASTER_MAX_POINTS, trueMasterVillageId: 'gloomhaven' }
};

export const COMBAT_SKILL_PROFICIENCY_CATALOG = {
    heavy_cleaver_mastery: {
        id: 'heavy_cleaver_mastery',
        name: 'Heavy Cleaver & Great-Blade Mastery',
        category: 'MELEE_OFFENSE',
        governedAttribute: 'MELEE_ATT',
        trueMasterVillageId: 'grimsby',
        ranks: ['Novice Chopper', 'Iron Cleaver', 'Bone-Splitter', 'Master Executioner', 'Progenitor Great-Blade'],
        combatEffect: '+25% armor-rending cleave damage against armored convoys and Feral Wendigos'
    },
    polearm_halberd_phalanx: {
        id: 'polearm_halberd_phalanx',
        name: 'Polearm, Hook-Spear & Palisade Phalanx',
        category: 'MELEE_CONTROL',
        governedAttribute: 'MELEE_DEF',
        trueMasterVillageId: 'worlds_end_gate',
        ranks: ['Pike Levy', 'Gatehouse Halberdier', 'Pass-Holder', '300-Vanguard Captain', 'World-Wall Phalanx Master'],
        combatEffect: '+30% reach interception and charge-stopping power on Palisade Walls and choke points'
    },
    dueling_blade_riposte: {
        id: 'dueling_blade_riposte',
        name: 'Dueling Blade, Dirk & Shadow-Riposte',
        category: 'MELEE_PRECISION',
        governedAttribute: 'MELEE_ATT',
        trueMasterVillageId: 'duskendale',
        ranks: ['Fencer', 'Silk-Duelist', 'Artery-Seeker', 'Velvet Blade-Master', 'Grand Sovereign Duelist'],
        combatEffect: '+28% critical counter-strike chance against stalking Contract Hunters and noble champions'
    },
    bludgeon_anchor_breaker: {
        id: 'bludgeon_anchor_breaker',
        name: 'Mace, War-Hammer & Chain-Breaker',
        category: 'MELEE_SIEGE',
        governedAttribute: 'TOUGHNESS',
        trueMasterVillageId: 'iron_slag_engine',
        ranks: ['Pit-Brawler', 'Slag-Smasher', 'Carapace-Cracker', 'Master Hammer-Lord', 'Monolith Shatterer'],
        combatEffect: '+35% poise-stagger and chitin-shattering trauma against Slag-Weevils and heavy plate'
    },
    bolt_caster_arbalest: {
        id: 'bolt_caster_arbalest',
        name: 'Compliance Bolt-Caster & Heavy Arbalest',
        category: 'RANGED_PRECISION',
        governedAttribute: 'RANGED',
        trueMasterVillageId: 'obsidian_citadel',
        ranks: ['Crossbowman', 'Watchtower Marksman', 'OCP Compliance Shooter', 'Master Arbalestier', 'Dead-Eye Director'],
        combatEffect: '+30% elevated watchtower range and armor-piercing crossfire multiplier'
    },
    harpoon_ballista_ordnance: {
        id: 'harpoon_ballista_ordnance',
        name: 'Alchemical Harpoon & Siege Ballista',
        category: 'RANGED_HEAVY',
        governedAttribute: 'RANGED',
        trueMasterVillageId: 'drowned_keep',
        ranks: ['Deck-Harpooner', 'Tether-Gunner', 'Leviathan Pin-Master', 'Iron Flotilla Artillerist', 'Abyssal Siege Master'],
        combatEffect: 'Pins high-mobility beasts and Herald Wendigos, halving target movement velocity'
    },
    shield_wall_bastion: {
        id: 'shield_wall_bastion',
        name: 'Iron-Leather Shield Wall & Poise Bracing',
        category: 'DEFENSE_TANK',
        governedAttribute: 'MELEE_DEF',
        trueMasterVillageId: 'hollow_creek',
        ranks: ['Buckler Guard', 'Iron-Leather Sworn', 'Stilt-Ward Bulwark', 'Master Shield-Bearer', 'Unbreakable Bastion'],
        combatEffect: '-30% incoming projectile and lunge damage; prevents poise collapse during ambushes'
    },
    evasive_footwork_skirmish: {
        id: 'evasive_footwork_skirmish',
        name: 'Kinetic-Silk Evasion & Mist Footwork',
        category: 'DEFENSE_MOBILITY',
        governedAttribute: 'DODGE',
        trueMasterVillageId: 'oakhaven',
        ranks: ['Brush-Runner', 'Mist-Dancer', 'Root-Vault Skirmisher', 'Master Pathfinder', 'Untouchable Wind'],
        combatEffect: '+25% dodge chance and zero terrain speed penalty in Dense Ironbark Forest and River Fords'
    },
    shadow_blink_ambush: {
        id: 'shadow_blink_ambush',
        name: 'Shadow-Blink Infiltration & Counter-Ambush',
        category: 'TACTICAL_STEALTH',
        governedAttribute: 'STEALTH',
        trueMasterVillageId: 'the_rookery',
        ranks: ['Night-Stalker', 'Whisper Operative', 'Spatial-Fold Striker', 'Master Shadow-Blinker', 'Apex Phantom'],
        combatEffect: 'Detects stalking Contract Hunters before they strike and grants +35% first-strike ambush damage'
    },
    alchemical_venom_warfare: {
        id: 'alchemical_venom_warfare',
        name: 'Siphon-Vine Cold Resin & Smoke Warfare',
        category: 'TACTICAL_ALCHEMY',
        governedAttribute: 'LORE',
        trueMasterVillageId: 'widows_web',
        ranks: ['Resin-Coater', 'Smoke-Warden', 'Venom-Brewer', 'Master Toxicologist', 'Duchess of Cold Death'],
        combatEffect: 'Coats weapons in Siphon-Vine cold resin, inflicting thermal frost-rot and pacifying enemy packs'
    },
    runic_ward_channeling: {
        id: 'runic_ward_channeling',
        name: 'Ghost-Pine Conduit & Runic Barrier Channeling',
        category: 'ARCANE_DEFENSE',
        governedAttribute: 'LORE',
        trueMasterVillageId: 'scorched_bastion',
        ranks: ['Brazier-Tender', 'Conduit Bearer', 'Refraction Warder', 'Master Runic Channeler', 'Photonic Anchor'],
        combatEffect: 'Projects localized stabilization fields that dampen White Void rot and Fractal Cascade shear'
    },
    churn_survival_endurance: {
        id: 'churn_survival_endurance',
        name: 'White Void & Fractal Cascade Endurance',
        category: 'SURVIVAL_POISE',
        governedAttribute: 'SURVIVAL',
        trueMasterVillageId: 'ashen_hold',
        ranks: ['Drifter', 'Frost-Survivor', 'Fracture-Walker', 'Master of the Churn', 'Walking Barrier'],
        combatEffect: 'Prevents dual Starvation + Freezing spatial collapse and preserves poise during Fractal Cascades'
    }
};

export class CombatSkillsProficiencySystem {
    constructor(options = {}) {
        this.masteryEngine = options.masteryEngine || rootScope.VillageMasteryEngine || VillageMasteryEngine;
        this.attributes = new Map();
        this.combatSkills = new Map();
        this._initAttributesAndCombatSkills();
    }

    _initAttributesAndCombatSkills() {
        for (const [attrId, spec] of Object.entries(CORE_ATTRIBUTE_CATALOG)) {
            this.attributes.set(attrId, {
                ...spec,
                points: 10,
                maxCeiling: MAX_POINT_CEILING,
                trueMasterCap: TRUE_MASTER_MAX_POINTS
            });
        }
        for (const [skillId, spec] of Object.entries(COMBAT_SKILL_PROFICIENCY_CATALOG)) {
            this.combatSkills.set(skillId, {
                ...spec,
                points: 0,
                maxCeiling: MAX_POINT_CEILING,
                trueMasterCap: TRUE_MASTER_MAX_POINTS
            });
        }
    }

    trainAttributeAtVillage(villageId, attributeId, pointsRequested = 10) {
        const attr = this.attributes.get(attributeId);
        if (!attr) return { ok: false, reason: `Unknown attribute "${attributeId}".` };

        const res = this.masteryEngine.trainWithVillageMaster(villageId, attributeId, attr.points, pointsRequested);
        if (res.ok) {
            attr.points = res.newPoints;
        }
        return { ...res, attributeRecord: attr };
    }

    trainCombatSkillAtVillage(villageId, combatSkillId, pointsRequested = 10) {
        const skill = this.combatSkills.get(combatSkillId);
        if (!skill) return { ok: false, reason: `Unknown combat skill "${combatSkillId}".` };

        const res = this.masteryEngine.trainWithVillageMaster(villageId, combatSkillId, skill.points, pointsRequested);
        if (res.ok) {
            skill.points = res.newPoints;
        }
        return { ...res, combatSkillRecord: skill };
    }

    applyLiveCombatCrucibleGain(targetId, pointsGain = 10) {
        const record = this.combatSkills.get(targetId) || this.attributes.get(targetId);
        if (!record) return { ok: false, reason: `Unknown combat skill or attribute "${targetId}".` };

        const res = this.masteryEngine.applyFieldExperienceBeyondMasterCap(targetId, record.points, pointsGain);
        record.points = res.newPoints;
        return { ...res, record };
    }

    getAllCombatSkills() {
        return Array.from(this.combatSkills.values());
    }

    getAllAttributes() {
        return Array.from(this.attributes.values());
    }

    /**
     * Kenshi-style experiential evolution for any core attribute (including FOCUS) or combat skill.
     */
    evolveByAction(targetId, { baseActionXP = 3.0, pressureMultiplier = 1.0, opponentPowerRatio = 1.0, currentDay = null } = {}) {
        const record = this.combatSkills.get(targetId) || this.attributes.get(targetId);
        if (!record) return { ok: false, reason: `Unknown combat skill or attribute "${targetId}".` };
        if (this.combatSkills.has(targetId)) record.recordType = 'COMBAT_SKILL';
        return rootScope.EvolutionEngine.applyKenshiActionGrowth(record, {
            baseActionXP,
            pressureMultiplier,
            opponentPowerRatio,
            currentDay
        });
    }

    /**
     * Processes idle-day atrophy for a specific combat skill or attribute (only affects points > 185, never drops below 185).
     */
    applyIdleAtrophy(targetId, idleDays = 1) {
        const record = this.combatSkills.get(targetId) || this.attributes.get(targetId);
        if (!record) return { ok: false, reason: `Unknown combat skill or attribute "${targetId}".` };
        if (this.combatSkills.has(targetId)) record.recordType = 'COMBAT_SKILL';
        return rootScope.EvolutionEngine.applyAtrophyForIdleDays(record, idleDays);
    }
}

rootScope.CombatSkillsProficiencySystem = rootScope.CombatSkillsProficiencySystem || new CombatSkillsProficiencySystem();
export default rootScope.CombatSkillsProficiencySystem;
