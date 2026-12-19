// ============================================================================
// Dark Forest Engine - Kinematics Mob Rush Arena, Hitboxes, Ranges & Lock-On
// Pure-JS Headless Kernel (Zero DOM / Zero Three.js)
// File: src/systems/mob_rush_arena.js
// ============================================================================

import { evaluateKenshiBlockAttempt } from '../render_core/kinematics/biomech_melee.js';

export const WEAPON_COMBAT_RANGES = Object.freeze({
    unarmed:      Object.freeze({ reach: 1.25, halfWidth: 0.72, halfHeight: 1.05, bladeRadius: 0.075, bladeWidth: 0.085, bladeStartZ: 0.00, bladeLen: 0.30, arcCos: 0.35, damage: 26, poiseDmg: 22, knockback: 2.8, label: 'Unarmed (1.25m)' }),
    dagger_1h:    Object.freeze({ reach: 1.40, halfWidth: 0.78, halfHeight: 1.05, bladeRadius: 0.042, bladeWidth: 0.042, bladeStartZ: 0.06, bladeLen: 0.38, arcCos: 0.30, damage: 30, poiseDmg: 18, knockback: 2.3, label: 'Tantō (1.40m)' }),
    sword_1h:     Object.freeze({ reach: 1.90, halfWidth: 1.10, halfHeight: 1.15, bladeRadius: 0.052, bladeWidth: 0.048, bladeStartZ: 0.11, bladeLen: 0.98, arcCos: 0.12, damage: 44, poiseDmg: 30, knockback: 3.4, label: 'Katana (1.90m)' }),
    axe_1h:       Object.freeze({ reach: 1.80, halfWidth: 1.02, halfHeight: 1.15, bladeRadius: 0.085, bladeWidth: 0.130, bladeStartZ: 0.22, bladeLen: 0.52, arcCos: 0.16, damage: 48, poiseDmg: 36, knockback: 3.8, label: '1H Axe (1.80m)' }),
    mace_1h:      Object.freeze({ reach: 1.75, halfWidth: 0.96, halfHeight: 1.12, bladeRadius: 0.082, bladeWidth: 0.105, bladeStartZ: 0.22, bladeLen: 0.56, arcCos: 0.18, damage: 46, poiseDmg: 44, knockback: 4.1, label: '1H Mace (1.75m)' }),
    sword_2h:     Object.freeze({ reach: 2.50, halfWidth: 1.48, halfHeight: 1.25, bladeRadius: 0.072, bladeWidth: 0.080, bladeStartZ: 0.15, bladeLen: 1.24, arcCos: -0.08, damage: 64, poiseDmg: 50, knockback: 4.8, label: 'Greatsword (2.50m)' }),
    axe_2h:       Object.freeze({ reach: 2.40, halfWidth: 1.42, halfHeight: 1.25, bladeRadius: 0.105, bladeWidth: 0.165, bladeStartZ: 0.36, bladeLen: 0.82, arcCos: -0.05, damage: 68, poiseDmg: 56, knockback: 5.2, label: 'Greataxe (2.40m)' }),
    warhammer_2h: Object.freeze({ reach: 2.30, halfWidth: 1.38, halfHeight: 1.30, bladeRadius: 0.115, bladeWidth: 0.185, bladeStartZ: 0.40, bladeLen: 0.92, arcCos: -0.10, damage: 76, poiseDmg: 72, knockback: 6.2, label: 'Warhammer (2.30m)' }),
    spear:        Object.freeze({ reach: 3.10, halfWidth: 0.88, halfHeight: 1.15, bladeRadius: 0.050, bladeWidth: 0.055, bladeStartZ: 0.48, bladeLen: 1.25, arcCos: 0.50, damage: 54, poiseDmg: 38, knockback: 4.3, label: 'Spear (3.10m)' }),
    crossbow:     Object.freeze({ reach: 14.0, halfWidth: 0.72, halfHeight: 1.15, bladeRadius: 0.065, bladeWidth: 0.080, bladeStartZ: 0.05, bladeLen: 0.55, arcCos: 0.88, damage: 58, poiseDmg: 30, knockback: 3.0, ranged: true, label: 'Crossbow (14m)' }),
    rifle:        Object.freeze({ reach: 16.0, halfWidth: 0.72, halfHeight: 1.15, bladeRadius: 0.055, bladeWidth: 0.060, bladeStartZ: 0.05, bladeLen: 0.72, arcCos: 0.90, damage: 66, poiseDmg: 34, knockback: 3.4, ranged: true, label: 'Rifle (16m)' })
});

export const MOB_ARCHETYPES = Object.freeze({
    crimson_ronin: Object.freeze({
        id: 'crimson_ronin', name: 'Crimson Ronin', weaponType: 'sword_1h', offHandType: 'scabbard',
        palette: 'crimson', gear: { head: 'strawhat', body: 'gi', pack: 'none', legs: 'hakama' },
        maxHp: 80, maxPoise: 45, speed: 3.05, attackRange: 1.85, attackCooldown: 1.55, windupDur: 0.44,
        damage: 14, radius: 0.48, height: 1.78, meleeAtt: 45, meleeDef: 42
    }),
    obsidian_vanguard: Object.freeze({
        id: 'obsidian_vanguard', name: 'Obsidian Vanguard', weaponType: 'sword_2h', offHandType: 'none',
        palette: 'obsidian', gear: { head: 'kabuto', body: 'plate', pack: 'none', legs: 'plated' },
        maxHp: 130, maxPoise: 85, speed: 2.35, attackRange: 2.35, attackCooldown: 2.05, windupDur: 0.62,
        damage: 22, radius: 0.56, height: 1.88, meleeAtt: 65, meleeDef: 68
    }),
    cobalt_lancer: Object.freeze({
        id: 'cobalt_lancer', name: 'Cobalt Lancer', weaponType: 'spear', offHandType: 'none',
        palette: 'cobalt', gear: { head: 'hood', body: 'dustcoat', pack: 'none', legs: 'cargo' },
        maxHp: 90, maxPoise: 50, speed: 3.25, attackRange: 2.80, attackCooldown: 1.70, windupDur: 0.48,
        damage: 16, radius: 0.48, height: 1.80, meleeAtt: 52, meleeDef: 48
    }),
    iron_breaker: Object.freeze({
        id: 'iron_breaker', name: 'Ironbark Breaker', weaponType: 'warhammer_2h', offHandType: 'none',
        palette: 'teal', gear: { head: 'kabuto', body: 'plate', pack: 'none', legs: 'plated' },
        maxHp: 150, maxPoise: 100, speed: 2.10, attackRange: 2.15, attackCooldown: 2.30, windupDur: 0.72,
        damage: 26, radius: 0.60, height: 1.90, meleeAtt: 74, meleeDef: 62
    })
});

