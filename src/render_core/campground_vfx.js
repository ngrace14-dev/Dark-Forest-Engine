// ============================================================================
// Dark Forest Engine - Shared Campground Game-Feel VFX Kernel
// 10-Level Earth Magic, 5-Step Campfire Warmth & 5-Step Water Jump
// File: src/render_core/campground_vfx.js
// ============================================================================

export const EARTH_STEPS_DEFAULT = Object.freeze({
    basic: true, pillar: true, crack: true, soundShake: true, dmgHitstop: true,
    knockup: true, impact: true, aftermath: true, trail: true, crit: true
});

export const FIRE_STEPS_DEFAULT = Object.freeze({
    shape: true, light: true, embers: true, sound: true, feed: true
});

export const WATER_STEPS_DEFAULT = Object.freeze({
    splash: true, ripples: true, sound: true, bubbles: true, goUnder: true
});

export function createCampgroundNoiseBuffer(ctx) {
    if (!ctx) return null;
    const bufSize = Math.floor(ctx.sampleRate * 2.0);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) d[i] = Math.random() * 2 - 1;
    return buf;
}

function getSharedCampgroundAudioCtx() {
    if (typeof window === 'undefined' || window.__dfAudioError) return null;
    try {
        if (!window.__dfSharedAudioCtx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            window.__dfSharedAudioCtx = new AC();
        }
        if (window.__dfSharedAudioCtx.state === 'suspended') window.__dfSharedAudioCtx.resume().catch(() => {});
        return window.__dfSharedAudioCtx;
    } catch (_) {
        window.__dfAudioError = true;
        return null;
    }
}

