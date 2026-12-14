function processHotkeys() {
    if (tapped['Tab']) toggleLogModal();
    if (tapped['Escape']) {
        if (!document.getElementById('dialogBox').classList.contains('hidden')) closeDialog();
        else if (!document.getElementById('logModal').classList.contains('hidden')) toggleLogModal(false);
    }
    if (tapped['KeyU']) toggleQualityMode();

    if (state.started && !isOverlayBlocking()) {
        if (tapped['KeyV']) toggleCameraMode();
        if (tapped['KeyF']) toggleFocusMode();
        if (tapped['KeyC']) triggerOutfitConcession();
        if (tapped['KeyM']) document.getElementById('btnAudio').click();
        if (tapped['KeyE'] || tapped['Enter']) handleContextUse();
        if (tapped['KeyR']) handlePosterRip();
        if (tapped['KeyG']) handleAnchorInfuseOrSiphon(true);
        if (tapped['KeyX']) handleAnchorInfuseOrSiphon(false);
        if (tapped['AttackPrimary'] || tapped['KeyJ']) triggerPrimaryAttack();
        if (tapped['AttackRanged'] || tapped['KeyK']) triggerRangedBolt();

        if (tapped['Space'] && !player.inVehicle && player.dodgeTimer <= 0 && state.stamina >= 18) {
            player.dodgeTimer = 0.22; state.stamina -= 18;
            evolveAttribute('DODGE', 0.4); sfx.slash();
        }
    }
    for (const k in tapped) delete tapped[k];
}

