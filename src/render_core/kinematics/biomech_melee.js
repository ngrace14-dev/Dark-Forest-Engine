// ============================================================================
// Dark Forest Engine - Biomechanical Melee & Ranged Kinematics Kernel
// File: src/render_core/kinematics/biomech_melee.js
// ============================================================================

export const BIOMECH_WEAPON_CLASSES = Object.freeze({
    sword1h: Object.freeze({
        label: '1H Short Sword (17)', weaponType: 'sword_1h', defaultBladeLen: 1.05, hiltLen: 0.22, default2H: false, massScale: 1.0,
        attacks: Object.freeze([
            'tr01_spin_lunge', 'tr02_tornado_diag', 'tr03_aerial_thrust', 'tr04_whirlwind_drop', 'tr05_jump_cleave',
            'kn01_floor_reap', 'kn02_kick_drop', 'kn03_knee_reap', 'kn04_heavy_descend',
            'rs01_full_array', 'rs02_low_lunge', 'rs03_overhead_windmill', 'rs04_wingspan_cut',
            'cleave', 'diagonal', 'overhead', 'thrust'
        ])
    }),
    sword2h: Object.freeze({
        label: '2H Greatsword (9)', weaponType: 'sword_2h', defaultBladeLen: 1.48, hiltLen: 0.38, default2H: true, massScale: 1.48,
        attacks: Object.freeze([
            'vh01_vertical_advance', 'vh02_vertical_retreat', 'vh03_snap_cut', 'vh04_close_vs_far',
            'os01_crouch_upperslay', 'os02_lunge_skyripper', 'os03_low_gather_fang', 'os04_pivot_ochs', 'gs01_colossal_cleave'
        ])
    }),
    spear: Object.freeze({
        label: 'Spear / Polearm (3)', weaponType: 'spear', defaultBladeLen: 1.95, hiltLen: 0.42, default2H: true, massScale: 1.30,
        attacks: Object.freeze(['sp01_long_thrust', 'sp02_halberd_crescent', 'sp03_vault_slam'])
    })
});

export const BIOMECH_WEIGHT_PROFILES = Object.freeze({
    agile:    Object.freeze({ id: 'agile',    label: 'Agile',       speed: 1.08, heavyCurve: 0.45, inertia: 0.40, hitstop: 40,  durationScale: 0.88 }),
    heavy:    Object.freeze({ id: 'heavy',    label: 'Heavy Souls', speed: 0.90, heavyCurve: 1.00, inertia: 0.85, hitstop: 75,  durationScale: 1.08 }),
    colossal: Object.freeze({ id: 'colossal', label: 'Colossal',    speed: 0.74, heavyCurve: 1.38, inertia: 1.28, hitstop: 120, durationScale: 1.32 })
});

export const SWEEP_EDGE_ROLL = Object.freeze({
    slash: -90, low_slash: -62, vertical_slash: 0, upper_launch: 180, thrust: -90
});

