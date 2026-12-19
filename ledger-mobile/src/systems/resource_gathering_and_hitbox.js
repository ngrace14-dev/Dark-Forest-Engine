// ============================================================================
// Dark Forest Engine - Resource Gathering, Hitbox/Hurtbox, Parry & Boss Kernel
// Pure-JS, Zero-DOM, Zero-Three.js Headless Simulation Module
// File: src/systems/resource_gathering_and_hitbox.js
// ============================================================================

export const GATHERING_NODE_TYPES = Object.freeze({
    ironwood: {
        id: 'ironwood', name: 'Ironwood Heartwood', canonicalCommodity: 'ironbark_dust',
        yieldItem: 'Ironwood Bark', house: 'oakheart',
        color: 0x65a30d, emissive: 0x3f6212, rockColor: 0x574c3e, shape: 'nugget',
        maxHp: 100, maxHits: 4, talliesReward: 12
    },
    pale_cap: {
        id: 'pale_cap', name: 'Pale-Cap Mushroom', canonicalCommodity: 'pale_cap_extract',
        yieldItem: 'Pale-Cap Binder', house: 'bleak',
        color: 0x67e8f9, emissive: 0x0891b2, rockColor: 0x475569, shape: 'crystal',
        maxHp: 100, maxHits: 4, talliesReward: 14
    },
    siphon_vine: {
        id: 'siphon_vine', name: 'Siphon-Vine Tendril', canonicalCommodity: 'siphon_vine_resin',
        yieldItem: 'Cold Vine Resin', house: 'widow',
        color: 0xa855f7, emissive: 0x7e22ce, rockColor: 0x4c445c, shape: 'crystal',
        maxHp: 100, maxHits: 4, talliesReward: 15
    },
    swamp_root: {
        id: 'swamp_root', name: 'Mire Swamp-Root', canonicalCommodity: 'slag_weevil_fluid',
        yieldItem: 'Toxic Root Extract', house: 'mire',
        color: 0x22c55e, emissive: 0x15803d, rockColor: 0x3f4d43, shape: 'nugget',
        maxHp: 100, maxHits: 4, talliesReward: 13
    },
    basalt_tablet: {
        id: 'basalt_tablet', name: 'Basalt Runic Outcrop', canonicalCommodity: 'basalt_tablets',
        yieldItem: 'Basalt Tablet', house: 'terminus',
        color: 0xfbbf24, emissive: 0xd97706, rockColor: 0x334155, shape: 'ruby',
        maxHp: 120, maxHits: 5, talliesReward: 18
    },
    cyan: {
        id: 'cyan', name: 'Cyan Crystal', canonicalCommodity: 'pale_cap_extract',
        yieldItem: 'Cyan Crystal', house: 'bleak',
        color: 0x22d3ee, emissive: 0x06b6d4, rockColor: 0x7c8594, shape: 'crystal',
        maxHp: 100, maxHits: 5, talliesReward: 10
    },
    gold: {
        id: 'gold', name: 'Gold Vein', canonicalCommodity: 'ironbark_dust',
        yieldItem: 'Gold Nugget', house: 'oakheart',
        color: 0xfbbf24, emissive: 0xd97706, rockColor: 0x73706a, shape: 'nugget',
        maxHp: 100, maxHits: 5, talliesReward: 14
    },
    amethyst: {
        id: 'amethyst', name: 'Amethyst Geode', canonicalCommodity: 'siphon_vine_resin',
        yieldItem: 'Amethyst Shard', house: 'widow',
        color: 0xc084fc, emissive: 0x9333ea, rockColor: 0x6b667d, shape: 'crystal',
        maxHp: 100, maxHits: 5, talliesReward: 16
    },
    ruby: {
        id: 'ruby', name: 'Ruby Core', canonicalCommodity: 'basalt_tablets',
        yieldItem: 'Ruby Core', house: 'terminus',
        color: 0xf43f5e, emissive: 0x9f1239, rockColor: 0x5c1824, shape: 'ruby',
        maxHp: 100, maxHits: 5, talliesReward: 20
    }
});