function resolveStaticCollisions(x, z, radius = 1.0) {
    let nx = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, x));
    // North (z < -196) is open through the 100-Mile Mountain Ring into the truly Endless Dunes!
    let nz = Math.min(WORLD_HALF, z);
    if (state.mode === 'QUARRY') return { x: Math.max(-23.5, Math.min(23.5, nx)), z: Math.max(-23.5, Math.min(23.5, nz)) };
    for (const c of world.colliders) {
        const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), minD = c.r + radius;
        if (d < minD && d > 0.001) { nx = c.x + (dx / d) * minD; nz = c.z + (dz / d) * minD; }
    }
    if (world.epitaphWall && !state.focusActive && !state.epitaphRevealed) {
        const ew = world.epitaphWall, dx = nx - ew.x, dz = nz - ew.z, d = Math.hypot(dx, dz);
        if (d < ew.r + radius && d > 0.001) { nx = ew.x + (dx / d) * (ew.r + radius); nz = ew.z + (dz / d) * (ew.r + radius); }
    }
    return { x: nx, z: nz };
}
function updatePlayerAndVehicles(dt) {
    if (player.swingTimer > 0) player.swingTimer = Math.max(0, player.swingTimer - dt);
    if (player.boltCd > 0) player.boltCd = Math.max(0, player.boltCd - dt);
    if (player.dodgeTimer > 0) player.dodgeTimer = Math.max(0, player.dodgeTimer - dt);
    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);

    const crowBonus = state.storyDensity >= 25 ? 1.5 : 1.0;
    const surgeSpeed = state.foundationFireTimer > 0 ? 1.45 : (state.wendigoForm ? 1.3 : 1.0);

    world.vehicles.forEach(v => {
        if (v.turretCd > 0) v.turretCd = Math.max(0, v.turretCd - dt);
        if (player.inVehicle === v && !isOverlayBlocking()) {
            const throttle = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 0.65 : 0);
            const steer = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
            const drifting = !!keys['Space'], boost = (keys['ShiftLeft'] || keys['ShiftRight']) ? 1.2 : 1.0;
            if (throttle !== 0) v.speed += throttle * v.spec.accel * boost * dt;
            else v.speed *= Math.pow(0.22, dt);
            const maxSpd = v.spec.maxSpeed * boost;
            v.speed = Math.max(-maxSpd * 0.45, Math.min(maxSpd, v.speed));
            if (Math.abs(v.speed) > 0.8) v.heading += steer * v.spec.turnRate * (drifting ? 1.55 : 1.0) * (v.speed >= 0 ? 1 : -1) * dt;
            const fwdX = Math.sin(v.heading) * v.speed, fwdZ = Math.cos(v.heading) * v.speed, grip = drifting ? 3.2 : 9.5;
            v.vx += (fwdX - v.vx) * Math.min(1, grip * dt); v.vz += (fwdZ - v.vz) * Math.min(1, grip * dt);
            const resolved = resolveStaticCollisions(v.x + v.vx * dt, v.z + v.vz * dt, 2.2);
            v.x = resolved.x; v.z = resolved.z; v.y = getTerrainHeight(v.x, v.z);
            player.x = v.x; player.y = v.y; player.z = v.z; player.heading = v.heading;
            sfx.updateEngine(true, v.speed / v.spec.maxSpeed);

            if (Math.abs(v.speed) > 9) {
                for (let i = world.enemies.length - 1; i >= 0; i--) {
                    const e = world.enemies[i];
                    if (Math.hypot(e.x - v.x, e.z - v.z) < 3.4) {
                        sfx.boom();
                        if (e.superviseOnly) { e.superviseOnly = false; addHeat(45, 'Rammed Chancery Bailiff'); }
                        damageEnemy(i, Math.abs(v.speed) * 2.4 * v.spec.ramMult);
                    }
                }
            }
        } else if (v.aiDriver && state.mode === 'OVERWORLD') {
            v.aiAngle += 0.085 * dt;
            const targetX = Math.cos(v.aiAngle) * 92, targetZ = Math.sin(v.aiAngle) * 86;
            v.heading = Math.atan2(targetX - v.x, targetZ - v.z); v.speed = 11.5;
            v.x += Math.sin(v.heading) * v.speed * dt; v.z += Math.cos(v.heading) * v.speed * dt;
            v.y = getTerrainHeight(v.x, v.z);
        } else {
            v.speed *= Math.pow(0.1, dt); v.y = getTerrainHeight(v.x, v.z);
        }
        v.mesh.position.set(v.x, v.y, v.z); v.mesh.rotation.y = v.heading;
        if (v.mesh.userData.wheels) v.mesh.userData.wheels.forEach(w => { w.rotation.x += v.speed * dt * 0.9; });
    });

    if (!player.inVehicle) {
        sfx.updateEngine(false, 0);
        let inX = 0, inZ = 0;
        if (!isOverlayBlocking()) {
            inX = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
            inZ = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);
        }
        const mag = Math.hypot(inX, inZ), sprinting = (keys['ShiftLeft'] || keys['ShiftRight']) && state.stamina > 2;
        if (sprinting && mag > 0.1) state.stamina = Math.max(0, state.stamina - 22 * dt);
        else state.stamina = Math.min(100, state.stamina + 18 * crowBonus * dt);

        const baseSpd = (sprinting ? 14.5 : 9.6) * (1 + state.bodyRunes.L_LEG * 0.06) * surgeSpeed * (player.dodgeTimer > 0 ? 2.15 : 1.0);
        if (mag > 0.05) {
            const nx = inX / mag, nz = inZ / mag;
            if (state.camMode === 1) {
                const camYaw = Math.atan2(camera.position.x - player.x, camera.position.z - player.z);
                player.heading = Math.atan2(nx, nz) + camYaw;
            } else player.heading = Math.atan2(nx, nz) + state.camYawOffset;
            player.speed = baseSpd;
            const res = resolveStaticCollisions(player.x + Math.sin(player.heading) * player.speed * dt, player.z + Math.cos(player.heading) * player.speed * dt, 0.85);
            player.x = res.x; player.z = res.z;
        } else if (player.dodgeTimer > 0) {
            const res = resolveStaticCollisions(player.x + Math.sin(player.heading) * 18 * dt, player.z + Math.cos(player.heading) * 18 * dt, 0.85);
            player.x = res.x; player.z = res.z; player.speed = 18;
        } else player.speed = 0;

        player.y = state.mode === 'QUARRY' ? 0 : getTerrainHeight(player.x, player.z);
        const activeRig = state.wendigoForm ? player.wendigoRig : player.rig;
        activeRig.position.set(player.x, player.y, player.z); activeRig.rotation.y = player.heading;
        if (activeRig.userData.customBound) {
            const cb = activeRig.userData.customBound;
            const mode = player.swingTimer > 0 ? 'SLASH' : (player.dodgeTimer > 0 ? 'DODGE_HOP' : (player.speed > 11.5 ? 'SPRINT' : (player.speed > 0.5 ? 'WALK' : 'IDLE')));
            (typeof animateWithClipOrChassis === 'function' ? animateWithClipOrChassis : animateChassis)(cb.nodeRefs, cb.restTransforms, mode, state.time, cb.chassis, { wingsAsArms: cb.wingsAsArms });
        } else {
            animateRig(activeRig, dt, player.speed, player.swingTimer, state.time);
        }
        if (player.auraMesh) {
            player.auraMesh.material.opacity = state.foundationFireTimer > 0 ? (0.45 + 0.25 * Math.sin(state.time * 12)) : 0;
            player.auraMesh.rotation.y += dt * 2.8;
        }
    }
    playerLantern.position.set(player.x, player.y + 3.4, player.z);
}
let lastRecordedHeat = 0;
function updateEnemiesAndQuarry(dt) {
    if (state.mode === 'QUARRY') {
        world.quarryWardens.forEach((w, idx) => {
            const t = state.time * 0.85 + w.phase, wx = w.baseX + Math.sin(t) * 9.5, wz = w.baseZ + Math.cos(t * 0.7) * 4.5;
            w.heading = Math.atan2(wx - w.mesh.position.x, wz - w.mesh.position.z);
            w.mesh.position.set(wx, 0, wz); w.mesh.rotation.y = w.heading;
            animateRig(w.mesh, dt, 4.5, 0, state.time + idx);
            const px = player.x - wx, pz = player.z - wz, dist = Math.hypot(px, pz);
            if (dist < 10.5) {
                const dot = (px * Math.sin(w.heading) + pz * Math.cos(w.heading)) / Math.max(0.01, dist);
                if (dot > 0.86 && player.z < -2) {
                    player.x = 0; player.z = 15; state.quarryHours += 1.5; sfx.voidHorn();
                    showToast('SPOTTED IN WARDEN VISION CONE! Dragged back to Quarry Floor (+1.5h Sentence)!', '#fb7185');
                }
            }
        });
        return;
    }

    const bailiffs = world.enemies.filter(e => e.type === 'BAILIFF');
    if (state.heat >= 400 && bailiffs.length < 2) {
        const ang = Math.random() * Math.PI * 2;
        spawnEnemy('BAILIFF', player.x + Math.cos(ang) * 18, player.z + Math.sin(ang) * 18);
    }
    if (state.heat > lastRecordedHeat) bailiffs.forEach(b => { b.superviseOnly = false; });
    lastRecordedHeat = state.heat;

    const isNight = state.dayClock >= 0.72 || state.day === 14;
    for (let i = world.enemies.length - 1; i >= 0; i--) {
        const e = world.enemies[i];
        if (e.atkCd > 0) e.atkCd = Math.max(0, e.atkCd - dt);
        const dx = player.x - e.x, dz = player.z - e.z, dist = Math.hypot(dx, dz);

        if (state.scornTimer > 0 && e.type !== 'OUTLAW') { animateRig(e.mesh, dt, 0, 0, state.time + i); continue; }
        if (e.superviseOnly) {
            if (state.heat < 400) { overworldGroup.remove(e.mesh); world.enemies.splice(i, 1); continue; }
            if (dist > 6.2) {
                e.mesh.rotation.y = Math.atan2(dx, dz);
                e.x += (dx / dist) * e.spd * dt; e.z += (dz / dist) * e.spd * dt;
                e.y = getTerrainHeight(e.x, e.z); e.mesh.position.set(e.x, e.y, e.z);
                animateRig(e.mesh, dt, e.spd, 0, state.time + i);
            } else animateRig(e.mesh, dt, 0, 0, state.time + i);
            continue;
        }
        if ((e.type === 'GUARD' || e.type === 'BOUNTY') && state.heat <= 0) {
            overworldGroup.remove(e.mesh); world.enemies.splice(i, 1); continue;
        }
        const aggroRange = (e.type === 'HUNTER' || e.type === 'BOUNTY' || e.type === 'GUARD') ? 65 : (isNight ? 42 : 26);
        if (dist < aggroRange && dist > 1.9) {
            e.mesh.rotation.y = Math.atan2(dx, dz);
            const moveSpd = e.spd * (e.type === 'WENDIGO' && isNight ? 1.22 : 1.0);
            e.x += (dx / dist) * moveSpd * dt; e.z += (dz / dist) * moveSpd * dt;
            e.y = getTerrainHeight(e.x, e.z); e.mesh.position.set(e.x, e.y, e.z);
            animateRig(e.mesh, dt, moveSpd, e.atkCd, state.time + i);
        } else if (dist <= 2.35) {
            if (e.atkCd <= 0) { e.atkCd = 0.95; damagePlayer(e.dmg, e.type); }
            animateRig(e.mesh, dt, 0, e.atkCd, state.time + i);
        } else animateRig(e.mesh, dt, 0, 0, state.time + i);
    }
}
function updateWorldSystems(dt) {
    state.time += dt; state.peacefulTimer += dt;
    if (state.foundationFireTimer > 0) state.foundationFireTimer = Math.max(0, state.foundationFireTimer - dt);
    if (state.scornTimer > 0) state.scornTimer = Math.max(0, state.scornTimer - dt);
    if (state.shackleDebuff > 0) state.shackleDebuff = Math.max(0, state.shackleDebuff - dt);
    if (state.voidFlash > 0) state.voidFlash = Math.max(0, state.voidFlash - dt * 0.85);
    if (state.dmgFlash > 0) state.dmgFlash = Math.max(0, state.dmgFlash - dt * 2.2);

    const targetFocus = state.focusActive ? 1.0 : 0.0;
    state.focusBlend += (targetFocus - state.focusBlend) * Math.min(1, dt * 6);
    if (state.focusActive) evolveAttribute('FOCUS', 0.12 * dt);

    world.focusPlumes.forEach(fp => { fp.mat.opacity = state.focusBlend * (0.34 + 0.14 * Math.sin(state.time * 5)); });
    if (world.epitaphWall) {
        if (state.focusActive || state.epitaphRevealed) { world.epitaphWall.mat.opacity = 0.26; world.epitaphWall.mat.emissive.setHex(0x855a10); }
        else { world.epitaphWall.mat.opacity = 1.0; world.epitaphWall.mat.emissive.setHex(0x000000); }
    }

    state.dayClock += dt / DAY_DURATION;
    if (!state.sunsetAuditedToday && state.dayClock >= 0.65) { state.sunsetAuditedToday = true; runSunsetScribeAudit(); }
    if (state.dayClock >= 1.0) {
        state.dayClock -= 1.0; state.sunsetAuditedToday = false;
        applyLegendaryAtrophyAndRollover(); state.day++;
        if (state.day > 14) { state.day = 1; triggerFortnightlyShift(); }
        else if (state.day === 14) { sfx.voidHorn(); showToast('DAY 14 DAWNS: THE WHITE VOID SHIFT HAS BEGUN!', '#ffffff'); }
    }

    if (state.mode === 'QUARRY') { scene.background.setHex(0x09080f); scene.fog.color.setHex(0x09080f); scene.fog.density = 0.022; sunLight.intensity = 0.25; }
    else if (state.day === 14) { scene.background.setHex(0xeef4fa); scene.fog.color.setHex(0xeef4fa); scene.fog.density = 0.015; sunLight.intensity = 1.9; sunLight.color.setHex(0xffffff); }
    else if (state.dayClock < 0.22) { scene.background.setHex(0x2a233d); scene.fog.color.setHex(0x2a233d); scene.fog.density = 0.0085; sunLight.intensity = 1.05; sunLight.color.setHex(0xffc58f); }
    else if (state.dayClock < 0.62) { scene.background.setHex(0x1f283d); scene.fog.color.setHex(0x1f283d); scene.fog.density = 0.0072; sunLight.intensity = 1.3; sunLight.color.setHex(0xfff0d6); }
    else if (state.dayClock < 0.75) { scene.background.setHex(0x36182c); scene.fog.color.setHex(0x36182c); scene.fog.density = 0.0095; sunLight.intensity = 0.85; sunLight.color.setHex(0xff6b4a); }
    else { scene.background.setHex(0x070914); scene.fog.color.setHex(0x070914); scene.fog.density = 0.0125; sunLight.intensity = 0.28; sunLight.color.setHex(0x6c8cff); }
    world.anchors.forEach(a => { a.dome.material.uniforms.uTime.value = state.time; a.dome.material.uniforms.uFuel.value = a.settlement.fuelLevel; a.monolith.rotation.y += dt * 0.15; });
    if (world.weavePortal) world.weavePortal.disc.rotation.z += dt * 1.4;
    world.reagents.forEach(r => { if (r.active) r.mesh.rotation.y += dt * 1.8; });
    if (state.activeContract && state.activeContract.mesh) state.activeContract.mesh.rotation.y += dt * 2.4;

    if (world.shackle && state.mode === 'OVERWORLD') {
        world.shackle.angle += dt * 0.06;
        const sx = Math.sin(world.shackle.angle) * 58, sz = Math.cos(world.shackle.angle * 0.8) * 58, sy = getTerrainHeight(sx, sz);
        world.shackle.mesh.rotation.y = Math.atan2(sx - world.shackle.x, sz - world.shackle.z);
        world.shackle.x = sx; world.shackle.z = sz; world.shackle.mesh.position.set(sx, sy, sz);
        animateRig(world.shackle.mesh, dt, 3.2, 0, state.time);
        if (Math.hypot(player.x - sx, player.z - sz) < 2.6 && state.shackleDebuff <= 0) {
            state.shackleDebuff = 8.0; showToast('THE SHACKLE PHASED THROUGH YOU: Inflicted "Creeped Out" Spatial Shiver!', '#9ca3af');
        }
    }

    if (world.mountainMirageWall && state.mode === 'OVERWORLD') {
        const mDepth = player.z < -196 ? (-196 - player.z) * 0.5 : 0; // 2u = 1 mile
        if (mDepth < 75) {
            // Miles 0-75: Mirage sits ahead, making mountains appear endless forward
            world.mountainMirageWall.visible = true;
            world.mountainMirageWall.position.z = Math.min(-346, player.z - 80);
        } else if (mDepth < 80) {
            // Miles 75-80: Inside the 5-mile optical illusion zone
            world.mountainMirageWall.visible = true;
            world.mountainMirageWall.position.z = player.z - 36;
        } else {
            // Miles 80-100 & 100+ Dunes: Mirage flips behind you at mile 78, revealing Dunes ahead while making mountains look endless behind!
            world.mountainMirageWall.visible = true;
            world.mountainMirageWall.position.z = -348;
        }
        if (world.dunesFloor && player.z < -410) {
            const snapZ = Math.min(-790, Math.round((player.z - 380) / 40) * 40);
            if (world.dunesFloor.position.z !== snapZ) {
                world.dunesFloor.position.z = snapZ;
                const dp = world.dunesFloor.geometry.attributes.position;
                for (let i = 0; i < dp.count; i++) {
                    dp.setY(i, getTerrainHeight(dp.getX(i), dp.getZ(i) + snapZ));
                }
                dp.needsUpdate = true;
                world.dunesFloor.geometry.computeVertexNormals();
            }
        }
        state.mountainDepthMiles = Math.min(100, Number(mDepth.toFixed(1)));
        state.dunesOutwardMiles = mDepth > 100 ? Number((mDepth - 100).toFixed(1)) : 0;
        state.mustReturnMiles = mDepth > 0 ? Number(mDepth.toFixed(1)) : 0;
    }

    if (world.crowMesh) {
        world.crowMesh.visible = state.storyDensity >= 25 && state.mode === 'OVERWORLD';
        if (world.crowMesh.visible) {
            const ca = state.time * 2.1;
            world.crowMesh.position.set(player.x + Math.cos(ca) * 2.8, player.y + 4.3 + Math.sin(ca * 2) * 0.25, player.z + Math.sin(ca) * 2.8);
            world.crowMesh.rotation.y = -ca;
            const flap = Math.sin(state.time * 14) * 0.55;
            world.crowMesh.userData.cWingL.rotation.z = flap; world.crowMesh.userData.cWingR.rotation.z = -flap;
        }
    }
    if (world.orbMesh) {
        world.orbMesh.visible = state.orbActive && state.mode === 'OVERWORLD';
        if (world.orbMesh.visible) {
            world.orbMesh.position.set(player.x - 1.35, player.y + 2.6 + Math.sin(state.time * 3.5) * 0.2, player.z - 1.1);
            world.orbMesh.rotation.x += dt * 1.5; world.orbMesh.rotation.y += dt * 2.1;
        }
    }

    for (let i = world.projectiles.length - 1; i >= 0; i--) {
        const p = world.projectiles[i]; p.life -= dt; p.x += p.vx * dt; p.z += p.vz * dt; p.mesh.position.set(p.x, p.y, p.z);
        let hit = false;
        if (p.friendly) {
            for (let j = world.enemies.length - 1; j >= 0; j--) {
                const e = world.enemies[j];
                if (Math.hypot(e.x - p.x, e.z - p.z) < 1.8) {
                    if (e.superviseOnly) { e.superviseOnly = false; addHeat(45, 'Shot Chancery Bailiff'); }
                    damageEnemy(j, p.dmg); hit = true; break;
                }
            }
        }
        if (hit || p.life <= 0) { overworldGroup.remove(p.mesh); world.projectiles.splice(i, 1); }
    }
    for (let i = world.particles.length - 1; i >= 0; i--) {
        const pt = world.particles[i]; pt.life -= dt;
        pt.mesh.position.x += pt.vx * dt; pt.mesh.position.y += pt.vy * dt; pt.mesh.position.z += pt.vz * dt; pt.vy -= 18 * dt;
        if (pt.life <= 0) { overworldGroup.remove(pt.mesh); world.particles.splice(i, 1); }
    }

    postMat.uniforms.uFocus.value = state.focusBlend;
    postMat.uniforms.uVoidFlash.value = state.voidFlash;
    postMat.uniforms.uDamageFlash.value = state.dmgFlash;
    postMat.uniforms.uCreep.value = Math.min(1, state.shackleDebuff / 4);
    postMat.uniforms.uTime.value = state.time;
}
function updateCamera(dt) {
    if (!state.started) {
        const a = state.time * 0.22;
        camera.position.set(Math.cos(a) * 34, 18, Math.sin(a) * 34);
        camera.lookAt(0, 4, 0);
        return;
    }
    let desiredPos, lookTarget;
    if (state.camMode === 0 || state.mode === 'QUARRY') {
        const dist = (player.inVehicle ? 26 : 19) * state.camZoom, height = (player.inVehicle ? 21 : 15.5) * state.camZoom;
        const cx = player.x + Math.sin(state.camYawOffset) * dist, cz = player.z + Math.cos(state.camYawOffset) * dist;
        const groundFloor = state.mode === 'QUARRY' ? 0 : getTerrainHeight(cx, cz);
        desiredPos = new THREE.Vector3(cx, Math.max(groundFloor + 3.0, player.y + height), cz);
        lookTarget = new THREE.Vector3(player.x, player.y + 1.6, player.z);
    } else {
        const backDist = (player.inVehicle ? 11.5 : 6.8) * state.camZoom, upDist = (player.inVehicle ? 4.8 : 3.4) * state.camZoom;
        const yaw = player.heading + state.camYawOffset;
        desiredPos = new THREE.Vector3(player.x - Math.sin(yaw) * backDist, Math.max(getTerrainHeight(player.x, player.z) + 1.5, player.y + upDist), player.z - Math.cos(yaw) * backDist);
        lookTarget = new THREE.Vector3(player.x + Math.sin(player.heading) * 6, player.y + 2.1, player.z + Math.cos(player.heading) * 6);
    }
    camera.position.lerp(desiredPos, Math.min(1, dt * 8.5));
    camera.lookAt(lookTarget);
}

