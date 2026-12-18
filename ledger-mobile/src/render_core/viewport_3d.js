// ============================================================================
// Dark Forest Engine - Shared 3D Viewport, Camera Rigs & Contact Shadows
// File: src/render_core/viewport_3d.js
// ============================================================================

export function createContactShadowFactory(THREE) {
    if (!THREE) return null;
    const discGeo = new THREE.PlaneGeometry(1.35, 1.35);
    discGeo.rotateX(-Math.PI * 0.5);
    let shadowTex = null;
    if (typeof document !== 'undefined') {
        const sc = document.createElement('canvas');
        sc.width = 64; sc.height = 64;
        const sctx = sc.getContext('2d');
        if (sctx) {
            const grad = sctx.createRadialGradient(32, 32, 4, 32, 32, 30);
            grad.addColorStop(0, 'rgba(4, 6, 12, 0.72)');
            grad.addColorStop(0.55, 'rgba(4, 6, 12, 0.38)');
            grad.addColorStop(1, 'rgba(4, 6, 12, 0.0)');
            sctx.fillStyle = grad;
            sctx.fillRect(0, 0, 64, 64);
            shadowTex = new THREE.CanvasTexture(sc);
        }
    }
    const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex, color: shadowTex ? 0xffffff : 0x05070c,
        transparent: true, opacity: shadowTex ? 0.92 : 0.48,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
    });
    const rimCache = new Map();

    return {
        discGeo,
        shadowMat,
        attach(parent, scale = 1.0, roleRimColor = null) {
            const sh = new THREE.Mesh(discGeo, shadowMat);
            sh.position.y = 0.03;
            sh.scale.setScalar(scale);
            sh.renderOrder = 1;
            parent.add(sh);
            if (roleRimColor) {
                const key = `${scale}_${roleRimColor}`;
                if (!rimCache.has(key)) {
                    rimCache.set(key, {
                        geo: new THREE.RingGeometry(0.46 * scale, 0.58 * scale, 20),
                        mat: new THREE.MeshBasicMaterial({ color: roleRimColor, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false })
                    });
                }
                const c = rimCache.get(key);
                const rim = new THREE.Mesh(c.geo, c.mat);
                rim.rotation.x = -Math.PI * 0.5;
                rim.position.y = 0.035;
                rim.renderOrder = 2;
                parent.add(rim);
            }
            return sh;
        }
    };
}