export function getWeaponCombatRange(weaponType = 'sword_1h', comboStep = 1) {
    const base = WEAPON_COMBAT_RANGES[weaponType] || WEAPON_COMBAT_RANGES.sword_1h;
    const isFinisher = comboStep >= 3 && !base.ranged;
    return {
        ...base,
        reach: isFinisher ? Number((base.reach * 1.18).toFixed(2)) : base.reach,
        halfWidth: isFinisher ? Number((base.halfWidth * 1.25).toFixed(2)) : base.halfWidth,
        arcCos: isFinisher ? -1.0 : base.arcCos,
        damage: isFinisher ? Math.round(base.damage * 1.35) : base.damage
    };
}

export function computeOrientedHitbox(originPos, heading, rangeCfg) {
    const ox = originPos?.x ?? 0, oy = originPos?.y ?? 0, oz = originPos?.z ?? 0;
    const fwdX = Math.sin(heading), fwdZ = Math.cos(heading);
    const rightX = Math.cos(heading), rightZ = -Math.sin(heading);
    const reach = rangeCfg?.reach ?? 1.9, halfWidth = rangeCfg?.halfWidth ?? 1.1, halfHeight = rangeCfg?.halfHeight ?? 1.15;
    return {
        originX: ox, originY: oy + 0.95, originZ: oz,
        centerX: ox + fwdX * (reach * 0.5), centerY: oy + 0.95, centerZ: oz + fwdZ * (reach * 0.5),
        fwdX, fwdZ, rightX, rightZ, reach, halfWidth, halfHeight, arcCos: rangeCfg?.arcCos ?? 0.1
    };
}
export function segmentToSegmentDistSq(p1, q1, p2, q2) {
    const d1x = q1.x - p1.x, d1y = q1.y - p1.y, d1z = q1.z - p1.z;
    const d2x = q2.x - p2.x, d2y = q2.y - p2.y, d2z = q2.z - p2.z;
    const rx = p1.x - p2.x, ry = p1.y - p2.y, rz = p1.z - p2.z;
    const a = d1x * d1x + d1y * d1y + d1z * d1z, e = d2x * d2x + d2y * d2y + d2z * d2z;
    const f = d2x * rx + d2y * ry + d2z * rz;
    const clamp01 = (v) => (v < 0 ? 0 : (v > 1 ? 1 : v));
    let s = 0, t = 0;
    if (a <= 1e-8 && e <= 1e-8) return { distSq: rx * rx + ry * ry + rz * rz, c1: { ...p1 }, c2: { ...p2 } };
    if (a <= 1e-8) { t = clamp01(f / e); }
    else {
        const c = d1x * rx + d1y * ry + d1z * rz;
        if (e <= 1e-8) { s = clamp01(-c / a); }
        else {
            const b = d1x * d2x + d1y * d2y + d1z * d2z, denom = a * e - b * b;
            s = denom > 1e-8 ? clamp01((b * f - c * e) / denom) : 0;
            t = (b * s + f) / e;
            if (t < 0) { t = 0; s = clamp01(-c / a); }
            else if (t > 1) { t = 1; s = clamp01((b - c) / a); }
        }
    }
    const c1 = { x: p1.x + d1x * s, y: p1.y + d1y * s, z: p1.z + d1z * s };
    const c2 = { x: p2.x + d2x * t, y: p2.y + d2y * t, z: p2.z + d2z * t };
    const dx = c1.x - c2.x, dy = c1.y - c2.y, dz = c1.z - c2.z;
    return { distSq: dx * dx + dy * dy + dz * dz, c1, c2, s, t };
}

export function computeBladeWrappedHitbox(bladeStart, bladeEnd, rangeCfg = null) {
    const ax = bladeStart?.x ?? 0, ay = bladeStart?.y ?? 0, az = bladeStart?.z ?? 0;
    const bx = bladeEnd?.x ?? ax, by = bladeEnd?.y ?? ay, bz = bladeEnd?.z ?? (az + 1.0);
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.max(0.14, Math.hypot(dx, dy, dz));
    const bladeRadius = rangeCfg?.bladeRadius ?? 0.06;
    const bladeWidth = rangeCfg?.bladeWidth ?? (bladeRadius * 1.05);
    return {
        isBladeWrapped: true,
        start: { x: ax, y: ay, z: az }, end: { x: bx, y: by, z: bz },
        centerX: (ax + bx) * 0.5, centerY: (ay + by) * 0.5, centerZ: (az + bz) * 0.5,
        dirX: dx / len, dirY: dy / len, dirZ: dz / len,
        bladeLength: len, bladeRadius, bladeWidth
    };
}

