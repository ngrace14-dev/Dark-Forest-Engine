// ============================================================================
// Dark Forest Engine - System 2: Mesh-Flattened Stylized Planar Shadows
// File: src/render_core/planar_shadow_vfx.js
// ============================================================================

export const PLANAR_SHADOW_DEFAULTS = Object.freeze({
    lightDir: Object.freeze([-0.46, -0.78, -0.42]),
    zBias: 0.014,
    grazingClamp: -0.15,
    shadowColor: 0x050811,
    shadowOpacity: 0.42,
    stencilRef: 1,
    maxExpectedAltitude: 8.0
});

export function computePlanarShadowWPO(worldPos, floorOrigin, floorNormal, lightDir, zBias = PLANAR_SHADOW_DEFAULTS.zBias) {
    const px = worldPos.x ?? worldPos[0] ?? 0;
    const py = worldPos.y ?? worldPos[1] ?? 0;
    const pz = worldPos.z ?? worldPos[2] ?? 0;

    const fx = floorOrigin.x ?? floorOrigin[0] ?? 0;
    const fy = floorOrigin.y ?? floorOrigin[1] ?? 0;
    const fz = floorOrigin.z ?? floorOrigin[2] ?? 0;

    let nx = floorNormal.x ?? floorNormal[0] ?? 0;
    let ny = floorNormal.y ?? floorNormal[1] ?? 1;
    let nz = floorNormal.z ?? floorNormal[2] ?? 0;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    nx /= nLen; ny /= nLen; nz /= nLen;

    let lx = lightDir.x ?? lightDir[0] ?? PLANAR_SHADOW_DEFAULTS.lightDir[0];
    let ly = lightDir.y ?? lightDir[1] ?? PLANAR_SHADOW_DEFAULTS.lightDir[1];
    let lz = lightDir.z ?? lightDir[2] ?? PLANAR_SHADOW_DEFAULTS.lightDir[2];
    const lLen = Math.hypot(lx, ly, lz) || 1;
    lx /= lLen; ly /= lLen; lz /= lLen;

    const signedDist = (px - fx) * nx + (py - fy) * ny + (pz - fz) * nz;
    const denom = Math.min(lx * nx + ly * ny + lz * nz, PLANAR_SHADOW_DEFAULTS.grazingClamp);

    let ox, oy, oz;
    if (signedDist >= 0.0) {
        const t = -signedDist / denom;
        ox = lx * t; oy = ly * t; oz = lz * t;
    } else {
        ox = nx * (-signedDist); oy = ny * (-signedDist); oz = nz * (-signedDist);
    }

    return {
        offsetX: ox + nx * zBias,
        offsetY: oy + ny * zBias,
        offsetZ: oz + nz * zBias,
        projectedX: px + ox + nx * zBias,
        projectedY: py + oy + ny * zBias,
        projectedZ: pz + oz + nz * zBias,
        signedDist
    };
}

export const GLSL_PLANAR_SHADOW_WPO = `
vec3 ComputePlanarShadowWPO(
    vec3 worldPos,
    vec3 floorOrigin,
    vec3 floorNormal,
    vec3 lightDir,
    float zBias
) {
    vec3 N = normalize(floorNormal);
    vec3 L = normalize(lightDir);
    float signedDist = dot(worldPos - floorOrigin, N);
    float denom = min(dot(L, N), -0.15);
    vec3 planarOffset = (signedDist >= 0.0)
        ? L * (-signedDist / denom)
        : N * (-signedDist);
    return planarOffset + (N * zBias);
}
`;