export const CameraRig3D = {
    _normalizeAngle(a) {
        while (a > Math.PI) a -= Math.PI * 2;
        while (a < -Math.PI) a += Math.PI * 2;
        return a;
    },
    applyFollowCamera(camera, { mode = 'ISO', targetX = 0, targetY = 0, targetZ = 0, heading = 0, zoom = 1.0, yawOffset = 0, pitchOffset = 0, shoulderOffset = 0, dt = 0.016, lerpRate = 0, yawLerpRate = 0, lookLerpRate = 0, minY = 0 } = {}) {
        if (!camera) return;
        let effHeading = heading;
        const st = camera.userData || (camera.userData = {});
        if (yawLerpRate > 0 && mode !== 'ISO') {
            if (typeof st._rigYaw !== 'number' || st._rigMode !== mode) {
                st._rigYaw = heading;
            } else {
                const diff = this._normalizeAngle(heading - st._rigYaw);
                const ya = 1 - Math.exp(-yawLerpRate * Math.max(0.001, dt));
                st._rigYaw = this._normalizeAngle(st._rigYaw + diff * ya);
            }
            effHeading = st._rigYaw;
        } else {
            st._rigYaw = heading;
        }

        let desiredFov = 25, px = targetX + 22, py = 24, pz = targetZ + 22, lx = targetX, ly = targetY + 0.7, lz = targetZ;
        if (mode === 'ISO') {
            desiredFov = 25;
            const isoYaw = -Math.PI * 0.75 + yawOffset;
            const isoDist = 31.112698 * zoom;
            px = targetX - Math.sin(isoYaw) * isoDist;
            py = targetY + 24 * zoom;
            pz = targetZ - Math.cos(isoYaw) * isoDist;
        } else if (mode === 'OTS') {
            desiredFov = 60;
            const fwdX = Math.sin(effHeading), fwdZ = Math.cos(effHeading);
            const rightX = -Math.cos(effHeading), rightZ = Math.sin(effHeading);
            const pSin = Math.sin(pitchOffset);
            const pCos = Math.max(0.45, Math.cos(pitchOffset));
            const dist = 4.2 * zoom * pCos;
            px = targetX - fwdX * dist + rightX * shoulderOffset;
            py = Math.max(targetY + 0.55, targetY + 2.1 + pSin * 2.6);
            pz = targetZ - fwdZ * dist + rightZ * shoulderOffset;
            lx = targetX + fwdX * 3.5 + rightX * (shoulderOffset * 0.65);
            ly = targetY + 1.05 - pSin * 1.4;
            lz = targetZ + fwdZ * 3.5 + rightZ * (shoulderOffset * 0.65);
        } else if (mode === 'CHASE') {
            desiredFov = 52;
            const yaw = effHeading + yawOffset;
            px = targetX - Math.sin(yaw) * 14 * zoom; py = Math.max(minY, targetY + 7.2 * zoom); pz = targetZ - Math.cos(yaw) * 14 * zoom;
            lx = targetX + Math.sin(effHeading) * 6; ly = targetY + 2.1; lz = targetZ + Math.cos(effHeading) * 6;
        }
        if (camera.fov !== desiredFov) { camera.fov = desiredFov; camera.updateProjectionMatrix(); }

        const modeChanged = st._rigMode !== undefined && st._rigMode !== mode;
        const jumpDist = camera.position ? Math.hypot(px - camera.position.x, pz - camera.position.z) : 0;
        if (lerpRate > 0 && camera.position && !modeChanged && jumpDist < 45) {
            const a = 1 - Math.exp(-lerpRate * Math.max(0.001, dt));
            camera.position.x += (px - camera.position.x) * a;
            camera.position.y += (py - camera.position.y) * a;
            camera.position.z += (pz - camera.position.z) * a;
        } else {
            camera.position.set(px, py, pz);
        }

        const effLookRate = lookLerpRate > 0 ? lookLerpRate : (lerpRate > 0 ? lerpRate * 1.35 : 0);
        if (effLookRate > 0 && !modeChanged && jumpDist < 45 && typeof st._lookX === 'number') {
            const la = 1 - Math.exp(-effLookRate * Math.max(0.001, dt));
            st._lookX += (lx - st._lookX) * la;
            st._lookY += (ly - st._lookY) * la;
            st._lookZ += (lz - st._lookZ) * la;
        } else {
            st._lookX = lx; st._lookY = ly; st._lookZ = lz;
        }
        st._rigMode = mode;
        camera.lookAt(st._lookX, st._lookY, st._lookZ);
    }
};

export const FOLLOW_CAMERA_MODES = Object.freeze({
    AUTO: 'auto', DEFAULT: 'default', FAST: 'fast', CENTER: 'center'
});

// 1:1 Metric port of ASmoothFollowCamera (cm -> m: /100, Z-up -> Y-up)
export const FOLLOW_CAMERA_PROFILES = Object.freeze({
    default: Object.freeze({
        id: 'default', label: 'Default Exploration',
        lookAheadMultiplier: 0.20, maxLookAheadDistance: 2.20,
        targetArmLength: 4.20, followSmoothTime: 0.20,
        microMovementDeadzone: 0.10, baseOffset: Object.freeze({ x: 0, y: 0.80, z: 0 })
    }),
    fast: Object.freeze({
        id: 'fast', label: 'Fast / Mounted Look-Ahead',
        lookAheadMultiplier: 0.65, maxLookAheadDistance: 6.50,
        targetArmLength: 5.60, followSmoothTime: 0.28,
        microMovementDeadzone: 0.15, baseOffset: Object.freeze({ x: 0, y: 1.10, z: 0 })
    }),
    center: Object.freeze({
        id: 'center', label: 'Climbing / Center Focused',
        lookAheadMultiplier: 0.00, maxLookAheadDistance: 0.00,
        targetArmLength: 3.40, followSmoothTime: 0.24,
        microMovementDeadzone: 0.16, baseOffset: Object.freeze({ x: 0, y: 0.70, z: 0 })
    })
});

