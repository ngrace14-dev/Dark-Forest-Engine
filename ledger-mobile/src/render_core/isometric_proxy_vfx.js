// ============================================================================
// Dark Forest Engine - System 1: 2D Illustrated Assets on 3D Convex Proxy Primitives
// File: src/render_core/isometric_proxy_vfx.js
// ============================================================================

export const ISOMETRIC_ART_DEFAULTS = Object.freeze({
    // Default orthonormal basis aligned with Classic 25deg Isometric NE view (-3pi/4 yaw)
    artRightLocal: Object.freeze([0.70710678, 0.0, -0.70710678]),
    artUpLocal: Object.freeze([-0.40824829, 0.81649658, -0.40824829]),
    alphaClip: 0.333
});

export function projectIsometricUV(localPos, boundsCenter, artRightLocal, artUpLocal, artWorldSize) {
    const rx = (localPos.x ?? localPos[0] ?? 0) - (boundsCenter.x ?? boundsCenter[0] ?? 0);
    const ry = (localPos.y ?? localPos[1] ?? 0) - (boundsCenter.y ?? boundsCenter[1] ?? 0);
    const rz = (localPos.z ?? localPos[2] ?? 0) - (boundsCenter.z ?? boundsCenter[2] ?? 0);

    const arx = artRightLocal.x ?? artRightLocal[0] ?? ISOMETRIC_ART_DEFAULTS.artRightLocal[0];
    const ary = artRightLocal.y ?? artRightLocal[1] ?? ISOMETRIC_ART_DEFAULTS.artRightLocal[1];
    const arz = artRightLocal.z ?? artRightLocal[2] ?? ISOMETRIC_ART_DEFAULTS.artRightLocal[2];

    const aux = artUpLocal.x ?? artUpLocal[0] ?? ISOMETRIC_ART_DEFAULTS.artUpLocal[0];
    const auy = artUpLocal.y ?? artUpLocal[1] ?? ISOMETRIC_ART_DEFAULTS.artUpLocal[1];
    const auz = artUpLocal.z ?? artUpLocal[2] ?? ISOMETRIC_ART_DEFAULTS.artUpLocal[2];

    const w = Math.max(artWorldSize.x ?? artWorldSize[0] ?? 1.0, 1e-4);
    const h = Math.max(artWorldSize.y ?? artWorldSize[1] ?? 1.0, 1e-4);

    const dotR = rx * arx + ry * ary + rz * arz;
    const dotU = rx * aux + ry * auy + rz * auz;

    return {
        u: (dotR / w) + 0.5,
        v: 0.5 - (dotU / h)
    };
}