export function createPlanarShadowMaterial(THREE, opts = {}) {
    if (!THREE?.ShaderMaterial) return null;
    const sharedLightDir = opts.sharedLightDir || new THREE.Vector3(
        PLANAR_SHADOW_DEFAULTS.lightDir[0],
        PLANAR_SHADOW_DEFAULTS.lightDir[1],
        PLANAR_SHADOW_DEFAULTS.lightDir[2]
    ).normalize();

    const uniforms = {
        uFloorOrigin: { value: opts.floorOrigin ? opts.floorOrigin.clone() : new THREE.Vector3(0, 0, 0) },
        uFloorNormal: { value: opts.floorNormal ? opts.floorNormal.clone().normalize() : new THREE.Vector3(0, 1, 0) },
        uLightDir: { value: sharedLightDir },
        uZBias: { value: opts.zBias ?? PLANAR_SHADOW_DEFAULTS.zBias },
        uShadowColor: { value: new THREE.Color(opts.color ?? PLANAR_SHADOW_DEFAULTS.shadowColor) },
        uShadowOpacity: { value: opts.opacity ?? PLANAR_SHADOW_DEFAULTS.shadowOpacity }
    };

    const vertexShader = `
        uniform vec3 uFloorOrigin;
        uniform vec3 uFloorNormal;
        uniform vec3 uLightDir;
        uniform float uZBias;
        ${GLSL_PLANAR_SHADOW_WPO}
        void main() {
            vec4 localPos = vec4(position, 1.0);
            #ifdef USE_INSTANCING
                localPos = instanceMatrix * localPos;
            #endif
            vec4 worldPos4 = modelMatrix * localPos;
            worldPos4.xyz += ComputePlanarShadowWPO(worldPos4.xyz, uFloorOrigin, uFloorNormal, uLightDir, uZBias);
            gl_Position = projectionMatrix * viewMatrix * worldPos4;
        }
    `;

    const fragmentShader = `
        uniform vec3 uShadowColor;
        uniform float uShadowOpacity;
        void main() {
            gl_FragColor = vec4(uShadowColor, uShadowOpacity);
        }
    `;

    const stencilRef = opts.stencilRef ?? PLANAR_SHADOW_DEFAULTS.stencilRef;
    const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
        stencilWrite: true,
        stencilRef,
        stencilFunc: THREE.NotEqualStencilFunc ?? 517,
        stencilWriteMask: 0xff,
        stencilFuncMask: 0xff,
        stencilFail: THREE.KeepStencilOp ?? 7680,
        stencilZFail: THREE.KeepStencilOp ?? 7680,
        stencilZPass: THREE.ReplaceStencilOp ?? 7681
    });
    mat.userData.isPlanarShadowMaterial = true;
    return mat;
}

function shouldIncludeInShadowProxy(mesh) {
    if (!mesh || !mesh.isMesh || !mesh.geometry) return false;
    if (mesh.userData?.noPlanarShadow || mesh.userData?.isPlanarShadowProxy || mesh.userData?.isHitboxMesh) return false;
    const name = (mesh.name || '').toLowerCase();
    if (name.includes('gizmo') || name.includes('ring') || name.includes('hitbox') || name.includes('poi_') || name.includes('shadow')) return false;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (mat) {
        if (mat.wireframe) return false;
        if (mat.blending === 2) return false;
        if (mat.transparent && typeof mat.opacity === 'number' && mat.opacity < 0.35) return false;
    }
    if ((mesh.geometry.type || '') === 'RingGeometry') return false;
    return true;
}

function isPlanarHierarchyVisible(obj) {
    let cur = obj;
    while (cur) {
        if (cur.visible === false) return false;
        cur = cur.parent;
    }
    return true;
}

