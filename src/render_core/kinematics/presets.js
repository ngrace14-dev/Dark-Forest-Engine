// ============================================================================
// Dark Forest Engine - Modular Kinematics Presets & Pluggable MotionRegistry
// File: src/render_core/kinematics/presets.js
// ============================================================================

export const STANCE_CONFIGS = Object.freeze({
    upright:  { baseLean: 0.03, speedLean: 0.09, hipDrop: 0.0 },
    athletic: { baseLean: 0.08, speedLean: 0.16, hipDrop: 0.025 },
    tactical: { baseLean: 0.16, speedLean: 0.22, hipDrop: 0.065 }
});

export const WEAPON_CONFIGS = Object.freeze({
    unarmed:      { isTwoHand: false, isUnarmed: true, leanBias: 0.02, bladeLen: 0 },
    sword_2h:     { isTwoHand: true,  leanBias: 0.04, rGrip: [0, 0, 0.01],     lGrip: [0, 0, -0.17],    bladeLen: 0.98 },
    axe_2h:       { isTwoHand: true,  leanBias: 0.06, rGrip: [0, 0, 0.28],     lGrip: [0, 0, -0.18],    bladeLen: 0.82 },
    warhammer_2h: { isTwoHand: true,  leanBias: 0.07, rGrip: [0, 0, 0.26],     lGrip: [0, 0, -0.16],    bladeLen: 0.92 },
    crossbow:     { isTwoHand: true,  leanBias: 0.05, rGrip: [0, -0.02, -0.05], lGrip: [0, -0.01, 0.28], bladeLen: 0.55 },
    spear:        { isTwoHand: true,  leanBias: 0.04, rGrip: [0, 0, -0.18],    lGrip: [0, 0, 0.34],     bladeLen: 1.25 },
    rifle:        { isTwoHand: true,  leanBias: 0.05, rGrip: [0, -0.03, 0.04], lGrip: [0, -0.01, 0.34], bladeLen: 0.72 },
    sword_1h:     { isTwoHand: false, leanBias: 0.03, bladeLen: 0.76 },
    dagger_1h:    { isTwoHand: false, leanBias: 0.03, bladeLen: 0.38 },
    axe_1h:       { isTwoHand: false, leanBias: 0.05, bladeLen: 0.52 },
    mace_1h:      { isTwoHand: false, leanBias: 0.04, bladeLen: 0.56 }
});

export const ARMOR_PALETTES = Object.freeze({
    teal:     { label: 'Vanguard Teal',  primary: 0x33656c, dark: 0x1e293b, trim: 0xd97706 },
    crimson:  { label: 'Crimson Ronin',  primary: 0x881337, dark: 0x18181b, trim: 0xf59e0b },
    obsidian: { label: 'Shadow Steel',   primary: 0x334155, dark: 0x0f172a, trim: 0x38bdf8 },
    cobalt:   { label: 'Royal Cobalt',   primary: 0x1d4ed8, dark: 0x1e1b4b, trim: 0xeab308 }
});

export const GEAR_SLOT_WEIGHTS = Object.freeze({
    head:  { kabuto: 3.5, strawhat: 0.8, hood: 1.0, none: 0 },
    chest: { plate: 8.0, dustcoat: 3.5, gi: 1.5 },
    pack:  { none: 0, thief: 4.5, trader: 14.0 },
    legs:  { plated: 5.5, hakama: 2.5, cargo: 1.2 },
    boots: { plated: 3.0, sandals: 0.8 }
});

export const OFFHAND_OPTIONS = Object.freeze(['none', 'scabbard', 'shield', 'torch', 'dagger']);

export const MotionRegistry = {
    modules: new Map(),
    defaultId: 'studio_ik_v1',

    register(id, moduleDef) {
        if (!id || !moduleDef) return null;
        const entry = {
            id,
            label: moduleDef.label || id,
            version: moduleDef.version || '1.0.0',
            step: moduleDef.step,
            buildRig: moduleDef.buildRig || null
        };
        this.modules.set(id, entry);
        return entry;
    },

    get(id = null) {
        return this.modules.get(id || this.defaultId) || this.modules.values().next().value || null;
    },

    setDefault(id) {
        if (this.modules.has(id)) {
            this.defaultId = id;
            return true;
        }
        return false;
    },

    list() {
        return Array.from(this.modules.keys());
    }
};
