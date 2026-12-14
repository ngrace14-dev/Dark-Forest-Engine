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
    sword_2h: { isTwoHand: true,  leanBias: 0.04, rGrip: [0, 0, 0.01],     lGrip: [0, 0, -0.17],    bladeLen: 0.98 },
    axe_2h:   { isTwoHand: true,  leanBias: 0.06, rGrip: [0, 0, 0.28],     lGrip: [0, 0, -0.18],    bladeLen: 0.82 },
    crossbow: { isTwoHand: true,  leanBias: 0.05, rGrip: [0, -0.02, -0.05], lGrip: [0, -0.01, 0.28], bladeLen: 0.55 },
    spear:    { isTwoHand: true,  leanBias: 0.04, rGrip: [0, 0, -0.18],    lGrip: [0, 0, 0.34],     bladeLen: 1.25 },
    rifle:    { isTwoHand: true,  leanBias: 0.05, rGrip: [0, -0.03, 0.04], lGrip: [0, -0.01, 0.34], bladeLen: 0.72 },
    sword_1h: { isTwoHand: false, leanBias: 0.03, bladeLen: 0.76 },
    axe_1h:   { isTwoHand: false, leanBias: 0.05, bladeLen: 0.52 }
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