export const BIOMECH_CONFIG_DEFAULTS = Object.freeze({
    weightProfile: 'heavy',
    heavyWeight: 1.0,
    xFactorScale: 1.0,
    arcFlow: 1.25,
    tipLead: 1.0,
    inertiaScale: 0.85,
    rootMotionEnabled: true,
    autoScapula: true,
    blockMode: 'auto',
    blockReaction: 0.85,
    clashForce: 1.0,
    aimPitch: 4,
    muzzleVel: 24,
    gravity: 9.8,
    recoilScale: 1.0
});
export const BIOMECH_ATTACK_LIBRARY = Object.freeze({
    tr01_spin_lunge:       { name: 'TR-01: 360° Spin Lunge', tag: 'TWIST-RAY', kind: 'slash', weaponClass: 'sword1h', duration: 1.08, activeWindow: [0.34, 0.68], damage: 48 },
    tr02_tornado_diag:     { name: 'TR-02: Tornado Diagonal', tag: 'TWIST-RAY', kind: 'slash', weaponClass: 'sword1h', duration: 0.96, activeWindow: [0.30, 0.64], damage: 46 },
    tr03_aerial_thrust:    { name: 'TR-03: Aerial Spin Thrust', tag: 'TWIST-RAY', kind: 'thrust', weaponClass: 'sword1h', duration: 1.12, activeWindow: [0.42, 0.72], damage: 54 },
    tr04_whirlwind_drop:   { name: 'TR-04: Whirlwind Drop Cut', tag: 'TWIST-RAY', kind: 'low_slash', weaponClass: 'sword1h', duration: 1.04, activeWindow: [0.34, 0.70], damage: 48 },
    tr05_jump_cleave:      { name: 'TR-05: Jump-Spin Cleave', tag: 'TWIST-RAY', kind: 'slash', weaponClass: 'sword1h', duration: 1.05, activeWindow: [0.36, 0.68], damage: 52 },
    kn01_floor_reap:       { name: 'KN-01: Floor-Post Reap', tag: 'KUDARI-NAGI', kind: 'low_slash', weaponClass: 'sword1h', duration: 1.02, activeWindow: [0.28, 0.68], damage: 44 },
    kn02_kick_drop:        { name: 'KN-02: Kick → Drop Cut', tag: 'KUDARI-NAGI', kind: 'low_slash', weaponClass: 'sword1h', duration: 1.18, activeWindow: [0.44, 0.76], damage: 52 },
    kn03_knee_reap:        { name: 'KN-03: Knee-Chamber Reap', tag: 'KUDARI-NAGI', kind: 'low_slash', weaponClass: 'sword1h', duration: 1.04, activeWindow: [0.36, 0.72], damage: 48 },
    kn04_heavy_descend:    { name: 'KN-04: Heavy Abstiegsstrich', tag: 'KUDARI-NAGI', kind: 'low_slash', weaponClass: 'sword1h', duration: 0.96, activeWindow: [0.26, 0.66], damage: 46 },
    rs01_full_array:       { name: 'RS-01: Full Richtiges Array', tag: 'RICHTIGES', kind: 'slash', weaponClass: 'sword1h', duration: 1.48, activeWindow: [0.18, 0.78], multiHitAt: 0.48, damage: 56 },
    rs02_low_lunge:        { name: 'RS-02: Low Lunge Sweep', tag: 'RICHTIGES', kind: 'low_slash', weaponClass: 'sword1h', duration: 0.92, activeWindow: [0.24, 0.62], damage: 42 },
    rs03_overhead_windmill:{ name: 'RS-03: Overhead Windmill', tag: 'RICHTIGES', kind: 'slash', weaponClass: 'sword1h', duration: 1.00, activeWindow: [0.30, 0.68], damage: 50 },
    rs04_wingspan_cut:     { name: 'RS-04: Wingspan Lunge Cut', tag: 'RICHTIGES', kind: 'slash', weaponClass: 'sword1h', duration: 1.02, activeWindow: [0.28, 0.68], damage: 48 },
    cleave:                { name: 'Core: Horizontal Cleave', tag: 'CORE 1H', kind: 'slash', weaponClass: 'sword1h', duration: 0.94, activeWindow: [0.26, 0.64], damage: 44 },
    diagonal:              { name: 'Core: Diagonal Slash', tag: 'CORE 1H', kind: 'slash', weaponClass: 'sword1h', duration: 0.94, activeWindow: [0.26, 0.64], damage: 44 },
    overhead:              { name: 'Core: Overhead Strike', tag: 'CORE 1H', kind: 'vertical_slash', weaponClass: 'sword1h', duration: 0.98, activeWindow: [0.28, 0.64], damage: 48 },
    thrust:                { name: 'Core: Point Thrust', tag: 'CORE 1H', kind: 'thrust', weaponClass: 'sword1h', duration: 0.86, activeWindow: [0.24, 0.60], damage: 46 },
    vh01_vertical_advance: { name: 'VH-01: Vertical Cut (Step Fwd)', tag: '2H VERTICAL', kind: 'vertical_slash', weaponClass: 'sword2h', sameSideLead: true, duration: 1.08, activeWindow: [0.30, 0.66], damage: 68 },
    vh02_vertical_retreat: { name: 'VH-02: Vertical Cut (Step Back)', tag: '2H VERTICAL', kind: 'vertical_slash', weaponClass: 'sword2h', sameSideLead: true, duration: 1.04, activeWindow: [0.30, 0.64], damage: 64 },
    vh03_snap_cut:         { name: 'VH-03: Pommel Snap Cut', tag: '2H VERTICAL', kind: 'vertical_slash', weaponClass: 'sword2h', sameSideLead: true, duration: 0.84, activeWindow: [0.22, 0.56], damage: 58 },
    vh04_close_vs_far:     { name: 'VH-04: Close → Far Reach Arc', tag: '2H VERTICAL', kind: 'vertical_slash', weaponClass: 'sword2h', sameSideLead: true, duration: 1.48, activeWindow: [0.16, 0.80], multiHitAt: 0.46, damage: 72 },
    os01_crouch_upperslay: { name: 'OS-01: Crouch Upper-Slay', tag: 'OBERE SCHLEIE', kind: 'upper_launch', weaponClass: 'sword2h', duration: 1.14, activeWindow: [0.30, 0.66], damage: 70 },
    os02_lunge_skyripper:  { name: 'OS-02: Lunge Sky-Ripper', tag: 'OBERE SCHLEIE', kind: 'upper_launch', weaponClass: 'sword2h', duration: 1.18, activeWindow: [0.32, 0.68], damage: 74 },
    os03_low_gather_fang:  { name: 'OS-03: Low-Gather Fang', tag: 'OBERE SCHLEIE', kind: 'upper_launch', weaponClass: 'sword2h', duration: 1.12, activeWindow: [0.30, 0.68], damage: 68 },
    os04_pivot_ochs:       { name: 'OS-04: Pivot Ochs Guard', tag: 'OBERE SCHLEIE', kind: 'upper_launch', weaponClass: 'sword2h', duration: 1.10, activeWindow: [0.28, 0.64], damage: 66 },
    gs01_colossal_cleave:  { name: 'GS-01: Colossal Cleave', tag: '2H HEAVY', kind: 'slash', weaponClass: 'sword2h', duration: 1.24, activeWindow: [0.34, 0.72], damage: 82 },
    sp01_long_thrust:      { name: 'SP-01: Lunging Spear Thrust', tag: 'SPEAR', kind: 'thrust', weaponClass: 'spear', duration: 0.96, activeWindow: [0.26, 0.62], damage: 58 },
    sp02_halberd_crescent: { name: 'SP-02: Polearm Crescent', tag: 'SPEAR', kind: 'slash', weaponClass: 'spear', duration: 1.18, activeWindow: [0.30, 0.70], damage: 66 },
    sp03_vault_slam:       { name: 'SP-03: Overhead Vault Slam', tag: 'SPEAR', kind: 'vertical_slash', weaponClass: 'spear', duration: 1.16, activeWindow: [0.34, 0.70], damage: 74 }
});
function bmK(t, rootX, rootY, rootSpinYaw, rootPitch, thoraxYaw, thoraxPitch, armPlane, armElev, elbowFlex, forearmRoll, wristDev, ext) {
    return Object.assign({
        t, rootX, rootY, rootZ: 0, rootSpinYaw, rootPitch,
        thoraxYaw, thoraxRoll: 0, thoraxPitch,
        armPlane, armElev, humTwist: 0, elbowFlex,
        forearmRoll, wristDev, wristFlex: 0,
        jumpTuck: 0, kickBlend: 0, floorPostBlend: 0, offHandStyle: 'frame'
    }, ext || null);
}