export const UPDATE5_DEFAULT_LAYERS = Object.freeze({
    cracks: true, chips: true, sound: true, shake: true, breakLoot: true, oreGlints: true,
    hitboxes: false, freezeFlash: true, impactFrame: false, pushback: true,
    splatter: true, healthBar: true, mercyFrames: false, lowHealth: true, finalCinematic: true,
    parryTell: true, parryWindow: true, parryFreeze: true, parrySparks: true,
    parrySound: true, parryStagger: true, parryCounter: true, parryPerfect: true,
    bossPhaseMarkers: true, bossTransition: true, bossCoreBeam: true, bossMinions: true,
    bossTwist: true, bossDesperation: true, bossRetry: true, bossMercy: true,
    bossFinalHit: true, bossDeath: true, bossReward: true
});

export function computeCrackStage(hp, maxHp) {
    const safeMax = Math.max(1, maxHp || 100);
    const dmgFrac = 1 - Math.max(0, hp) / safeMax;
    if (dmgFrac >= 0.72) return 3;
    if (dmgFrac >= 0.42) return 2;
    if (dmgFrac > 0.05) return 1;
    return 0;
}


export function computeWeaponHitboxAabb(attackerPos, heading = 0, opts = {}) {
    const reach = opts.reach ?? 1.45;
    const halfW = opts.halfWidth ?? 0.65;
    const halfH = opts.halfHeight ?? 0.75;
    const cx = (attackerPos?.x || 0) + Math.sin(heading) * reach;
    const cy = (attackerPos?.y || 0) + (opts.heightOffset ?? 0.95);
    const cz = (attackerPos?.z || 0) + Math.cos(heading) * reach;
    return {
        minX: cx - halfW, maxX: cx + halfW,
        minY: cy - halfH, maxY: cy + halfH,
        minZ: cz - halfW, maxZ: cz + halfW,
        center: { x: cx, y: cy, z: cz }
    };
}

export function computeEntityHurtboxAabb(pos, radius = 0.68, height = 1.65) {
    const x = pos?.x || 0;
    const y = pos?.y || 0;
    const z = pos?.z || 0;
    return {
        minX: x - radius, maxX: x + radius,
        minY: y, maxY: y + height,
        minZ: z - radius, maxZ: z + radius,
        center: { x, y: y + height * 0.5, z }
    };
}

export function aabbOverlap3D(a, b) {
    if (!a || !b) return false;
    return (
        a.minX <= b.maxX && a.maxX >= b.minX &&
        a.minY <= b.maxY && a.maxY >= b.minY &&
        a.minZ <= b.maxZ && a.maxZ >= b.minZ
    );
}

export function evaluateMeleeHitbox(strikeOpts = {}, targets = []) {
    const pos = strikeOpts.pos || { x: 0, y: 0, z: 0 };
    const heading = strikeOpts.heading ?? 0;
    const reach = strikeOpts.reach ?? 1.55;
    const maxAngleCos = strikeOpts.maxAngleCos ?? -0.25;
    const hitbox = computeWeaponHitboxAabb(pos, heading, {
        reach,
        halfWidth: strikeOpts.halfWidth ?? 1.25,
        halfHeight: strikeOpts.halfHeight ?? 1.2
    });
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const hits = [];

    for (const t of targets) {
        if (!t || t.harvested || t.isKO || t.dead) continue;
        const tx = t.x ?? t.pos?.x ?? 0;
        const ty = t.y ?? t.pos?.y ?? 0;
        const tz = t.z ?? t.pos?.z ?? 0;
        const hurtbox = computeEntityHurtboxAabb({ x: tx, y: ty, z: tz }, t.radius ?? 0.85, t.height ?? 1.85);
        const dx = tx - (pos.x || 0);
        const dz = tz - (pos.z || 0);
        const dist = Math.hypot(dx, dz);
        const nx = dist > 1e-4 ? dx / dist : fwdX;
        const nz = dist > 1e-4 ? dz / dist : fwdZ;
        const dot = nx * fwdX + nz * fwdZ;
        const overlaps = aabbOverlap3D(hitbox, hurtbox) || (dist <= (strikeOpts.maxDist ?? (reach + 1.1)) && dot >= maxAngleCos);
        if (overlaps) {
            hits.push({ target: t, dist, dirX: nx, dirZ: nz, hitbox, hurtbox });
        }
    }
    hits.sort((a, b) => a.dist - b.dist);
    return { hitbox, hits, primaryHit: hits[0] || null };
}

