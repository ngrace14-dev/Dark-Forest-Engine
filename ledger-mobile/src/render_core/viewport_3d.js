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

export const Viewport3DCore = {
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