export function evaluateBladeAgainstBodyParts(bladeStart, bladeEnd, bodyParts = [], bladeRadius = 0.06, prevStart = null, prevEnd = null) {
    if (!bladeStart || !bladeEnd || !Array.isArray(bodyParts) || !bodyParts.length) return null;
    let bestHit = null;
    const midA = (prevStart && prevEnd) ? { x: (prevStart.x + bladeStart.x) * 0.5, y: (prevStart.y + bladeStart.y) * 0.5, z: (prevStart.z + bladeStart.z) * 0.5 } : null;
    const midB = (prevStart && prevEnd) ? { x: (prevStart.x + bladeEnd.x) * 0.5, y: (prevStart.y + bladeEnd.y) * 0.5, z: (prevStart.z + bladeEnd.z) * 0.5 } : null;

    for (let i = 0; i < bodyParts.length; i++) {
        const bp = bodyParts[i];
        if (!bp?.start || !bp?.end) continue;
        const hitR = bladeRadius + (bp.radius ?? 0.08);
        const hitRSq = hitR * hitR;
        let res = segmentToSegmentDistSq(bladeStart, bladeEnd, bp.start, bp.end);
        if (res.distSq > hitRSq && midA && midB) {
            const mRes = segmentToSegmentDistSq(midA, midB, bp.start, bp.end);
            if (mRes.distSq < res.distSq) res = mRes;
            const pRes = segmentToSegmentDistSq(prevStart, prevEnd, bp.start, bp.end);
            if (pRes.distSq < res.distSq) res = pRes;
        }
        if (res.distSq <= hitRSq) {
            const margin = Math.sqrt(res.distSq) - hitR;
            if (!bestHit || margin < bestHit.margin) {
                bestHit = {
                    hit: true,
                    limbId: bp.limbId || 'CHEST',
                    partId: bp.id || bp.limbId,
                    dmgMult: bp.dmgMult ?? 1.0,
                    dist: Math.sqrt(res.distSq),
                    margin,
                    point: {
                        x: 0.5 * (res.c1.x + res.c2.x),
                        y: 0.5 * (res.c1.y + res.c2.y),
                        z: 0.5 * (res.c1.z + res.c2.z)
                    }
                };
            }
        }
    }
    return bestHit;
}

export function evaluateArenaStrike(attackerOpts = {}, targets = []) {
    const pos = attackerOpts.pos || { x: 0, y: 0, z: 0 };
    const heading = attackerOpts.heading ?? 0;
    const rangeCfg = attackerOpts.rangeCfg || getWeaponCombatRange(attackerOpts.weaponType || 'sword_1h', attackerOpts.comboStep || 1);
    const useBladeWrap = Boolean(attackerOpts.bladeStart && attackerOpts.bladeEnd && !rangeCfg.ranged);
    const hb = useBladeWrap
        ? computeBladeWrappedHitbox(attackerOpts.bladeStart, attackerOpts.bladeEnd, rangeCfg)
        : computeOrientedHitbox(pos, heading, rangeCfg);
    const prevStart = attackerOpts.prevBladeStart || null, prevEnd = attackerOpts.prevBladeEnd || null;
    const ignoreIds = attackerOpts.ignoreTargetIds || null;
    const hits = [];

    for (const t of targets) {
        if (!t || t.dead || t.hp <= 0 || (ignoreIds && ignoreIds.has(t.id))) continue;
        const tx = t.x ?? t.pos?.x ?? 0, ty = t.y ?? t.pos?.y ?? 0, tz = t.z ?? t.pos?.z ?? 0;
        const tRad = t.radius ?? 0.5, tH = t.height ?? 1.8;
        const dx = tx - (pos.x ?? 0), dz = tz - (pos.z ?? 0), dist = Math.hypot(dx, dz);

        let hit = false, contactPos = null, hitLimbId = 'CHEST', limbDmgMult = 1.0;
        const tBodyParts = t.bodyParts || attackerOpts.targetBodyParts?.[t.id] || null;
        if (useBladeWrap) {
            if (Array.isArray(tBodyParts) && tBodyParts.length) {
                const bpHit = evaluateBladeAgainstBodyParts(hb.start, hb.end, tBodyParts, (attackerOpts.bladeRadius ?? hb.bladeRadius) + 0.03, prevStart, prevEnd);
                if (bpHit) {
                    hit = true;
                    contactPos = bpHit.point;
                    hitLimbId = bpHit.limbId;
                    limbDmgMult = bpHit.dmgMult;
                }
            } else {
                const spineA = { x: tx, y: ty + Math.min(tRad, tH * 0.4), z: tz };
                const spineB = { x: tx, y: ty + Math.max(tRad, tH - tRad * 0.5), z: tz };
                const hitR = (attackerOpts.bladeRadius ?? hb.bladeRadius) + tRad, hitRSq = hitR * hitR;
                let best = segmentToSegmentDistSq(hb.start, hb.end, spineA, spineB);
                if (best.distSq > hitRSq && prevStart && prevEnd) {
                    const midA = { x: (prevStart.x + hb.start.x) * 0.5, y: (prevStart.y + hb.start.y) * 0.5, z: (prevStart.z + hb.start.z) * 0.5 };
                    const midB = { x: (prevEnd.x + hb.end.x) * 0.5, y: (prevEnd.y + hb.end.y) * 0.5, z: (prevEnd.z + hb.end.z) * 0.5 };
                    const mTest = segmentToSegmentDistSq(midA, midB, spineA, spineB);
                    if (mTest.distSq < best.distSq) best = mTest;
                    const pTest = segmentToSegmentDistSq(prevStart, prevEnd, spineA, spineB);
                    if (pTest.distSq < best.distSq) best = pTest;
                }
                if (best.distSq <= hitRSq) {
                    hit = true; contactPos = best.c1;
                    const relY = (best.c1.y - ty) / Math.max(0.5, tH);
                    hitLimbId = relY > 0.78 ? 'HEAD' : (relY > 0.54 ? 'CHEST' : (relY > 0.36 ? 'STOMACH' : 'L_LEG'));
                    limbDmgMult = hitLimbId === 'HEAD' ? 1.5 : 1.0;
                }
            }
        } else {
            const localZ = dx * hb.fwdX + dz * hb.fwdZ, localX = dx * hb.rightX + dz * hb.rightZ;
            const dy = Math.abs((ty + tH * 0.5) - hb.centerY);
            if (dy <= (hb.halfHeight + tH * 0.5)) {
                if (hb.arcCos <= -0.95) hit = dist <= (hb.reach + tRad);
                else {
                    const inBox = (localZ >= -tRad * 0.65 && localZ <= hb.reach + tRad && Math.abs(localX) <= hb.halfWidth + tRad);
                    const dirDot = dist > 1e-4 ? (localZ / dist) : 1.0;
                    hit = inBox && ((dist <= hb.reach + tRad && dirDot >= hb.arcCos) || dist <= 0.95 + tRad);
                }
            }
        }
        if (hit) {
            const nx = dist > 1e-4 ? dx / dist : Math.sin(heading), nz = dist > 1e-4 ? dz / dist : Math.cos(heading);
            const baseDmg = attackerOpts.damage ?? rangeCfg.damage;
            hits.push({
                target: t, dist, dirX: nx, dirZ: nz,
                hitLimbId, limbDmgMult,
                contactPos: contactPos || { x: tx - nx * tRad * 0.4, y: ty + tH * 0.58, z: tz - nz * tRad * 0.4 },
                damage: Math.max(1, Math.round(baseDmg * limbDmgMult)),
                poiseDmg: attackerOpts.poiseDmg ?? rangeCfg.poiseDmg,
                knockback: attackerOpts.knockback ?? rangeCfg.knockback
            });
        }
    }
    hits.sort((a, b) => a.dist - b.dist);
    return { hitbox: hb, rangeCfg, hits, primaryHit: hits[0] || null };
}