export function createIllustratedProxyTexture(THREE, kind = 'runic_obelisk', size = 256) {
    if (!THREE || typeof document === 'undefined' || !THREE.CanvasTexture) return null;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext?.('2d');
    if (!ctx || typeof ctx.clearRect !== 'function' || typeof ctx.createLinearGradient !== 'function') return null;

    // 1px+ transparent border for ClampToEdge cutout safety
    ctx.clearRect(0, 0, size, size);
    const pad = 4, cx = size * 0.5, cy = size * 0.5;
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, pad, size - pad * 2, size - pad * 2);
    ctx.clip();

    if (kind === 'hearth_brazier') {
        ctx.lineWidth = 10; ctx.strokeStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(cx - 48, size - 26); ctx.lineTo(cx - 26, cy + 8);
        ctx.moveTo(cx + 48, size - 26); ctx.lineTo(cx + 26, cy + 8);
        ctx.moveTo(cx, size - 16); ctx.lineTo(cx, cy + 12);
        ctx.stroke();
        ctx.beginPath(); ctx.ellipse(cx, cy + 2, 62, 34, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#334155'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#0f172a'; ctx.stroke();
        const grad = ctx.createRadialGradient(cx, cy - 6, 8, cx, cy - 4, 48);
        grad.addColorStop(0, '#fef08a'); grad.addColorStop(0.55, '#f97316'); grad.addColorStop(1, '#7c2d12');
        ctx.beginPath(); ctx.ellipse(cx, cy - 6, 46, 22, 0, 0, Math.PI * 2); ctx.fillStyle = grad; ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx - 28, cy - 10);
        ctx.quadraticCurveTo(cx - 18, cy - 72, cx, cy - 96);
        ctx.quadraticCurveTo(cx + 20, cy - 68, cx + 28, cy - 10);
        ctx.closePath(); ctx.fillStyle = '#fb923c'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#431407'; ctx.stroke();
    } else if (kind === 'timber_crate') {
        const w = size * 0.68, h = size * 0.68, x0 = cx - w * 0.5, y0 = cy - h * 0.5;
        ctx.fillStyle = '#5c3d28'; ctx.fillRect(x0, y0, w, h);
        ctx.strokeStyle = '#1c120c'; ctx.lineWidth = 5; ctx.strokeRect(x0, y0, w, h);
        ctx.strokeStyle = '#362216'; ctx.lineWidth = 3;
        for (let i = 1; i < 4; i++) {
            const py = y0 + (h * i) / 4;
            ctx.beginPath(); ctx.moveTo(x0 + 4, py); ctx.lineTo(x0 + w - 4, py); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(x0 + 12, y0 + 12); ctx.lineTo(x0 + w - 12, y0 + h - 12); ctx.stroke();
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 26); ctx.lineTo(cx, cy + 26);
        ctx.moveTo(cx - 18, cy - 10); ctx.lineTo(cx + 18, cy + 10);
        ctx.moveTo(cx + 18, cy - 10); ctx.lineTo(cx - 18, cy + 10);
        ctx.stroke();
    } else {
        ctx.beginPath();
        ctx.moveTo(cx, 16); ctx.lineTo(cx + 38, 62); ctx.lineTo(cx + 46, size - 22);
        ctx.lineTo(cx, size - 10); ctx.lineTo(cx - 46, size - 22); ctx.lineTo(cx - 38, 62);
        ctx.closePath();
        const sg = ctx.createLinearGradient(cx - 46, 20, cx + 46, size - 16);
        sg.addColorStop(0, '#475569'); sg.addColorStop(0.5, '#334155'); sg.addColorStop(1, '#1e293b');
        ctx.fillStyle = sg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#090d16'; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, 16); ctx.lineTo(cx, size - 10);
        ctx.strokeStyle = 'rgba(203,213,225,0.35)'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(cx, 72); ctx.lineTo(cx, 178);
        ctx.moveTo(cx, 92); ctx.lineTo(cx + 22, 114); ctx.lineTo(cx, 136);
        ctx.moveTo(cx, 132); ctx.lineTo(cx - 20, 154);
        ctx.stroke();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

export function createIsometricProxyMaterial(THREE, opts = {}) {
    if (!THREE?.MeshStandardMaterial) return null;
    const map = opts.map || createIllustratedProxyTexture(THREE, opts.kind || 'runic_obelisk');
    const alphaTest = opts.alphaTest ?? ISOMETRIC_ART_DEFAULTS.alphaClip;

    const rArr = opts.artRightLocal || ISOMETRIC_ART_DEFAULTS.artRightLocal;
    const uArr = opts.artUpLocal || ISOMETRIC_ART_DEFAULTS.artUpLocal;
    const cArr = opts.boundsCenter || [0, 0, 0];
    const sArr = opts.artWorldSize || [1.8, 2.4];

    const isoUniforms = {
        uBoundsCenter: { value: new THREE.Vector3(cArr[0] ?? 0, cArr[1] ?? 0, cArr[2] ?? 0) },
        uArtRightLocal: { value: new THREE.Vector3(rArr[0], rArr[1], rArr[2]).normalize() },
        uArtUpLocal: { value: new THREE.Vector3(uArr[0], uArr[1], uArr[2]).normalize() },
        uArtWorldSize: { value: new THREE.Vector2(Math.max(1e-4, sArr[0]), Math.max(1e-4, sArr[1])) }
    };

    const mat = new THREE.MeshStandardMaterial({
        map: map || null,
        color: opts.color ?? 0xffffff,
        roughness: opts.roughness ?? 0.72,
        metalness: opts.metalness ?? 0.12,
        alphaTest,
        transparent: false,
        side: THREE.FrontSide
    });

    mat.userData.isoUniforms = isoUniforms;
    mat.userData.isIsometricProxyMaterial = true;

    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uBoundsCenter = isoUniforms.uBoundsCenter;
        shader.uniforms.uArtRightLocal = isoUniforms.uArtRightLocal;
        shader.uniforms.uArtUpLocal = isoUniforms.uArtUpLocal;
        shader.uniforms.uArtWorldSize = isoUniforms.uArtWorldSize;

        shader.vertexShader = shader.vertexShader.replace(
            '#include <common>',
            `#include <common>
            uniform vec3 uBoundsCenter;
            uniform vec3 uArtRightLocal;
            uniform vec3 uArtUpLocal;
            uniform vec2 uArtWorldSize;
            varying vec2 vIsoProjUv;
            vec2 ProjectIsometricUV(vec3 localPos, vec3 boundsCenter, vec3 artRightLocal, vec3 artUpLocal, vec2 artWorldSize) {
                vec3 rel = localPos - boundsCenter;
                float u = (dot(rel, artRightLocal) / max(artWorldSize.x, 1e-4)) + 0.5;
                float v = 0.5 - (dot(rel, artUpLocal) / max(artWorldSize.y, 1e-4));
                return vec2(u, v);
            }`
        );

        shader.vertexShader = shader.vertexShader.replace(
            '#include <uv_vertex>',
            `#include <uv_vertex>
            vIsoProjUv = ProjectIsometricUV(position, uBoundsCenter, uArtRightLocal, uArtUpLocal, uArtWorldSize);`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <common>',
            `#include <common>
            varying vec2 vIsoProjUv;`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <map_fragment>',
            `#ifdef USE_MAP
                vec2 clampedIsoUv = clamp(vIsoProjUv, vec2(0.0), vec2(1.0));
                vec4 sampledDiffuseColor = texture2D( map, clampedIsoUv );
                if (vIsoProjUv.x < 0.0 || vIsoProjUv.x > 1.0 || vIsoProjUv.y < 0.0 || vIsoProjUv.y > 1.0) {
                    sampledDiffuseColor.a = 0.0;
                }
                diffuseColor *= sampledDiffuseColor;
            #endif`
        );
    };

    return mat;
}