export function createEarthMagicSystem(THREE, opts = {}) {
    if (!THREE || !opts.scene) return null;
    const scene = opts.scene;
    const camera = opts.camera || null;
    const sampleHeight = opts.sampleHeight || (() => 0);
    const screenFxLayer = opts.screenFxLayer || null;
    const steps = { ...EARTH_STEPS_DEFAULT, ...(opts.steps || {}) };
    const params = { shakeIntensity: 1.0, hitStopScale: 1.0, ...(opts.params || {}) };

    let actx = null, noiseBuf = null;
    const ensureAudio = () => {
        if (typeof window === 'undefined') return null;
        if (!actx) {
            actx = getSharedCampgroundAudioCtx();
            if (actx) noiseBuf = createCampgroundNoiseBuffer(actx);
        }
        if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
        return actx;
    };

    const playRumble = (dur = 0.45, isCrit = false) => {
        if (!steps.soundShake || opts.isMuted?.() || !ensureAudio() || !noiseBuf) return;
        const now = actx.currentTime;
        const src = actx.createBufferSource(); src.buffer = noiseBuf;
        const f = actx.createBiquadFilter(); f.type = 'lowpass';
        f.frequency.setValueAtTime(isCrit ? 190 : 135, now);
        f.frequency.exponentialRampToValueAtTime(55, now + dur);
        const g = actx.createGain();
        g.gain.setValueAtTime(0.01, now); g.gain.linearRampToValueAtTime(isCrit ? 0.52 : 0.34, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(f).connect(g).connect(actx.destination); src.start(now); src.stop(now + dur + 0.05);
    };

    const playCrunch = (isCrit = false, scale = 1.0) => {
        if (!steps.soundShake || opts.isMuted?.() || !ensureAudio() || !noiseBuf) return;
        const now = actx.currentTime;
        const osc = actx.createOscillator(), og = actx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(isCrit ? 120 : 95, now);
        osc.frequency.exponentialRampToValueAtTime(28, now + (isCrit ? 0.42 : 0.24));
        og.gain.setValueAtTime((isCrit ? 0.6 : 0.38) * scale, now);
        og.gain.exponentialRampToValueAtTime(0.001, now + (isCrit ? 0.45 : 0.26));
        osc.connect(og).connect(actx.destination); osc.start(now); osc.stop(now + 0.48);

        const src = actx.createBufferSource(); src.buffer = noiseBuf;
        const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
        f.frequency.setValueAtTime(isCrit ? 950 : 720, now);
        f.frequency.exponentialRampToValueAtTime(180, now + (isCrit ? 0.48 : 0.28));
        const ng = actx.createGain();
        ng.gain.setValueAtTime((isCrit ? 0.48 : 0.32) * scale, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + (isCrit ? 0.5 : 0.3));
        src.connect(f).connect(ng).connect(actx.destination); src.start(now); src.stop(now + 0.52);
    };

    const rockOchreMat = new THREE.MeshStandardMaterial({ color: 0x8b5e34, roughness: 0.88, flatShading: true });
    const rockDarkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.92, flatShading: true });
    const rockCritMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, emissive: 0xf97316, emissiveIntensity: 0.65, roughness: 0.7, flatShading: true });
    const crackDarkMat = new THREE.MeshBasicMaterial({ color: 0x1e130c });
    const crackGlowMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending });
    const crackCritGlowMat = new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
    const chunkGeom = new THREE.DodecahedronGeometry(0.18, 0);
    const dustCloudGeom = new THREE.DodecahedronGeometry(0.32, 1);

    const activeSpells = [], activePillars = [], impactChunks = [], impactDusts = [], persistentRubble = [], persistentScars = [], floatingDmgs = [];
    const MAX_RUBBLE = 60;

    const spawnPillar = (pos, scaleXZ = 1.0, height = 2.2, tiltX = 0, tiltZ = 0, isCrit = false) => {
        const geom = new THREE.ConeGeometry(0.55 * scaleXZ, height, 6, 2);
        const pa = geom.attributes.position;
        for (let i = 0; i < pa.count; i++) {
            if (pa.getY(i) < height * 0.45) {
                pa.setX(i, pa.getX(i) * (0.82 + Math.random() * 0.36));
                pa.setZ(i, pa.getZ(i) * (0.82 + Math.random() * 0.36));
            }
        }
        geom.translate(0, height * 0.5, 0);
        geom.computeVertexNormals();
        const mesh = new THREE.Mesh(geom, isCrit ? rockCritMat : rockOchreMat);
        mesh.castShadow = true; mesh.receiveShadow = true;
        mesh.position.set(pos.x, pos.y - height, pos.z);
        mesh.rotation.set(tiltX, Math.random() * Math.PI * 2, tiltZ);
        scene.add(mesh);
        activePillars.push({ mesh, baseY: pos.y, height, age: 0, riseDur: 0.11, holdDur: 0.55, fallDur: 0.35, crumbled: false });
    };

    const spawnFloatingDamage = (worldPos, text, isCrit = false) => {
        if (!steps.dmgHitstop || !screenFxLayer || typeof document === 'undefined' || !camera) return;
        const el = document.createElement('div');
        el.style.cssText = `position:absolute;transform:translate(-50%,-50%);font-weight:900;text-shadow:0 3px 10px rgba(0,0,0,0.85),0 0 2px #000;white-space:nowrap;pointer-events:none;font-size:${isCrit ? 32 : 21}px;color:${isCrit ? '#fbbf24' : '#e2fce6'};`;
        el.textContent = text;
        screenFxLayer.appendChild(el);
        floatingDmgs.push({
            el, worldPos: new THREE.Vector3(worldPos.x + (Math.random() - 0.5) * 0.4, (worldPos.y || 0) + 1.9, worldPos.z + (Math.random() - 0.5) * 0.4),
            age: 0, duration: isCrit ? 1.25 : 0.9, isCrit
        });
    };

    const spawnImpactBurst = (origin, isCrit = false) => {
        if (!steps.impact) return;
        const dustCount = isCrit ? 14 : 8, chunkCount = isCrit ? 16 : 9;
        for (let i = 0; i < dustCount; i++) {
            const mat = new THREE.MeshBasicMaterial({ color: isCrit ? 0xd9a066 : 0xb8aa98, transparent: true, opacity: 0.68 });
            const m = new THREE.Mesh(dustCloudGeom, mat);
            const a = Math.random() * Math.PI * 2, spd = (1.2 + Math.random() * 2.5) * (isCrit ? 1.5 : 1.0);
            m.position.set(origin.x + Math.cos(a) * 0.3, (origin.y || 0) + 0.25, origin.z + Math.sin(a) * 0.3);
            m.scale.setScalar(0.5 + Math.random() * 0.55); scene.add(m);
            impactDusts.push({ mesh: m, vel: new THREE.Vector3(Math.cos(a) * spd, 0.8 + Math.random() * 1.4, Math.sin(a) * spd), age: 0, maxAge: 0.65 + Math.random() * 0.35 });
        }
        for (let i = 0; i < chunkCount; i++) {
            const m = new THREE.Mesh(chunkGeom, Math.random() > 0.4 ? rockOchreMat : rockDarkMat);
            const a = Math.random() * Math.PI * 2, spd = (2.2 + Math.random() * 3.6) * (isCrit ? 1.4 : 1.0);
            m.position.set(origin.x + Math.cos(a) * 0.25, (origin.y || 0) + 0.35, origin.z + Math.sin(a) * 0.25);
            m.scale.setScalar((0.55 + Math.random() * 0.8) * (isCrit ? 1.2 : 1.0));
            m.castShadow = true; scene.add(m);
            impactChunks.push({
                mesh: m, vel: new THREE.Vector3(Math.cos(a) * spd, (3.8 + Math.random() * 4.2) * (isCrit ? 1.28 : 1.0), Math.sin(a) * spd),
                rotVel: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
                age: 0, persist: Boolean(steps.aftermath && i % 2 === 0)
            });
        }
    };

    const applyHit = (castOrigin, hitPos, isCrit) => {
        const dmg = isCrit ? 85 : 15;
        if (steps.pillar) {
            spawnPillar(hitPos, isCrit ? 1.45 : 1.05, isCrit ? 3.1 : 2.3, 0, 0, isCrit);
            if (isCrit) {
                for (let i = 0; i < 6; i++) {
                    const a = (i / 6) * Math.PI * 2;
                    const rp = { x: hitPos.x + Math.cos(a) * 1.15, y: hitPos.y, z: hitPos.z + Math.sin(a) * 1.15 };
                    spawnPillar(rp, 0.9, 2.2 + Math.random() * 0.65, Math.sin(a) * 0.38, -Math.cos(a) * 0.38, true);
                }
            }
        }
        if (steps.soundShake) {
            playCrunch(isCrit, 1.0);
            opts.onShake?.((isCrit ? 0.95 : 0.48) * (params.shakeIntensity || 1.0));
        }
        if (steps.dmgHitstop) {
            spawnFloatingDamage(hitPos, isCrit ? '85 CRIT!' : '15', isCrit);
            opts.onHitStop?.((isCrit ? 0.13 : 0.055) * (params.hitStopScale || 1.0));
        }
        spawnImpactBurst(hitPos, isCrit);
        if (steps.aftermath) {
            const scar = new THREE.Mesh(new THREE.CircleGeometry(isCrit ? 1.55 : 0.95, 16), new THREE.MeshBasicMaterial({ color: 0x1c140e, transparent: true, opacity: 0.72, depthWrite: false }));
            scar.rotation.x = -Math.PI / 2; scar.position.set(hitPos.x, (hitPos.y || 0) + 0.045, hitPos.z);
            scene.add(scar); persistentScars.push(scar);
            if (persistentScars.length > 12) scene.remove(persistentScars.shift());
        }
        const dx = hitPos.x - castOrigin.x, dz = hitPos.z - castOrigin.z, d = Math.hypot(dx, dz) || 1;
        opts.onHit?.({ dmg, isCrit, hitPos, dir: { x: dx / d, z: dz / d }, knockup: Boolean(steps.knockup) });
    };

    const stepEarthParticles = (dt) => {
        for (let i = impactChunks.length - 1; i >= 0; i--) {
            const c = impactChunks[i]; c.age += dt; c.vel.y -= 18.5 * dt; c.mesh.position.addScaledVector(c.vel, dt);
            c.mesh.rotation.x += c.rotVel.x * dt; c.mesh.rotation.y += c.rotVel.y * dt; c.mesh.rotation.z += c.rotVel.z * dt;
            const fy = sampleHeight(c.mesh.position.x, c.mesh.position.z) + 0.12;
            if (c.mesh.position.y <= fy) {
                c.mesh.position.y = fy;
                if (c.persist) { persistentRubble.push(c.mesh); if (persistentRubble.length > MAX_RUBBLE) scene.remove(persistentRubble.shift()); }
                else scene.remove(c.mesh);
                impactChunks.splice(i, 1);
            }
        }
        for (let i = impactDusts.length - 1; i >= 0; i--) {
            const d = impactDusts[i]; d.age += dt; const r = d.age / d.maxAge;
            if (r >= 1) { scene.remove(d.mesh); d.mesh.material.dispose(); impactDusts.splice(i, 1); continue; }
            d.mesh.position.addScaledVector(d.vel, dt); d.vel.multiplyScalar(Math.pow(0.25, dt));
            d.mesh.scale.setScalar(0.6 + r * 1.8); d.mesh.material.opacity = (1 - r) * 0.65;
        }
        for (let i = floatingDmgs.length - 1; i >= 0; i--) {
            const fd = floatingDmgs[i]; fd.age += dt; const r = fd.age / fd.duration;
            if (r >= 1) { fd.el.remove(); floatingDmgs.splice(i, 1); continue; }
            fd.worldPos.y += dt * (fd.isCrit ? 1.5 : 1.1);
            if (camera && typeof window !== 'undefined') {
                const p = fd.worldPos.clone().project(camera);
                fd.el.style.left = `${(p.x * 0.5 + 0.5) * window.innerWidth}px`;
                fd.el.style.top = `${(-p.y * 0.5 + 0.5) * window.innerHeight}px`;
            }
            const sc = r < 0.15 ? 0.6 + (r / 0.15) * 0.65 : 1.25 - r * 0.25;
            fd.el.style.transform = `translate(-50%,-50%) scale(${sc.toFixed(2)})`;
            fd.el.style.opacity = r > 0.65 ? ((1 - r) / 0.35).toFixed(2) : '1';
        }
    };
    return {
        steps, params, activeSpells, activePillars, persistentRubble, persistentScars,
        setLevel(lvl) {
            ['basic', 'pillar', 'crack', 'soundShake', 'dmgHitstop', 'knockup', 'impact', 'aftermath', 'trail', 'crit'].forEach((k, i) => { steps[k] = i < lvl; });
        },
        clearRubble() {
            while (persistentRubble.length) scene.remove(persistentRubble.pop());
            while (persistentScars.length) scene.remove(persistentScars.pop());
        },
        cast(startPos, targetPos) {
            const isCrit = Boolean(steps.crit);
            const s = new THREE.Vector3(startPos.x, sampleHeight(startPos.x, startPos.z), startPos.z);
            const e = new THREE.Vector3(targetPos.x, sampleHeight(targetPos.x, targetPos.z), targetPos.z);
            if (steps.crack || steps.trail) {
                const crackGroup = new THREE.Group(); scene.add(crackGroup);
                if (steps.soundShake) playRumble(0.45, isCrit);
                activeSpells.push({ start: s, end: e, age: 0, duration: 0.36, lastSeg: -1, lastTrailPillar: -1, crackGroup, isCrit, hitTriggered: false });
            } else applyHit(s, e, isCrit);
        },
        step(dt) {
            for (let i = activeSpells.length - 1; i >= 0; i--) {
                const sp = activeSpells[i]; sp.age += dt;
                const t = Math.min(1, sp.age / sp.duration);
                if (steps.crack) {
                    const totalSegs = 8, segIdx = Math.floor(t * totalSegs);
                    while (sp.lastSeg < segIdx && sp.lastSeg < totalSegs - 1) {
                        sp.lastSeg++;
                        const p0 = sp.start.clone().lerp(sp.end, sp.lastSeg / totalSegs), p1 = sp.start.clone().lerp(sp.end, (sp.lastSeg + 1) / totalSegs);
                        const mid = p0.clone().lerp(p1, 0.5), len = p0.distanceTo(p1), ang = Math.atan2(p1.x - p0.x, p1.z - p0.z);
                        const seg = new THREE.Mesh(new THREE.BoxGeometry(sp.isCrit ? 0.28 : 0.18, 0.04, len * 1.15), crackDarkMat);
                        seg.position.set(mid.x + (Math.random() - 0.5) * 0.14, sampleHeight(mid.x, mid.z) + 0.055, mid.z + (Math.random() - 0.5) * 0.14);
                        seg.rotation.y = ang + (Math.random() - 0.5) * 0.28; sp.crackGroup.add(seg);
                        const glow = new THREE.Mesh(new THREE.BoxGeometry(sp.isCrit ? 0.13 : 0.07, 0.05, len * 1.05), sp.isCrit ? crackCritGlowMat : crackGlowMat);
                        glow.position.copy(seg.position); glow.position.y += 0.01; glow.rotation.y = seg.rotation.y; sp.crackGroup.add(glow);
                    }
                }
                if (steps.trail && steps.pillar) {
                    const cnt = 5, pIdx = Math.floor(t * cnt);
                    while (sp.lastTrailPillar < pIdx && sp.lastTrailPillar < cnt - 1) {
                        sp.lastTrailPillar++;
                        const frac = (sp.lastTrailPillar + 1) / (cnt + 1), pp = sp.start.clone().lerp(sp.end, frac);
                        pp.y = sampleHeight(pp.x, pp.z); spawnPillar(pp, 0.65 + frac * 0.35, 1.1 + frac * 0.9, 0, 0, sp.isCrit);
                        if (steps.soundShake) playCrunch(false, 0.45);
                    }
                }
                if (t >= 1 && !sp.hitTriggered) { sp.hitTriggered = true; applyHit(sp.start, sp.end, sp.isCrit); }
                if (sp.age >= sp.duration + 1.35) { scene.remove(sp.crackGroup); activeSpells.splice(i, 1); }
            }
            for (let i = activePillars.length - 1; i >= 0; i--) {
                const p = activePillars[i]; p.age += dt;
                if (p.age < p.riseDur) p.mesh.position.y = p.baseY - p.height * Math.pow(1 - p.age / p.riseDur, 3);
                else if (p.age < p.riseDur + p.holdDur) p.mesh.position.y = p.baseY;
                else {
                    if (steps.aftermath && !p.crumbled) {
                        p.crumbled = true;
                        for (let k = 0; k < 4; k++) {
                            const m = new THREE.Mesh(chunkGeom, rockOchreMat);
                            m.position.set(p.mesh.position.x + (Math.random() - 0.5) * 0.5, p.baseY + 0.5 + Math.random() * 0.7, p.mesh.position.z + (Math.random() - 0.5) * 0.5);
                            m.scale.setScalar(0.6 + Math.random() * 0.6); m.castShadow = true; scene.add(m);
                            impactChunks.push({ mesh: m, vel: new THREE.Vector3((Math.random() - 0.5) * 2.4, 1.2 + Math.random() * 1.4, (Math.random() - 0.5) * 2.4), rotVel: new THREE.Vector3(6, 5, 7), age: 0, persist: true });
                        }
                    }
                    const ft = (p.age - p.riseDur - p.holdDur) / p.fallDur;
                    p.mesh.position.y = p.baseY - p.height * Math.min(1, ft);
                    if (ft >= 1) { scene.remove(p.mesh); p.mesh.geometry.dispose(); activePillars.splice(i, 1); }
                }
            }
            stepEarthParticles(dt);
        }
    };
}