export function createResourceNodeState(typeId = 'ironwood', opts = {}) {
    const cfg = GATHERING_NODE_TYPES[typeId] || GATHERING_NODE_TYPES.ironwood;
    const maxHp = opts.maxHp ?? cfg.maxHp ?? 100;
    return {
        id: opts.id || `${cfg.id}_${Math.round(opts.x || 0)}_${Math.round(opts.z || 0)}`,
        typeId: cfg.id,
        name: opts.name || cfg.name,
        canonicalCommodity: cfg.canonicalCommodity,
        yieldItem: opts.yieldItem || cfg.yieldItem,
        house: opts.house || cfg.house,
        x: opts.x ?? 0,
        y: opts.y ?? 0,
        z: opts.z ?? 0,
        hp: opts.hp ?? maxHp,
        maxHp,
        maxHits: opts.maxHits ?? cfg.maxHits ?? 4,
        crackStage: computeCrackStage(opts.hp ?? maxHp, maxHp),
        mercyTimer: 0,
        harvested: false,
        talliesReward: opts.talliesReward ?? cfg.talliesReward ?? 10
    };
}

export function applyGatheringStrike(nodeState, opts = {}) {
    if (!nodeState || nodeState.harvested) {
        return { hit: false, broken: false, immune: false, crackStage: 3, damage: 0 };
    }
    const layers = opts.layers || UPDATE5_DEFAULT_LAYERS;
    if (layers.mercyFrames && (nodeState.mercyTimer || 0) > 0) {
        return { hit: false, broken: false, immune: true, crackStage: nodeState.crackStage || 0, damage: 0 };
    }
    const maxHp = Math.max(1, nodeState.maxHp || 100);
    const perHit = Math.ceil(maxHp / Math.max(1, nodeState.maxHits || 4));
    const dmg = opts.damage ?? perHit;
    nodeState.hp = Math.max(0, (nodeState.hp ?? maxHp) - dmg);
    const broken = nodeState.hp <= 0;
    nodeState.crackStage = layers.cracks ? computeCrackStage(nodeState.hp, maxHp) : 0;
    const progress = 1 - nodeState.hp / maxHp;
    if (broken) nodeState.harvested = true;
    else if (layers.mercyFrames) nodeState.mercyTimer = opts.mercyDuration ?? 0.35;

    return {
        hit: true,
        broken,
        immune: false,
        damage: dmg,
        hp: nodeState.hp,
        maxHp,
        hpFrac: nodeState.hp / maxHp,
        crackStage: nodeState.crackStage,
        clinkPitch: Number((1 + progress * 0.35).toFixed(3)),
        chipCount: layers.chips ? (broken ? 14 : 7) : 0,
        hitstopSec: layers.freezeFlash ? (broken ? 0.14 : 0.055) : 0,
        impactFrames: layers.impactFrame ? 2 : 0,
        shakeKick: layers.shake ? (broken ? 0.24 : 0.12) : 0,
        loot: broken && layers.breakLoot ? {
            typeId: nodeState.typeId,
            yieldItem: nodeState.yieldItem,
            canonicalCommodity: nodeState.canonicalCommodity,
            tallies: nodeState.talliesReward || 10
        } : null
    };
}

