// ============================================================================
// Dark Forest Engine - Fleshed-Out Job & Career Skills Proficiency System
// File: src/systems/career_skills.js
// ============================================================================

import CareerManager, { CAREER_QUEST_PROFICIENCY_MULTIPLIER } from './careers.js';
import VillageMasteryEngine, { MAX_POINT_CEILING, TRUE_MASTER_MAX_POINTS } from './mastery_engine.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const JOB_SKILL_CATALOG = {
    // TIER 1: FOUNDATIONS
    hunter: { id: 'hunter', name: 'Apex Predator Hunting & Flaying', tier: 1, monopolyOutput: 'Razor-Stag Cardiac Tissue & Slag-Weevil Glands', trueMasterVillageId: 'cullfield', subSkills: ['blood_trail_tracking', 'adrenal_extraction', 'cull_chute_driving'] },
    gatherer: { id: 'gatherer', name: '14-Day Reset Canopy Foraging', tier: 1, monopolyOutput: 'Parasitic Siphon-Vines & Mire Fungal Spores', trueMasterVillageId: 'mires_edge', subSkills: ['shift_coordinate_harvest', 'spore_distillation', 'canopy_siphon_tapping'] },
    trapper: { id: 'trapper', name: 'Abyssal & Swamp-Beast Trapping', tier: 1, monopolyOutput: 'Leviathan Hide & Swamp-Gator Iron-Leather', trueMasterVillageId: 'drowned_keep', subSkills: ['deadfall_rigging', 'harpoon_snaring', 'mist_hound_luring'] },
    farmer: { id: 'farmer', name: 'Runic Thermal & Lowland Cultivation', tier: 1, monopolyOutput: 'Blight-Resistant Grain & Livestock', trueMasterVillageId: 'mires_edge', subSkills: ['fungal_soil_purging', 'frost_crop_rotation', 'stock_husbandry'] },
    scribe: { id: 'scribe', name: 'Chancery Ledger & Rúnakefli Copying', tier: 1, monopolyOutput: 'Notched Tally Slats & Iron-Gall Manuscripts', trueMasterVillageId: 'ashen_hold', subSkills: ['phonetic_futhark_orthography', 'tally_notch_carving', 'seal_wax_imprinting'] },
    teacher: { id: 'teacher', name: 'Guild Apprenticeship & Doctrine Pedagogy', tier: 1, monopolyOutput: 'Accelerated Guild Cadre Maturation', trueMasterVillageId: 'thornvale', subSkills: ['mnemonic_verse_drilling', 'craft_standardization', 'survival_catechism'] },
    scholar: { id: 'scholar', name: 'Epistemic & Comparative Analysis', tier: 2, monopolyOutput: 'Cross-Referenced Strata Treatises', trueMasterVillageId: 'gloomhaven', subSkills: ['semantic_decay_compensation', 'source_credibility_grading', 'archive_collation'] },
    lorekeeper: { id: 'lorekeeper', name: 'Oral Verse & 4-Beat Stanza Preservation', tier: 1, monopolyOutput: 'Double-Dot Caesura Folk Anthologies', trueMasterVillageId: 'bleakmire', subSkills: ['cipher_verse_recitation', 'nursery_rhyme_decoding', 'kenning_interpretation'] },
    registrar: { id: 'registrar', name: 'Feudal Lineage & Monopoly Registration', tier: 1, monopolyOutput: 'Royal Bailiff Census & Tithe Rolls', trueMasterVillageId: 'obsidian_citadel', subSkills: ['bindrune_signet_verification', 'bloodline_audit', 'tithe_quota_assessment'] },

    // TIER 2: TRADES & CRAFTS
    blacksmith: { id: 'blacksmith', name: 'Grimsby Blast-Foundry & Chain Forging', tier: 2, monopolyOutput: '50-Ton Bedrock Tether Chains & Portcullises', trueMasterVillageId: 'grimsby', subSkills: ['slag_iron_smelting', 'anchor_chain_welding', 'kinetic_plate_tempering'] },
    alchemist: { id: 'alchemist', name: 'Pre-Fuel Matrix & Retort Synthesis', tier: 2, monopolyOutput: 'Un-Imprinted Pre-Fuel Matrix & Pale Cap Binder', trueMasterVillageId: 'iron_retort', subSkills: ['retort_vat_stabilization', 'pale_cap_anti_detonant', 'pacifying_smoke_brewing'] },
    rune_scholar: { id: 'rune_scholar', name: 'Elder Futhark Syntax & Basalt Epigraphy', tier: 2, monopolyOutput: 'Diamond-Cut Basalt Runic Tablets', trueMasterVillageId: 'ashen_hold', subSkills: ['three_aettir_transliteration', 'samstavsrunor_binding', 'monument_epigraphy'] },
    rune_engineer: { id: 'rune_engineer', name: 'Anchor-Stone & Refraction Lens Engineering', tier: 2, monopolyOutput: 'Ghost-Pine Conduit Rods & Gloom-Glass Lenses', trueMasterVillageId: 'scorched_bastion', subSkills: ['ghost_pine_petrification', 'lens_field_collimation', 'brazier_thermal_routing'] },
    chef: { id: 'chef', name: 'Expedition Ration & Morale Provisioning', tier: 2, monopolyOutput: 'Preserved March Rations & Spiced Vitae', trueMasterVillageId: 'mires_edge', subSkills: ['long_march_curing', 'toxin_neutralization', 'winter_caloric_packing'] },
    recorder: { id: 'recorder', name: 'Field Chronicle & Witness Attestation', tier: 2, monopolyOutput: 'Uninterpreted Chronicle Event Dossiers', trueMasterVillageId: 'gloomhaven', subSkills: ['battlefield_witness_logging', 'provenance_chain_sealing', 'casualty_tallying'] },

    // TIER 3: COMMERCE & WEALTH
    merchant: { id: 'merchant', name: 'Blessed Ten Monopoly Arbitrage', tier: 3, monopolyOutput: 'Inter-Settlement Fuel & Reagent Contracts', trueMasterVillageId: 'iron_retort', subSkills: ['split_tally_settlement', 'convoy_tariff_mitigation', 'scarcity_pricing'] },
    quartermaster: { id: 'quartermaster', name: 'Caravan Logistics & Entropy Mitigation', tier: 3, monopolyOutput: '3-Day Overworld Supply Staging & Armory Stock', trueMasterVillageId: 'iron_slag_engine', subSkills: ['entropy_tax_reduction', 'alembic_cargo_crating', 'depot_fortification'] },
    landlord: { id: 'landlord', name: 'Stilt-Ward & Inner-Bailey Tenement Governance', tier: 3, monopolyOutput: 'Settlement Tariff & Quarter Rents', trueMasterVillageId: 'hollow_creek', subSkills: ['stilt_foundation_upkeep', 'artisan_quarter_leasing', 'bailiff_levy_collection'] },
    info_broker: { id: 'info_broker', name: 'Whisper Guild & 5-Property Fact Brokerage', tier: 3, monopolyOutput: 'Blackmail Dossiers & Rival House Leaks', trueMasterVillageId: 'the_rookery', subSkills: ['fact_valuation', 'courier_interception', 'controlled_leak_staging'] },
    historian: { id: 'historian', name: 'Chancery Split-Tally & Tombstone Auditing', tier: 3, monopolyOutput: 'Verified Official History & Tombstone Slates', trueMasterVillageId: 'bleakmire', subSkills: ['stock_foil_grain_matching', 'continuity_debt_auditing', 'epoch_gap_triangulation'] },

    // TIER 4: ARCANE & SOCIAL
    arcane_proprietor: { id: 'arcane_proprietor', name: 'Sanctuary & Pacifying-Smoke Hospitality', tier: 4, monopolyOutput: 'Neutral Court Parley & Rumor Extraction', trueMasterVillageId: 'thornvale', subSkills: ['smoke_vent_modulation', 'patron_discretion', 'contraband_escrow'] },
    diplomat: { id: 'diplomat', name: 'War Board Posture & Emissary PactCraft', tier: 4, monopolyOutput: 'Feudal Truces & Coalition Treaties', trueMasterVillageId: 'thornvale', subSkills: ['emissary_petition_arbitration', 'scrutiny_deflection', 'tithe_renegotiation'] },
    matchmaker: { id: 'matchmaker', name: 'Dynastic Bloodline & Kin-Line Weaving', tier: 4, monopolyOutput: 'Inter-House Marriage Alliances & Heirs', trueMasterVillageId: 'duskendale', subSkills: ['founder_genealogy_mapping', 'dowry_monopoly_brokering', 'heir_legitimization'] },
    entertainer: { id: 'entertainer', name: 'Ballad Propagation & Public Salience', tier: 4, monopolyOutput: 'Unrest Suppression & Narrative Gravity', trueMasterVillageId: 'duskendale', subSkills: ['four_beat_balladry', 'bailey_morale_rousing', 'satire_weaponization'] },

    // TIER 5: CIVILIZATION
    warden: { id: 'warden', name: 'Perimeter Bastion & Horizon Containment', tier: 5, monopolyOutput: 'World-Wall & Settlement Perimeter Security', trueMasterVillageId: 'worlds_end_gate', subSkills: ['watchtower_overwatch', 'feral_wendigo_culling', 'breach_quarantine'] },
    councilor: { id: 'councilor', name: 'High Chancery Policy & Monopoly Governance', tier: 5, monopolyOutput: 'Institutional Stability & Decree Enforcement', trueMasterVillageId: 'obsidian_citadel', subSkills: ['crown_favor_stewardship', 'edict_drafting', 'schism_containment'] },
    levy_commander: { id: 'levy_commander', name: 'Garrison Muster & Combined-Arms Command', tier: 5, monopolyOutput: 'Mobilized Wall & Field Squad Readiness', trueMasterVillageId: 'worlds_end_gate', subSkills: ['three_stage_drill_queuing', 'crossfire_flank_coordination', 'tactical_retreat_discipline'] },
    builder: { id: 'builder', name: 'Titan-Bone & Basalt Fortification', tier: 5, monopolyOutput: 'Upgraded Settlement Facilities & Palisades', trueMasterVillageId: 'ashen_hold', subSkills: ['titan_bone_vaulting', 'runic_mortar_mixing', 'bastion_elevation'] },
    recon_engineer: { id: 'recon_engineer', name: 'Post-Shift & Cascade Infrastructure Resurgence', tier: 5, monopolyOutput: 'Anchor-Stone Tether Restoration', trueMasterVillageId: 'gallows_hill', subSkills: ['ironbark_cable_braiding', 'winch_tension_calibration', 'fracture_shoring'] },

    // TIER 6: WORLD-SHAPERS
    navigator: { id: 'navigator', name: 'Non-Euclidean Shift & Mirage Navigation', tier: 6, monopolyOutput: 'Safe Causeway & 25-Mile Horizon Transit', trueMasterVillageId: 'worlds_end_gate', subSkills: ['denary_distortion_reckoning', 'dimensional_anchor_homing', 'mirage_bearing_lock'] },
    cartographer: { id: 'cartographer', name: 'Living Atlas & Orphic Watershed Surveying', tier: 6, monopolyOutput: 'Tectonic Lineament & Sector Charts', trueMasterVillageId: 'gloomhaven', subSkills: ['tectonic_vector_triangulation', 'watershed_sink_mapping', 'fog_of_war_projection'] },
    archivist: { id: 'archivist', name: 'Reality Editor Vault & Pre-Fracture Preservation', tier: 6, monopolyOutput: 'Anchored Fact Dossiers & Epoch Continuity', trueMasterVillageId: 'bleakmire', subSkills: ['five_property_fact_curation', 'suppression_encryption', 'stone_ink_reconciliation'] },
    chronicler: { id: 'chronicler', name: 'Crow Significance & Legend Velocity', tier: 6, monopolyOutput: 'Story Density Telemetry & Crucible Dossiers', trueMasterVillageId: 'the_rookery', subSkills: ['story_heat_tracking', 'crucible_scar_inscription', 'crow_gaze_attunement'] },
    noble_founder: { id: 'noble_founder', name: 'Sovereign House & Anchor-Chain Dominion', tier: 6, monopolyOutput: 'Supreme Feudal Autonomy & Fuel Sovereignty', trueMasterVillageId: 'obsidian_citadel', subSkills: ['autarky_still_mastery', 'vassal_tribute_command', 'chain_sovereignty'] }
};