export function createCampfireSystem(THREE, opts = {}) {
    if (!THREE || !opts.scene) return null;
    const scene = opts.scene;
    const pos = opts.position ? new THREE.Vector3(opts.position.x || 0, opts.position.y || 0, opts.position.z || 0) : new THREE.Vector3(-9.5, 0, 0);
    const steps = { ...FIRE_STEPS_DEFAULT, ...(opts.steps || {}) };
    const fireState = { lit: true, fuel: 0.75, surge: 0.0, igniteProgress: 0 };
    const params = { flameIntensity: 1.0, flickerSpeed: 1.0, emberDensity: 1.0, ...(opts.params || {}) };

    const group = new THREE.Group();
    group.position.copy(pos);
    scene.add(group);

    const stoneGeom = new THREE.DodecahedronGeometry(0.28, 0);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x525d6e, roughness: 0.82 });
    for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2;
        const st = new THREE.Mesh(stoneGeom, stoneMat);
        st.position.set(Math.cos(a) * 0.9, 0.14, Math.sin(a) * 0.9);
        st.scale.set(1.15, 0.78, 0.95); st.rotation.y = a; st.castShadow = true; st.receiveShadow = true;
        group.add(st);
    }
    const logGeom = new THREE.CylinderGeometry(0.1, 0.11, 1.2, 8);
    const logMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
    for (let i = 0; i < 5; i++) {
        const lg = new THREE.Mesh(logGeom, logMat), a = (i / 5) * Math.PI * 2;
        lg.position.set(Math.cos(a) * 0.23, 0.25, Math.sin(a) * 0.23);
        lg.rotation.z = 0.58; lg.rotation.y = a; lg.castShadow = true; group.add(lg);
    }
    const emberBed = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.08, 16), new THREE.MeshBasicMaterial({ color: 0xff4500 }));
    emberBed.position.y = 0.06; group.add(emberBed);
    const flatCone = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.8, 14), new THREE.MeshBasicMaterial({ color: 0xff6a00 }));
    flatCone.position.y = 0.94; flatCone.visible = false; group.add(flatCone);

    const flameUniforms = { uTime: { value: 0 }, uIntensity: { value: 1.0 } };
    const flameMat = new THREE.ShaderMaterial({
        uniforms: flameUniforms,
        vertexShader: `uniform float uTime; uniform float uIntensity; varying vec2 vUv; varying float vHeight; void main(){ vUv=uv; vHeight=uv.y; vec3 p=position; p.x+=sin(uTime*6.5+p.y*3.8+p.x*2.5)*0.18*vHeight+cos(uTime*9.2+p.y*5.2+p.z*3.0)*0.11*vHeight*vHeight; p.z+=cos(uTime*5.8+p.y*4.0)*0.12*vHeight; float tp=mix(1.0,0.15,pow(vHeight,1.35)); p.x*=tp; p.z*=tp; p.y*=(0.92+0.14*sin(uTime*8.0+p.x*4.0))*uIntensity; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
        fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vHeight; void main(){ float cd=abs(vUv.x-0.5)*2.0; float n=sin(vHeight*10.0-uTime*11.0+vUv.x*8.0)*0.5+0.5; float n2=cos(vHeight*16.0-uTime*15.0-vUv.x*12.0)*0.5+0.5; float sh=1.0-smoothstep(0.05,0.95-vHeight*0.55,cd+(n*0.22-0.11)); float tf=1.0-smoothstep(0.55,1.0,vHeight+n2*0.18); float bf=smoothstep(0.0,0.15,vHeight); float a=sh*tf*bf; if(a<0.04) discard; float cf=(1.0-cd)*(1.0-vHeight*0.72); vec3 col=mix(vec3(0.95,0.22,0.02),vec3(1.0,0.62,0.08),smoothstep(0.1,0.55,cf)); col=mix(col,vec3(1.0,0.98,0.88),smoothstep(0.55,0.88,cf)); gl_FragColor=vec4(col,a*0.92); }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    const flameGroup = new THREE.Group();
    const fpGeo = new THREE.PlaneGeometry(1.4, 2.2, 8, 14); fpGeo.translate(0, 1.1, 0);
    for (let i = 0; i < 4; i++) {
        const fm = new THREE.Mesh(fpGeo, flameMat);
        fm.rotation.y = (i / 4) * Math.PI;
        fm.scale.set(0.85 + (i % 2) * 0.2, 0.88 + (i % 3) * 0.14, 1);
        flameGroup.add(fm);
    }
    group.add(flameGroup);

    const fireLight = new THREE.PointLight(0xff8c2b, 3.5, 24, 1.5);
    fireLight.position.set(0, 1.35, 0); group.add(fireLight);
    const bounceMat = new THREE.MeshBasicMaterial({ color: 0xff7b1a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
    // firelight dies away towards the edge; without this it is a plate with a rim
    if (typeof document !== 'undefined') {
        const c = document.createElement('canvas'); c.width = c.height = 64;
        const g = c.getContext?.('2d'), fade = g?.createRadialGradient?.(32, 32, 0, 32, 32, 32);
        if (fade) {
            for (const [at, v] of [[0, 255], [0.35, 130], [0.7, 32], [1, 0]]) fade.addColorStop(at, `rgb(${v},${v},${v})`);
            g.fillStyle = fade; g.fillRect(0, 0, 64, 64); bounceMat.alphaMap = new THREE.CanvasTexture(c);
        }
    }
    const bounceDisc = new THREE.Mesh(new THREE.CircleGeometry(3.8, 28), bounceMat);
    bounceDisc.rotation.x = -Math.PI / 2; bounceDisc.position.y = 0.045; group.add(bounceDisc);

    const embers = [], tossedLogs = [], lightWaves = [];
    const emberGeom = new THREE.SphereGeometry(0.045, 6, 6);
    const waveGeom = new THREE.RingGeometry(0.7, 1.0, 40); waveGeom.rotateX(-Math.PI / 2);
    let actx = null, noiseBuf = null, roarGain = null, emberTimer = 0;

    const ensureFireAudio = () => {
        if (typeof window === 'undefined') return null;
        if (!actx) {
            actx = getSharedCampgroundAudioCtx();
            if (!actx) return null;
            noiseBuf = createCampgroundNoiseBuffer(actx);
            const rSrc = actx.createBufferSource(); rSrc.buffer = noiseBuf; rSrc.loop = true;
            const rLP = actx.createBiquadFilter(); rLP.type = 'lowpass'; rLP.frequency.value = 165;
            roarGain = actx.createGain(); roarGain.gain.value = 0;
            rSrc.connect(rLP).connect(roarGain).connect(actx.destination); rSrc.start();
        }
        if (actx.state === 'suspended') actx.resume().catch(() => {});
        return actx;
    };
    const playCrackle = (dist, loud = false) => {
        if (!steps.sound || opts.isMuted?.() || !ensureFireAudio() || dist > 18) return;
        const vol = Math.max(0, 1 - dist / 18) * (loud ? 0.2 : 0.1), now = actx.currentTime;
        const src = actx.createBufferSource(); src.buffer = noiseBuf;
        const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400 + Math.random() * 2600; f.Q.value = 1.8;
        const g = actx.createGain(); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
        src.connect(f).connect(g).connect(actx.destination); src.start(now); src.stop(now + 0.05);
    };
    const playWhoosh = (dist) => {
        if (!steps.sound || opts.isMuted?.() || !ensureFireAudio()) return;
        const now = actx.currentTime, sp = Math.max(0.25, 1 - dist / 20);
        const osc = actx.createOscillator(), og = actx.createGain();
        osc.type = 'triangle'; osc.frequency.setValueAtTime(145, now); osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
        og.gain.setValueAtTime(0.32 * sp, now); og.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(og).connect(actx.destination); osc.start(now); osc.stop(now + 0.12);
        const src = actx.createBufferSource(); src.buffer = noiseBuf;
        const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(220, now + 0.03); f.frequency.exponentialRampToValueAtTime(600, now + 0.18); f.frequency.exponentialRampToValueAtTime(190, now + 0.7);
        const ng = actx.createGain(); ng.gain.setValueAtTime(0.001, now + 0.03); ng.gain.linearRampToValueAtTime(0.34 * sp, now + 0.14); ng.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
        src.connect(f).connect(ng).connect(actx.destination); src.start(now + 0.03); src.stop(now + 0.78);
    };
    const spawnEmbers = (count = 1, burst = false) => {
        if (!steps.embers || !fireState.lit) return;
        for (let i = 0; i < count; i++) {
            const mat = new THREE.MeshBasicMaterial({ color: Math.random() > 0.35 ? 0xffd166 : 0xff6b00, transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false });
            const m = new THREE.Mesh(emberGeom, mat), ang = Math.random() * Math.PI * 2, r = Math.random() * 0.4;
            m.position.set(pos.x + Math.cos(ang) * r, pos.y + 0.45 + Math.random() * 0.55, pos.z + Math.sin(ang) * r);
            m.scale.setScalar(0.6 + Math.random() * 0.85); scene.add(m);
            embers.push({ mesh: m, vel: new THREE.Vector3((Math.random() - 0.5) * (burst ? 2.6 : 0.75), (burst ? 2.8 : 1.35) + Math.random() * (burst ? 2.6 : 1.4), (Math.random() - 0.5) * (burst ? 2.6 : 0.75)), age: 0, maxAge: 1.4 + Math.random() * 1.4, phase: Math.random() * Math.PI * 2, blinkSpeed: 10 + Math.random() * 12 });
        }
    };
    const spawnWarmWave = () => {
        const ring = new THREE.Mesh(waveGeom, new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
        ring.position.set(pos.x, pos.y + 0.06, pos.z); ring.scale.setScalar(0.5); scene.add(ring);
        lightWaves.push({ mesh: ring, age: 0, duration: 1.35, maxRadius: 11.5 });
    };
    const stepFireParticles = (dt, elapsed, dist) => {
        for (let i = embers.length - 1; i >= 0; i--) {
            const e = embers[i]; e.age += dt; const r = e.age / e.maxAge;
            if (r >= 1) { scene.remove(e.mesh); e.mesh.material.dispose(); embers.splice(i, 1); continue; }
            e.mesh.position.addScaledVector(e.vel, dt);
            e.mesh.position.x += Math.sin(elapsed * 4.5 + e.phase) * dt * 0.5;
            const bl = 0.5 + 0.5 * Math.sin(elapsed * e.blinkSpeed + e.phase);
            e.mesh.material.opacity = (1 - r) * (0.35 + 0.65 * bl);
        }
        for (let i = tossedLogs.length - 1; i >= 0; i--) {
            const tl = tossedLogs[i]; tl.age += dt; const r = Math.min(1, tl.age / tl.duration);
            tl.mesh.position.lerpVectors(tl.start, tl.target, r); tl.mesh.position.y += Math.sin(r * Math.PI) * 1.9;
            tl.mesh.rotation.x += tl.spin.x * dt; tl.mesh.rotation.y += tl.spin.y * dt;
            if (r >= 1) {
                scene.remove(tl.mesh); tossedLogs.splice(i, 1);
                fireState.fuel = Math.min(1.35, fireState.fuel + 0.28); fireState.surge = 1.05;
                spawnEmbers(20, true); spawnWarmWave(); playWhoosh(dist);
            }
        }
        for (let i = lightWaves.length - 1; i >= 0; i--) {
            const lw = lightWaves[i]; lw.age += dt; const r = lw.age / lw.duration;
            if (r >= 1) { scene.remove(lw.mesh); lw.mesh.material.dispose(); lightWaves.splice(i, 1); continue; }
            lw.mesh.scale.setScalar(0.5 + (1 - Math.pow(1 - r, 2.4)) * lw.maxRadius);
            lw.mesh.material.opacity = (1 - r) * 0.72;
        }
    };
    return {
        group, pos, steps, fireState, params, fireLight, embers, tossedLogs, lightWaves,
        setLevel(lvl) {
            ['shape', 'light', 'embers', 'sound', 'feed'].forEach((k, i) => { steps[k] = i < lvl; });
            fireState.lit = true;
        },
        toggleLit() {
            fireState.lit = !fireState.lit;
            if (fireState.lit) { fireState.fuel = 0.75; fireState.surge = 0.5; spawnEmbers(12, true); playWhoosh(2); }
            return fireState.lit;
        },
        tossLog(fromPos) {
            if (!fireState.lit) fireState.lit = true;
            if (!steps.feed) return false;
            const lm = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.85, 8), logMat);
            lm.castShadow = true;
            const start = fromPos ? new THREE.Vector3(fromPos.x, (fromPos.y || 0) + 0.65, fromPos.z) : pos.clone().add(new THREE.Vector3(2.4, 0.8, 1.2));
            const target = pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.35, (Math.random() - 0.5) * 0.25));
            lm.position.copy(start); scene.add(lm);
            tossedLogs.push({ mesh: lm, start, target, age: 0, duration: 0.52, spin: new THREE.Vector3(6 + Math.random() * 4, 4, 5) });
            return true;
        },
        step(dt, elapsed = 0, listenerPos = null, gpuGrass = null) {
            if (fireState.lit) {
                fireState.fuel = Math.max(0.35, fireState.fuel - dt * 0.008);
                fireState.surge = Math.max(0, fireState.surge - dt * 0.85);
            } else fireState.surge = 0;

            const totalPower = (fireState.fuel + fireState.surge) * (params.flameIntensity || 1.0);
            emberBed.visible = fireState.lit;
            flatCone.visible = fireState.lit && !steps.shape;
            flameGroup.visible = fireState.lit && steps.shape;
            if (flameGroup.visible) {
                flameUniforms.uTime.value = elapsed * (params.flickerSpeed || 1.0);
                flameUniforms.uIntensity.value = Math.max(0.45, Math.min(2.3, totalPower));
                flameGroup.scale.set(0.8 + totalPower * 0.25, 0.75 + totalPower * 0.3, 0.8 + totalPower * 0.25);
            }
            const fs = params.flickerSpeed || 1.0;
            const flick = Math.sin(elapsed * 13 * fs) * 0.22 + Math.sin(elapsed * 23.5 * fs + 1.3) * 0.14;
            if (fireState.lit && steps.light) {
                fireLight.intensity = Math.max(0.5, 3.8 * totalPower + flick * 1.6);
                fireLight.distance = 22 + fireState.surge * 12;
                bounceDisc.visible = true;
                bounceMat.opacity = Math.max(0.08, Math.min(0.45, 0.18 + totalPower * 0.09 + flick * 0.04));
            } else { fireLight.intensity = 0; bounceDisc.visible = false; }

            const u = gpuGrass?.uniforms || gpuGrass?.sharedUniforms || gpuGrass?.material?.uniforms;
            if (u && u.uExplosionLight && u.uExplosionPos && u.uExplosionColor) {
                if ((u.uShockwaveStrength?.value || 0) <= 0.01 && (u._fromCampfire || u.uExplosionLight.value <= 0.01)) {
                    u._fromCampfire = true;
                    if (fireState.lit && steps.light) {
                        u.uExplosionPos.value.copy(pos);
                        u.uExplosionColor.value.setHex(0xff8c2b);
                        u.uExplosionLight.value = Math.max(0, 0.75 * totalPower + flick * 0.25);
                    } else u.uExplosionLight.value = 0;
                }
            }

            const dist = listenerPos ? Math.hypot(listenerPos.x - pos.x, listenerPos.z - pos.z) : 4.0;
            if (roarGain && actx && actx.state === 'running') {
                const tv = (fireState.lit && steps.sound && !opts.isMuted?.()) ? Math.pow(Math.max(0, 1 - dist / 18), 2) * 0.3 * Math.min(1.6, totalPower) : 0;
                roarGain.gain.setTargetAtTime(tv, actx.currentTime, 0.08);
            }
            if (fireState.lit && steps.embers) {
                emberTimer += dt * (params.emberDensity || 1.0) * (1 + fireState.surge * 2.5);
                if (emberTimer > 0.075) { emberTimer = 0; spawnEmbers(1, false); if (Math.random() < 0.28) playCrackle(dist, false); }
            }
            stepFireParticles(dt, elapsed, dist);
        }
    };
}

export function createWaterJumpSystem(THREE, opts = {}) {
    if (!THREE || !opts.scene) return null;
    const scene = opts.scene;
    const center = opts.center ? new THREE.Vector3(opts.center.x || 0, opts.center.y || 0, opts.center.z || 0) : new THREE.Vector3(12.5, 0.02, 7.5);
    const radius = opts.radius ?? 6.5;
    const steps = { ...WATER_STEPS_DEFAULT, ...(opts.steps || {}) };
    const params = { splashIntensity: 1.0, rippleStrength: 1.0, ...(opts.params || {}) };

    const group = new THREE.Group();
    scene.add(group);
    const waterGeo = new THREE.CircleGeometry(radius, 36);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x228b8d, emissive: 0x062c33, emissiveIntensity: 0.28, roughness: 0.14, metalness: 0.12, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.set(center.x, center.y, center.z); waterMesh.receiveShadow = true;
    group.add(waterMesh);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5032, roughness: 0.86 });
    const dock = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 2.2), woodMat);
    dock.position.set(center.x - radius + 1.1, center.y + 0.82, center.z);
    dock.castShadow = true; dock.receiveShadow = true; group.add(dock);
    const dockTip = new THREE.Vector3(center.x - radius + 2.8, center.y + 0.92, center.z);

    const lilyPads = [];
    const lilyMat = new THREE.MeshStandardMaterial({ color: 0x4ca64c, roughness: 0.65 });
    const lilyGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.04, 16);
    [[1.4, 1.5], [-0.8, 2.4], [2.1, -1.8]].forEach(([ox, oz]) => {
        const pad = new THREE.Mesh(lilyGeo, lilyMat);
        pad.position.set(center.x + ox, center.y + 0.02, center.z + oz);
        group.add(pad);
        lilyPads.push({ mesh: pad, baseX: pad.position.x, baseZ: pad.position.z, phase: Math.random() * Math.PI * 2 });
    });

    const crownGeo = new THREE.CylinderGeometry(1.05, 0.45, 1.35, 20, 3, true);
    const cp = crownGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
        const y = cp.getY(i);
        if (y > 0.2) {
            const ang = Math.atan2(cp.getZ(i), cp.getX(i));
            cp.setY(i, y + (Math.sin(ang * 7) * 0.25 + Math.cos(ang * 11) * 0.12) * ((y + 0.65) / 1.35));
        }
    }
    crownGeo.computeVertexNormals();
    const crownBaseMat = new THREE.MeshPhysicalMaterial({ color: 0xdff8ff, roughness: 0.1, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const dropGeo = new THREE.SphereGeometry(0.08, 6, 6);
    const dropMat = new THREE.MeshPhysicalMaterial({ color: 0xe6faff, roughness: 0.08, transparent: true, opacity: 0.9 });
    const rippleGeo = new THREE.RingGeometry(0.86, 1.0, 36); rippleGeo.rotateX(-Math.PI / 2);
    const bubbleGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xdcfaff, roughness: 0.05, transparent: true, opacity: 0.65 });

    const splashCrowns = [], droplets = [], ripples = [], bubbles = [];
    let actx = null, noiseBuf = null, muffleFilter = null, isUnder = false;
    const ensureWaterAudio = () => {
        if (typeof window === 'undefined') return null;
        if (!actx) {
            actx = getSharedCampgroundAudioCtx();
            if (!actx) return null;
            noiseBuf = createCampgroundNoiseBuffer(actx);
            muffleFilter = actx.createBiquadFilter(); muffleFilter.type = 'lowpass'; muffleFilter.frequency.value = 20000;
            muffleFilter.connect(actx.destination);
        }
        if (actx.state === 'suspended') actx.resume().catch(() => {});
        return actx;
    };
    const playSploosh = (intensity = 1.0) => {
        if (!steps.sound || opts.isMuted?.() || !ensureWaterAudio() || !noiseBuf) return;
        const now = actx.currentTime, osc = actx.createOscillator(), og = actx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(165, now); osc.frequency.exponentialRampToValueAtTime(40, now + 0.28);
        og.gain.setValueAtTime(0.45 * Math.min(intensity, 1.5), now); og.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(og).connect(muffleFilter); osc.start(now); osc.stop(now + 0.36);
        const src = actx.createBufferSource(); src.buffer = noiseBuf;
        const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(980, now); f.frequency.exponentialRampToValueAtTime(260, now + 0.55);
        const ng = actx.createGain(); ng.gain.setValueAtTime(0.01, now); ng.gain.linearRampToValueAtTime(0.38 * Math.min(intensity, 1.5), now + 0.03); ng.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
        src.connect(f).connect(ng).connect(muffleFilter); src.start(now); src.stop(now + 0.6);
    };
    const playDroplet = () => {
        if (!steps.sound || opts.isMuted?.() || !ensureWaterAudio()) return;
        const now = actx.currentTime, osc = actx.createOscillator(), g = actx.createGain(), f = 750 + Math.random() * 800;
        osc.type = 'sine'; osc.frequency.setValueAtTime(f, now); osc.frequency.exponentialRampToValueAtTime(f * 1.85, now + 0.05);
        g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.07, now + 0.008); g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.connect(g).connect(muffleFilter); osc.start(now); osc.stop(now + 0.07);
    };
    const spawnSplash = (x, z, intensity = 1.0, isBurst = false) => {
        if (!steps.splash) return;
        const s = intensity * (params.splashIntensity || 1.0);
        const mesh = new THREE.Mesh(crownGeo, crownBaseMat.clone());
        mesh.position.set(x, center.y + 0.14, z); mesh.scale.set(0.2, 0.1, 0.2); scene.add(mesh);
        splashCrowns.push({ mesh, age: 0, duration: isBurst ? 0.45 : 0.62, maxScaleXZ: (isBurst ? 1.1 : 1.55) * s, maxScaleY: (isBurst ? 1.05 : 1.65) * s });
        const count = Math.round((isBurst ? 14 : 22) * s);
        for (let i = 0; i < count; i++) {
            const drop = new THREE.Mesh(dropGeo, dropMat), ang = Math.random() * Math.PI * 2;
            const spd = (1.3 + Math.random() * 2.4) * Math.sqrt(s), up = (3.2 + Math.random() * 3.6) * Math.sqrt(s);
            drop.position.set(x + Math.cos(ang) * 0.35, center.y + 0.22, z + Math.sin(ang) * 0.35);
            drop.scale.setScalar(0.6 + Math.random() * 0.75); scene.add(drop);
            droplets.push({ mesh: drop, vel: new THREE.Vector3(Math.cos(ang) * spd, up, Math.sin(ang) * spd), playSound: i % 3 === 0 });
        }
    };
    const spawnRipples = (x, z, force = 1.0) => {
        if (!steps.ripples) return;
        const f = force * (params.rippleStrength || 1.0);
        for (let i = 0; i < 3; i++) {
            const ring = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0xd8f8ff, transparent: true, opacity: 0.72, depthWrite: false }));
            ring.position.set(x, center.y + 0.03 + i * 0.004, z); ring.scale.setScalar(0.1); scene.add(ring);
            ripples.push({ mesh: ring, origin: { x, z }, age: -i * 0.24, speed: 3.2, maxRadius: Math.max(4.5, radius * 1.4), force: f * (1 - i * 0.22) });
        }
    };
    const spawnBubbles = (origin, count = 2) => {
        if (!steps.bubbles) return;
        for (let i = 0; i < count; i++) {
            const m = new THREE.Mesh(bubbleGeo, bubbleMat);
            m.scale.setScalar(0.4 + Math.random() * 0.9);
            m.position.set(origin.x + (Math.random() - 0.5) * 0.75, (origin.y || center.y) - 0.1, origin.z + (Math.random() - 0.5) * 0.75);
            scene.add(m);
            bubbles.push({ mesh: m, baseX: m.position.x, baseZ: m.position.z, riseSpeed: 1.2 + Math.random() * 1.2, wobbleFreq: 3.5 + Math.random() * 3.0, wobbleAmp: 0.09, age: Math.random() * 2 });
        }
    };

    const setUnderwater = (under, overlayEl = null) => {
        if (overlayEl) overlayEl.style.opacity = (under && steps.goUnder) ? '1' : '0';
        if (muffleFilter && actx) {
            const active = Boolean(under && steps.goUnder);
            if (isUnder !== active) {
                isUnder = active;
                muffleFilter.frequency.setTargetAtTime(active ? 340 : 20000, actx.currentTime, 0.08);
            }
        }
    };

    return {
        group, center, radius, dockTip, steps, params, splashCrowns, droplets, ripples, bubbles, lilyPads,
        setLevel(lvl) { ['splash', 'ripples', 'sound', 'bubbles', 'goUnder'].forEach((k, i) => { steps[k] = i < lvl; }); },
        isInWater(x, z) { return Math.hypot(x - center.x, z - center.z) < radius - 0.35; },
        triggerEntry(x, z, impactSpeed = 8.0) {
            const inten = Math.max(0.55, Math.min(1.75, Math.abs(impactSpeed) / 8.5));
            spawnSplash(x, z, inten, false); spawnRipples(x, z, inten); playSploosh(inten);
            if (steps.bubbles) spawnBubbles({ x, y: center.y - 0.1, z }, 8);
        },
        triggerBurstOut(x, z) {
            spawnSplash(x, z, 0.9, true); spawnRipples(x, z, 0.75); playDroplet();
        },
        spawnBubbles,
        setUnderwater,
        step(dt, elapsed = 0) {
            for (let i = splashCrowns.length - 1; i >= 0; i--) {
                const c = splashCrowns[i]; c.age += dt; const r = c.age / c.duration;
                if (r >= 1) { scene.remove(c.mesh); c.mesh.material.dispose(); splashCrowns.splice(i, 1); continue; }
                const ex = Math.sin(r * Math.PI * 0.5), rs = Math.sin(r * Math.PI);
                c.mesh.scale.set(c.maxScaleXZ * (0.3 + ex * 0.7), c.maxScaleY * rs, c.maxScaleXZ * (0.3 + ex * 0.7));
                c.mesh.position.y = center.y + 0.1 + rs * 0.5; c.mesh.material.opacity = (1 - r) * 0.85;
            }
            for (let i = droplets.length - 1; i >= 0; i--) {
                const d = droplets[i]; d.vel.y -= 12.5 * dt; d.mesh.position.addScaledVector(d.vel, dt);
                if (d.mesh.position.y <= center.y + 0.02 && d.vel.y < 0) { if (d.playSound) playDroplet(); scene.remove(d.mesh); droplets.splice(i, 1); }
            }
            for (let i = bubbles.length - 1; i >= 0; i--) {
                const b = bubbles[i]; b.age += dt; b.mesh.position.y += b.riseSpeed * dt;
                b.mesh.position.x = b.baseX + Math.sin(b.age * b.wobbleFreq) * b.wobbleAmp;
                b.mesh.position.z = b.baseZ + Math.cos(b.age * b.wobbleFreq) * b.wobbleAmp;
                if (b.mesh.position.y >= center.y + 0.02) { scene.remove(b.mesh); bubbles.splice(i, 1); }
            }
            for (let i = ripples.length - 1; i >= 0; i--) {
                const r = ripples[i]; r.age += dt;
                if (r.age < 0) { r.mesh.visible = false; continue; }
                r.mesh.visible = true;
                const rad = 0.35 + r.age * r.speed;
                if (rad >= r.maxRadius) { scene.remove(r.mesh); r.mesh.material.dispose(); ripples.splice(i, 1); continue; }
                r.mesh.scale.setScalar(rad); r.mesh.material.opacity = (1 - rad / r.maxRadius) * 0.72;
            }
            for (const lp of lilyPads) {
                let wy = 0, tl = 0;
                for (const r of ripples) {
                    if (r.age < 0) continue;
                    const rad = 0.35 + r.age * r.speed, diff = Math.hypot(lp.baseX - r.origin.x, lp.baseZ - r.origin.z) - rad;
                    if (Math.abs(diff) < 1.0) { const f = 1 - rad / r.maxRadius; wy += Math.cos((diff / 1.0) * Math.PI * 0.5) * f * r.force * 0.16; tl += Math.sin(diff * 4) * f * r.force * 0.22; }
                }
                lp.mesh.position.y = center.y + 0.02 + Math.sin(elapsed * 2 + lp.phase) * 0.015 + wy;
                lp.mesh.rotation.x = tl;
            }
        }
    };
}

export const CampgroundVfx = {
    EARTH_STEPS_DEFAULT,
    FIRE_STEPS_DEFAULT,
    WATER_STEPS_DEFAULT,
    createCampgroundNoiseBuffer,
    createEarthMagicSystem,
    createCampfireSystem,
    createWaterJumpSystem
};

export default CampgroundVfx;