export function evaluateHitReaction(targetState, opts = {}) {
    if (!targetState) return { applied: false, immune: false };
    const layers = opts.layers || UPDATE5_DEFAULT_LAYERS;
    if (layers.mercyFrames && (targetState.mercyTimer || 0) > 0) {
        return { applied: false, immune: true, damage: 0 };
    }
    const maxHp = Math.max(1, targetState.maxHp || 100);
    const prevHp = targetState.hp ?? maxHp;
    const rawDmg = opts.damage ?? 25;
    const nextHp = Math.max(0, prevHp - rawDmg);
    const isFinal = nextHp <= 0;
    targetState.hp = nextHp;
    if (!isFinal && layers.mercyFrames) {
        targetState.mercyTimer = opts.mercyDuration ?? 1.0;
    }
    const kbScale = layers.pushback ? (opts.knockbackScale ?? 3.6) : 0;
    const dirX = opts.dirX ?? 1;
    const dirZ = opts.dirZ ?? 0;

    return {
        applied: true,
        immune: false,
        damage: rawDmg,
        hp: nextHp,
        maxHp,
        hpFrac: nextHp / maxHp,
        isFinal,
        lowHealth: layers.lowHealth && nextHp > 0 && (nextHp / maxHp) <= 0.30,
        hitstopSec: layers.freezeFlash ? (isFinal ? 0.15 : 0.065) : 0,
        whiteFlashSec: layers.freezeFlash ? 0.095 : 0,
        impactFrames: layers.impactFrame ? (isFinal ? 3 : 2) : 0,
        knockback: { vx: dirX * kbScale, vz: dirZ * kbScale, recoilTilt: layers.pushback ? -0.32 : 0 },
        splatterCount: layers.splatter ? 10 : 0,
        finalCinematic: Boolean(isFinal && layers.finalCinematic)
    };
}

export function evaluateParryWindow(progress, timingMode = 'interactive', skillOpts = null) {
    if (timingMode === 'auto-perfect') return { hit: true, grade: 'perfect', windowZone: 'perfect' };
    if (timingMode === 'auto-normal') return { hit: true, grade: 'normal', windowZone: 'normal' };
    if (timingMode === 'auto-late') return { hit: true, grade: 'late', windowZone: 'late' };
    const p = Number(progress) || 0;
    if (skillOpts && typeof skillOpts === 'object') {
        const def = Math.max(0, Math.min(200, Number(skillOpts.meleeDef ?? 20) || 0));
        const att = Math.max(0, Math.min(200, Number(skillOpts.attackerAtt ?? 20) || 0));
        const diff = def - att;
        const defNorm = def / 200;
        const perfHalf = 0.07 + defNorm * 0.055 + Math.max(-0.025, Math.min(0.035, diff * 0.00025));
        const center = 0.69;
        const perfStart = Math.max(0.42, center - perfHalf);
        const perfEnd = Math.min(0.86, center + perfHalf);
        const earlyCut = Math.max(0.32, 0.52 - defNorm * 0.14 - Math.max(-0.05, Math.min(0.06, diff * 0.0004)));
        const lateEnd = Math.min(0.97, 0.91 + defNorm * 0.05);
        const windowScale = Number(((lateEnd - earlyCut) / 0.43).toFixed(3));
        if (p >= perfStart && p <= perfEnd) return { hit: true, grade: 'perfect', windowZone: 'perfect', meleeDef: def, attackerAtt: att, windowScale };
        if (p >= earlyCut && p < perfStart) return { hit: true, grade: 'normal', windowZone: 'normal', meleeDef: def, attackerAtt: att, windowScale };
        if (p > perfEnd && p <= lateEnd) return { hit: true, grade: 'late', windowZone: 'late', meleeDef: def, attackerAtt: att, windowScale };
        return { hit: false, grade: p < earlyCut ? 'early' : 'miss', windowZone: p < earlyCut ? 'windup' : 'miss', meleeDef: def, attackerAtt: att, windowScale };
    }
    if (p >= 0.62 && p <= 0.76) return { hit: true, grade: 'perfect', windowZone: 'perfect' };
    if (p >= 0.50 && p < 0.62) return { hit: true, grade: 'normal', windowZone: 'normal' };
    if (p > 0.76 && p <= 0.93) return { hit: true, grade: 'late', windowZone: 'late' };
    return { hit: false, grade: p < 0.50 ? 'early' : 'miss', windowZone: p < 0.50 ? 'windup' : 'miss' };
}