export class CareerSkillsProficiencySystem {
    constructor(options = {}) {
        this.masteryEngine = options.masteryEngine || rootScope.VillageMasteryEngine || VillageMasteryEngine;
        this.careerManager = options.careerManager || rootScope.CareerManager || CareerManager;
        this.proficiencies = new Map();
        this._initAllJobSkills();
    }

    _initAllJobSkills() {
        for (const [skillId, spec] of Object.entries(JOB_SKILL_CATALOG)) {
            const careerDef = this.careerManager?.definitions?.[skillId] || {};
            this.proficiencies.set(skillId, {
                ...spec,
                ranks: careerDef.ranks || ['Apprentice', 'Journeyman', 'Master', 'Grandmaster', 'Legend'],
                points: 0,
                maxCeiling: MAX_POINT_CEILING,
                trueMasterCap: TRUE_MASTER_MAX_POINTS,
                careerQuestMultiplier: CAREER_QUEST_PROFICIENCY_MULTIPLIER
            });
        }
    }

    trainJobSkillAtVillage(villageId, skillId, pointsRequested = 10) {
        const record = this.proficiencies.get(skillId);
        if (!record) return { ok: false, reason: `Unknown job skill "${skillId}".` };

        const res = this.masteryEngine.trainWithVillageMaster(villageId, skillId, record.points, pointsRequested);
        if (res.ok) {
            record.points = res.newPoints;
        }
        return { ...res, skillRecord: record };
    }