export function createMobRushState(opts = {}) {
    return {
        active: false,
        wave: 0,
        kills: 0,
        comboHits: 0,
        comboTimer: 0,
        arenaRadius: opts.arenaRadius ?? 15.0,
        maxSimultaneous: opts.maxSimultaneous ?? 5,
        mixMode: opts.mixMode || 'mixed', // 'mixed' | 'ronin' | 'heavy'
        playerHp: 100,
        playerMaxHp: 100,
        playerMeleeDef: opts.playerMeleeDef ?? 45,
        playerMeleeAtt: opts.playerMeleeAtt ?? 45,
        playerStamina: opts.playerStamina ?? 100,
        playerRecentBlocks: 0,
        playerBlockDecayTimer: 0,
        kenshiSkillBlocking: Boolean(opts.kenshiSkillBlocking),
        waveCooldown: 0,
        lockTargetId: null,
        maxLockRange: opts.maxLockRange ?? 18.0,
        breakLockRange: opts.breakLockRange ?? 22.0,
        blockMode: opts.blockMode || 'auto', // 'off' | 'static' | 'auto'
        clashRadius: opts.clashRadius ?? 0.24,
        clashCount: 0,
        mobs: [],
        _nextMobSeq: 1
    };
}

export function getSortedLockCandidates(playerPos, candidates = [], maxRange = 18.0, viewFwd = null) {
    const px = playerPos?.x ?? 0, pz = playerPos?.z ?? 0;
    const valid = [];
    for (const c of candidates) {
        if (!c || c.dead || (typeof c.hp === 'number' && c.hp <= 0)) continue;
        const cx = c.x ?? c.pos?.x ?? 0, cz = c.z ?? c.pos?.z ?? 0;
        const dist = Math.hypot(cx - px, cz - pz);
        if (dist > maxRange) continue;
        let score = dist;
        if (viewFwd && dist > 1e-4) {
            const dot = ((cx - px) / dist) * viewFwd.x + ((cz - pz) / dist) * viewFwd.z;
            score -= dot * 4.5; // Favor targets in front of the camera
        }
        valid.push({ target: c, dist, score });
    }
    valid.sort((a, b) => a.score - b.score);
    return valid;
}

/**
 * [0] Key Lock-On / Toggle / Cycle handler.
 * - Unlocked -> locks onto best target in range.
 * - Locked -> cycles to next target; cycling past last target unlocks cleanly.
 */
export function cycleLockTarget(state, playerPos, candidates = [], viewFwd = null) {
    if (!state) return null;
    const list = getSortedLockCandidates(playerPos, candidates, state.maxLockRange, viewFwd);
    if (!list.length) { state.lockTargetId = null; return null; }

    if (!state.lockTargetId) {
        state.lockTargetId = list[0].target.id;
        return list[0].target;
    }
    const idx = list.findIndex((item) => item.target.id === state.lockTargetId);
    if (idx < 0) {
        state.lockTargetId = list[0].target.id;
        return list[0].target;
    }
    if (idx + 1 < list.length) {
        state.lockTargetId = list[idx + 1].target.id;
        return list[idx + 1].target;
    }
    // Past last target -> toggle lock-on OFF
    state.lockTargetId = null;
    return null;
}

export function resolveLockedTarget(state, playerPos, candidates = []) {
    if (!state || !state.lockTargetId) return null;
    const px = playerPos?.x ?? 0, pz = playerPos?.z ?? 0;
    const found = candidates.find((c) => c && c.id === state.lockTargetId && !c.dead && (typeof c.hp !== 'number' || c.hp > 0));
    if (found) {
        const dist = Math.hypot((found.x ?? 0) - px, (found.z ?? 0) - pz);
        if (dist <= state.breakLockRange) {
            const dx = (found.x ?? 0) - px, dz = (found.z ?? 0) - pz;
            return {
                target: found, dist,
                facingYaw: Math.atan2(dx, dz),
                cameraYaw: Math.atan2(-dx, -dz)
            };
        }
        state.lockTargetId = null;
        return null;
    }
    // Locked target died -> auto-acquire next closest alive target within 14m
    const next = getSortedLockCandidates(playerPos, candidates, 14.0)[0];
    if (next) {
        state.lockTargetId = next.target.id;
        const dx = (next.target.x ?? 0) - px, dz = (next.target.z ?? 0) - pz;
        return { target: next.target, dist: next.dist, facingYaw: Math.atan2(dx, dz), cameraYaw: Math.atan2(-dx, -dz) };
    }
    state.lockTargetId = null;
    return null;
}
export function spawnMobWave(state, waveNum = 1, sampleHeight = null) {
    if (!state) return [];
    state.wave = Math.max(1, Math.floor(waveNum));
    state.waveCooldown = 0;
    const pool = state.mixMode === 'ronin'
        ? ['crimson_ronin', 'cobalt_lancer']
        : (state.mixMode === 'heavy' ? ['obsidian_vanguard', 'iron_breaker'] : ['crimson_ronin', 'obsidian_vanguard', 'cobalt_lancer', 'iron_breaker']);

    const targetCount = Math.min(state.maxSimultaneous || 5, 2 + state.wave);
    const spawned = [];
    for (let i = 0; i < targetCount; i++) {
        const arch = MOB_ARCHETYPES[pool[(state.wave + i) % pool.length]] || MOB_ARCHETYPES.crimson_ronin;
        const ang = (i / targetCount) * Math.PI * 2 + (state.wave * 0.45);
        const rad = Math.min(state.arenaRadius - 2.2, 8.2 + (i % 3) * 1.8);
        const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
        const y = sampleHeight ? sampleHeight(x, z) : 0;
        const hpScale = 1 + (state.wave - 1) * 0.14;
        const mob = {
            id: `mob_w${state.wave}_${state._nextMobSeq++}`,
            archetypeId: arch.id, name: arch.name,
            weaponType: arch.weaponType, offHandType: arch.offHandType,
            palette: arch.palette, gear: arch.gear,
            x, y, z, vx: 0, vz: 0, kbX: 0, kbZ: 0,
            yaw: Math.atan2(-x, -z),
            hp: Math.round(arch.maxHp * hpScale), maxHp: Math.round(arch.maxHp * hpScale),
            poise: arch.maxPoise, maxPoise: arch.maxPoise,
            speed: arch.speed * Math.min(1.3, 1 + (state.wave - 1) * 0.04),
            attackRange: arch.attackRange, attackCooldown: arch.attackCooldown,
            windupDur: arch.windupDur, damage: arch.damage,
            meleeAtt: (arch.meleeAtt ?? 45) + (state.wave - 1) * 6,
            meleeDef: (arch.meleeDef ?? 45) + (state.wave - 1) * 5,
            stamina: 100, recentBlocks: 0, blockDecayTimer: 0, combatAge: 0,
            radius: arch.radius, height: arch.height,
            aiState: 'APPROACH', aiTimer: 0.4 + i * 0.25,
            strafeSign: (i % 2 === 0 ? 1 : -1),
            hitFlash: 0, launchY: 0, launchVelY: 0, guardTimer: 0,
            dead: false, _justTriggeredAttack: false
        };
        state.mobs.push(mob);
        spawned.push(mob);
    }
    return spawned;
}