export function computeParryOutcome(grade = 'normal', layers = UPDATE5_DEFAULT_LAYERS) {
    const isPerfect = grade === 'perfect';
    const isLate = grade === 'late';
    return {
        grade,
        isPerfect,
        isLate,
        hitstopSec: layers.parryFreeze ? (isPerfect ? 0.16 : 0.095) : 0,
        clashFlareSec: layers.parryFreeze ? (isPerfect ? 0.28 : 0.16) : 0,
        sparkCount: layers.parrySparks ? (isPerfect ? 24 : 14) : 0,
        ringColorHex: isPerfect ? 0x6ee7b7 : 0xfef08a,
        ringScale: isPerfect ? 4.4 : 2.6,
        staggerVel: layers.parryStagger ? (isPerfect ? -4.8 : -3.4) : 0,
        staggerDuration: layers.parryStagger ? 0.78 : 0,
        counterDamage: layers.parryCounter ? (isPerfect ? 42 : 28) : 0,
        cinematicSlowMoSec: (isPerfect && layers.parryPerfect) ? 1.2 : 0,
        callout: isPerfect ? 'PERFECT PARRY!' : (isLate ? 'LATE PARRY!' : 'PARRY!')
    };
}

export const BOSS_FAIRNESS_PRESETS = Object.freeze({
    fair:  { id: 'fair',  label: 'Fair',  windupTime: 1.0,  punishTime: 1.4, hitboxScale: 0.75, showTelegraphs: true },
    rude:  { id: 'rude',  label: 'Rude',  windupTime: 0.15, punishTime: 0.4, hitboxScale: 1.10, showTelegraphs: false },
    chaos: { id: 'chaos', label: 'Chaos', windupTime: 0.55, punishTime: 0.9, hitboxScale: 0.90, showTelegraphs: true }
});

export const BOSS_MOVE_TYPES = Object.freeze(['SLAM', 'THROW', 'SWEEP', 'METEOR', 'BEAM', 'MINIONS']);

export function createBossEncounterState(opts = {}) {
    const maxHp = opts.maxHp ?? 400;
    return {
        id: opts.id || 'lava_core_golem',
        name: opts.name || 'Lava Core Golem',
        maxHp,
        hp: opts.hp ?? maxHp,
        phase: 1,
        stagger: 0,
        staggerThreshold: opts.staggerThreshold ?? 120,
        aiState: 'IDLE',
        stateTimer: 1.2,
        currentMove: null,
        pattern: Array.isArray(opts.pattern) ? [...opts.pattern] : ['SLAM', 'THROW', 'SWEEP', 'METEOR'],
        patternIndex: 0,
        facing: opts.facing ?? 0,
        pos: { x: opts.x ?? 0, z: opts.z ?? -3.6 },
        slamFeintDone: false,
        checkpointHp: Math.round(maxHp * 0.5),
        checkpointReached: false,
        immune: false,
        immuneTimer: 0,
        desperationActive: false,
        desperationCharge: 0,
        desperationUsed: false,
        dead: false
    };
}