// Critically damped spring (Game Programming Gems 4): eliminates overshoot & filters high-frequency jitter
export function smoothDampVec3(current, target, currentVel, smoothTime, dt) {
    const st = Math.max(0.0001, smoothTime);
    const omega = 2.0 / st;
    const x = omega * dt;
    const exp = 1.0 / (1.0 + x + 0.48 * x * x + 0.235 * x * x * x);

    const cx = current.x - target.x, cy = current.y - target.y, cz = current.z - target.z;
    const tx = (currentVel.x + omega * cx) * dt;
    const ty = (currentVel.y + omega * cy) * dt;
    const tz = (currentVel.z + omega * cz) * dt;

    currentVel.x = (currentVel.x - omega * tx) * exp;
    currentVel.y = (currentVel.y - omega * ty) * exp;
    currentVel.z = (currentVel.z - omega * tz) * exp;

    return { x: target.x + (cx + tx) * exp, y: target.y + (cy + ty) * exp, z: target.z + (cz + tz) * exp };
}

export function createSmoothFollowCamera(THREE, opts = {}) {
    const profiles = {
        default: { ...FOLLOW_CAMERA_PROFILES.default, ...(opts.profiles?.default || {}) },
        fast: { ...FOLLOW_CAMERA_PROFILES.fast, ...(opts.profiles?.fast || {}) },
        center: { ...FOLLOW_CAMERA_PROFILES.center, ...(opts.profiles?.center || {}) }
    };
    const cfg = {
        modeBlendSpeed: opts.modeBlendSpeed ?? 3.5,
        lookAheadInterpSpeed: opts.lookAheadInterpSpeed ?? 2.5,
        verticalLookAheadScale: opts.verticalLookAheadScale ?? 0.20,
        rotationInterpSpeed: opts.rotationInterpSpeed ?? 10.0,
        probeSize: opts.probeSize ?? 0.16,
        drawDebug: Boolean(opts.drawDebug)
    };
    const sampleHeight = typeof opts.sampleHeight === 'function' ? opts.sampleHeight : null;

    let requestedMode = opts.mode || 'auto';
    let resolvedMode = requestedMode === 'auto' ? 'default' : requestedMode;
    const initP = profiles[resolvedMode] || profiles.default;

    let activeLookAheadMult = initP.lookAheadMultiplier;
    let activeMaxLookAhead = initP.maxLookAheadDistance;
    let activeArmLength = initP.targetArmLength;
    let activeSmoothTime = initP.followSmoothTime;
    let activeDeadzone = initP.microMovementDeadzone;
    const activeBaseOffset = { x: initP.baseOffset.x, y: initP.baseOffset.y, z: initP.baseOffset.z };

    const filteredAnchor = { x: 0, y: initP.baseOffset.y, z: 0 };
    const currentLookAhead = { x: 0, y: 0, z: 0 };
    const smoothedFocus = { x: 0, y: initP.baseOffset.y, z: 0 };
    const focusVel = { x: 0, y: 0, z: 0 };
    const lastCamPos = { x: 0, y: 2.2, z: initP.targetArmLength };
    const lastRawAnchor = { x: 0, y: initP.baseOffset.y, z: 0 };
    let curYaw = opts.initialYaw ?? 0;
    let curPitch = opts.initialPitch ?? 0.24;
    let initialized = false;

    let debugGroup = null, dbgGreenBox = null, dbgRedBox = null, dbgTetherLine = null, dbgArmLine = null;
    if (THREE && opts.scene) {
        debugGroup = new THREE.Group();
        debugGroup.name = 'smooth_follow_cam_debug';
        dbgGreenBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: 0x22c55e, wireframe: true }));
        dbgRedBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: 0xef4444, wireframe: true }));
        const tGeo = new THREE.BufferGeometry(); tGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
        dbgTetherLine = new THREE.Line(tGeo, new THREE.LineBasicMaterial({ color: 0xef4444 }));
        const aGeo = new THREE.BufferGeometry(); aGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
        dbgArmLine = new THREE.Line(aGeo, new THREE.LineBasicMaterial({ color: 0xf97316 }));
        debugGroup.add(dbgGreenBox, dbgRedBox, dbgTetherLine, dbgArmLine);
        debugGroup.visible = cfg.drawDebug;
        opts.scene.add(debugGroup);
    }
    function fInterpTo(cur, dst, dt, spd) { return cur + (dst - cur) * (1 - Math.exp(-Math.max(0.01, spd) * dt)); }
    function normAng(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

    function snapTo(targetPos, yaw = curYaw, pitch = curPitch) {
        const px = targetPos?.x ?? 0, py = targetPos?.y ?? 0, pz = targetPos?.z ?? 0;
        filteredAnchor.x = px + activeBaseOffset.x; filteredAnchor.y = py + activeBaseOffset.y; filteredAnchor.z = pz + activeBaseOffset.z;
        smoothedFocus.x = filteredAnchor.x; smoothedFocus.y = filteredAnchor.y; smoothedFocus.z = filteredAnchor.z;
        lastRawAnchor.x = filteredAnchor.x; lastRawAnchor.y = filteredAnchor.y; lastRawAnchor.z = filteredAnchor.z;
        currentLookAhead.x = 0; currentLookAhead.y = 0; currentLookAhead.z = 0;
        focusVel.x = 0; focusVel.y = 0; focusVel.z = 0;
        curYaw = yaw; curPitch = pitch;
        initialized = true;
    }

    function step(camera, dt, ctx = {}) {
        const cDt = Math.max(0.0005, Math.min(0.08, dt || 0.016));
        const targetPos = ctx.targetPos || { x: 0, y: 0, z: 0 };
        const desiredYaw = ctx.desiredYaw ?? curYaw;
        const desiredPitch = ctx.desiredPitch ?? curPitch;
        if (!initialized || ctx.snapImmediately) snapTo(targetPos, desiredYaw, desiredPitch);

        resolvedMode = requestedMode === 'auto'
            ? (profiles[ctx.autoModeHint] ? ctx.autoModeHint : 'default')
            : (profiles[requestedMode] ? requestedMode : 'default');
        const prof = profiles[resolvedMode] || profiles.default;

        activeLookAheadMult = fInterpTo(activeLookAheadMult, prof.lookAheadMultiplier, cDt, cfg.modeBlendSpeed);
        activeMaxLookAhead = fInterpTo(activeMaxLookAhead, prof.maxLookAheadDistance, cDt, cfg.modeBlendSpeed);
        activeArmLength = fInterpTo(activeArmLength, prof.targetArmLength, cDt, cfg.modeBlendSpeed);
        activeSmoothTime = fInterpTo(activeSmoothTime, prof.followSmoothTime, cDt, cfg.modeBlendSpeed);
        activeDeadzone = fInterpTo(activeDeadzone, prof.microMovementDeadzone, cDt, cfg.modeBlendSpeed);
        activeBaseOffset.x = fInterpTo(activeBaseOffset.x, prof.baseOffset.x, cDt, cfg.modeBlendSpeed);
        activeBaseOffset.y = fInterpTo(activeBaseOffset.y, prof.baseOffset.y, cDt, cfg.modeBlendSpeed);
        activeBaseOffset.z = fInterpTo(activeBaseOffset.z, prof.baseOffset.z, cDt, cfg.modeBlendSpeed);

        const rawX = (targetPos.x ?? 0) + activeBaseOffset.x;
        const rawY = (targetPos.y ?? 0) + activeBaseOffset.y;
        const rawZ = (targetPos.z ?? 0) + activeBaseOffset.z;
        lastRawAnchor.x = rawX; lastRawAnchor.y = rawY; lastRawAnchor.z = rawZ;

        const adx = rawX - filteredAnchor.x, ady = rawY - filteredAnchor.y, adz = rawZ - filteredAnchor.z;
        const aDist = Math.hypot(adx, ady, adz);
        if (aDist > 35.0) {
            snapTo(targetPos, desiredYaw, desiredPitch);
        } else if (aDist > activeDeadzone) {
            const inv = 1 / aDist;
            filteredAnchor.x = rawX - adx * inv * activeDeadzone;
            filteredAnchor.y = rawY - ady * inv * activeDeadzone;
            filteredAnchor.z = rawZ - adz * inv * activeDeadzone;
        }
        const vx = ctx.velocity?.x ?? 0, vy = (ctx.velocity?.y ?? 0) * cfg.verticalLookAheadScale, vz = ctx.velocity?.z ?? 0;
        let dlx = vx * activeLookAheadMult, dly = vy * activeLookAheadMult, dlz = vz * activeLookAheadMult;
        const dMag = Math.hypot(dlx, dly, dlz);
        if (dMag > activeMaxLookAhead && dMag > 1e-5) { const sc = activeMaxLookAhead / dMag; dlx *= sc; dly *= sc; dlz *= sc; }
        currentLookAhead.x = fInterpTo(currentLookAhead.x, dlx, cDt, cfg.lookAheadInterpSpeed);
        currentLookAhead.y = fInterpTo(currentLookAhead.y, dly, cDt, cfg.lookAheadInterpSpeed);
        currentLookAhead.z = fInterpTo(currentLookAhead.z, dlz, cDt, cfg.lookAheadInterpSpeed);

        const desiredFocus = { x: filteredAnchor.x + currentLookAhead.x, y: filteredAnchor.y + currentLookAhead.y, z: filteredAnchor.z + currentLookAhead.z };
        const nextFocus = smoothDampVec3(smoothedFocus, desiredFocus, focusVel, activeSmoothTime, cDt);
        smoothedFocus.x = nextFocus.x; smoothedFocus.y = nextFocus.y; smoothedFocus.z = nextFocus.z;

        const rotRate = ctx.rotationInterpSpeed ?? cfg.rotationInterpSpeed;
        if (ctx.immediateRotation) { curYaw = desiredYaw; curPitch = desiredPitch; }
        else {
            const ra = 1 - Math.exp(-rotRate * cDt);
            curYaw = normAng(curYaw + normAng(desiredYaw - curYaw) * ra);
            curPitch += (desiredPitch - curPitch) * ra;
        }

        const armDist = Math.max(1.2, activeArmLength * (ctx.zoomScale ?? 1.0));
        const cosP = Math.cos(curPitch), sinP = Math.sin(curPitch);
        const dirSign = ctx.orbitFromFocus ? 1 : -1;
        const fwdX = Math.sin(curYaw), fwdZ = Math.cos(curYaw);
        const rightX = -Math.cos(curYaw), rightZ = Math.sin(curYaw);
        const shOff = ctx.shoulderOffset ?? 0;

        let camX = smoothedFocus.x + dirSign * fwdX * armDist * cosP + rightX * shOff;
        let camY = smoothedFocus.y + armDist * sinP;
        let camZ = smoothedFocus.z + dirSign * fwdZ * armDist * cosP + rightZ * shOff;

        const gSampler = ctx.sampleHeight || sampleHeight;
        if (gSampler) {
            const minCamY = gSampler(camX, camZ) + cfg.probeSize + 0.14;
            if (camY < minCamY) camY = minCamY;
        }
        const shake = ctx.shakeIntensity || 0;
        if (shake > 0.001) { camX += (Math.random() - 0.5) * shake; camY += (Math.random() - 0.5) * shake; camZ += (Math.random() - 0.5) * shake; }
        lastCamPos.x = camX; lastCamPos.y = camY; lastCamPos.z = camZ;

        if (camera) {
            if (typeof ctx.fov === 'number' && Math.abs(camera.fov - ctx.fov) > 0.08) { camera.fov = ctx.fov; camera.updateProjectionMatrix?.(); }
            camera.position.set(camX, camY, camZ);
            camera.lookAt(smoothedFocus.x + rightX * (shOff * 0.55), smoothedFocus.y, smoothedFocus.z + rightZ * (shOff * 0.55));
        }

        if (debugGroup) {
            debugGroup.visible = cfg.drawDebug;
            if (cfg.drawDebug) {
                dbgGreenBox.position.set(rawX, rawY, rawZ);
                dbgRedBox.position.set(smoothedFocus.x, smoothedFocus.y, smoothedFocus.z);
                const ta = dbgTetherLine.geometry.attributes.position;
                ta.setXYZ(0, rawX, rawY, rawZ); ta.setXYZ(1, smoothedFocus.x, smoothedFocus.y, smoothedFocus.z); ta.needsUpdate = true;
                const aa = dbgArmLine.geometry.attributes.position;
                aa.setXYZ(0, camX, camY, camZ); aa.setXYZ(1, smoothedFocus.x, smoothedFocus.y, smoothedFocus.z); aa.needsUpdate = true;
            }
        }

        return {
            requestedMode, mode: resolvedMode, activeArmLength, activeSmoothTime, activeDeadzone,
            lookAheadMag: Math.hypot(currentLookAhead.x, currentLookAhead.y, currentLookAhead.z),
            rawAnchor: { ...lastRawAnchor }, focusPos: { ...smoothedFocus }, camPos: { ...lastCamPos }, curYaw, curPitch
        };
    }

    return {
        profiles, cfg, debugGroup,
        setCameraMode(mode = 'auto') { requestedMode = mode; return requestedMode; },
        getCameraMode() { return requestedMode; },
        getResolvedMode() { return resolvedMode; },
        setDrawDebug(on) { cfg.drawDebug = Boolean(on); if (debugGroup) debugGroup.visible = cfg.drawDebug; return cfg.drawDebug; },
        getDrawDebug() { return cfg.drawDebug; },
        snapTo, step
    };
}