const df64HudCache = (typeof createHudDiffCache === 'function') ? createHudDiffCache() : null;
const setDf64Txt = (id, v) => { if (df64HudCache) df64HudCache.setText(id, v); else { const e = document.getElementById(id); if (e) e.textContent = v; } };
const setDf64W = (id, v) => { if (df64HudCache) df64HudCache.setStyle(id, 'width', v); else { const e = document.getElementById(id); if (e) e.style.width = v; } };
const setDf64Html = (id, h) => { if (df64HudCache) df64HudCache.setHtml(id, h); else { const e = document.getElementById(id); if (e) e.innerHTML = h; } };
const setDf64Cls = (id, cls, f) => { if (df64HudCache) df64HudCache.setClassToggle(id, cls, f); else document.getElementById(id)?.classList.toggle(cls, f); };

function updateHUDAndPrompts() {
    if (!state.started) return;
    let nearestS = SETTLEMENTS[0], bestD = 9999;
    SETTLEMENTS.forEach(s => {
        if (s.hidden && !state.epitaphRevealed && !state.focusActive) return;
        const d = Math.hypot(s.x - player.x, s.z - player.z);
        if (d < bestD) { bestD = d; nearestS = s; }
    });
    const regionLabel = state.mode === 'QUARRY'
        ? 'TERMINUS PRISON QUARRY'
        : (state.dunesOutwardMiles > 0
            ? `DUNES +${state.dunesOutwardMiles}MI (RET ${state.mustReturnMiles}MI)`
            : (state.mountainDepthMiles > 0
                ? (state.mountainDepthMiles >= 80
                    ? `OUTER PEAKS ${state.mountainDepthMiles}/100 MI`
                    : (state.mountainDepthMiles >= 75 ? `MOUNTAIN HAZE ${state.mountainDepthMiles} MI` : `MOUNTAIN RING ${state.mountainDepthMiles}/100 MI`))
                : (bestD < 52 ? nearestS.name : 'THE CHURN // DARK FOREST')));
    setDf64Txt('hudRegionName', regionLabel);
    setDf64Txt('hudIdentity', state.wendigoForm ? `FERAL WENDIGO (${state.wendigoKillsNeeded} PREY)` : (player.inVehicle ? player.inVehicle.spec.name.toUpperCase().slice(0, 20) : 'UNBOUND SEEKER'));
    const phaseStr = state.day === 14 ? 'WHITE VOID' : (state.dayClock < 0.22 ? 'DAWN' : (state.dayClock < 0.62 ? 'DAY' : (state.dayClock < 0.75 ? 'SUNSET' : 'NIGHT')));
    setDf64Txt('hudDayClock', `DAY ${state.day}/14 • ${phaseStr}`);
    setDf64Txt('hudHpText', `${Math.max(0, Math.round(state.hp))} / ${state.maxHp}`);
    setDf64W('hudHpBar', `${Math.max(0, Math.min(100, (state.hp / state.maxHp) * 100))}%`);

    if (player.inVehicle) {
        const v = player.inVehicle, pct = Math.max(0, Math.round((v.hp / v.maxHp) * 100));
        setDf64Txt('hudStamLabel', 'CONVOY HULL');
        setDf64Txt('hudStamText', `${pct}%`);
        setDf64W('hudStamBar', `${pct}%`);
    } else {
        setDf64Txt('hudStamLabel', state.storyDensity >= 25 ? 'STAMINA (CROW 1.5x)' : 'STAMINA');
        setDf64Txt('hudStamText', `${Math.round(state.stamina)}%`);
        setDf64W('hudStamBar', `${state.stamina}%`);
    }
    setDf64Txt('hudTallies', state.tallies);
    setDf64Txt('hudFuel', state.fuelCrates);
    setDf64Txt('hudDossiers', state.dossiers);
    setDf64Txt('hudStory', state.storyDensity);

    let pills = '';
    if (state.foundationFireTimer > 0) pills += `<span class="pixel-font text-[6px] bg-amber-500 text-black px-1.5 py-0.5 rounded">🔥 SURGE ${Math.ceil(state.foundationFireTimer)}s</span>`;
    if (state.scornTimer > 0) pills += `<span class="pixel-font text-[6px] bg-zinc-700 text-amber-200 px-1.5 py-0.5 rounded">👁 SCORN ${Math.ceil(state.scornTimer)}s</span>`;
    if (state.storyDensity >= 25) pills += `<span class="pixel-font text-[6px] bg-indigo-950 text-cyan-300 border border-cyan-500/40 px-1.5 py-0.5 rounded">🐦 CROW WATCH</span>`;
    if (state.orbActive) pills += `<span class="pixel-font text-[6px] bg-amber-950 text-amber-300 border border-amber-500/40 px-1.5 py-0.5 rounded">◉ THE ORB</span>`;
    setDf64Html('hudBuffRow', pills);

    const h = state.heat;
    const tierName = h <= 0 ? 'CLEAR' : (h < 100 ? 'T1 SHADOW' : (h < 250 ? 'T2 CORDON' : (h < 400 ? 'T3 ENFORCERS' : (h < 550 ? 'T4 INFAMY' : 'T5 BOUNTY'))));
    setDf64Txt('hudHeatTier', tierName);
    setDf64Txt('hudHeatVal', h);
    setDf64Txt('hudPosterCount', Math.ceil(h / 10));
    setDf64Txt('hudHeatChk', state.heatCheckpoint);
    setDf64Cls('hudBailiffTag', 'hidden', h < 400);
    if (state.mode === 'QUARRY') setDf64Txt('quarryHoursText', `SENTENCE: ${state.quarryHours.toFixed(1)} HRS`);
    const qEl = document.getElementById('hudQuestText');
    if (qEl) {
        let qTxt;
        if (state.mode === 'QUARRY') qTxt = 'Quarry: Swing Pickaxe [Click/J] on rocks, sleep on Cot [E], or sneak past Red Cones to Gate [E].';
        else if (!state.visitedWeave) qTxt = 'Day 1: Enter The Weave purple portal [19,15] in Obsidian Citadel or hijack a Convoy [E]!';
        else if (state.activeContract) {
            qTxt = state.activeContract.collected
                ? 'Contract item in hand! Defeat any ambushing Hunter & redeem at a Careers Board [E]!'
                : `${state.activeContract.title} at [${Math.round(state.activeContract.x)}, ${Math.round(state.activeContract.z)}].`;
        } else if (!state.epitaphRevealed) qTxt = "Hijack Fuel Convoys, fence crates at The Rookery [135,95], & pulse Focus [F] in NE Mountains [152,-152]!";
        else qTxt = "Primal Mystery Uncovered! Forge Ash-Tongue Flesh-Runes [TAB] & rule the King's Chain!";
        setDf64Txt('hudQuestText', qTxt);
    }

    let promptMsg = '';
    if (state.mode === 'QUARRY') {
        if (Math.hypot(player.x - world.quarryCot.x, player.z - world.quarryCot.z) < 4.2) promptMsg = '[E] PRISONER STRAW COT (SERVE SENTENCE)';
        else if (Math.hypot(player.x - world.quarryExitGate.x, player.z - world.quarryExitGate.z) < 4.8) promptMsg = '[E] PICK SUBTERRANEAN CHAIN-GATE LOCK';
        else if (world.quarryRocks.some(r => r.hp > 0 && Math.hypot(r.x - player.x, r.z - player.z) < 4.0)) promptMsg = '[CLICK / J] HEW BASALT PILE (-2.0h SENTENCE)';
    } else if (player.inVehicle) {
        promptMsg = `[E] EXIT ${player.inVehicle.spec.name.toUpperCase()} • [SPACE] HANDBRAKE DRIFT`;
    } else {
        const nearV = world.vehicles.find(v => Math.hypot(v.x - player.x, v.z - player.z) < 4.6);
        const nearNB = world.noticeBoards.find(nb => Math.hypot(nb.x - player.x, nb.z - player.z) < 5.2);
        const nearA = world.anchors.find(a => Math.hypot(a.x - player.x, a.z - player.z) < 6.5);
        const nearNPC = world.npcs.find(n => Math.hypot(n.x - player.x, n.z - player.z) < 4.5);
        const nearCB = world.careerBoards.find(cb => Math.hypot(cb.x - player.x, cb.z - player.z) < 4.5);
        const nearCrate = world.fuelCrates.find(c => !c.collected && Math.hypot(c.x - player.x, c.z - player.z) < 3.6);
        if (nearV) promptMsg = `[E] HIJACK ${nearV.spec.name.toUpperCase()}${nearV.cratesLeft > 0 ? ` (+${nearV.cratesLeft} FUEL)` : ''}`;
        else if (nearCrate) promptMsg = '[E] STEAL CROWN BARRIER FUEL CRATE (+HEAT)';
        else if (world.weavePortal && Math.hypot(world.weavePortal.x - player.x, world.weavePortal.z - player.z) < 4.8) promptMsg = '[E] ENTER THE WEAVE (ZERO-TIME TAVERN)';
        else if (world.epitaphAltar && Math.hypot(world.epitaphAltar.x - player.x, world.epitaphAltar.z - player.z) < 4.8) promptMsg = '[E] READ EPITAPH 18,000-YEAR BEDROCK LEDGER';
        else if (nearNPC) promptMsg = `[E] SPEAK WITH ${nearNPC.name}`;
        else if (nearCB) promptMsg = `[E] ${nearCB.settlement.name} CAREERS BOARD (5x CONTRACTS)`;
        else if (nearNB && state.heat > 0) promptMsg = '[R] RIP WANTED POSTER (-10 HEAT UNDER 400)';
        else if (nearA) promptMsg = '[G] INFUSE FUEL CRATE (-35 HEAT, +35T) • [X] SIPHON ANCHOR FUEL';
    }
    const pBox = document.getElementById('contextPrompt');
    if (promptMsg && !isOverlayBlocking()) { document.getElementById('contextPromptText').textContent = promptMsg; pBox.classList.remove('hidden'); }
    else pBox.classList.add('hidden');
}
const radarCtx = document.getElementById('radarCanvas').getContext('2d');
function renderRadarMinimap() {
    const g = radarCtx, W = 116, H = 116, cx = W / 2, cy = H / 2;
    g.fillStyle = state.day === 14 ? '#dce6f2' : '#080b14'; g.fillRect(0, 0, W, H);
    if (state.mode === 'QUARRY') {
        g.strokeStyle = '#ef4444'; g.strokeRect(18, 18, 80, 80);
        g.fillStyle = '#ffbe3c'; g.fillRect(cx + (player.x / 26) * 38 - 2, cy + (player.z / 26) * 38 - 2, 4, 4);
        return;
    }
    const scale = 0.24, toRx = (wx) => cx + (wx - player.x) * scale, toRy = (wz) => cy + (wz - player.z) * scale;
    g.strokeStyle = 'rgba(130, 120, 105, 0.45)'; g.lineWidth = 2;
    [[0,0,0,-185],[0,0,-130,110],[0,0,135,95],[0,0,-135,-85],[0,0,125,-95],[-130,110,135,95]].forEach(([x1,z1,x2,z2]) => {
        g.beginPath(); g.moveTo(toRx(x1), toRy(z1)); g.lineTo(toRx(x2), toRy(z2)); g.stroke();
    });
    SETTLEMENTS.forEach(s => {
        if (s.hidden && !state.epitaphRevealed && !state.focusActive) return;
        g.strokeStyle = s.col; g.lineWidth = 1.2;
        g.beginPath(); g.arc(toRx(s.x), toRy(s.z), Math.max(4, s.domeRadius * scale * 0.6), 0, Math.PI * 2); g.stroke();
    });
    g.fillStyle = '#2cf4e8'; world.vehicles.forEach(v => g.fillRect(toRx(v.x) - 1.5, toRy(v.z) - 1.5, 3, 3));
    world.enemies.forEach(e => {
        g.fillStyle = e.type === 'OUTLAW' ? '#ff9f1c' : (e.type === 'HUNTER' ? '#c084fc' : '#ef4444');
        g.fillRect(toRx(e.x) - 1.5, toRy(e.z) - 1.5, 3, 3);
    });
    if (state.activeContract && !state.activeContract.collected) {
        g.fillStyle = '#ffbe3c'; g.beginPath();
        g.arc(toRx(state.activeContract.x), toRy(state.activeContract.z), 3.5 + Math.sin(state.time * 8), 0, Math.PI * 2); g.fill();
    }
    g.save(); g.translate(cx, cy); g.rotate(-player.heading + Math.PI);
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -4.5); g.lineTo(3.5, 3.5); g.lineTo(-3.5, 3.5); g.closePath(); g.fill();
    g.restore();
}