export function evaluateBossStrike(bossState, attackerPos, opts = {}, layers = UPDATE5_DEFAULT_LAYERS) {
    if (!bossState || bossState.dead) return { hit: false, dead: true };
    const bx = bossState.pos?.x ?? 0;
    const bz = bossState.pos?.z ?? -3.6;
    const dx = (attackerPos?.x || 0) - bx;
    const dz = (attackerPos?.z || 0) - bz;
    const dist = Math.hypot(dx, dz) || 1e-4;
    const bossFwdX = Math.sin(bossState.facing || 0);
    const bossFwdZ = Math.cos(bossState.facing || 0);
    const dot = (dx / dist) * bossFwdX + (dz / dist) * bossFwdZ;
    const isFront = dot > 0.15;
    const isCoreHit = isFront || bossState.aiState === 'STAGGERED' || bossState.aiState === 'PUNISH';
    const rawDmg = isCoreHit ? (opts.coreCritDmg ?? 52) : (opts.armorDmg ?? 6);
    if (bossState.aiState === 'DESPERATION' && isCoreHit) {
        bossState.hp = Math.max(1, bossState.hp - Math.round(rawDmg * 1.2));
        bossState.aiState = 'STAGGERED';
        bossState.stateTimer = 3.2;
        bossState.stagger = 0;
        bossState.desperationActive = false;
        return { hit: true, isCoreHit: true, interrupted: true, staggered: true, damage: Math.round(rawDmg * 1.2), hp: bossState.hp, maxHp: bossState.maxHp };
    }
    const res = applyBossDamage(bossState, rawDmg, layers);
    let staggered = false;
    if (res.hit && isCoreHit && !res.dead && !res.phaseTransition && bossState.aiState !== 'STAGGERED') {
        bossState.stagger = Math.min(bossState.staggerThreshold || 120, (bossState.stagger || 0) + (opts.staggerGain ?? 42));
        if (bossState.stagger >= (bossState.staggerThreshold || 120)) {
            bossState.stagger = 0;
            bossState.aiState = 'STAGGERED';
            bossState.stateTimer = 3.2;
            staggered = true;
        }
    }
    return { ...res, isCoreHit, staggered };
}

export function evaluateCoreBeamLine(origin, angle, coverRocks = [], maxLen = 15.0) {
    const dx = Math.sin(angle), dz = Math.cos(angle);
    let beamLen = maxLen;
    let blockedByRock = null;
    for (const r of coverRocks) {
        const rx = (r.pos?.x ?? r.x ?? 0) - origin.x;
        const rz = (r.pos?.z ?? r.z ?? 0) - origin.z;
        const rad = r.radius ?? 1.25;
        const proj = rx * dx + rz * dz;
        if (proj > 0 && proj < beamLen) {
            const perp = Math.hypot(rx - dx * proj, rz - dz * proj);
            if (perp < rad + 0.2) {
                const candidate = Math.max(1.2, proj - rad * 0.5);
                if (candidate < beamLen) { beamLen = candidate; blockedByRock = r; }
            }
        }
    }
    return { beamLen, blockedByRock, dirX: dx, dirZ: dz };
}

export function applyBossDamage(bossState, rawDmg = 34, layers = UPDATE5_DEFAULT_LAYERS) {
    if (!bossState || bossState.dead) return { hit: false, dead: true };
    if (bossState.immune) {
        return { hit: false, immune: true, phaseTransition: false, desperationTriggered: false, dead: false, hp: bossState.hp };
    }
    const dmg = bossState.desperationActive ? Math.round(rawDmg * 1.4) : rawDmg;
    let nextHp = Math.max(0, bossState.hp - dmg);

    if (bossState.phase === 1 && nextHp <= bossState.checkpointHp) {
        nextHp = bossState.checkpointHp;
        bossState.hp = nextHp;
        bossState.phase = 2;
        bossState.checkpointReached = true;
        if (layers.bossTransition) {
            bossState.immune = true;
            bossState.immuneTimer = 1.85;
        }
        return {
            hit: true, immune: false, damage: dmg, hp: bossState.hp, maxHp: bossState.maxHp,
            phase: bossState.phase, phaseTransition: true, desperationTriggered: false, dead: false
        };
    }

    bossState.hp = nextHp;
    const isDead = nextHp <= 0;
    let desperationTriggered = false;
    if (!isDead && nextHp <= bossState.maxHp * 0.15 && !bossState.desperationActive && layers.bossDesperation) {
        bossState.desperationActive = true;
        bossState.desperationCharge = 0;
        desperationTriggered = true;
    }
    if (isDead) {
        bossState.dead = true;
        bossState.desperationActive = false;
        bossState.immune = false;
    }

    return {
        hit: true,
        immune: false,
        damage: dmg,
        hp: bossState.hp,
        maxHp: bossState.maxHp,
        phase: bossState.phase,
        phaseTransition: false,
        desperationTriggered,
        dead: isDead,
        finalHitCinematic: Boolean(isDead && layers.bossFinalHit),
        crumbleDeath: Boolean(isDead && layers.bossDeath),
        rewardExitBridge: Boolean(isDead && layers.bossReward)
    };
}

