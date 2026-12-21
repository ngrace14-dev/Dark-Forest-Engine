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
    sword_2h:     { isTwoHand: true,  leanBias: 0.04, rGrip: [0, 0, 0.01],     lGrip: [0, 0, -0.17],    bladeLen: 1.24 },
    axe_2h:       { isTwoHand: true,  leanBias: 0.06, rGrip: [0, 0, 0.28],     lGrip: [0, 0, -0.18],    bladeLen: 0.82 },
    warhammer_2h: { isTwoHand: true,  leanBias: 0.07, rGrip: [0, 0, 0.26],     lGrip: [0, 0, -0.16],    bladeLen: 0.92 },
    crossbow:     { isTwoHand: true,  leanBias: 0.05, rGrip: [0, -0.02, -0.05], lGrip: [0, -0.01, 0.28], bladeLen: 0.55 },
    spear:        { isTwoHand: true,  leanBias: 0.04, rGrip: [0, 0, -0.18],    lGrip: [0, 0, 0.34],     bladeLen: 1.25 },
    rifle:        { isTwoHand: true,  leanBias: 0.05, rGrip: [0, -0.03, 0.04], lGrip: [0, -0.01, 0.34], bladeLen: 0.72 },
    sword_1h:     { isTwoHand: false, leanBias: 0.03, bladeLen: 0.98 },
    dagger_1h:    { isTwoHand: false, leanBias: 0.03, bladeLen: 0.38 },
    axe_1h:       { isTwoHand: false, leanBias: 0.05, bladeLen: 0.52 },
    mace_1h:      { isTwoHand: false, leanBias: 0.04, bladeLen: 0.56 }
});

export const ARMOR_PALETTES = Object.freeze({
    barbarian:{ label: 'Tribal Barbarian',  primary: 0xb98562, dark: 0x4a3828, trim: 0xd6cab4, cloth: 0x6b5644, scarf: 0x5c4330, skin: 0xc28a66 },
    vermilion:{ label: 'Concept Vermilion', primary: 0xb94a3e, dark: 0x3b4d5e, trim: 0xd4a857, cloth: 0x4b5d6e, scarf: 0xe6dec8, skin: 0x67a3a1 },
    teal:     { label: 'Vanguard Teal',     primary: 0x33656c, dark: 0x1e293b, trim: 0xd97706, cloth: 0x1e293b, scarf: 0xb91c1c, skin: 0xe2e8f0 },
    crimson:  { label: 'Crimson Ronin',     primary: 0x881337, dark: 0x18181b, trim: 0xf59e0b, cloth: 0x1c1917, scarf: 0xfbbf24, skin: 0xe2e8f0 },
    obsidian: { label: 'Shadow Steel',      primary: 0x334155, dark: 0x0f172a, trim: 0x38bdf8, cloth: 0x18181b, scarf: 0x0284c7, skin: 0xe2e8f0 },
    cobalt:   { label: 'Royal Cobalt',      primary: 0x1d4ed8, dark: 0x1e1b4b, trim: 0xeab308, cloth: 0x1e293b, scarf: 0xe11d48, skin: 0xe2e8f0 }
});

export const QUAD_PROPS = Object.freeze({
    wolf: {
        hipY: 0.62, halfWidth: 0.125, spineLen: 0.64,
        foreL1: 0.28, foreL2: 0.30, hindL1: 0.30, hindL2: 0.32, strideMult: 1.25
    },
    horse: {
        hipY: 1.08, halfWidth: 0.185, spineLen: 0.96,
        foreL1: 0.48, foreL2: 0.52, hindL1: 0.50, hindL2: 0.54, strideMult: 1.65
    }
});

export const HUNTSMAN_SWARM_PROPS = Object.freeze({
    hipY: 0.94, bodyInstances: 2400, wakeInstances: 360, trailNodes: 36,
    defaultSurfaceMode: 'smoke_fire', defaultPalette: 'ember',
    morphs: { spinBallRate: 20.0, wraithDist: 2.35, flockStreams: 7 }
});

export const GEAR_SLOT_WEIGHTS = Object.freeze({
    head:  { kabuto: 3.5, topknot: 0.0, strawhat: 0.8, hood: 1.0, none: 0 },
    chest: { plate: 8.0, dustcoat: 3.5, gi: 1.5, barbarian: 0.8 },
    pack:  { none: 0, thief: 4.5, trader: 14.0 },
    legs:  { plated: 5.5, hakama: 2.5, cargo: 1.2, loincloth: 0.6 },
    boots: { plated: 3.0, sandals: 0.8 }
});

export const OFFHAND_OPTIONS = Object.freeze(['none', 'scabbard', 'shield', 'torch', 'dagger']);