    gainJobSkillFromCareerQuest(skillId, basePoints = 5) {
        const record = this.proficiencies.get(skillId);
        if (!record) return { ok: false, reason: `Unknown job skill "${skillId}".` };

        const awardedPoints = Number(basePoints || 1) * CAREER_QUEST_PROFICIENCY_MULTIPLIER;
        const prev = record.points;
        record.points = Math.min(MAX_POINT_CEILING, record.points + awardedPoints);
        return {
            ok: true,
            skillId,
            basePoints,
            multiplierApplied: CAREER_QUEST_PROFICIENCY_MULTIPLIER,
            awardedPoints,
            previousPoints: prev,
            newPoints: record.points,
            exceededTrueMasterCap: record.points > TRUE_MASTER_MAX_POINTS
        };
    }

    getAllJobSkills() {
        return Array.from(this.proficiencies.values());
    }

    evolveByAction(skillId, { baseActionXP = 3.0, pressureMultiplier = 1.0, opponentPowerRatio = 1.0, currentDay = null } = {}) {
        const record = this.proficiencies.get(skillId);
        if (!record) return { ok: false, reason: `Unknown job skill "${skillId}".` };
        return rootScope.EvolutionEngine.applyKenshiActionGrowth(record, {
            baseActionXP,
            pressureMultiplier,
            opponentPowerRatio,
            currentDay
        });
    }

    applyIdleAtrophy(skillId, idleDays = 1) {
        const record = this.proficiencies.get(skillId);
        if (!record) return { ok: false, reason: `Unknown job skill "${skillId}".` };
        return rootScope.EvolutionEngine.applyAtrophyForIdleDays(record, idleDays);
    }
}

rootScope.CareerSkillsProficiencySystem = rootScope.CareerSkillsProficiencySystem || new CareerSkillsProficiencySystem();
export default rootScope.CareerSkillsProficiencySystem;