export function stepBossDesperation(bossState, dt = 0.016) {
    if (!bossState || bossState.dead) return { explosionTriggered: false };
    if (bossState.immune && bossState.immuneTimer > 0) {
        bossState.immuneTimer = Math.max(0, bossState.immuneTimer - dt);
        if (bossState.immuneTimer <= 0) bossState.immune = false;
    }
    if (!bossState.desperationActive) return { explosionTriggered: false, charge: bossState.desperationCharge || 0 };
    bossState.desperationCharge = Math.min(100, (bossState.desperationCharge || 0) + dt * 16);
    if (bossState.desperationCharge >= 100) {
        bossState.desperationActive = false;
        return { explosionTriggered: true, charge: 100, rawDamage: 45 };
    }
    return { explosionTriggered: false, charge: bossState.desperationCharge };
}

export function evaluatePlayerMercyDamage(playerHp, maxHp = 100, rawDmg = 20, mercyEnabled = true) {
    const safeMax = Math.max(1, maxHp);
    const inLast20 = (playerHp / safeMax) <= 0.25 || (playerHp - rawDmg <= 0 && playerHp > 12);
    if (mercyEnabled && inLast20 && playerHp > 5) {
        let finalDmg = Math.max(4, Math.floor(rawDmg * 0.5));
        if (playerHp - finalDmg <= 0) finalDmg = Math.max(1, playerHp - 6);
        const nextHp = Math.max(1, playerHp - finalDmg);
        return { finalDmg, nextHp, mercyTriggered: true, fell: false };
    }
    const nextHp = Math.max(0, playerHp - rawDmg);
    return { finalDmg: rawDmg, nextHp, mercyTriggered: false, fell: nextHp <= 0 };
}

export function createLevelUpState(opts = {}) {
    return {
        level: opts.level ?? 1,
        xp: opts.xp ?? 0,
        xpToNext: opts.xpToNext ?? 100,
        str: opts.str ?? 12,
        spd: opts.spd ?? 6,
        maxHp: opts.maxHp ?? 100,
        hp: opts.hp ?? (opts.maxHp ?? 100),
        active: false,
        stage: 'IDLE',
        displayedXp: opts.xp ?? 0,
        startXp: 0,
        targetXp: opts.xpToNext ?? 100,
        fillElapsed: 0,
        fillDuration: 0.95,
        statTimer: 0,
        statTickAcc: 0,
        strStart: opts.str ?? 12, strCur: opts.str ?? 12, strTarget: opts.str ?? 12,
        spdStart: opts.spd ?? 6,  spdCur: opts.spd ?? 6,  spdTarget: opts.spd ?? 6,
        hpStart: opts.maxHp ?? 100, hpCur: opts.maxHp ?? 100, hpTarget: opts.maxHp ?? 100
    };
}

