// ============================================================================
// Dark Forest Engine - 3D Studio-Kinematic Mob Rush Arena, Lock-On Reticle & Hitbox Viz
// File: src/render_core/mob_rush_vfx.js
// ============================================================================
import { MobRushEngine } from '../systems/mob_rush_arena.js';
import { KinematicsBridge } from './kinematics/index.js';

export function createMobRushArena3D(THREE, scene, opts = {}) {
    if (!THREE || !scene || typeof MobRushEngine === 'undefined') return null;

    const sampleHeight = opts.sampleHeight || (() => 0);
    const sampleNormal = opts.sampleNormal || (() => new THREE.Vector3(0, 1, 0));
    const planarShadows = opts.planarShadows || null;
    const onMobDamaged = opts.onMobDamaged || null;
    const onMobKilled = opts.onMobKilled || null;
    const onPlayerDamaged = opts.onPlayerDamaged || null;
    const onWaveStarted = opts.onWaveStarted || null;
    const onSteelClash = opts.onSteelClash || null;

    const state = MobRushEngine.createMobRushState({
        arenaRadius: opts.arenaRadius ?? 15.0,
        maxSimultaneous: opts.maxSimultaneous ?? 5,
        mixMode: opts.mixMode || 'mixed',
        blockMode: opts.blockMode || 'auto',
        kenshiSkillBlocking: opts.kenshiSkillBlocking ?? true,
        playerMeleeDef: opts.playerMeleeDef ?? 45
    });

    const arenaGroup = new THREE.Group();
    arenaGroup.name = 'kinematics_mob_rush_arena';
    scene.add(arenaGroup);

    // 3D Steel-on-Steel Clash Star Marker (golden core + expanding ring)
    const clashGroup = new THREE.Group();
    clashGroup.name = 'mob_rush_steel_clash_marker';
    const clashCore = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({ color: 0xfff8cc, transparent: true, opacity: 0.95 })
    );
    const clashRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.02, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.90 })
    );
    clashGroup.add(clashCore, clashRing);
    clashGroup.visible = false;
    clashGroup.renderOrder = 16;
    arenaGroup.add(clashGroup);
    let clashFlashTimer = 0;

    const perimGeo = new THREE.RingGeometry(state.arenaRadius - 0.14, state.arenaRadius + 0.14, 72);
    perimGeo.rotateX(-Math.PI * 0.5);
    const perimRing = new THREE.Mesh(perimGeo, new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }));
    perimRing.position.y = 0.025; perimRing.visible = false; arenaGroup.add(perimRing);

    const lockGroup = new THREE.Group();
    lockGroup.name = 'mob_rush_lock_reticle';
    const lockDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.94 }));
    const lockHalo = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.30, 24), new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }));
    const lockFloorRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 28).rotateX(-Math.PI * 0.5), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false }));
    lockGroup.add(lockDiamond, lockHalo, lockFloorRing);
    lockGroup.visible = false; lockGroup.renderOrder = 14; arenaGroup.add(lockGroup);

    const vizGroup = new THREE.Group();
    vizGroup.name = 'mob_rush_hitbox_viz'; vizGroup.visible = false; arenaGroup.add(vizGroup);
    const strikeBoxMat = new THREE.MeshBasicMaterial({ color: 0xef4444, wireframe: true, transparent: true, opacity: 0.85 });
    const strikeBoxMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), strikeBoxMat);
    vizGroup.add(strikeBoxMesh);
    const rangeArcGeo = new THREE.BufferGeometry();
    const rangeArcPts = new Float32Array(26 * 3);
    rangeArcGeo.setAttribute('position', new THREE.BufferAttribute(rangeArcPts, 3));
    const rangeArcLine = new THREE.Line(rangeArcGeo, new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88 }));
    vizGroup.add(rangeArcLine);

    const mobControllers = new Map();
    const mobHurtboxes = new Map();
    const mobBladeBoxes = new Map();
    const hurtGeo = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);
    const bladeBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    const tmpBladeAxis = new THREE.Vector3(0, 0, 1);
    const tmpBladeDir = new THREE.Vector3();
    const tmpMobBase = new THREE.Vector3();
    const tmpMobTip = new THREE.Vector3();
    let showHitboxes = false, strikeFlashTimer = 0, elapsed = 0;

    function getRigBladeSegment(ctrl, weaponType) {
        if (!ctrl?.rig) return null;
        const rCfg = MobRushEngine.WEAPON_COMBAT_RANGES[weaponType] || MobRushEngine.WEAPON_COMBAT_RANGES.sword_1h;
        const startZ = rCfg.bladeStartZ ?? 0.11;
        const bLen = rCfg.bladeLen ?? 0.98;
        const is2H = weaponType === 'sword_2h' || weaponType === 'axe_2h' || weaponType === 'warhammer_2h' || weaponType === 'spear' || weaponType === 'crossbow' || weaponType === 'rifle';
        const root = is2H ? ctrl.rig.twoHandWeaponRoot : ctrl.rig.oneHandWeaponRoot;
        if (!root) return null;
        tmpMobBase.set(0, 0, startZ).applyQuaternion(root.quaternion).add(root.position);
        tmpMobTip.set(0, 0, bLen).applyQuaternion(root.quaternion).add(root.position);
        return { start: tmpMobBase, end: tmpMobTip, quat: root.quaternion };
    }

    function orientBladeBox(mesh, start, end, rangeCfg, bladeQuat = null) {
        const bh = MobRushEngine.computeBladeWrappedHitbox(start, end, rangeCfg);
        mesh.position.set(bh.centerX, bh.centerY, bh.centerZ);
        if (bladeQuat) {
            mesh.quaternion.copy(bladeQuat);
        } else {
            tmpBladeDir.set(bh.dirX, bh.dirY, bh.dirZ).normalize();
            mesh.quaternion.setFromUnitVectors(tmpBladeAxis, tmpBladeDir);
        }
        // Tightened 1:1 weapon-hugging hitbox dimensions (no puffy inflation or length overhang)
        const w = Math.max(0.038, bh.bladeWidth);
        const h = Math.max(0.044, bh.bladeRadius * 1.12);
        mesh.scale.set(w, h, bh.bladeLength);
    }

    function spawnControllerForMob(mob) {
        if (mobControllers.has(mob.id)) return mobControllers.get(mob.id);
        let ctrl = null;
        if (typeof KinematicsBridge !== 'undefined' && typeof KinematicsBridge.createController === 'function') {
            ctrl = KinematicsBridge.createController(THREE, {
                scene: arenaGroup, sampleHeight, sampleNormal,
                weaponType: mob.weaponType || 'sword_1h', offHandType: mob.offHandType || 'none',
                weaponStanceEnabled: true, stance: 'athletic', palette: mob.palette || 'crimson',
                severThreshold: -45, showBodyHitboxes: showHitboxes,
                showGizmos: false, withQuadruped: false, withHuntsmanSwarm: false, enableAutoParkour: false
            });
            if (ctrl) {
                ctrl.setArmorPalette?.(mob.palette || 'crimson');
                if (mob.gear && ctrl.setKenshiGearSlots) ctrl.setKenshiGearSlots(mob.gear);
                ctrl.setAutoBlock?.(state.blockMode !== 'off');
                ctrl.setMeleeDefenseSkill?.(mob.meleeDef ?? 45);
                ctrl.state.pos.set(mob.x, sampleHeight(mob.x, mob.z), mob.z);
                ctrl.state.yaw = mob.yaw || 0;
                if (planarShadows && ctrl.rig?.root) {
                    planarShadows.registerActor(`mr_${mob.id}`, ctrl.rig.root, {
                        maxMeshes: 40, getFloorOrigin: () => ({ x: mob.x, y: sampleHeight(mob.x, mob.z), z: mob.z })
                    });
                }
            }
        }
        const hbMesh = new THREE.Mesh(hurtGeo, new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.65 }));
        hbMesh.scale.set(mob.radius, mob.height, mob.radius);
        vizGroup.add(hbMesh);
        mobHurtboxes.set(mob.id, hbMesh);
        const bMesh = new THREE.Mesh(bladeBoxGeo, new THREE.MeshBasicMaterial({ color: 0xf97316, wireframe: true, transparent: true, opacity: 0.72 }));
        vizGroup.add(bMesh);
        mobBladeBoxes.set(mob.id, bMesh);
        mobControllers.set(mob.id, ctrl);
        return ctrl;
    }

    function cleanupMobVisual(mobId) {
        const ctrl = mobControllers.get(mobId);
        if (ctrl?.rig?.root) {
            arenaGroup.remove(ctrl.rig.root);
            if (ctrl.rig.twoHandWeaponRoot) arenaGroup.remove(ctrl.rig.twoHandWeaponRoot);
            if (ctrl.rig.oneHandWeaponRoot) arenaGroup.remove(ctrl.rig.oneHandWeaponRoot);
            if (ctrl.rig.offHandRoot) arenaGroup.remove(ctrl.rig.offHandRoot);
        }
        planarShadows?.unregister?.(`mr_${mobId}`);
        mobControllers.delete(mobId);
        const hb = mobHurtboxes.get(mobId);
        if (hb) { vizGroup.remove(hb); hb.material?.dispose?.(); mobHurtboxes.delete(mobId); }
        const bm = mobBladeBoxes.get(mobId);
        if (bm) { vizGroup.remove(bm); bm.material?.dispose?.(); mobBladeBoxes.delete(mobId); }
    }
    function updateHitboxVisualizer(playerCtx) {
        vizGroup.visible = showHitboxes;
        if (!showHitboxes) return;
        const playerPos = playerCtx.pos || { x: 0, y: 0, z: 0 };
        const playerYaw = playerCtx.yaw ?? 0;
        const weaponType = playerCtx.weaponType || 'sword_1h';
        const comboStep = playerCtx.comboStep || 1;
        const rangeCfg = MobRushEngine.getWeaponCombatRange(weaponType, comboStep);
        if (playerCtx.bladeStart && playerCtx.bladeEnd && !rangeCfg.ranged) {
            orientBladeBox(strikeBoxMesh, playerCtx.bladeStart, playerCtx.bladeEnd, rangeCfg, playerCtx.bladeQuat || null);
        } else {
            const hb = MobRushEngine.computeOrientedHitbox(playerPos, playerYaw, rangeCfg);
            strikeBoxMesh.position.set(hb.centerX, hb.centerY, hb.centerZ);
            strikeBoxMesh.rotation.set(0, playerYaw, 0);
            strikeBoxMesh.scale.set(hb.halfWidth * 2, hb.halfHeight * 2, hb.reach);
        }
        const isActiveSwing = Boolean(playerCtx.swingActive || strikeFlashTimer > 0);
        const isBlockingBlade = Boolean(playerCtx.blockingActive);
        strikeBoxMat.color.setHex(isBlockingBlade ? 0x38bdf8 : (isActiveSwing ? 0xff2244 : 0xf59e0b));
        strikeBoxMat.opacity = (isActiveSwing || isBlockingBlade) ? 0.96 : 0.62;

        const halfAng = rangeCfg.arcCos <= -0.95 ? Math.PI : Math.acos(Math.max(-1, Math.min(1, rangeCfg.arcCos)));
        const yFloor = sampleHeight(playerPos.x, playerPos.z) + 0.08;
        rangeArcPts[0] = playerPos.x; rangeArcPts[1] = yFloor; rangeArcPts[2] = playerPos.z;
        for (let i = 0; i <= 23; i++) {
            const ang = playerYaw - halfAng + (halfAng * 2 * i) / 23;
            const idx = (i + 1) * 3;
            rangeArcPts[idx] = playerPos.x + Math.sin(ang) * rangeCfg.reach;
            rangeArcPts[idx + 1] = yFloor;
            rangeArcPts[idx + 2] = playerPos.z + Math.cos(ang) * rangeCfg.reach;
        }
        rangeArcPts[25 * 3] = playerPos.x; rangeArcPts[25 * 3 + 1] = yFloor; rangeArcPts[25 * 3 + 2] = playerPos.z;
        rangeArcGeo.attributes.position.needsUpdate = true;
    }

    function syncMobRigs(dt, playerCtx = null) {
        const aliveIds = new Set();
        const pPos = playerCtx?.pos || null;
        for (const m of state.mobs) {
            if (m.dead) continue;
            aliveIds.add(m.id);
            const ctrl = spawnControllerForMob(m);
            if (ctrl) {
                const canGuard = Boolean(state.blockMode !== 'off' && m.aiState !== 'STAGGERED' && m.aiState !== 'WINDUP');
                ctrl.setAutoBlock?.(canGuard);
                ctrl.setMeleeDefenseSkill?.(m.meleeDef ?? 45);
                if (canGuard && pPos && playerCtx?.swingActive && Math.hypot(pPos.x - m.x, pPos.z - m.z) <= 3.6) {
                    ctrl.setAutoBlockThreat?.({
                        active: true,
                        attackerPos: { x: pPos.x, y: pPos.y ?? 0, z: pPos.z },
                        bladeStart: playerCtx.bladeStart ? { x: playerCtx.bladeStart.x, y: playerCtx.bladeStart.y, z: playerCtx.bladeStart.z } : null,
                        bladeEnd: playerCtx.bladeEnd ? { x: playerCtx.bladeEnd.x, y: playerCtx.bladeEnd.y, z: playerCtx.bladeEnd.z } : null,
                        attackKind: playerCtx.attackKind || 'slash'
                    });
                } else if ((m.guardTimer || 0) <= 0) {
                    ctrl.setAutoBlockThreat?.(null);
                }
                const spd = Math.hypot(m.vx || 0, m.vz || 0);
                ctrl.stepFromExternal(dt, { x: m.x, z: m.z, yaw: m.yaw, isRunning: spd > 2.35, speedOverride: spd });
                if (m._justTriggeredAttack) { m._justTriggeredAttack = false; ctrl.triggerAction?.(); }
            }
            const hb = mobHurtboxes.get(m.id);
            if (hb) {
                const hasPartBoxes = Boolean(ctrl?.rig?.bodyHitboxes?.length);
                hb.visible = !hasPartBoxes;
                if (hb.visible) {
                    hb.position.set(m.x, m.y + m.height * 0.5, m.z);
                    hb.material.color.setHex(m.id === state.lockTargetId ? 0xfacc15 : (m.hitFlash > 0 ? 0xef4444 : 0x22d3ee));
                }
            }
            if (ctrl?.rig?.bodyHitboxes?.length) {
                ctrl.setBodyHitboxesVisible?.(showHitboxes);
                if (showHitboxes) ctrl.syncBodyHitboxColors?.();
            }
            const bm = mobBladeBoxes.get(m.id);
            if (bm && showHitboxes && ctrl) {
                const seg = getRigBladeSegment(ctrl, m.weaponType);
                if (seg) {
                    bm.visible = true;
                    orientBladeBox(bm, seg.start, seg.end, MobRushEngine.getWeaponCombatRange(m.weaponType, 1), seg.quat || null);
                    bm.material.color.setHex(m.aiState === 'WINDUP' ? 0xff2244 : 0xf97316);
                } else bm.visible = false;
            }
        }
        for (const existingId of Array.from(mobControllers.keys())) {
            if (!aliveIds.has(existingId)) cleanupMobVisual(existingId);
        }
    }
    return {
        state, arenaGroup, lockGroup, vizGroup, mobControllers,
        setShowHitboxes(flag) {
            showHitboxes = Boolean(flag);
            vizGroup.visible = showHitboxes;
            for (const mCtrl of mobControllers.values()) {
                mCtrl?.setBodyHitboxesVisible?.(showHitboxes);
            }
            return showHitboxes;
        },
        getShowHitboxes() { return showHitboxes; },
        setBlockMode(mode = 'auto') { state.blockMode = mode; return state.blockMode; },
        getBlockMode() { return state.blockMode; },
        getNearestIncomingThreat(playerPos) {
            if (!state.active || !playerPos) return null;
            const px = playerPos.x ?? 0, pz = playerPos.z ?? 0;
            let best = null, bestScore = Infinity;
            for (const m of state.mobs) {
                if (m.dead || m.hp <= 0 || m.aiState === 'STAGGERED') continue;
                const d = Math.hypot(m.x - px, m.z - pz);
                const threatRange = (m.attackRange || 2.1) + 1.15;
                if (d > threatRange && m.aiState !== 'WINDUP') continue;
                const score = m.aiState === 'WINDUP' ? d * 0.35 : d;
                if (score < bestScore) {
                    bestScore = score;
                    const mCtrl = mobControllers.get(m.id);
                    const seg = getRigBladeSegment(mCtrl, m.weaponType);
                    best = {
                        active: Boolean(m.aiState === 'WINDUP' || d <= (m.attackRange || 2.0) + 0.55),
                        mobId: m.id,
                        dist: d,
                        attackerPos: { x: m.x, y: m.y, z: m.z },
                        bladeStart: seg ? { x: seg.start.x, y: seg.start.y, z: seg.start.z } : null,
                        bladeEnd: seg ? { x: seg.end.x, y: seg.end.y, z: seg.end.z } : null,
                        attackKind: m.weaponType === 'spear' ? 'thrust' : (m.weaponType === 'warhammer_2h' ? 'vertical_slash' : 'slash')
                    };
                }
            }
            return best;
        },
        triggerClashMarker(pt) {
            if (!pt) return;
            clashGroup.position.set(pt.x, pt.y, pt.z);
            clashGroup.visible = true;
            clashFlashTimer = 0.42;
        },
        start(waveNum = 1) {
            this.stop();
            state.active = true;
            state.playerHp = state.playerMaxHp;
            perimRing.visible = true;
            const spawned = MobRushEngine.spawnMobWave(state, waveNum, sampleHeight);
            syncMobRigs(0.016);
            onWaveStarted?.(state.wave, spawned.length);
            return spawned.length;
        },
        nextWave() {
            if (!state.active) return this.start(1);
            for (const id of Array.from(mobControllers.keys())) cleanupMobVisual(id);
            state.mobs.length = 0;
            const spawned = MobRushEngine.spawnMobWave(state, state.wave + 1, sampleHeight);
            syncMobRigs(0.016);
            onWaveStarted?.(state.wave, spawned.length);
            return spawned.length;
        },
        stop() {
            state.active = false;
            state.lockTargetId = null;
            for (const id of Array.from(mobControllers.keys())) cleanupMobVisual(id);
            state.mobs.length = 0;
            perimRing.visible = false;
            lockGroup.visible = false;
        },
        healPlayer() { state.playerHp = state.playerMaxHp; },
        cycleLockOn(playerPos, extraTargets = [], viewFwd = null) {
            const allTargets = [...state.mobs.filter(m => !m.dead), ...extraTargets];
            return MobRushEngine.cycleLockTarget(state, playerPos, allTargets, viewFwd);
        },
        applyPlayerStrike(strikeOpts) {
            strikeFlashTimer = 0.22;
            const mobGuardSegments = {};
            const targetBodyParts = {};
            for (const m of state.mobs) {
                if (m.dead || m.hp <= 0) continue;
                const mCtrl = mobControllers.get(m.id);
                if (mCtrl?.state?.pos && Math.hypot(mCtrl.state.pos.x - m.x, mCtrl.state.pos.z - m.z) > 0.05) {
                    mCtrl.stepFromExternal?.(0.016, { x: m.x, z: m.z, yaw: m.yaw || 0, isRunning: false });
                }
                if (state.blockMode !== 'off') {
                    const seg = getRigBladeSegment(mCtrl, m.weaponType);
                    if (seg) {
                        mobGuardSegments[m.id] = {
                            start: { x: seg.start.x, y: seg.start.y, z: seg.start.z },
                            end: { x: seg.end.x, y: seg.end.y, z: seg.end.z }
                        };
                    }
                }
                const parts = mCtrl?.getBodyPartCapsules?.();
                if (parts?.length) targetBodyParts[m.id] = parts;
            }
            const res = MobRushEngine.applyPlayerStrikeToArena(state, { ...strikeOpts, mobGuardSegments, targetBodyParts });
            for (const c of (res.clashes || [])) {
                this.triggerClashMarker(c.point);
                const mCtrl = mobControllers.get(c.mobId);
                mCtrl?.triggerAutoBlockGuard?.(strikeOpts.attackKind || 'slash', 1.15);
                mCtrl?.triggerParryDeflect?.(11.0, 1);
                onSteelClash?.(c, state);
            }
            for (const h of res.hits) {
                const mCtrl = mobControllers.get(h.target.id);
                if (mCtrl?.damageLimb) {
                    const limbRes = mCtrl.damageLimb(h.hitLimbId || 'CHEST', h.damage);
                    h.limbSevered = Boolean(limbRes?.severed);
                    h.limbHp = limbRes?.slot?.hp;
                    if (limbRes?.mobility) {
                        const baseSpd = MobRushEngine.MOB_ARCHETYPES[h.target.archetypeId]?.speed || 2.8;
                        h.target.speed = baseSpd * (limbRes.mobility.speedMult ?? 1.0);
                    }
                }
                onMobDamaged?.(h);
                if (h.killed) {
                    cleanupMobVisual(h.target.id);
                    onMobKilled?.(h.target, state);
                }
            }
            return res;
        },
        step(dt, playerCtx = {}, extraTargets = []) {
            elapsed += dt;
            if (strikeFlashTimer > 0) strikeFlashTimer = Math.max(0, strikeFlashTimer - dt);
            if (clashFlashTimer > 0) {
                clashFlashTimer = Math.max(0, clashFlashTimer - dt);
                const k = 1 - (clashFlashTimer / 0.42);
                clashRing.scale.setScalar(1 + k * 2.2);
                clashCore.scale.setScalar(Math.max(0.05, 1.35 * (1 - k)));
                clashRing.material.opacity = Math.max(0, 0.9 * (1 - k));
                clashGroup.rotation.y += dt * 7.5;
                if (clashFlashTimer <= 0) clashGroup.visible = false;
            }
            const pPos = playerCtx.pos || { x: 0, y: 0, z: 0 };
            const pYaw = playerCtx.yaw ?? 0;

            let stepEvents = { playerHits: [], waveAdvanced: false };
            if (state.active) {
                const mobBladeSegments = {};
                for (const m of state.mobs) {
                    if (m.dead || m.hp <= 0) continue;
                    const mCtrl = mobControllers.get(m.id);
                    const seg = getRigBladeSegment(mCtrl, m.weaponType);
                    if (seg) {
                        mobBladeSegments[m.id] = {
                            start: { x: seg.start.x, y: seg.start.y, z: seg.start.z },
                            end: { x: seg.end.x, y: seg.end.y, z: seg.end.z }
                        };
                    }
                }
                stepEvents = MobRushEngine.stepMobRushArena(state, dt, { ...playerCtx, mobBladeSegments }, sampleHeight);
                if (stepEvents.waveAdvanced) onWaveStarted?.(state.wave, state.mobs.filter(m => !m.dead).length);
                for (const ph of stepEvents.playerHits) {
                    if (ph.autoBlocked) {
                        if (ph.clashPoint) this.triggerClashMarker(ph.clashPoint);
                        mobControllers.get(ph.mob?.id)?.triggerParryDeflect?.(10.5, 1);
                    }
                    onPlayerDamaged?.(ph, state);
                }
                syncMobRigs(dt, playerCtx);
            }

            const allTargets = [...state.mobs.filter(m => !m.dead), ...extraTargets];
            const locked = MobRushEngine.resolveLockedTarget(state, pPos, allTargets);
            if (locked?.target) {
                const t = locked.target;
                const ty = t.y ?? sampleHeight(t.x ?? 0, t.z ?? 0);
                lockGroup.visible = true;
                lockGroup.position.set(t.x ?? 0, ty, t.z ?? 0);
                lockDiamond.position.y = (t.height ?? 1.8) + 0.35 + Math.sin(elapsed * 6.5) * 0.08;
                lockDiamond.rotation.y = elapsed * 3.4;
                lockHalo.position.y = (t.height ?? 1.8) * 0.62;
                lockHalo.rotation.z = -elapsed * 2.4;
                lockFloorRing.position.y = 0.04;
                lockFloorRing.scale.setScalar(0.95 + Math.sin(elapsed * 5.0) * 0.08);
            } else {
                lockGroup.visible = false;
            }

            updateHitboxVisualizer(playerCtx);
            return { locked, stepEvents };
        }
    };
}

export const MobRushVfx = {
    createMobRushArena3D
};

export default MobRushVfx;