export const MASTER_KEYFRAME_SHEETS = Object.freeze([
    { id: 'MAGIC_CASTING_STRIP',       file: 'Meshy_AI_Magic Casting Keyframes Strip.png',             engine: 'MagicPosesEngine' },
    { id: 'COLD_RESIN_KEYFRAMES',      file: 'Meshy_AI_Cold Resin Synthesis Keyframes.png',            engine: 'MagicPosesEngine' },
    { id: 'SLAG_WEEVIL_SHEET',         file: 'Meshy_AI_Slag Weevil Fluid Manipulation Sheet.png',      engine: 'MagicPosesEngine' },
    { id: 'ELDER_FUTHARK_RITUALS',     file: 'Meshy_AI_Elder Futhark Grand Rituals Sheet.png',         engine: 'MagicPosesEngine' },
    { id: 'ANIME_WEAPON_LOCO_STRIP',   file: 'Meshy_AI_Anime Weapon Locomotion Postures Strip.png',    engine: 'ActionPosesEngine' },
    { id: 'COMBAT_ARCHERY_STRIP',      file: 'Meshy_AI_Combat Melee and Archery Keyframes Strip.png',  engine: 'ActionPosesEngine' },
    { id: 'LIGHT_MELEE_SPEAR_SHIELD',  file: 'Meshy_AI_Light Melee Spear and Shield Keyframes.png',    engine: 'ActionPosesEngine' },
    { id: 'LOCOMOTION_STEALTH_SHEET',  file: 'Meshy_AI_Locomotion and Stealth Traversal.png',          engine: 'ActionPosesEngine' },
    { id: 'PARKOUR_HEAVY_CARRY_SHEET', file: 'Meshy_AI_Parkour and Heavy Object Interaction.png',      engine: 'ActionPosesEngine' },
    { id: 'SOULS_DODGE_JUMP_SHEET',    file: 'Meshy_AI_Souls Like Dodge Roll Jump Keyframes.png',      engine: 'ActionPosesEngine' },
    { id: 'MAPLE_AUTUMN_VFX_SHEET',    file: 'Meshy_AI_Maple Autumn Elemental VFX Technical.png',      engine: 'MapleAutumnVfx' }
]);

export const CONFLICTING_RELIC_ANIMS = Object.freeze({
    classic_locomotion_carry: { status: 'REBOOTED_ACTIVE', replacedBy: 'ANIME_LOCOMOTION_POSTURES', rebootedRole: 'Idle stance & explicit classic gait with fixed anatomical L-elbow poles & edge-up katana scabbard', reason: 'Superseded by 5 Anime Weapon Locomotion Postures for armed movement; rebooted with arm/hilt fix for idle & classic mode' },
    legacy_2h_swing:          { status: 'REBOOTED_ACTIVE', replacedBy: 'heavy_overhead_cleave / heavy_horizontal_sweep', rebootedRole: 'Step 3 Heavy Finisher (diving_slam) & 30 Stance Openers (STANCE_OPENERS)', reason: 'Upgraded with anatomical L-elbow poles, pommel grip & ground-tip clamping as Step 3 finisher / stance openers' },
    legacy_spear_lunge:       { status: 'REBOOTED_ACTIVE', replacedBy: 'spear_piston_thrust', rebootedRole: 'Step 2 Sweeping Spear Lunge (2-hand shaft IK)', reason: 'Upgraded with forward-left/rear-right shaft grip order as Step 2 follow-up after spear_piston_thrust' },
    legacy_dagger_slash:      { status: 'REBOOTED_ACTIVE', replacedBy: 'dual_daggers_cross', rebootedRole: 'Step 2 Twin Rising Crosscut', reason: 'Upgraded with active off-hand dagger mirror slash as Step 2 follow-up after dual_daggers_cross' },
    legacy_shield_slash:      { status: 'REBOOTED_ACTIVE', replacedBy: 'shield_bash_riposte', rebootedRole: 'Step 2 Shield-Locked Slash', reason: 'Upgraded with forward defensive shield brace as Step 2 follow-up after shield_bash_riposte' },
    legacy_side_slip_dodge:   { status: 'REBOOTED_ACTIVE', replacedBy: 'souls_dodge_roll', rebootedRole: 'Backstep (holdingBack) & 360° Side Slip-Spin (explicit side)', reason: 'Upgraded with Studio Leg IK & i-frame parity; backstep active on backward dodge, side slip active on side dodge' },
    legacy_magic_pulse:       { status: 'REBOOTED_ACTIVE', replacedBy: 'MAGIC_POSE_CATALOG (9 animations)', rebootedRole: 'Layered spell VFX pulse (SmallMagicVfx + CampgroundVfx + MapleAutumnVfx)', reason: 'Paired synchronously beneath MagicPosesEngine 9-animation casting poses' }
});

export const MotionRegistry = {
    modules: new Map(),
    defaultId: 'studio_ik_v1',
    canonicalMotionMode: true,
    weaponSource: 'master_keyframes_v3',
    weaponAnimVersion: '3.1.0',

    setCanonicalMotionMode(enabled = true) {
        this.canonicalMotionMode = Boolean(enabled);
        this.weaponSource = this.canonicalMotionMode ? 'master_keyframes_v3' : 'combat_juice_studio';
        this.weaponAnimVersion = this.canonicalMotionMode ? '3.1.0' : '2.0.0';
        return this.canonicalMotionMode;
    },

    isCanonicalMotionMode() {
        return Boolean(this.canonicalMotionMode);
    },

    listMasterKeyframeSheets() {
        return MASTER_KEYFRAME_SHEETS.slice();
    },

    listConflictingRelics() {
        return Object.keys(CONFLICTING_RELIC_ANIMS);
    },

    listRebootedRelics() {
        return Object.entries(CONFLICTING_RELIC_ANIMS).map(([id, def]) => ({ id, ...def }));
    },

    register(id, moduleDef) {
        if (!id || !moduleDef) return null;
        const entry = {
            id,
            label: moduleDef.label || id,
            version: moduleDef.version || '1.0.0',
            source: moduleDef.source || 'render_core',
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