export function createIsometricProxyProp(THREE, opts = {}) {
    if (!THREE) return null;
    const shape = opts.shape || 'box';
    const width = opts.width ?? 1.45;
    const height = opts.height ?? 2.25;
    const depth = opts.depth ?? 1.45;
    const padScale = opts.boundsPad ?? 1.06;

    const geo = shape === 'cylinder'
        ? new THREE.CylinderGeometry(width * 0.5 * padScale, width * 0.5 * padScale, height * padScale, 8, 1)
        : new THREE.BoxGeometry(width * padScale, height * padScale, depth * padScale);
    geo.translate(0, (height * padScale) * 0.5, 0);

    const mat = createIsometricProxyMaterial(THREE, {
        kind: opts.kind || 'runic_obelisk',
        map: opts.map || null,
        alphaTest: opts.alphaTest ?? ISOMETRIC_ART_DEFAULTS.alphaClip,
        boundsCenter: [0, (height * padScale) * 0.5, 0],
        artWorldSize: opts.artWorldSize || [width * 1.35, height * 1.12],
        artRightLocal: opts.artRightLocal || ISOMETRIC_ART_DEFAULTS.artRightLocal,
        artUpLocal: opts.artUpLocal || ISOMETRIC_ART_DEFAULTS.artUpLocal
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = opts.name || `iso_proxy_${opts.kind || 'prop'}`;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.userData.isIsometricProxy = true;
    mesh.userData.proxyShape = shape;
    mesh.userData.triangleCount = geo.index ? Math.round(geo.index.count / 3) : Math.round((geo.attributes.position?.count || 0) / 3);
    return mesh;
}

export const IsometricProxyVfx = {
    DEFAULTS: ISOMETRIC_ART_DEFAULTS,
    projectIsometricUV,
    createIllustratedProxyTexture,
    createIsometricProxyMaterial,
    createIsometricProxyProp
};

export default IsometricProxyVfx;