export function createPlanarShadowManager(THREE, scene, opts = {}) {
    if (!THREE || !scene) return null;

    const lightDir = new THREE.Vector3(
        opts.lightDir?.x ?? opts.lightDir?.[0] ?? PLANAR_SHADOW_DEFAULTS.lightDir[0],
        opts.lightDir?.y ?? opts.lightDir?.[1] ?? PLANAR_SHADOW_DEFAULTS.lightDir[1],
        opts.lightDir?.z ?? opts.lightDir?.[2] ?? PLANAR_SHADOW_DEFAULTS.lightDir[2]
    ).normalize();

    const sampleHeight = opts.sampleHeight || (() => 0);
    const sampleNormal = opts.sampleNormal || null;
    const defaultOpacity = opts.opacity ?? PLANAR_SHADOW_DEFAULTS.shadowOpacity;
    const defaultColor = opts.color ?? PLANAR_SHADOW_DEFAULTS.shadowColor;
    const zBias = opts.zBias ?? PLANAR_SHADOW_DEFAULTS.zBias;

    const shadowRoot = new THREE.Group();
    shadowRoot.name = 'planar_shadow_system_root';
    scene.add(shadowRoot);

    const entries = new Map();
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3();
    const tmpFloorPos = new THREE.Vector3();
    let enabled = opts.enabled !== false;
    let shadowMapCastersDisabled = 0;
    let shadowMapBypassed = false;
    let grassShadowTiles = 0;

    function disableDynamicShadowCasting(rootObj) {
        let count = 0;
        if (!rootObj || typeof rootObj.traverse !== 'function') return 0;
        rootObj.traverse((ch) => {
            if (ch.isMesh && ch.castShadow) {
                ch.userData._origCastShadow = true;
                ch.castShadow = false;
                count++;
            }
        });
        return count;
    }

    function restoreDynamicShadowCasting(castEnabled) {
        for (const entry of entries.values()) {
            const src = entry.sourceRoot;
            if (!src || typeof src.traverse !== 'function') continue;
            src.traverse((ch) => {
                if (ch.isMesh && ch.userData?._origCastShadow) {
                    ch.castShadow = Boolean(castEnabled);
                }
            });
        }
    }

    function buildProxyBindings(sourceRoot, material, maxMeshes = 44) {
        const bindings = [];
        const container = new THREE.Group();
        container.name = `planar_shadow_${sourceRoot?.name || 'obj'}`;
        container.frustumCulled = false;
        if (sourceRoot && typeof sourceRoot.traverse === 'function') {
            sourceRoot.traverse((ch) => {
                if (bindings.length >= maxMeshes || !shouldIncludeInShadowProxy(ch)) return;
                const proxy = ch.isInstancedMesh
                    ? new THREE.InstancedMesh(ch.geometry, material, ch.count)
                    : new THREE.Mesh(ch.geometry, material);
                if (ch.isInstancedMesh && ch.instanceMatrix) proxy.instanceMatrix = ch.instanceMatrix;
                proxy.castShadow = false;
                proxy.receiveShadow = false;
                proxy.frustumCulled = false;
                proxy.renderOrder = 2;
                proxy.userData.isPlanarShadowProxy = true;
                container.add(proxy);
                bindings.push({ source: ch, proxy });
            });
        }
        shadowRoot.add(container);
        return { container, bindings };
    }

    return {
        group: shadowRoot,
        lightDir,
        entries,
        setLightFromDirectionalLight(dirLight) {
            if (!dirLight?.position) return;
            const tx = dirLight.target?.position?.x || 0, ty = dirLight.target?.position?.y || 0, tz = dirLight.target?.position?.z || 0;
            lightDir.set(tx - dirLight.position.x, ty - dirLight.position.y, tz - dirLight.position.z);
            if (lightDir.lengthSq() < 1e-6) lightDir.set(-0.46, -0.78, -0.42);
            lightDir.normalize();
        },
        setEnabled(flag) { enabled = Boolean(flag); shadowRoot.visible = enabled; },
        isEnabled() { return enabled; },
        setBypassShadowMaps(renderer, dirLight, bypass = true) {
            shadowMapBypassed = Boolean(bypass && enabled);
            if (renderer?.shadowMap) renderer.shadowMap.enabled = !shadowMapBypassed;
            if (dirLight) dirLight.castShadow = !shadowMapBypassed;
            restoreDynamicShadowCasting(!shadowMapBypassed);
            return shadowMapBypassed;
        },
        registerActor(id, sourceRoot, actorOpts = {}) {
            if (!id || !sourceRoot) return null;
            this.unregister(id);
            if (actorOpts.disableCastShadow !== false) shadowMapCastersDisabled += disableDynamicShadowCasting(sourceRoot);
            const mat = createPlanarShadowMaterial(THREE, { sharedLightDir: lightDir, color: actorOpts.color ?? defaultColor, opacity: actorOpts.opacity ?? defaultOpacity, zBias: actorOpts.zBias ?? zBias });
            const { container, bindings } = buildProxyBindings(sourceRoot, mat, actorOpts.maxMeshes ?? 44);
            const entry = { id, kind: 'actor', sourceRoot, container, bindings, material: mat, maxDist: actorOpts.maxDist ?? 85, getFloorOrigin: actorOpts.getFloorOrigin || null, getFloorNormal: actorOpts.getFloorNormal || null, staticSynced: false };
            entries.set(id, entry);
            return entry;
        },
        registerStaticObject(id, sourceRoot, objOpts = {}) {
            if (!id || !sourceRoot) return null;
            this.unregister(id);
            if (objOpts.disableCastShadow !== false) shadowMapCastersDisabled += disableDynamicShadowCasting(sourceRoot);
            const mat = createPlanarShadowMaterial(THREE, { sharedLightDir: lightDir, color: objOpts.color ?? defaultColor, opacity: objOpts.opacity ?? defaultOpacity, zBias: objOpts.zBias ?? zBias });
            const { container, bindings } = buildProxyBindings(sourceRoot, mat, objOpts.maxMeshes ?? 28);
            const entry = { id, kind: objOpts.dynamic ? 'dynamic_object' : 'static_object', sourceRoot, container, bindings, material: mat, maxDist: objOpts.maxDist ?? 110, getFloorOrigin: objOpts.getFloorOrigin || null, getFloorNormal: objOpts.getFloorNormal || null, staticSynced: false };
            entries.set(id, entry);
            return entry;
        },
        unregister(id) {
            const prev = entries.get(id);
            if (!prev) return false;
            shadowRoot.remove(prev.container);
            prev.material?.dispose?.();
            entries.delete(id);
            return true;
        },
        setGrassShadowTileCount(n) { grassShadowTiles = Math.max(0, Number(n) || 0); },
        update(focusPos = null) {
            shadowRoot.visible = enabled;
            if (!enabled) return;
            for (const entry of entries.values()) {
                const src = entry.sourceRoot;
                if (!src || !src.parent || !isPlanarHierarchyVisible(src)) { entry.container.visible = false; continue; }
                src.updateMatrixWorld?.(true);
                tmpFloorPos.setFromMatrixPosition(src.matrixWorld);
                if (focusPos && entry.maxDist > 0) {
                    const dx = tmpFloorPos.x - (focusPos.x || 0), dz = tmpFloorPos.z - (focusPos.z || 0);
                    if (dx * dx + dz * dz > entry.maxDist * entry.maxDist) { entry.container.visible = false; continue; }
                }
                entry.container.visible = true;
                if (entry.kind === 'static_object' && entry.staticSynced) continue;

                if (entry.getFloorOrigin) {
                    const fo = entry.getFloorOrigin(src, tmpFloorPos);
                    entry.material.uniforms.uFloorOrigin.value.set(fo.x, fo.y, fo.z);
                } else {
                    entry.material.uniforms.uFloorOrigin.value.set(tmpFloorPos.x, sampleHeight(tmpFloorPos.x, tmpFloorPos.z), tmpFloorPos.z);
                }
                if (entry.getFloorNormal) {
                    const fn = entry.getFloorNormal(src, tmpFloorPos);
                    entry.material.uniforms.uFloorNormal.value.set(fn.x, fn.y, fn.z).normalize();
                } else if (sampleNormal) {
                    const fn = sampleNormal(tmpFloorPos.x, tmpFloorPos.z);
                    if (fn) entry.material.uniforms.uFloorNormal.value.set(fn.x, fn.y, fn.z).normalize();
                } else {
                    entry.material.uniforms.uFloorNormal.value.set(0, 1, 0);
                }

                for (let i = 0; i < entry.bindings.length; i++) {
                    const b = entry.bindings[i];
                    const vis = b.source.visible !== false && isPlanarHierarchyVisible(b.source);
                    b.proxy.visible = vis;
                    if (!vis) continue;
                    b.source.matrixWorld.decompose(tmpPos, tmpQuat, tmpScale);
                    b.proxy.position.copy(tmpPos); b.proxy.quaternion.copy(tmpQuat); b.proxy.scale.copy(tmpScale);
                }
                if (entry.kind === 'static_object') entry.staticSynced = true;
            }
        },
        getTelemetry() {
            let actorProxies = 0, objectProxies = 0, proxyMeshes = 0;
            for (const e of entries.values()) {
                if (e.kind === 'actor') actorProxies++; else objectProxies++;
                proxyMeshes += e.bindings.length;
            }
            return { enabled, shadowMapBypassed, actorProxies, objectProxies, proxyMeshes, grassShadowTiles, shadowMapCastersDisabled };
        },
        dispose() {
            for (const id of Array.from(entries.keys())) this.unregister(id);
            scene.remove(shadowRoot);
        }
    };
}

export const PlanarShadowVfx = {
    DEFAULTS: PLANAR_SHADOW_DEFAULTS,
    GLSL_PLANAR_SHADOW_WPO,
    computePlanarShadowWPO,
    createPlanarShadowMaterial,
    createPlanarShadowManager
};

export default PlanarShadowVfx;