export function grantXp(luState, amount = 0, juiceEnabled = true) {
    if (!luState || amount <= 0) return { queued: false, leveledNow: false };
    const prev = luState.displayedXp ?? luState.xp;
    luState.xp += amount;
    if (!juiceEnabled) {
        let leveled = false;
        while (luState.xp >= luState.xpToNext) {
            luState.xp -= luState.xpToNext;
            luState.xpToNext = Math.round(luState.xpToNext * 1.25);
            luState.level += 1; luState.str += 3; luState.spd += 1;
            luState.maxHp += 15; luState.hp = Math.min(luState.maxHp, luState.hp + 30);
            leveled = true;
        }
        luState.displayedXp = luState.xp;
        return { queued: false, leveledNow: leveled };
    }
    if (luState.xp >= luState.xpToNext && !luState.active) {
        luState.active = true;
        luState.stage = 'FILLING';
        luState.startXp = prev;
        luState.targetXp = luState.xpToNext;
        luState.fillElapsed = 0;
        return { queued: true, leveledNow: false, whoosh: true };
    }
    if (!luState.active) luState.displayedXp = luState.xp;
    return { queued: false, leveledNow: false };
}

export function stepLevelUpState(luState, dt = 0.016) {
    if (!luState || !luState.active) return { climaxTriggered: false, statTicked: false, finished: false };
    if (luState.stage === 'FILLING') {
        luState.fillElapsed += dt;
        const rawT = Math.min(1, luState.fillElapsed / Math.max(0.05, luState.fillDuration));
        const easedT = 1 - Math.pow(1 - rawT, 4);
        luState.displayedXp = luState.startXp + (luState.targetXp - luState.startXp) * easedT;
        if (rawT >= 1) {
            luState.xp = Math.max(0, luState.xp - luState.xpToNext);
            luState.xpToNext = Math.round(luState.xpToNext * 1.25);
            luState.strStart = luState.str; luState.spdStart = luState.spd; luState.hpStart = luState.maxHp;
            luState.level += 1; luState.str += 3; luState.spd += 1; luState.maxHp += 15;
            luState.hp = Math.min(luState.maxHp, luState.hp + 30);
            luState.strCur = luState.strStart; luState.strTarget = luState.str;
            luState.spdCur = luState.spdStart; luState.spdTarget = luState.spd;
            luState.hpCur = luState.hpStart;   luState.hpTarget = luState.maxHp;
            luState.stage = 'CELEBRATING';
            luState.statTimer = 2.4;
            luState.statTickAcc = 0;
            luState.displayedXp = luState.xp;
            return { climaxTriggered: true, statTicked: false, finished: false };
        }
        return { climaxTriggered: false, statTicked: false, finished: false };
    }
    if (luState.stage === 'CELEBRATING') {
        luState.statTimer -= dt;
        luState.statTickAcc += dt;
        let ticked = false;
        if (luState.statTickAcc >= 0.075) {
            luState.statTickAcc = 0;
            if (luState.strCur < luState.strTarget) { luState.strCur++; ticked = true; }
            if (luState.spdCur < luState.spdTarget) { luState.spdCur++; ticked = true; }
            if (luState.hpCur < luState.hpTarget) { luState.hpCur = Math.min(luState.hpTarget, luState.hpCur + 3); ticked = true; }
        }
        if (luState.statTimer <= 0) {
            luState.active = false;
            luState.stage = 'IDLE';
            return { climaxTriggered: false, statTicked: ticked, finished: true };
        }
        return { climaxTriggered: false, statTicked: ticked, finished: false };
    }
    return { climaxTriggered: false, statTicked: false, finished: false };
}

export const GatheringAndHitboxEngine = {
    NODE_TYPES: GATHERING_NODE_TYPES,
    DEFAULT_LAYERS: UPDATE5_DEFAULT_LAYERS,
    BOSS_FAIRNESS_PRESETS,
    BOSS_MOVE_TYPES,
    computeCrackStage,
    computeWeaponHitboxAabb,
    computeEntityHurtboxAabb,
    aabbOverlap3D,
    evaluateMeleeHitbox,
    createResourceNodeState,
    applyGatheringStrike,
    evaluateHitReaction,
    evaluateParryWindow,
    computeParryOutcome,
    createBossEncounterState,
    evaluateBossStrike,
    evaluateCoreBeamLine,
    applyBossDamage,
    stepBossDesperation,
    evaluatePlayerMercyDamage,
    createLevelUpState,
    grantXp,
    stepLevelUpState
};

export default GatheringAndHitboxEngine;