export const Viewport3DCore = {
    FOLLOW_CAMERA_MODES,
    FOLLOW_CAMERA_PROFILES,
    smoothDampVec3,
    createSmoothFollowCamera,
    create(THREE, containerEl, opts = {}) {
        if (!THREE || !containerEl) return null;
        const winW = typeof window !== 'undefined' ? window.innerWidth : (opts.width || 1280);
        const winH = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : (opts.height || 720);
        const scene = new THREE.Scene();
        if (opts.bgColor !== undefined) scene.background = new THREE.Color(opts.bgColor);
        if (opts.fogDensity) scene.fog = new THREE.FogExp2(opts.bgColor ?? 0x090b12, opts.fogDensity);
        const camera = new THREE.PerspectiveCamera(opts.fov || 25, winW / winH, opts.near || 0.5, opts.far || 2600);
        const renderer = new THREE.WebGLRenderer({ antialias: opts.antialias !== false, stencil: true, powerPreference: 'high-performance' });
        renderer.setSize(winW, winH);
        renderer.setPixelRatio(opts.pixelRatio ?? Math.min(2, (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1));
        if (opts.shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
        containerEl.innerHTML = '';
        containerEl.appendChild(renderer.domElement);
        const onResize = () => {
            if (typeof window === 'undefined') return;
            const w = window.innerWidth, h = Math.max(1, window.innerHeight);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
            opts.onResize?.(w, h);
        };
        if (typeof window !== 'undefined') window.addEventListener('resize', onResize);
        return {
            scene, camera, renderer, shadows: createContactShadowFactory(THREE),
            dispose() {
                if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
                renderer.dispose?.();
            }
        };
    }
};

export default Viewport3DCore;