export function applyPlayerStrikeToArena(state, strikeOpts = {}) {
    if (!state) return { hits: [], clashes: [], hitbox: null, rangeCfg: null };
    const alive = state.mobs.filter((m) => !m.dead && m.hp > 0);
    const clashes = [];
    const clashedIds = new Set();

    // Priority 1: Steel-on-Steel Blade Clash Check against guarding mobs
    if (state.blockMode !== 'off' && strikeOpts.bladeStart && strikeOpts.bladeEnd && strikeOpts.mobGuardSegments) {
        const clashRad = strikeOpts.clashRadius ?? state.clashRadius ?? 0.24;
        const clashRadSq = clashRad * clashRad;
        for (const mob of alive) {
            if (mob.aiState === 'STAGGERED' || mob.aiState === 'WINDUP') continue;
            if (strikeOpts.ignoreTargetIds && strikeOpts.ignoreTargetIds.has(mob.id)) continue;
            const gSeg = strikeOpts.mobGuardSegments[mob.id];
            if (!gSeg?.start || !gSeg?.end) continue;
            const segRes = segmentToSegmentDistSq(strikeOpts.bladeStart, strikeOpts.bladeEnd, gSeg.start, gSeg.end);
            if (segRes.distSq <= clashRadSq) {
                clashedIds.add(mob.id);
                state.clashCount = (state.clashCount || 0) + 1;
                mob.guardTimer = 0.45;
                mob.hitFlash = 0.14;
                const dmx = mob.x - (strikeOpts.pos?.x ?? 0), dmz = mob.z - (strikeOpts.pos?.z ?? 0);
                const dml = Math.hypot(dmx, dmz) || 1;
                mob.kbX += (dmx / dml) * 2.1;
                mob.kbZ += (dmz / dml) * 2.1;
                clashes.push({
                    mob,
                    mobId: mob.id,
                    dist: Math.sqrt(segRes.distSq),
                    zone: (segRes.t ?? 0.5) < 0.45 ? 'FORTE' : 'FOIBLE',
                    point: {
                        x: 0.5 * (segRes.c1.x + segRes.c2.x),
                        y: 0.5 * (segRes.c1.y + segRes.c2.y),
                        z: 0.5 * (segRes.c1.z + segRes.c2.z)
                    }
                });
            }
        }
    }

    const hitPool = clashedIds.size > 0 ? alive.filter((m) => !clashedIds.has(m.id)) : alive;
    const res = evaluateArenaStrike(strikeOpts, hitPool);
    const outHits = [];
    const hasEmptyGuardMap = Boolean(strikeOpts.mobGuardSegments && Object.keys(strikeOpts.mobGuardSegments).length === 0);

    for (const h of res.hits) {
        const mob = h.target;
        const canMobSkillBlock = Boolean(
            state.blockMode !== 'off' &&
            strikeOpts.kenshiBlock !== false &&
            mob.aiState !== 'STAGGERED' &&
            mob.aiState !== 'WINDUP' &&
            (strikeOpts.forceKenshiBlock === true || (!hasEmptyGuardMap && (mob.combatAge || 0) >= 0.25 && h.damage < 400))
        );
        if (canMobSkillBlock && typeof evaluateKenshiBlockAttempt === 'function') {
            const blk = evaluateKenshiBlockAttempt({
                defenderDef: mob.meleeDef ?? 45,
                attackerAtt: strikeOpts.attackerAtt ?? state.playerMeleeAtt ?? 45,
                weaponType: mob.weaponType || 'sword_1h',
                offHandType: mob.offHandType || 'none',
                incomingDamage: h.damage,
                defenderStamina: mob.stamina ?? 100,
                recentBlockCount: mob.recentBlocks || 0,
                defenderBusy: false,
                roll: strikeOpts.mobBlockRoll
            });
            mob.recentBlocks = (mob.recentBlocks || 0) + 1;
            mob.blockDecayTimer = 1.8;
            mob.stamina = Math.max(0, (mob.stamina ?? 100) - blk.staminaDrain);
            if (blk.outcome === 'BLOCKED') {
                state.clashCount = (state.clashCount || 0) + 1;
                mob.guardTimer = 0.48;
                mob.hitFlash = 0.12;
                mob.kbX += h.dirX * 1.9;
                mob.kbZ += h.dirZ * 1.9;
                clashes.push({
                    mob, mobId: mob.id, dist: 0, zone: 'FORTE',
                    outcome: 'BLOCKED', counterWindowOpen: true, point: h.contactPos
                });
                continue;
            }
            if (blk.outcome === 'PARTIAL_BLOCK') {
                h.damage = blk.damage;
                h.partialBlock = true;
                mob.guardTimer = 0.30;
            } else if (blk.outcome === 'GUARD_BROKEN') {
                h.guardBroken = true;
                mob.poise -= Math.round(h.poiseDmg * 0.4);
            }
        }
        mob.hp = Math.max(0, mob.hp - h.damage);
        mob.poise -= h.poiseDmg;
        mob.hitFlash = 0.22;
        mob.kbX += h.dirX * h.knockback;
        mob.kbZ += h.dirZ * h.knockback;
        let launched = false;
        if (strikeOpts.attackKind === 'upper_launch') {
            mob.launchVelY = Math.max(mob.launchVelY || 0, 6.2);
            launched = true;
        }
        let staggered = false;
        if (mob.poise <= 0) {
            staggered = true; mob.poise = mob.maxPoise; mob.aiState = 'STAGGERED'; mob.aiTimer = 0.72;
        }
        let killed = false;
        if (mob.hp <= 0) { mob.dead = true; killed = true; state.kills++; }
        state.comboHits++; state.comboTimer = 3.2;
        outHits.push({ ...h, staggered, launched, killed });
    }
    return { ...res, hits: outHits, clashes };
}
export function stepMobRushArena(state, dt, playerCtx = {}, sampleHeight = null) {
    if (!state || !state.active) return { playerHits: [], waveAdvanced: false };
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    state.playerStamina = Math.min(100, (state.playerStamina ?? 100) + 14 * clampedDt);
    if ((state.playerBlockDecayTimer || 0) > 0) {
        state.playerBlockDecayTimer = Math.max(0, state.playerBlockDecayTimer - clampedDt);
        if (state.playerBlockDecayTimer <= 0) state.playerRecentBlocks = 0;
    }
    if (state.comboTimer > 0) {
        state.comboTimer -= clampedDt;
        if (state.comboTimer <= 0) state.comboHits = 0;
    }
    const px = playerCtx.pos?.x ?? 0, pz = playerCtx.pos?.z ?? 0;
    const isDodging = Boolean(playerCtx.isDodging);
    const isParrying = Boolean(playerCtx.isParrying);
    const isAutoBlocking = Boolean(playerCtx.autoBlock);
    const alive = state.mobs.filter((m) => !m.dead && m.hp > 0);
    const playerHits = [];

    for (let i = 0; i < alive.length; i++) {
        const m = alive[i];
        m.combatAge = (m.combatAge || 0) + clampedDt;
        m.stamina = Math.min(100, (m.stamina ?? 100) + 11 * clampedDt);
        if ((m.blockDecayTimer || 0) > 0) {
            m.blockDecayTimer = Math.max(0, m.blockDecayTimer - clampedDt);
            if (m.blockDecayTimer <= 0) m.recentBlocks = 0;
        }
        if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - clampedDt);
        const dx = px - m.x, dz = pz - m.z;
        const dist = Math.hypot(dx, dz) || 1e-4;
        const nx = dx / dist, nz = dz / dist;

        let sepX = 0, sepZ = 0;
        for (let j = 0; j < alive.length; j++) {
            if (i === j) continue;
            const o = alive[j], sdx = m.x - o.x, sdz = m.z - o.z, sd = Math.hypot(sdx, sdz);
            const minD = m.radius + o.radius + 0.55;
            if (sd > 1e-4 && sd < minD) {
                const push = ((minD - sd) / minD) * 2.8;
                sepX += (sdx / sd) * push; sepZ += (sdz / sd) * push;
            }
        }

        let wantVx = 0, wantVz = 0;
        m.aiTimer -= clampedDt;
        if (m.aiState === 'STAGGERED') {
            if (m.aiTimer <= 0) { m.aiState = 'APPROACH'; m.aiTimer = 0.4; }
        } else if (m.aiState === 'WINDUP') {
            m.yaw = Math.atan2(nx, nz);
            if (m.aiTimer <= 0) {
                m.aiState = 'RECOVER'; m.aiTimer = m.attackCooldown;
                const res = evaluateArenaStrike(
                    { pos: { x: m.x, y: m.y, z: m.z }, heading: m.yaw, weaponType: m.weaponType, damage: m.damage },
                    [{ id: 'player', x: px, y: playerCtx.pos?.y ?? 0, z: pz, radius: 0.42, height: 1.75, hp: state.playerHp }]
                );
                if (res.primaryHit) {
                    if (isParrying) {
                        m.aiState = 'STAGGERED'; m.aiTimer = 1.1; m.kbX -= nx * 3.5; m.kbZ -= nz * 3.5;
                        playerHits.push({ mob: m, damage: 0, parried: true, dodged: false, autoBlocked: false });
                    } else if (isDodging) {
                        playerHits.push({ mob: m, damage: 0, parried: false, dodged: true, autoBlocked: false });
                    } else if (isAutoBlocking) {
                        const attackKind = m.weaponType === 'spear' ? 'thrust' : (m.weaponType === 'warhammer_2h' ? 'vertical_slash' : 'slash');
                        const pBStart = playerCtx.bladeStart, pBEnd = playerCtx.bladeEnd;
                        const mSeg = playerCtx.mobBladeSegments?.[m.id] || null;
                        const hasWeaponBlade = Boolean(pBStart && pBEnd && playerCtx.weaponType !== 'unarmed');
                        let bladeBlocked = false;
                        let clashPoint = { x: px - nx * 0.52, y: (playerCtx.pos?.y ?? 0) + 1.18, z: pz - nz * 0.52 };
                        let clashZone = 'FORTE';
                        let clashDist = 0;

                        if (hasWeaponBlade) {
                            // Exact 3D blade-vs-blade (or mob attack line vs player blade) intersection
                            const mStart = mSeg?.start || { x: m.x, y: m.y + 1.18, z: m.z };
                            const mEnd = mSeg?.end || { x: px, y: (playerCtx.pos?.y ?? 0) + 1.15, z: pz };
                            const b2b = segmentToSegmentDistSq(mStart, mEnd, pBStart, pBEnd);
                            clashDist = Math.sqrt(b2b.distSq);
                            const pRange = getWeaponCombatRange(playerCtx.weaponType || 'sword_1h', 1);
                            const mRange = getWeaponCombatRange(m.weaponType || 'sword_1h', 1);
                            // Also check swept line from mob shoulder -> player torso against player's physical weapon blade
                            const atkLine = segmentToSegmentDistSq(
                                { x: m.x, y: m.y + 1.18, z: m.z },
                                { x: px, y: (playerCtx.pos?.y ?? 0) + 1.12, z: pz },
                                pBStart, pBEnd
                            );
                            const best = atkLine.distSq < b2b.distSq ? atkLine : b2b;
                            const interceptTol = Math.max(0.42, (pRange.bladeRadius + mRange.bladeRadius) * 2.6 + 0.24);
                            if (Math.sqrt(best.distSq) <= interceptTol) {
                                bladeBlocked = true;
                                clashDist = Math.sqrt(best.distSq);
                                clashPoint = {
                                    x: 0.5 * (best.c1.x + best.c2.x),
                                    y: 0.5 * (best.c1.y + best.c2.y),
                                    z: 0.5 * (best.c1.z + best.c2.z)
                                };
                                clashZone = (best.t ?? 0.4) < 0.48 ? 'FORTE' : 'FOIBLE';
                            }
                        } else if (!pBStart && playerCtx.weaponType !== 'unarmed') {
                            // Headless fallback when no 3D blade segments are supplied
                            bladeBlocked = true;
                        }

                        if (bladeBlocked) {
                            const useSkillRoll = Boolean(state.kenshiSkillBlocking || playerCtx.useSkillBlock || playerCtx.blockRoll !== undefined);
                            if (useSkillRoll && typeof evaluateKenshiBlockAttempt === 'function') {
                                const kRes = evaluateKenshiBlockAttempt({
                                    defenderDef: playerCtx.meleeDef ?? state.playerMeleeDef ?? 45,
                                    attackerAtt: m.meleeAtt ?? 45,
                                    weaponType: playerCtx.weaponType || 'sword_1h',
                                    offHandType: playerCtx.offHandType || 'none',
                                    attackKind,
                                    incomingDamage: m.damage,
                                    defenderStamina: playerCtx.stamina ?? state.playerStamina ?? 100,
                                    recentBlockCount: state.playerRecentBlocks || 0,
                                    defenderBusy: Boolean(playerCtx.isSwinging),
                                    lArmHp: playerCtx.lArmHp ?? 100,
                                    rArmHp: playerCtx.rArmHp ?? 100,
                                    lArmSevered: Boolean(playerCtx.lArmSevered),
                                    rArmSevered: Boolean(playerCtx.rArmSevered),
                                    shieldSkillPoints: playerCtx.shieldSkillPoints ?? 0,
                                    roll: playerCtx.blockRoll
                                });
                                state.playerRecentBlocks = (state.playerRecentBlocks || 0) + 1;
                                state.playerBlockDecayTimer = 1.8;
                                state.playerStamina = Math.max(0, (state.playerStamina ?? 100) - kRes.staminaDrain);
                                if (kRes.outcome === 'BLOCKED') {
                                    state.clashCount = (state.clashCount || 0) + 1;
                                    m.aiState = 'RECOVER'; m.aiTimer = Math.max(m.aiTimer, 0.95);
                                    m.guardTimer = 0.5; m.kbX -= nx * 2.6; m.kbZ -= nz * 2.6;
                                    playerHits.push({ mob: m, damage: 0, parried: false, dodged: false, autoBlocked: true, bladeBlocked: true, outcome: 'BLOCKED', xpGain: kRes.xpGain, counterWindowOpen: true, consistency: kRes.stats.consistency, clashDist, clashZone, clashPoint, attackKind });
                                } else if (kRes.outcome === 'PARTIAL_BLOCK') {
                                    state.clashCount = (state.clashCount || 0) + 1;
                                    let limbDmgMult = 1.0, hitLimbId = 'CHEST';
                                    if (Array.isArray(playerCtx.bodyParts) && playerCtx.bodyParts.length) {
                                        const mA = mSeg?.start || { x: m.x, y: m.y + 1.15, z: m.z };
                                        const mB = mSeg?.end || { x: px, y: (playerCtx.pos?.y ?? 0) + 1.12, z: pz };
                                        const bpHit = evaluateBladeAgainstBodyParts(mA, mB, playerCtx.bodyParts, 0.35);
                                        if (bpHit) { hitLimbId = bpHit.limbId; limbDmgMult = bpHit.dmgMult; }
                                    }
                                    const partDmg = Math.max(1, Math.round(kRes.damage * limbDmgMult));
                                    state.playerHp = Math.max(0, state.playerHp - partDmg);
                                    m.aiState = 'RECOVER'; m.aiTimer = Math.max(m.aiTimer, 0.65);
                                    m.guardTimer = 0.3; m.kbX -= nx * 1.4; m.kbZ -= nz * 1.4;
                                    playerHits.push({ mob: m, damage: partDmg, hitLimbId, limbDmgMult, parried: false, dodged: false, autoBlocked: true, partial: true, bladeBlocked: true, outcome: 'PARTIAL_BLOCK', xpGain: kRes.xpGain, consistency: kRes.stats.consistency, clashDist, clashZone, clashPoint, attackKind });
                                } else {
                                    let hitLimbId = 'CHEST', limbDmgMult = 1.0;
                                    if (Array.isArray(playerCtx.bodyParts) && playerCtx.bodyParts.length) {
                                        const mA = mSeg?.start || { x: m.x, y: m.y + 1.15, z: m.z };
                                        const mB = mSeg?.end || { x: px, y: (playerCtx.pos?.y ?? 0) + 1.12, z: pz };
                                        const bpHit = evaluateBladeAgainstBodyParts(mA, mB, playerCtx.bodyParts, 0.35);
                                        if (bpHit) { hitLimbId = bpHit.limbId; limbDmgMult = bpHit.dmgMult; }
                                    }
                                    const finalDmg = Math.max(1, Math.round(kRes.damage * limbDmgMult));
                                    state.playerHp = Math.max(0, state.playerHp - finalDmg);
                                    playerHits.push({ mob: m, damage: finalDmg, hitLimbId, limbDmgMult, parried: false, dodged: false, autoBlocked: false, bladeBlocked: false, guardBroken: kRes.guardBroken, caughtMidSwing: kRes.caughtMidSwing, outcome: kRes.outcome, xpGain: kRes.xpGain });
                                }
                            } else {
                                state.clashCount = (state.clashCount || 0) + 1;
                                m.aiState = 'RECOVER'; m.aiTimer = Math.max(m.aiTimer, 0.95);
                                m.guardTimer = 0.5; m.kbX -= nx * 2.6; m.kbZ -= nz * 2.6;
                                playerHits.push({ mob: m, damage: 0, parried: false, dodged: false, autoBlocked: true, bladeBlocked: true, clashDist, clashZone, clashPoint, attackKind });
                            }
                        } else {
                            let hitLimbId = 'CHEST', limbDmgMult = 1.0;
                            if (Array.isArray(playerCtx.bodyParts) && playerCtx.bodyParts.length) {
                                const mSeg = playerCtx.mobBladeSegments?.[m.id] || null;
                                const mA = mSeg?.start || { x: m.x, y: m.y + 1.15, z: m.z };
                                const mB = mSeg?.end || { x: px, y: (playerCtx.pos?.y ?? 0) + 1.12, z: pz };
                                const bpHit = evaluateBladeAgainstBodyParts(mA, mB, playerCtx.bodyParts, 0.35);
                                if (bpHit) { hitLimbId = bpHit.limbId; limbDmgMult = bpHit.dmgMult; }
                            }
                            const finalDmg = Math.max(1, Math.round(m.damage * limbDmgMult));
                            state.playerHp = Math.max(0, state.playerHp - finalDmg);
                            playerHits.push({ mob: m, damage: finalDmg, hitLimbId, limbDmgMult, parried: false, dodged: false, autoBlocked: false, bladeBlocked: false });
                        }
                    } else {
                        let hitLimbId = 'CHEST', limbDmgMult = 1.0;
                        if (Array.isArray(playerCtx.bodyParts) && playerCtx.bodyParts.length) {
                            const mSeg = playerCtx.mobBladeSegments?.[m.id] || null;
                            const mA = mSeg?.start || { x: m.x, y: m.y + 1.15, z: m.z };
                            const mB = mSeg?.end || { x: px, y: (playerCtx.pos?.y ?? 0) + 1.12, z: pz };
                            const bpHit = evaluateBladeAgainstBodyParts(mA, mB, playerCtx.bodyParts, 0.35);
                            if (bpHit) { hitLimbId = bpHit.limbId; limbDmgMult = bpHit.dmgMult; }
                        }
                        const finalDmg = Math.max(1, Math.round(m.damage * limbDmgMult));
                        state.playerHp = Math.max(0, state.playerHp - finalDmg);
                        playerHits.push({ mob: m, damage: finalDmg, hitLimbId, limbDmgMult, parried: false, dodged: false, autoBlocked: false });
                    }
                }
            }
        } else if (m.aiState === 'RECOVER') {
            wantVx = -nz * m.strafeSign * 0.9 + sepX; wantVz = nx * m.strafeSign * 0.9 + sepZ;
            m.yaw = Math.atan2(nx, nz);
            if (m.aiTimer <= 0) m.aiState = 'APPROACH';
        } else {
            if (dist <= m.attackRange * 0.92 && m.aiTimer <= 0) {
                m.aiState = 'WINDUP'; m.aiTimer = m.windupDur; m._justTriggeredAttack = true;
            } else {
                const strafeW = dist < m.attackRange * 1.8 ? 0.55 : 0.15;
                wantVx = nx * m.speed - nz * m.strafeSign * m.speed * strafeW + sepX;
                wantVz = nz * m.speed + nx * m.strafeSign * m.speed * strafeW + sepZ;
                m.yaw = Math.atan2(nx, nz);
            }
        }

        m.kbX *= Math.exp(-8.5 * clampedDt); m.kbZ *= Math.exp(-8.5 * clampedDt);
        m.vx = wantVx + m.kbX; m.vz = wantVz + m.kbZ;
        m.x += m.vx * clampedDt; m.z += m.vz * clampedDt;
        const rNow = Math.hypot(m.x, m.z);
        if (rNow > state.arenaRadius - 0.6) {
            const sc = (state.arenaRadius - 0.6) / rNow; m.x *= sc; m.z *= sc;
        }
        const groundY = sampleHeight ? sampleHeight(m.x, m.z) : 0;
        if (m.guardTimer > 0) m.guardTimer = Math.max(0, m.guardTimer - clampedDt);
        if ((m.launchY || 0) > 0 || (m.launchVelY || 0) > 0) {
            m.launchVelY = (m.launchVelY || 0) - 18.0 * clampedDt;
            m.launchY = Math.max(0, (m.launchY || 0) + m.launchVelY * clampedDt);
            if (m.launchY <= 0) { m.launchY = 0; m.launchVelY = 0; }
        }
        m.y = groundY + (m.launchY || 0);
    }

    let waveAdvanced = false;
    if (alive.length === 0) {
        state.waveCooldown += clampedDt;
        if (state.waveCooldown >= 1.6) {
            state.mobs.length = 0;
            spawnMobWave(state, state.wave + 1, sampleHeight);
            waveAdvanced = true;
        }
    }
    return { playerHits, waveAdvanced };
}

export const MobRushEngine = {
    WEAPON_COMBAT_RANGES,
    MOB_ARCHETYPES,
    getWeaponCombatRange,
    computeOrientedHitbox,
    segmentToSegmentDistSq,
    computeBladeWrappedHitbox,
    evaluateBladeAgainstBodyParts,
    evaluateArenaStrike,
    createMobRushState,
    getSortedLockCandidates,
    cycleLockTarget,
    resolveLockedTarget,
    spawnMobWave,
    applyPlayerStrikeToArena,
    stepMobRushArena
};

export default MobRushEngine;