export const BIOMECH_KEYFRAMES = {
    vh01_vertical_advance: [
        bmK(0.00,-0.05,-0.04,0,4,-4,5,86,52,58,0,-64), bmK(0.24,0.04,0.02,0,4,-8,-6,90,146,38,0,-78),
        bmK(0.48,0.36,-0.10,0,10,6,12,90,94,12,0,0), bmK(0.68,0.42,-0.14,0,12,10,14,90,46,10,0,4),
        bmK(0.84,0.24,-0.08,0,4,4,8,88,52,38,0,-48), bmK(1.00,-0.05,-0.04,0,4,-4,5,86,52,58,0,-64)
    ],
    vh02_vertical_retreat: [
        bmK(0.00,0.14,-0.04,0,4,-4,5,88,54,56,0,-62), bmK(0.26,0.02,0.01,0,4,-6,-6,90,144,40,0,-78),
        bmK(0.50,-0.26,-0.10,0,8,6,10,90,88,12,0,0), bmK(0.70,-0.34,-0.12,0,10,8,12,90,44,12,0,4),
        bmK(1.00,0.14,-0.04,0,4,-4,5,88,54,56,0,-62)
    ],
    vh03_snap_cut: [
        bmK(0.00,0,-0.04,0,4,-4,6,88,62,56,0,-68), bmK(0.18,0.08,-0.02,0,4,-6,6,90,98,48,0,-76),
        bmK(0.42,0.24,-0.09,0,4,8,10,90,76,10,0,0), bmK(0.62,0.22,-0.08,0,4,6,9,90,62,16,0,0),
        bmK(1.00,0,-0.04,0,4,-4,6,88,62,56,0,-68)
    ],
    vh04_close_vs_far: [
        bmK(0.00,-0.02,-0.04,0,4,-10,6,88,56,68,0,-65), bmK(0.16,0.06,-0.02,0,4,-10,6,90,108,74,0,-74),
        bmK(0.32,0.14,-0.08,0,4,-10,10,90,52,56,0,0), bmK(0.52,0.16,0.02,0,4,-10,-6,90,152,22,0,-80),
        bmK(0.74,0.42,-0.14,0,4,-10,14,90,48,8,0,2), bmK(1.00,-0.02,-0.04,0,4,-10,6,88,56,68,0,-65)
    ],
    os01_crouch_upperslay: [
        bmK(0.00,0,-0.06,0,4,-16,6,44,48,56,180,-26), bmK(0.24,0.08,-0.26,0,16,-44,16,14,34,44,180,-32),
        bmK(0.48,0.34,-0.02,0,-4,28,-8,98,106,12,180,0), bmK(0.70,0.38,0.02,0,-2,34,-4,118,146,24,160,-12),
        bmK(1.00,0,-0.06,0,4,-16,6,44,48,56,180,-26)
    ],
    os02_lunge_skyripper: [
        bmK(0.00,-0.06,-0.08,0,4,-20,6,40,45,54,180,-24), bmK(0.26,0.06,-0.28,0,18,-48,18,10,26,38,180,-28),
        bmK(0.50,0.44,0.02,0,-6,24,-10,96,124,10,180,0), bmK(0.74,0.40,-0.02,0,4,-18,2,58,142,62,20,-48),
        bmK(1.00,-0.06,-0.08,0,4,-20,6,40,45,54,180,-24)
    ],
    os03_low_gather_fang: [
        bmK(0.00,0,-0.04,0,4,-24,6,54,132,62,0,-56), bmK(0.28,0.24,-0.24,0,14,-40,14,28,32,24,165,-12),
        bmK(0.54,0.36,-0.06,0,4,34,-2,112,108,12,180,0), bmK(0.76,0.30,-0.04,0,4,26,6,102,128,44,150,-32),
        bmK(1.00,0,-0.04,0,4,-24,6,54,132,62,0,-56)
    ],
    os04_pivot_ochs: [
        bmK(0.00,0,-0.06,0,4,-28,6,34,46,48,170,-24), bmK(0.24,0.14,-0.20,0,4,-46,12,18,38,34,180,-18),
        bmK(0.50,0.36,-0.04,0,4,32,-2,104,112,14,180,0), bmK(0.74,0.32,-0.06,0,4,-12,4,88,122,52,-45,-22),
        bmK(1.00,0,-0.06,0,4,-28,6,34,46,48,170,-24)
    ],
    gs01_colossal_cleave: [
        bmK(0.00,-0.04,-0.06,0,4,-18,6,56,74,48,-90,-30), bmK(0.28,0.06,-0.14,0,8,-56,8,-12,88,36,-90,-38),
        bmK(0.52,0.38,-0.12,0,10,16,10,86,84,10,-90,0), bmK(0.74,0.42,-0.14,0,10,48,12,144,76,14,-90,0),
        bmK(1.00,-0.04,-0.06,0,4,-18,6,56,74,48,-90,-30)
    ],
    sp01_long_thrust: [
        bmK(0.00,-0.08,-0.06,0,4,-28,6,70,62,78,-90,-6), bmK(0.24,-0.16,-0.10,0,4,-48,6,44,58,104,-90,-6),
        bmK(0.48,0.46,-0.16,0,12,26,12,90,88,6,-90,0), bmK(0.70,0.42,-0.14,0,10,22,10,90,86,10,-90,0),
        bmK(1.00,-0.08,-0.06,0,4,-28,6,70,62,78,-90,-6)
    ],
    sp02_halberd_crescent: [
        bmK(0.00,0,-0.06,0,4,-22,6,50,76,54,-90,-16), bmK(0.26,0.08,-0.12,0,4,-56,6,-14,94,38,-90,-20),
        bmK(0.52,0.36,-0.14,0,10,18,10,88,84,10,-90,0), bmK(0.74,0.38,-0.14,0,4,48,6,146,76,14,-90,0),
        bmK(1.00,0,-0.06,0,4,-22,6,50,76,54,-90,-16)
    ],
    sp03_vault_slam: [
        bmK(0.00,0,-0.04,0,4,-8,6,84,64,56,0,-48), bmK(0.28,0.16,0.28,0,4,-10,-8,90,152,30,0,-66,{ jumpTuck: 0.72 }),
        bmK(0.54,0.44,-0.16,0,12,10,16,90,84,8,0,0), bmK(0.74,0.44,-0.18,0,14,12,16,90,44,12,0,4),
        bmK(1.00,0,-0.04,0,4,-8,6,84,64,56,0,-48)
    ],
    tr01_spin_lunge: [
        bmK(0.00,0,-0.04,0,4,18,6,122,106,64,-90,-28), bmK(0.26,0.14,0.16,175,4,-36,6,12,94,34,-90,-22,{ jumpTuck: 0.42, offHandStyle: 'wing' }),
        bmK(0.52,0.46,-0.16,360,12,28,10,92,88,8,-90,0,{ offHandStyle: 'wing' }), bmK(0.74,0.48,-0.18,360,12,44,12,140,82,12,-90,0,{ offHandStyle: 'wing' }),
        bmK(1.00,0,-0.04,360,4,18,6,122,106,64,-90,-28)
    ],
    tr02_tornado_diag: [
        bmK(0.00,0,-0.04,0,4,24,6,124,112,72,-72,-32), bmK(0.26,0.12,0.06,180,4,-42,6,8,126,38,-70,-24,{ offHandStyle: 'wing' }),
        bmK(0.52,0.34,-0.12,360,4,36,12,108,66,10,-70,0,{ offHandStyle: 'cross' }), bmK(0.74,0.28,-0.08,360,4,32,6,128,48,26,-65,-8),
        bmK(1.00,0,-0.04,360,4,24,6,124,112,72,-72,-32)
    ],
    tr03_aerial_thrust: [
        bmK(0.00,0,-0.04,0,4,-14,6,82,82,42,-90,-12), bmK(0.28,0.18,0.36,-185,4,-40,6,28,96,76,-90,-18,{ jumpTuck: 0.92, offHandStyle: 'wing' }),
        bmK(0.54,0.52,-0.18,-360,14,24,14,90,90,4,-90,0,{ offHandStyle: 'back' }), bmK(0.76,0.48,-0.16,-360,12,22,12,90,88,8,-90,0,{ offHandStyle: 'back' }),
        bmK(1.00,0,-0.04,-360,4,-14,6,82,82,42,-90,-12)
    ],
    tr04_whirlwind_drop: [
        bmK(0.00,0,-0.04,0,4,-16,6,70,76,48,-78,-24), bmK(0.26,0.16,0.28,185,4,-44,6,10,104,38,-75,-24,{ jumpTuck: 0.78, offHandStyle: 'wing' }),
        bmK(0.54,0.40,-0.22,360,16,36,16,106,52,10,-62,0,{ offHandStyle: 'wing' }), bmK(0.76,0.36,-0.20,360,14,46,14,138,42,18,-60,0),
        bmK(1.00,0,-0.04,360,4,-16,6,70,76,48,-78,-24)
    ],
    tr05_jump_cleave: [
        bmK(0.00,0,-0.06,0,4,-18,6,62,84,54,-68,-28), bmK(0.30,0.22,0.38,190,4,-46,6,22,146,34,-62,-32,{ jumpTuck: 0.96, offHandStyle: 'wing' }),
        bmK(0.56,0.46,-0.16,360,14,36,14,106,54,10,-65,0,{ offHandStyle: 'wing' }), bmK(0.78,0.40,-0.12,360,4,38,6,132,44,20,-65,0),
        bmK(1.00,0,-0.06,360,4,-18,6,62,84,54,-68,-28)
    ],
    kn01_floor_reap: [
        bmK(0.00,0,-0.06,0,4,-22,6,58,118,60,-62,-34), bmK(0.24,0.14,-0.16,0,14,-48,16,16,124,38,-62,-28,{ floorPostBlend: 0.45 }),
        bmK(0.50,0.42,-0.32,0,24,28,22,92,44,10,-62,0,{ floorPostBlend: 1.0 }), bmK(0.72,0.44,-0.30,0,22,-26,18,-24,62,12,-58,0,{ floorPostBlend: 0.92 }),
        bmK(1.00,0,-0.06,0,4,-22,6,58,118,60,-62,-34)
    ],
    kn02_kick_drop: [
        bmK(0.00,-0.04,-0.04,0,4,-14,6,68,106,58,-62,-30), bmK(0.26,0.06,0.02,0,-6,-28,-6,28,128,44,-62,-30,{ kickBlend: 1.0, offHandStyle: 'wing' }),
        bmK(0.56,0.44,-0.32,0,24,28,22,96,44,10,-62,0,{ floorPostBlend: 1.0 }), bmK(0.78,0.42,-0.28,0,20,-24,18,-20,58,14,-60,0,{ floorPostBlend: 0.85 }),
        bmK(1.00,-0.04,-0.04,0,4,-14,6,68,106,58,-62,-30)
    ],
    kn03_knee_reap: [
        bmK(0.00,0,-0.04,0,4,-18,6,64,108,56,-62,-28), bmK(0.28,0.14,0.10,185,4,-42,6,20,124,42,-62,-26,{ jumpTuck: 0.65, offHandStyle: 'wing' }),
        bmK(0.56,0.42,-0.24,360,18,34,18,102,40,10,-62,0,{ offHandStyle: 'wing' }), bmK(0.78,0.36,-0.20,360,16,46,6,136,34,18,-60,0),
        bmK(1.00,0,-0.04,360,4,-18,6,64,108,56,-62,-28)
    ],
    kn04_heavy_descend: [
        bmK(0.00,0,-0.06,0,4,-20,6,56,118,54,-62,-34), bmK(0.24,0.10,-0.10,0,4,-48,6,14,136,36,-62,-32,{ offHandStyle: 'wing' }),
        bmK(0.52,0.38,-0.24,0,18,32,16,102,44,10,-62,0,{ offHandStyle: 'wing' }), bmK(0.74,0.36,-0.22,0,16,44,6,136,34,16,-62,0),
        bmK(1.00,0,-0.06,0,4,-20,6,56,118,54,-62,-34)
    ],
    rs01_full_array: [
        bmK(0.00,-0.04,-0.06,0,4,-26,6,26,42,40,-84,-22), bmK(0.24,0.24,-0.22,0,14,32,12,114,62,10,-88,0,{ offHandStyle: 'wing' }),
        bmK(0.48,0.30,0.04,210,4,-38,6,44,152,22,-60,-26,{ offHandStyle: 'wing' }), bmK(0.72,0.54,-0.20,360,16,38,14,104,74,8,-90,0,{ offHandStyle: 'wing' }),
        bmK(0.86,0.52,-0.18,360,14,-30,6,-26,76,12,85,0,{ offHandStyle: 'wing' }), bmK(1.00,-0.04,-0.06,360,4,-26,6,26,42,40,-84,-22)
    ],
    rs02_low_lunge: [
        bmK(0.00,-0.04,-0.04,0,4,-30,6,18,36,36,-84,-22), bmK(0.24,0.08,-0.16,0,12,-48,6,-8,48,28,-88,-24),
        bmK(0.50,0.40,-0.22,0,16,34,14,108,60,8,-88,0,{ offHandStyle: 'wing' }), bmK(0.74,0.36,-0.18,0,12,44,6,138,54,16,-85,0),
        bmK(1.00,-0.04,-0.04,0,4,-30,6,18,36,36,-84,-22)
    ],
    rs03_overhead_windmill: [
        bmK(0.00,0,-0.04,0,4,-18,6,56,96,44,-68,-28), bmK(0.28,0.14,0.06,185,4,-40,6,44,154,22,-62,-30,{ offHandStyle: 'wing' }),
        bmK(0.54,0.38,-0.14,360,12,36,12,104,64,8,-72,0,{ offHandStyle: 'wing' }), bmK(0.76,0.32,-0.10,360,4,42,6,134,50,18,-70,0),
        bmK(1.00,0,-0.04,360,4,-18,6,56,96,44,-68,-28)
    ],
    rs04_wingspan_cut: [
        bmK(0.00,0,-0.04,0,4,24,6,124,88,52,90,-24), bmK(0.24,0.12,-0.12,0,4,42,6,142,92,38,90,-26,{ offHandStyle: 'cross' }),
        bmK(0.52,0.48,-0.22,0,16,-20,14,76,80,8,90,0,{ offHandStyle: 'wing' }), bmK(0.76,0.50,-0.20,0,14,-42,12,-28,74,10,90,0,{ offHandStyle: 'wing' }),
        bmK(1.00,0,-0.04,0,4,24,6,124,88,52,90,-24)
    ],
    cleave: [
        bmK(0.00,0,-0.04,0,4,-16,6,56,78,48,-90,-26), bmK(0.24,0.06,-0.08,0,4,-50,6,-10,90,34,-90,-32,{ offHandStyle: 'wing' }),
        bmK(0.50,0.30,-0.10,0,8,18,10,88,86,8,-90,0,{ offHandStyle: 'wing' }), bmK(0.72,0.32,-0.10,0,4,46,6,144,78,14,-90,0),
        bmK(1.00,0,-0.04,0,4,-16,6,56,78,48,-90,-26)
    ],
    diagonal: [
        bmK(0.00,0,-0.04,0,4,-16,6,58,106,52,-66,-32), bmK(0.24,0.08,-0.04,0,4,-46,6,12,136,36,-66,-34,{ offHandStyle: 'wing' }),
        bmK(0.50,0.32,-0.12,0,10,22,12,94,76,8,-66,0,{ offHandStyle: 'wing' }), bmK(0.72,0.34,-0.14,0,4,44,6,140,44,14,-66,0),
        bmK(1.00,0,-0.04,0,4,-16,6,58,106,52,-66,-32)
    ],
    overhead: [
        bmK(0.00,0,-0.04,0,4,-6,6,84,66,54,0,-58), bmK(0.26,0.06,0.02,0,4,-10,-6,90,152,36,0,-76,{ offHandStyle: 'wing' }),
        bmK(0.50,0.34,-0.12,0,10,8,14,90,88,8,0,0,{ offHandStyle: 'wing' }), bmK(0.72,0.36,-0.14,0,4,12,14,90,40,12,0,4),
        bmK(1.00,0,-0.04,0,4,-6,6,84,66,54,0,-58)
    ],
    thrust: [
        bmK(0.00,-0.04,-0.04,0,4,-22,6,76,66,74,-90,-12), bmK(0.22,-0.10,-0.08,0,4,-40,6,52,64,98,-90,-8),
        bmK(0.46,0.44,-0.14,0,12,24,12,90,88,4,-90,0,{ offHandStyle: 'back' }), bmK(0.68,0.42,-0.12,0,10,20,10,90,86,8,-90,0,{ offHandStyle: 'back' }),
        bmK(1.00,-0.04,-0.04,0,4,-22,6,76,66,74,-90,-12)
    ]
};
const BM_POSE_FIELDS = [
    'rootX', 'rootY', 'rootZ', 'rootSpinYaw', 'rootPitch',
    'thoraxYaw', 'thoraxRoll', 'thoraxPitch',
    'armPlane', 'armElev', 'humTwist', 'elbowFlex',
    'forearmRoll', 'wristDev', 'wristFlex',
    'jumpTuck', 'kickBlend', 'floorPostBlend'
];

function bmClamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function bmLerp(a, b, t) { return a + (b - a) * t; }
function bmCatmull(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function getBiomechEffectiveDuration(attackKey, weightProfile = 'heavy') {
    const atk = BIOMECH_ATTACK_LIBRARY[attackKey] || BIOMECH_ATTACK_LIBRARY.vh01_vertical_advance;
    const prof = BIOMECH_WEIGHT_PROFILES[weightProfile] || BIOMECH_WEIGHT_PROFILES.heavy;
    const cls = BIOMECH_WEAPON_CLASSES[atk.weaponClass] || BIOMECH_WEAPON_CLASSES.sword2h;
    return atk.duration * prof.durationScale * (0.78 + 0.22 * cls.massScale);
}

export function getBiomechFrameData(attackKey, weightProfile = 'heavy', speed = 0.90) {
    const atk = BIOMECH_ATTACK_LIBRARY[attackKey] || BIOMECH_ATTACK_LIBRARY.vh01_vertical_advance;
    const realDur = getBiomechEffectiveDuration(attackKey, weightProfile) / Math.max(0.1, speed);
    const total = Math.round(realDur * 60);
    const startup = Math.max(4, Math.round(total * atk.activeWindow[0]));
    const active = Math.max(4, Math.round(total * (atk.activeWindow[1] - atk.activeWindow[0])));
    const recovery = Math.max(6, total - startup - active);
    return { startup, active, recovery, total, label: `S:${startup}f · A:${active}f · R:${recovery}f` };
}

export function remapHeavyCombatTime(uRaw, atk, heavyWeight = 1.0) {
    const w = bmClamp(heavyWeight, 0, 1.5);
    if (w < 0.02 || !atk?.activeWindow) return uRaw;
    const a0 = atk.activeWindow[0], a1 = atk.activeWindow[1];
    const tStart = bmClamp(a0 + 0.055 * w, 0.14, 0.56);
    const tEnd = bmClamp(a1 - 0.025 * w, tStart + 0.12, 0.88);
    if (uRaw < tStart) return a0 * Math.pow(uRaw / Math.max(1e-4, tStart), 1.0 + 0.45 * w);
    if (uRaw < tEnd) {
        const k = (uRaw - tStart) / Math.max(1e-4, tEnd - tStart);
        const sCurve = k < 0.5 ? 0.5 * Math.pow(2 * k, 1.35) : 1 - 0.5 * Math.pow(2 * (1 - k), 1.65);
        return bmLerp(a0, a1, sCurve);
    }
    return bmLerp(a1, 1, Math.pow((uRaw - tEnd) / Math.max(1e-4, 1 - tEnd), 1.0 + 0.35 * w));
}

export function evalPlateauWindow(u, t0, t1, ramp = 0.075) {
    const r = Math.max(0.02, ramp);
    if (u <= t0 - r || u >= t1 + r) return 0;
    if (u >= t0 && u <= t1) return 1;
    const x = u < t0 ? (u - (t0 - r)) / r : (t1 + r - u) / r;
    return x * x * (3 - 2 * x);
}
export function evalBiomechMeleePose(attackKey, uRaw, cfg = {}) {
    const atk = BIOMECH_ATTACK_LIBRARY[attackKey] || BIOMECH_ATTACK_LIBRARY.vh01_vertical_advance;
    const keys = BIOMECH_KEYFRAMES[attackKey] || BIOMECH_KEYFRAMES.vh01_vertical_advance;
    const heavyWeight = cfg.heavyWeight ?? BIOMECH_CONFIG_DEFAULTS.heavyWeight;
    const xFactorScale = cfg.xFactorScale ?? BIOMECH_CONFIG_DEFAULTS.xFactorScale;
    const arcFlow = cfg.arcFlow ?? BIOMECH_CONFIG_DEFAULTS.arcFlow;
    const tipLead = cfg.tipLead ?? BIOMECH_CONFIG_DEFAULTS.tipLead;
    const rm = cfg.rootMotionEnabled !== false ? 1.0 : 0.0;
    const autoScap = cfg.autoScapula !== false;

    const u = remapHeavyCombatTime(bmClamp(uRaw, 0, 1), atk, heavyWeight);
    const n = keys.length;
    let idx = 0;
    for (let i = 0; i < n - 1; i++) if (u >= keys[i].t) idx = i;
    const k0 = keys[Math.max(0, idx - 1)], k1 = keys[idx], k2 = keys[Math.min(n - 1, idx + 1)], k3 = keys[Math.min(n - 1, idx + 2)];
    const localT = bmClamp((u - k1.t) / Math.max(1e-4, k2.t - k1.t), 0, 1);

    const pose = {};
    for (let f = 0; f < BM_POSE_FIELDS.length; f++) {
        const key = BM_POSE_FIELDS[f];
        pose[key] = bmCatmull(k0[key] || 0, k1[key] || 0, k2[key] || 0, k3[key] || 0, localT);
    }
    const a0 = atk.activeWindow[0], a1 = atk.activeWindow[1];
    const activePlateau = evalPlateauWindow(u, a0, a1, 0.075);
    const isActive = u >= a0 && u <= a1;
    const flowBoost = (arcFlow - 1.0) * activePlateau;
    const isVert = atk.kind === 'vertical_slash', isThrust = atk.kind === 'thrust';

    const armPlane = bmClamp((!isVert && !isThrust) ? 90 + (pose.armPlane - 90) * (1.0 + flowBoost * 0.45) : pose.armPlane, -45, 165);
    const armElev = bmClamp(pose.armElev + (isVert ? flowBoost * 10 : flowBoost * 6), 12, 168);
    const straightElbow = Math.max(4, pose.elbowFlex * (1.0 - 0.55 * bmClamp(flowBoost, 0, 0.6)));
    const elbowFlex = bmClamp(bmLerp(pose.elbowFlex, straightElbow, activePlateau * tipLead), 4, 128);
    const targetRoll = SWEEP_EDGE_ROLL[atk.kind] !== undefined ? SWEEP_EDGE_ROLL[atk.kind] : pose.forearmRoll;
    const forearmRoll = Math.abs(pose.forearmRoll - targetRoll) < 40 ? bmLerp(pose.forearmRoll, targetRoll, activePlateau * 0.85) : pose.forearmRoll;
    const clavElev = autoScap ? Math.max(0, (armElev - 26) * 0.30) : 4;
    const clavProtract = 6 + 18 * activePlateau * bmClamp(arcFlow, 0.7, 1.5);

    return {
        attackKey, atk, uWarped: u, isActive, activePlateau,
        phase: u < a0 ? 'TELEGRAPH' : (u <= a1 ? 'ACTIVE SWEEP' : 'RECOVERY'),
        rootX: pose.rootX * rm, rootY: pose.rootY * rm, rootZ: pose.rootZ * rm,
        rootSpinYaw: pose.rootSpinYaw * rm, rootPitch: pose.rootPitch * (0.45 + 0.55 * rm),
        thoraxYaw: pose.thoraxYaw * xFactorScale, thoraxRoll: pose.thoraxRoll, thoraxPitch: pose.thoraxPitch,
        clavElev, clavProtract, armPlane, armElev, humTwist: pose.humTwist, elbowFlex, forearmRoll,
        wristDev: bmLerp(pose.wristDev, 0, activePlateau * tipLead),
        wristFlex: pose.wristFlex * (1.0 - activePlateau),
        jumpTuck: pose.jumpTuck * rm, kickBlend: pose.kickBlend * rm, floorPostBlend: pose.floorPostBlend * rm,
        offHandStyle: k1.offHandStyle || 'frame', sameSideLead: Boolean(atk.sameSideLead),
        combinedYaw: pose.rootSpinYaw * rm + pose.thoraxYaw * xFactorScale + armPlane + armElev * (isVert ? 1.2 : 0.35)
    };
}
export function stepWeaponMassAndParrySpring(sp, dt, { yawDelta = 0, isActive = false, inertiaScale = 0.85, massScale = 1.0 } = {}) {
    if (!sp || !(dt > 0)) return sp;
    const parryAcc = -140 * (sp.parryOffset || 0) - 16 * (sp.parryVel || 0);
    sp.parryVel = (sp.parryVel || 0) + parryAcc * dt;
    sp.parryOffset = bmClamp((sp.parryOffset || 0) + sp.parryVel * dt, -0.75, 0.75);

    const lagDrive = -bmClamp(yawDelta * 0.014, -0.18, 0.18) * inertiaScale * massScale;
    const k = isActive ? 260 : 165, c = isActive ? 26 : 18;
    const lagAcc = k * (lagDrive - (sp.bladeLagAngle || 0)) - c * (sp.bladeLagVel || 0);
    sp.bladeLagVel = (sp.bladeLagVel || 0) + lagAcc * dt;
    sp.bladeLagAngle = bmClamp((sp.bladeLagAngle || 0) + sp.bladeLagVel * dt, -0.075, 0.075);
    return sp;
}

export function computeKenshiBlockStats(meleeDef = 20, opts = {}) {
    const def = bmClamp(Number(meleeDef) || 0, 0, 200);
    const att = bmClamp(Number(opts.attackerAtt ?? 20) || 0, 0, 200);
    const weaponType = opts.weaponType || 'sword_1h';
    const offHandType = opts.offHandType || 'none';
    const recentBlockCount = Math.max(0, Number(opts.recentBlockCount || 0));
    const shieldSkillPts = bmClamp(Number(opts.shieldSkillPoints ?? opts.shieldSkillPts ?? 0) || 0, 0, 200);

    // Piecewise anchor curve across 0..200 MELEE_DEF:
    // 0 -> 0.28, 20 -> 0.43, 90 -> 0.68, 150 -> 0.90, 200 -> 0.97
    const knots = [
        [0,   0.28, 0.28],
        [20,  0.43, 0.32],
        [90,  0.68, 0.68],
        [150, 0.90, 0.94],
        [200, 0.97, 0.98]
    ];
    let baseChance = knots[0][1];
    let consistency = knots[0][2];
    for (let i = 0; i < knots.length - 1; i++) {
        const [x0, c0, k0] = knots[i];
        const [x1, c1, k1] = knots[i + 1];
        if (def <= x1) {
            const u = (def - x0) / Math.max(1, x1 - x0);
            const s = u * u * (3 - 2 * u);
            baseChance = bmLerp(c0, c1, u * 0.65 + s * 0.35);
            consistency = bmLerp(k0, k1, u * 0.65 + s * 0.35);
            break;
        }
    }

    const tierLabel = def >= 185 ? 'Grandmaster'
        : (def >= 150 ? 'Master'
            : (def >= 100 ? 'Veteran'
                : (def >= 60 ? 'Seasoned'
                    : (def >= 30 ? 'Apprentice' : 'Novice'))));

    const skillDiff = (def - att) * 0.0032;

    let weaponBonus = 0;
    if (weaponType === 'sword_1h' || weaponType === 'sword_2h') weaponBonus += 0.05;
    else if (weaponType === 'spear') weaponBonus += 0.03;
    else if (weaponType === 'dagger_1h') weaponBonus += 0.01;
    else if (weaponType === 'axe_1h' || weaponType === 'axe_2h' || weaponType === 'warhammer_2h') weaponBonus -= 0.03;
    else if (weaponType === 'unarmed') weaponBonus -= 0.18;

    if (offHandType === 'shield') weaponBonus += 0.14;
    else if (offHandType === 'dagger') weaponBonus += 0.07;
    if (shieldSkillPts > 0) weaponBonus += Math.min(0.10, (shieldSkillPts / 200) * 0.10);

    const lArmSev = Boolean(opts.lArmSevered || (opts.lArmHp !== undefined && opts.lArmHp <= -100));
    const rArmSev = Boolean(opts.rArmSevered || (opts.rArmHp !== undefined && opts.rArmHp <= -100));
    const lArmHp = lArmSev ? 0 : bmClamp(Number(opts.lArmHp ?? 100), 0, 100);
    const rArmHp = rArmSev ? 0 : bmClamp(Number(opts.rArmHp ?? 100), 0, 100);

    let limbPenalty = 0;
    if (lArmSev && rArmSev) {
        limbPenalty = -2.0;
    } else {
        if (rArmSev) limbPenalty -= 0.35;
        else if (rArmHp < 100) limbPenalty -= ((100 - rArmHp) / 100) * 0.22;
        if (lArmSev) limbPenalty -= (weaponType === 'sword_2h' || weaponType === 'axe_2h' || weaponType === 'warhammer_2h' || weaponType === 'spear') ? 0.24 : 0.12;
        else if (lArmHp < 100) limbPenalty -= ((100 - lArmHp) / 100) * 0.14;
    }

    // Kenshi crowd-overwhelm decay: 15% per consecutive block at novice -> 5% at master (150+)
    const multiPenaltyPerHit = bmLerp(0.15, 0.05, bmClamp(def / 150, 0, 1));
    const crowdPenalty = recentBlockCount * multiPenaltyPerHit;

    // no guard is certain: past 70% each further gain counts for less, and 92% is never reached
    // a wounded arm is taken off what is left after that, so it always costs its full share
    const raw = baseChance + skillDiff + weaponBonus - crowdPenalty;
    const sound = raw <= 0.70 ? raw : 0.70 + 0.22 * (1 - Math.exp(-(raw - 0.70) / 0.22));
    const effectiveChance = (lArmSev && rArmSev) ? 0 : bmClamp(sound + limbPenalty, 0.05, 0.92);

    const cleanParryRatio = bmClamp(0.44 + 0.50 * consistency, 0.44, 0.94);
    const cleanBlockThreshold = effectiveChance * cleanParryRatio;
    const lerpRate = bmLerp(9.5, 30.5, bmClamp((consistency - 0.28) / 0.70, 0, 1));
    const jitterAmp = bmLerp(0.085, 0.004, bmClamp((consistency - 0.28) / 0.70, 0, 1));
    const counterWindowSec = bmLerp(0.28, 0.72, consistency);
    const staminaCost = Math.max(4, Math.round(bmLerp(14, 6, consistency)));

    return {
        meleeDef: def, attackerAtt: att, tierLabel,
        baseChance, consistency, skillDiff, weaponBonus, limbPenalty,
        multiPenaltyPerHit, crowdPenalty, effectiveChance, cleanBlockThreshold,
        lerpRate, jitterAmp, counterWindowSec, staminaCost
    };
}

export function evaluateKenshiBlockAttempt(opts = {}) {
    const incomingDamage = Math.max(0, Number(opts.incomingDamage ?? 14));
    const defenderStamina = Number(opts.defenderStamina ?? 100);
    const defenderBusy = Boolean(opts.defenderBusy);
    const stats = computeKenshiBlockStats(opts.defenderDef ?? 20, opts);
    const roll = (opts.roll !== undefined && opts.roll !== null) ? bmClamp(Number(opts.roll), 0, 1) : Math.random();

    // Opponent-relative Kenshi XP scaling: blocking stronger foes yields up to 3.0x XP
    const oppRatio = bmClamp((stats.attackerAtt + 15) / (stats.meleeDef + 15), 0.45, 3.0);
    const baseXp = 1.25 * oppRatio;

    if (defenderBusy) {
        return {
            outcome: 'CAUGHT_MID_SWING',
            blocked: false, cleanParry: false, partial: false, guardBroken: false, caughtMidSwing: true,
            damage: incomingDamage, damageMitigated: 0, staminaDrain: 0,
            counterWindowOpen: false, counterWindowSec: 0,
            xpGain: Number((baseXp * 0.25).toFixed(2)), stats, roll
        };
    }

    if (stats.effectiveChance <= 0 || defenderStamina < stats.staminaCost * 0.5) {
        const drain = Math.min(Math.max(0, defenderStamina), stats.staminaCost);
        return {
            outcome: 'GUARD_BROKEN',
            blocked: false, cleanParry: false, partial: false, guardBroken: true, caughtMidSwing: false,
            damage: incomingDamage, damageMitigated: 0, staminaDrain: drain,
            counterWindowOpen: false, counterWindowSec: 0,
            xpGain: Number((baseXp * 0.45).toFixed(2)), stats, roll
        };
    }

    if (roll <= stats.cleanBlockThreshold) {
        return {
            outcome: 'BLOCKED',
            blocked: true, cleanParry: true, partial: false, guardBroken: false, caughtMidSwing: false,
            damage: 0, damageMitigated: incomingDamage, staminaDrain: stats.staminaCost,
            counterWindowOpen: true, counterWindowSec: Number(stats.counterWindowSec.toFixed(2)),
            xpGain: Number(baseXp.toFixed(2)), stats, roll
        };
    }

    if (roll <= stats.effectiveChance) {
        const absorb = bmClamp(stats.consistency * 0.85, 0.20, 0.88);
        const partialDmg = incomingDamage > 0 ? Math.max(1, Math.round(incomingDamage * (1 - absorb))) : 0;
        return {
            outcome: 'PARTIAL_BLOCK',
            blocked: true, cleanParry: false, partial: true, guardBroken: false, caughtMidSwing: false,
            damage: partialDmg, damageMitigated: Math.max(0, incomingDamage - partialDmg),
            staminaDrain: Math.round(stats.staminaCost * 1.35),
            counterWindowOpen: false, counterWindowSec: 0,
            xpGain: Number((baseXp * 0.75).toFixed(2)), stats, roll
        };
    }

    return {
        outcome: 'GUARD_BROKEN',
        blocked: false, cleanParry: false, partial: false, guardBroken: true, caughtMidSwing: false,
        damage: incomingDamage, damageMitigated: 0, staminaDrain: Math.round(stats.staminaCost * 0.75),
        counterWindowOpen: false, counterWindowSec: 0,
        xpGain: Number((baseXp * 0.40).toFixed(2)), stats, roll
    };
}

export function computeAutoBlockGuardZone(attackKind = 'slash', incomingRelY = 1.15, meleeDef = 50) {
    const stats = computeKenshiBlockStats(meleeDef);
    const postureScale = bmLerp(0.65, 1.12, stats.consistency);
    if (attackKind === 'vertical_slash' || incomingRelY > 1.48) {
        return {
            zone: 'HIGH_ROOF_KRON', guardOffsetY: 1.44, guardPitch: -0.35, guardRoll: 0.92,
            torsoTurnRad: -0.22 * postureScale, pelvisDrop: 0.045 * postureScale, braceRecoil: 0.08 * postureScale
        };
    }
    if (attackKind === 'low_slash' || incomingRelY < 0.72) {
        return {
            zone: 'LOW_HANGING', guardOffsetY: 0.76, guardPitch: 0.32, guardRoll: 0.55,
            torsoTurnRad: 0.30 * postureScale, pelvisDrop: 0.145 * postureScale, braceRecoil: 0.11 * postureScale
        };
    }
    if (attackKind === 'thrust') {
        return {
            zone: 'THRUST_DEFLECT', guardOffsetY: 1.14, guardPitch: 0.10, guardRoll: 0.62,
            torsoTurnRad: 0.44 * postureScale, pelvisDrop: 0.085 * postureScale, braceRecoil: 0.12 * postureScale
        };
    }
    if (attackKind === 'upper_launch') {
        return {
            zone: 'MID_LOW_CROSS', guardOffsetY: 0.96, guardPitch: 0.12, guardRoll: 0.78,
            torsoTurnRad: 0.28 * postureScale, pelvisDrop: 0.115 * postureScale, braceRecoil: 0.10 * postureScale
        };
    }
    return {
        zone: 'SIDE_PARRY', guardOffsetY: 1.16, guardPitch: 0.05, guardRoll: 0.25,
        torsoTurnRad: 0.34 * postureScale, pelvisDrop: 0.078 * postureScale, braceRecoil: 0.09 * postureScale
    };
}

export function evaluateSteelClash(pBase, pTip, gBase, gTip, radius = 0.18) {
    if (!pBase || !pTip || !gBase || !gTip) return { clashed: false, dist: Infinity };
    const ux = pTip.x - pBase.x, uy = pTip.y - pBase.y, uz = pTip.z - pBase.z;
    const vx = gTip.x - gBase.x, vy = gTip.y - gBase.y, vz = gTip.z - gBase.z;
    const wx = pBase.x - gBase.x, wy = pBase.y - gBase.y, wz = pBase.z - gBase.z;
    const a = ux * ux + uy * uy + uz * uz;
    const b = ux * vx + uy * vy + uz * vz;
    const c = vx * vx + vy * vy + vz * vz;
    const d = ux * wx + uy * wy + uz * wz;
    const e = vx * wx + vy * wy + vz * wz;
    const denom = a * c - b * b;
    let sc = 0, tc = 0;
    if (denom < 1e-6) {
        tc = c > 1e-6 ? bmClamp(e / c, 0, 1) : 0;
    } else {
        sc = bmClamp((b * e - c * d) / denom, 0, 1);
        tc = bmClamp((a * e - b * d) / denom, 0, 1);
    }
    const c1x = pBase.x + ux * sc, c1y = pBase.y + uy * sc, c1z = pBase.z + uz * sc;
    const c2x = gBase.x + vx * tc, c2y = gBase.y + vy * tc, c2z = gBase.z + vz * tc;
    const dist = Math.hypot(c1x - c2x, c1y - c2y, c1z - c2z);
    if (dist > radius) return { clashed: false, dist };
    return {
        clashed: true,
        dist,
        zone: tc < 0.45 ? 'FORTE' : 'FOIBLE',
        playerParam: sc,
        guardParam: tc,
        point: { x: 0.5 * (c1x + c2x), y: 0.5 * (c1y + c2y), z: 0.5 * (c1z + c2z) }
    };
}

export function computeTipLeadMetrics(basePos, tipPos, tipVelVec, kind = 'slash') {
    if (!basePos || !tipPos || !tipVelVec) return { tipSpeed: 0, tipLeadScore: 100 };
    const bx = tipPos.x - basePos.x, by = tipPos.y - basePos.y, bz = tipPos.z - basePos.z;
    const bLen = Math.hypot(bx, by, bz) || 1;
    const tipSpeed = Math.hypot(tipVelVec.x || 0, tipVelVec.y || 0, tipVelVec.z || 0);
    if (tipSpeed < 0.22) return { tipSpeed, tipLeadScore: 100 };
    const dot = ((bx / bLen) * tipVelVec.x + (by / bLen) * tipVelVec.y + (bz / bLen) * tipVelVec.z) / tipSpeed;
    const align = kind === 'thrust' ? Math.abs(dot) : Math.sqrt(Math.max(0, 1 - dot * dot));
    return { tipSpeed, tipLeadScore: Math.round(bmClamp(align * 100, 0, 100)) };
}

export function computeBallisticTrajectory(muzzlePos, muzzleDir, muzzleVel = 24, gravity = 9.8, steps = 40, dtStep = 0.035) {
    const pts = [];
    for (let i = 0; i < steps; i++) {
        const t = i * dtStep;
        pts.push({
            x: (muzzlePos?.x || 0) + (muzzleDir?.x || 0) * muzzleVel * t,
            y: Math.max(0.01, (muzzlePos?.y || 1.2) + (muzzleDir?.y || 0) * muzzleVel * t - 0.5 * gravity * t * t),
            z: (muzzlePos?.z || 0) + (muzzleDir?.z || 1) * muzzleVel * t
        });
    }
    return pts;
}

export const BiomechMeleeEngine = {
    WEAPON_CLASSES: BIOMECH_WEAPON_CLASSES,
    WEIGHT_PROFILES: BIOMECH_WEIGHT_PROFILES,
    SWEEP_EDGE_ROLL,
    DEFAULTS: BIOMECH_CONFIG_DEFAULTS,
    ATTACK_LIBRARY: BIOMECH_ATTACK_LIBRARY,
    KEYFRAMES: BIOMECH_KEYFRAMES,
    getBiomechEffectiveDuration,
    getBiomechFrameData,
    remapHeavyCombatTime,
    evalPlateauWindow,
    evalBiomechMeleePose,
    stepWeaponMassAndParrySpring,
    computeKenshiBlockStats,
    evaluateKenshiBlockAttempt,
    computeAutoBlockGuardZone,
    evaluateSteelClash,
    computeTipLeadMetrics,
    computeBallisticTrajectory
};

export default BiomechMeleeEngine;