buildOverworldGeometry();
buildPrisonQuarryScene();
initPlayerMeshes();
syncNoticeBoards();

const btnLoadGlbEl = document.getElementById('btnLoadCustomGlb');
const inpGlbEl = document.getElementById('inpCustomGlb');
if (btnLoadGlbEl && inpGlbEl) {
    btnLoadGlbEl.addEventListener('click', () => inpGlbEl.click());
    inpGlbEl.addEventListener('change', (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        f.arrayBuffer().then(buf => {
            new GLTFLoader().parse(buf, '', (gltf) => {
                const glbRoot = gltf.scene;
                const hasWing = Boolean(glbRoot.getObjectByName('left_wing'));
                const hasTail = Boolean(glbRoot.getObjectByName('tail'));
                const chassis = hasWing ? 'DRAGON' : (hasTail ? 'QUADRUPED' : 'HUMANOID');
                const bound = bindExternalGlbToChassis(glbRoot, { chassis, scale: 1.0 });
                glbRoot.traverse(o => {
                    if (o.isMesh) {
                        o.castShadow = true; o.receiveShadow = true;
                        if (o.material) {
                            o.material.flatShading = true;
                            if (o.material.map) { o.material.map.magFilter = THREE.NearestFilter; o.material.map.minFilter = THREE.NearestFilter; o.material.map.needsUpdate = true; }
                            o.material.needsUpdate = true;
                        }
                    }
                });
                const prev = player.rig;
                if (prev && prev.parent) prev.parent.remove(prev);
                glbRoot.userData.customBound = bound;
                glbRoot.position.set(player.x, player.y, player.z);
                scene.add(glbRoot);
                player.rig = glbRoot;
                showToast(`LOADED CUSTOM .GLB (${chassis})!`, '#2cf4e8');
            }, (err) => showToast('GLB ERROR: ' + err, '#f87171'));
        });
    });
}

const df64Loop = (typeof createGameLoop === 'function')
    ? createGameLoop({
        onUpdate: (dt) => {
            processHotkeys();
            if (state.started) {
                updatePlayerAndVehicles(dt);
                updateEnemiesAndQuarry(dt);
                updateWorldSystems(dt);
                sfx.updateBGM(dt, state.mode === 'QUARRY', state.dayClock >= 0.72);
            } else {
                state.time += dt;
            }
            updateCamera(dt);
        },
        onRender: () => {
            // Apply Camera-Relative Floating Origin for GPU stability at provincial scale
            const camOffset = new THREE.Vector3(camera.position.x, 0, camera.position.z);
            world.enemies.forEach(e => {
                e.mesh.position.set(e.x - camOffset.x, e.y, e.z - camOffset.z);
            });
            const activeRT = state.ultraHD ? rt4K : rt64;
            renderer.setRenderTarget(activeRT);
            renderer.render(scene, camera);
            renderer.setRenderTarget(null);
            renderer.render(postScene, postCam);
        },
        onHudSync: () => {
            if (!state.started) return;
            updateHUDAndPrompts();
            renderRadarMinimap();
        },
        hudHz: 15
    }).start()
    : null;