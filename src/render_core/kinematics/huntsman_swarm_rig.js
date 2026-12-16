// ============================================================================
// Dark Forest Engine - Huntsman / Leafborn 17-Bone Swarm Rig
// Remeshed with Campfire GLSL Flames, Black Smoke Thermal Plumes,
// 7-Step Lightning Cards & Leafborn Morphs (Spin-Ball, Wraith, Flock Slam)
// File: src/render_core/kinematics/huntsman_swarm_rig.js
// ============================================================================

import { kClamp, kSmoothstep } from './solver.js';

export const HUNTSMAN_SWARM_CONSTANTS = Object.freeze({
    BODY_INSTANCES: 2400,
    WAKE_INSTANCES: 360,
    TRAIL_NODES: 36,
    SURFACE_MODES: ['smoke_fire', 'lightning', 'leaves'],
    PALETTES: {
        ember:  [0x0b0c10, 0x15171e, 0x1f212a, 0x111216, 0x2c140b, 0x451a08, 0x191a20],
        forest: [0x1b6e24, 0x248f2e, 0x2ea836, 0x43c442, 0x62db4b, 0x84e85a, 0x1e7d29],
        autumn: [0x9a2c12, 0xc2410c, 0xea580c, 0xf59e0b, 0xfacc15, 0xdc2626, 0xb45309],
        mystic: [0x2563eb, 0x6366f1, 0x9333ea, 0xc084fc, 0xec4899, 0x38bdf8, 0xf472b6],
        ice:    [0x0284c7, 0x38bdf8, 0x7dd3fc, 0xbae6fd, 0xc084fc, 0xe0f2fe, 0x0ea5e9]
    },
    LIGHTNING_PALETTES: {
        ember:  [0xffffff, 0xfef08a, 0xfb923c, 0xf97316, 0x7dd3fc, 0xd8b4fe, 0xffedd5],
        forest: [0xffffff, 0xe0f2fe, 0x7dd3fc, 0xbae6fd, 0xd8b4fe, 0xc084fc, 0x93c5fd],
        autumn: [0xffffff, 0xfef08a, 0xfdba74, 0xfb923c, 0xfde047, 0xfca5a5, 0xfffbeb],
        mystic: [0xffffff, 0xf5d0fe, 0xe879f9, 0xc084fc, 0x93c5fd, 0xf9a8d4, 0xddd6fe],
        ice:    [0xffffff, 0xe0f2fe, 0xbae6fd, 0x7dd3fc, 0x38bdf8, 0xd8b4fe, 0xf0f9ff]
    }
});

function safeCanvasTex(THREE, w, h, drawFn) {
    if (!THREE?.CanvasTexture || typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
    const c = document.createElement('canvas');
    if (!c) return null;
    c.width = w; c.height = h;
    const ctx = c.getContext?.('2d');
    if (ctx && typeof ctx.fillRect === 'function') drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

export function createBlackSmokeTexture(THREE) {
    return safeCanvasTex(THREE, 128, 128, (ctx, w, h) => {
        ctx.clearRect?.(0, 0, w, h);
        const puffs = [[64, 64, 54, 0.94], [46, 54, 34, 0.78], [82, 56, 32, 0.75], [56, 82, 34, 0.72], [74, 42, 30, 0.70]];
        if (typeof ctx.createRadialGradient === 'function') {
            for (const [px, py, rad, alpha] of puffs) {
                const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
                g.addColorStop(0.0, `rgba(220,224,235,${alpha})`);
                g.addColorStop(0.45, `rgba(170,175,190,${alpha * 0.78})`);
                g.addColorStop(0.78, `rgba(110,115,130,${alpha * 0.28})`);
                g.addColorStop(1.0, 'rgba(60,65,80,0.0)');
                ctx.fillStyle = g;
                ctx.beginPath?.(); ctx.arc?.(px, py, rad, 0, Math.PI * 2); ctx.fill?.();
            }
        } else {
            ctx.fillStyle = 'rgba(200,205,220,0.85)';
            ctx.fillRect(16, 16, w - 32, h - 32);
        }
    });
}

export function createSculpted3DLeafGeo(THREE) {
    const g = new THREE.BufferGeometry();
    const verts = new Float32Array([
        0.000, -0.095,  0.000, -0.052, -0.025, -0.012,  0.000, -0.020,  0.018,  0.052, -0.025, -0.012,
        -0.048,  0.048, -0.018,  0.000,  0.055,  0.014,  0.048,  0.048, -0.018,  0.000,  0.125, -0.024
    ]);
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 5, 4, 2, 3, 6, 2, 6, 5, 4, 5, 7, 5, 6, 7]);
    g.computeVertexNormals();
    return g;
}

export function createSmokeCardGeo(THREE) {
    const g = new THREE.PlaneGeometry(0.24, 0.24, 2, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        pos.setZ(i, 0.032 - (x * x + y * y) * 1.15);
    }
    g.computeVertexNormals();
    return g;
}

export function createBoltCardGeo(THREE) {
    const g = new THREE.PlaneGeometry(0.185, 0.25, 2, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        pos.setZ(i, (0.016 - Math.abs(x) * 0.24) - (y * y) * 0.65);
    }
    g.computeVertexNormals();
    return g;
}

export function createLightningBoltFrames(THREE) {
    const frames = [], seeds = [11.3, 27.9, 43.1, 61.7];
    const sRand = (seed, idx) => { const x = Math.sin(seed * 12.9898 + idx * 78.233) * 43758.5453; return x - Math.floor(x); };
    const drawShapedBolt = (ctx, pts, thinW, bendW, color, blur, alpha) => {
        if (typeof ctx.beginPath !== 'function') return;
        ctx.save?.(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = blur;
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[i], p1 = pts[i + 1], dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len, ny = dx / len, w0 = i === 0 ? thinW * 0.45 : bendW, w1 = i === pts.length - 2 ? thinW * 0.45 : bendW;
            const mx = (p0.x + p1.x) * 0.5, my = (p0.y + p1.y) * 0.5;
            ctx.beginPath();
            ctx.moveTo(p0.x + nx * w0, p0.y + ny * w0); ctx.lineTo(mx + nx * thinW, my + ny * thinW); ctx.lineTo(p1.x + nx * w1, p1.y + ny * w1);
            ctx.lineTo(p1.x - nx * w1, p1.y - ny * w1); ctx.lineTo(mx - nx * thinW, my - ny * thinW); ctx.lineTo(p0.x - nx * w0, p0.y - ny * w0);
            ctx.closePath(); ctx.fill();
        }
        ctx.restore?.();
    };
    for (let f = 0; f < seeds.length; f++) {
        frames.push(safeCanvasTex(THREE, 256, 256, (ctx) => {
            ctx.clearRect?.(0, 0, 256, 256);
            const seed = seeds[f], pts = [], segs = 6;
            for (let i = 0; i <= segs; i++) {
                const t = i / segs, y = 236 - t * 216;
                let x = 128;
                if (i > 0 && i < segs) x = 128 + (i % 2 === 0 ? 1 : -1) * (f % 2 === 0 ? 1 : -1) * (28 + sRand(seed, i * 3) * 44);
                else x = 128 + (sRand(seed, i * 7) - 0.5) * 18;
                pts.push({ x, y });
            }
            drawShapedBolt(ctx, pts, 14, 24, '#7c3aed', 34, 0.46);
            drawShapedBolt(ctx, pts, 11, 19, '#2563eb', 24, 0.52);
            drawShapedBolt(ctx, pts, 5.5, 11.5, '#38bdf8', 14, 0.85);
            drawShapedBolt(ctx, pts, 4.0, 8.5, '#c084fc', 8, 0.72);
            drawShapedBolt(ctx, pts, 1.6, 5.2, '#ffffff', 3, 1.0);
        }));
    }
    return frames;
}

function solve2BonePlanar(hipY, targetY, targetZ, L1, L2) {
    const dy = targetY - hipY, dz = targetZ;
    const d = kClamp(Math.hypot(dy, dz), Math.abs(L1 - L2) + 0.02, (L1 + L2) * 0.995);
    const base = Math.atan2(dz, -dy);
    const a1 = Math.acos(kClamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const a2 = Math.PI - Math.acos(kClamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    return { thighX: -(base + a1), shinX: a2 };
}
export function buildHuntsmanSwarmRig(THREE, opts = {}) {
    if (!THREE) return null;
    const scene = opts.scene || null;
    const BODY_LEAVES = HUNTSMAN_SWARM_CONSTANTS.BODY_INSTANCES;
    const WAKE_LEAVES = HUNTSMAN_SWARM_CONSTANTS.WAKE_INSTANCES;
    const TRAIL_NODES = HUNTSMAN_SWARM_CONSTANTS.TRAIL_NODES;
    const root = new THREE.Group();
    root.name = opts.name || 'huntsman_swarm_rig';

    const bones = {
        pelvis: new THREE.Group(), spine: new THREE.Group(), chest: new THREE.Group(), neck: new THREE.Group(), head: new THREE.Group(),
        lUpperArm: new THREE.Group(), lForearm: new THREE.Group(), lHand: new THREE.Group(),
        rUpperArm: new THREE.Group(), rForearm: new THREE.Group(), rHand: new THREE.Group(),
        lThigh: new THREE.Group(), lShin: new THREE.Group(), lFoot: new THREE.Group(),
        rThigh: new THREE.Group(), rShin: new THREE.Group(), rFoot: new THREE.Group()
    };
    root.add(bones.pelvis);
    bones.pelvis.position.set(0, 0.94, 0);
    bones.spine.position.set(0, 0.14, 0); bones.pelvis.add(bones.spine);
    bones.chest.position.set(0, 0.22, 0); bones.spine.add(bones.chest);
    bones.neck.position.set(0, 0.24, 0); bones.chest.add(bones.neck);
    bones.head.position.set(0, 0.12, 0); bones.neck.add(bones.head);
    bones.lUpperArm.position.set(0.24, 0.18, 0); bones.chest.add(bones.lUpperArm);
    bones.lForearm.position.set(0, -0.28, 0); bones.lUpperArm.add(bones.lForearm);
    bones.lHand.position.set(0, -0.26, 0); bones.lForearm.add(bones.lHand);
    bones.rUpperArm.position.set(-0.24, 0.18, 0); bones.chest.add(bones.rUpperArm);
    bones.rForearm.position.set(0, -0.28, 0); bones.rUpperArm.add(bones.rForearm);
    bones.rHand.position.set(0, -0.26, 0); bones.rForearm.add(bones.rHand);
    bones.lThigh.position.set(0.115, -0.04, 0); bones.pelvis.add(bones.lThigh);
    bones.lShin.position.set(0, -0.42, 0); bones.lThigh.add(bones.lShin);
    bones.lFoot.position.set(0, -0.42, 0); bones.lShin.add(bones.lFoot);
    bones.rThigh.position.set(-0.115, -0.04, 0); bones.pelvis.add(bones.rThigh);
    bones.rShin.position.set(0, -0.42, 0); bones.rThigh.add(bones.rShin);
    bones.rFoot.position.set(0, -0.42, 0); bones.rShin.add(bones.rFoot);

    const coreMat = new THREE.MeshStandardMaterial({ color: 0x1c1410, emissive: 0x7c2d12, emissiveIntensity: 0.45, roughness: 0.85 });
    const boneSpec = [
        { b: bones.pelvis, r: [0.16, 0.13, 0.14], off: [0, 0.02, 0], w: 190 }, { b: bones.spine, r: [0.16, 0.15, 0.14], off: [0, 0.09, 0], w: 190 },
        { b: bones.chest, r: [0.22, 0.17, 0.16], off: [0, 0.10, 0.01], w: 270 }, { b: bones.neck, r: [0.08, 0.08, 0.08], off: [0, 0.05, 0], w: 60 },
        { b: bones.head, r: [0.145, 0.16, 0.15], off: [0, 0.11, 0.01], w: 230 }, { b: bones.lUpperArm, r: [0.085, 0.15, 0.085], off: [0, -0.14, 0], w: 130 },
        { b: bones.lForearm, r: [0.072, 0.14, 0.072], off: [0, -0.13, 0], w: 115 }, { b: bones.lHand, r: [0.06, 0.07, 0.06], off: [0, -0.04, 0], w: 55 },
        { b: bones.rUpperArm, r: [0.085, 0.15, 0.085], off: [0, -0.14, 0], w: 130 }, { b: bones.rForearm, r: [0.072, 0.14, 0.072], off: [0, -0.13, 0], w: 115 },
        { b: bones.rHand, r: [0.06, 0.07, 0.06], off: [0, -0.04, 0], w: 55 }, { b: bones.lThigh, r: [0.115, 0.21, 0.115], off: [0, -0.21, 0], w: 195 },
        { b: bones.lShin, r: [0.09, 0.20, 0.09], off: [0, -0.21, 0], w: 165 }, { b: bones.lFoot, r: [0.08, 0.06, 0.13], off: [0, -0.04, 0.04], w: 70 },
        { b: bones.rThigh, r: [0.115, 0.21, 0.115], off: [0, -0.21, 0], w: 195 }, { b: bones.rShin, r: [0.09, 0.20, 0.09], off: [0, -0.21, 0], w: 165 },
        { b: bones.rFoot, r: [0.08, 0.06, 0.13], off: [0, -0.04, 0.04], w: 70 }
    ];
    const coreMeshes = boneSpec.map((sp) => {
        const cm = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), coreMat);
        cm.position.set(sp.off[0], sp.off[1], sp.off[2]);
        cm.scale.set(sp.r[0] * 0.72, sp.r[1] * 0.78, sp.r[2] * 0.72);
        cm.visible = false; sp.b.add(cm); return cm;
    });

    const flameUniforms = { uTime: { value: 0 }, uIntensity: { value: 1.0 } };
    const flameMat = THREE.ShaderMaterial
        ? new THREE.ShaderMaterial({
            uniforms: flameUniforms,
            vertexShader: `uniform float uTime; uniform float uIntensity; varying vec2 vUv; varying float vHeight; void main(){ vUv=uv; vHeight=uv.y; vec3 p=position; p.x+=sin(uTime*6.5+p.y*3.8+p.x*2.5)*0.12*vHeight+cos(uTime*9.2+p.y*5.2+p.z*3.0)*0.08*vHeight*vHeight; p.z+=cos(uTime*5.8+p.y*4.0)*0.09*vHeight; float tp=mix(1.0,0.18,pow(vHeight,1.35)); p.x*=tp; p.z*=tp; p.y*=(0.92+0.14*sin(uTime*8.0+p.x*4.0))*uIntensity; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
            fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vHeight; void main(){ float cd=abs(vUv.x-0.5)*2.0; float n=sin(vHeight*10.0-uTime*11.0+vUv.x*8.0)*0.5+0.5; float n2=cos(vHeight*16.0-uTime*15.0-vUv.x*12.0)*0.5+0.5; float sh=1.0-smoothstep(0.05,0.95-vHeight*0.55,cd+(n*0.22-0.11)); float tf=1.0-smoothstep(0.55,1.0,vHeight+n2*0.18); float bf=smoothstep(0.0,0.15,vHeight); float a=sh*tf*bf; if(a<0.04) discard; float cf=(1.0-cd)*(1.0-vHeight*0.72); vec3 col=mix(vec3(0.95,0.22,0.02),vec3(1.0,0.62,0.08),smoothstep(0.1,0.55,cf)); col=mix(col,vec3(1.0,0.98,0.88),smoothstep(0.55,0.88,cf)); gl_FragColor=vec4(col,a*0.88); }`,
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
        })
        : new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, opacity: 0.8 });

    const flameCoreGroup = new THREE.Group();
    const fpGeo = new THREE.PlaneGeometry(0.42, 0.72, 6, 10); fpGeo.translate(0, 0.16, 0);
    for (let i = 0; i < 4; i++) { const fm = new THREE.Mesh(fpGeo, flameMat); fm.rotation.y = (i / 4) * Math.PI; flameCoreGroup.add(fm); }
    const skullFlameGroup = new THREE.Group();
    for (let i = 0; i < 3; i++) { const fm = new THREE.Mesh(fpGeo, flameMat); fm.rotation.y = (i / 3) * Math.PI; fm.scale.set(0.48, 0.45, 0.48); skullFlameGroup.add(fm); }
    skullFlameGroup.position.set(0, 0.08, 0);
    bones.chest.add(flameCoreGroup); bones.head.add(skullFlameGroup);
    const emberCoreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: 0xff6b00 }));
    emberCoreMesh.position.set(0, 0.12, 0.02); bones.chest.add(emberCoreMesh);
    const fireLight = (opts.withLight && THREE.PointLight) ? new THREE.PointLight(0xff7b1a, 2.2, 12, 1.5) : null;
    if (fireLight) { fireLight.position.set(0, 0.18, 0.15); bones.chest.add(fireLight); }

    const leafGeo = createSculpted3DLeafGeo(THREE), smokeGeo = createSmokeCardGeo(THREE), boltGeo = createBoltCardGeo(THREE);
    const smokeTex = createBlackSmokeTexture(THREE), lightningFrames = createLightningBoltFrames(THREE);
    const smokeMat = new THREE.MeshBasicMaterial({ map: smokeTex || null, color: 0xffffff, transparent: true, alphaTest: 0.04, opacity: 0.92, depthWrite: true, side: THREE.DoubleSide });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.02, side: THREE.DoubleSide });
    const lightningMat = new THREE.MeshBasicMaterial({ map: lightningFrames[0] || null, color: 0xffffff, transparent: true, alphaTest: 0.06, side: THREE.DoubleSide });

    const bodyMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, BODY_LEAVES);
    bodyMesh.castShadow = true; bodyMesh.receiveShadow = true; bodyMesh.frustumCulled = false;
    const wakeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, WAKE_LEAVES);
    wakeMesh.castShadow = false; wakeMesh.frustumCulled = false;

    const shockMat = new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, opacity: 0, side: THREE.DoubleSide });
    const shockRing1 = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 32), shockMat); shockRing1.rotation.x = -Math.PI / 2; shockRing1.visible = false;
    const shockRing2 = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.42, 32), shockMat); shockRing2.rotation.x = -Math.PI / 2; shockRing2.visible = false;
    if (scene) scene.add(root, bodyMesh, wakeMesh, shockRing1, shockRing2);

    return {
        root, bones, coreMeshes, flameCoreGroup, skullFlameGroup, emberCoreMesh, fireLight,
        flameUniforms, leafGeo, smokeGeo, boltGeo, smokeMat, leafMat, lightningMat, lightningFrames,
        bodyMesh, wakeMesh, shockRing1, shockRing2, shockMat, boneSpec, BODY_LEAVES, WAKE_LEAVES, TRAIL_NODES
    };
}

export function createHuntsmanSwarmController(THREE, opts = {}) {
    if (!THREE) return null;
    const rig = opts.rig || buildHuntsmanSwarmRig(THREE, opts);
    const { BODY_LEAVES, WAKE_LEAVES, TRAIL_NODES, boneSpec, bones } = rig;

    const bBoneIdx = new Uint8Array(BODY_LEAVES), bFlockStream = new Uint8Array(BODY_LEAVES);
    const bLocalX = new Float32Array(BODY_LEAVES), bLocalY = new Float32Array(BODY_LEAVES), bLocalZ = new Float32Array(BODY_LEAVES);
    const bRotX = new Float32Array(BODY_LEAVES), bRotY = new Float32Array(BODY_LEAVES), bRotZ = new Float32Array(BODY_LEAVES);
    const bScale = new Float32Array(BODY_LEAVES), bPhase = new Float32Array(BODY_LEAVES);
    const bBallX = new Float32Array(BODY_LEAVES), bBallY = new Float32Array(BODY_LEAVES), bBallZ = new Float32Array(BODY_LEAVES);
    const bWraithU = new Float32Array(BODY_LEAVES), bWraithAng = new Float32Array(BODY_LEAVES);

    let totalW = 0;
    for (let i = 0; i < boneSpec.length; i++) totalW += boneSpec[i].w;
    const golden = Math.PI * (3 - Math.sqrt(5));
    let idx = 0;
    for (let bi = 0; bi < boneSpec.length; bi++) {
        const sp = boneSpec[bi];
        const cnt = bi === boneSpec.length - 1 ? (BODY_LEAVES - idx) : Math.round((sp.w / totalW) * BODY_LEAVES);
        for (let j = 0; j < cnt && idx < BODY_LEAVES; j++, idx++) {
            bBoneIdx[idx] = bi;
            const t = (j + 0.5) / Math.max(1, cnt), yUnit = 1 - 2 * t, rad = Math.sqrt(Math.max(0, 1 - yUnit * yUnit)), ang = golden * j + bi * 1.7;
            const shell = 0.72 + (((idx * 37) % 100) / 100) * 0.42;
            const lx = Math.cos(ang) * rad * sp.r[0] * shell + sp.off[0], ly = yUnit * sp.r[1] * shell + sp.off[1], lz = Math.sin(ang) * rad * sp.r[2] * shell + sp.off[2];
            bLocalX[idx] = lx; bLocalY[idx] = ly; bLocalZ[idx] = lz;
            bRotX[idx] = (((idx * 17) % 100) / 100) * Math.PI * 2;
            bRotY[idx] = Math.atan2(lx, lz) + ((((idx * 23) % 100) / 100) - 0.5) * 1.1;
            bRotZ[idx] = ((((idx * 29) % 100) / 100) - 0.5) * 1.4;
            bScale[idx] = 0.78 + (((idx * 13) % 100) / 100) * 0.62;
            bPhase[idx] = (((idx * 41) % 100) / 100) * Math.PI * 2;
            const bt = (idx + 0.5) / BODY_LEAVES, by = 1 - 2 * bt, br = Math.sqrt(Math.max(0, 1 - by * by)), bang = golden * idx, bRad = 0.36 + (((idx * 19) % 100) / 100) * 0.14;
            bBallX[idx] = Math.cos(bang) * br * bRad; bBallY[idx] = by * bRad; bBallZ[idx] = Math.sin(bang) * br * bRad;
            bFlockStream[idx] = idx % 7; bWraithU[idx] = Math.pow(bt, 0.85); bWraithAng[idx] = bang;
        }
    }

    const wPosX = new Float32Array(WAKE_LEAVES), wPosY = new Float32Array(WAKE_LEAVES), wPosZ = new Float32Array(WAKE_LEAVES);
    const wVelX = new Float32Array(WAKE_LEAVES), wVelY = new Float32Array(WAKE_LEAVES), wVelZ = new Float32Array(WAKE_LEAVES);
    const wLife = new Float32Array(WAKE_LEAVES), wMaxLife = new Float32Array(WAKE_LEAVES), wSpin = new Float32Array(WAKE_LEAVES);
    for (let i = 0; i < WAKE_LEAVES; i++) { wLife[i] = Math.random(); wMaxLife[i] = 0.85 + Math.random() * 0.9; wSpin[i] = Math.random() * Math.PI * 2; }
    const trailX = new Float32Array(TRAIL_NODES), trailY = new Float32Array(TRAIL_NODES), trailZ = new Float32Array(TRAIL_NODES);
    for (let i = 0; i < TRAIL_NODES; i++) { trailY[i] = 0.95; trailZ[i] = -i * 0.08; }

    const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
    const _vPos = new THREE.Vector3(), _vSc = new THREE.Vector3(), _c = new THREE.Color();
    const _boneWorlds = Array.from({ length: 17 }, () => new THREE.Matrix4());
    const hState = {
        surfaceMode: opts.surfaceMode || 'smoke_fire', palette: opts.palette || 'ember',
        wraithMorph: 0, spinBallFactor: 0, wraithFactor: 0, spinAngle: 0,
        testJumpTimer: 0, testWraithTimer: 0, slamTimer: 0, time: 0, phase: 0,
        showCoreSkel: Boolean(opts.showCoreSkel), visible: opts.visible !== false
    };

    const applyPalette = (pal = hState.palette) => {
        hState.palette = pal;
        const mode = hState.surfaceMode;
        const hexes = mode === 'lightning'
            ? (HUNTSMAN_SWARM_CONSTANTS.LIGHTNING_PALETTES[pal] || HUNTSMAN_SWARM_CONSTANTS.LIGHTNING_PALETTES.ember)
            : (HUNTSMAN_SWARM_CONSTANTS.PALETTES[pal] || HUNTSMAN_SWARM_CONSTANTS.PALETTES.ember);
        rig.shockMat.color.setHex(mode === 'lightning' ? 0x7dd3fc : (mode === 'smoke_fire' ? 0xff6b00 : hexes[4]));
        for (let i = 0; i < BODY_LEAVES; i++) {
            const isChestEmber = mode === 'smoke_fire' && (bBoneIdx[i] <= 2) && (i % 9 === 0);
            _c.setHex(isChestEmber ? 0x9a3412 : hexes[(i * 7 + (i % 5)) % hexes.length]);
            if (mode === 'leaves') _c.offsetHSL(0, 0, ((i % 11) - 5) * 0.012);
            rig.bodyMesh.setColorAt(i, _c);
        }
        for (let i = 0; i < WAKE_LEAVES; i++) {
            const isEmber = mode === 'smoke_fire' && (i % 3 === 0);
            _c.setHex(isEmber ? (i % 6 === 0 ? 0xffd166 : 0xff6b00) : hexes[(i * 5 + 2) % hexes.length]);
            rig.wakeMesh.setColorAt(i, _c);
        }
        if (rig.bodyMesh.instanceColor) rig.bodyMesh.instanceColor.needsUpdate = true;
        if (rig.wakeMesh.instanceColor) rig.wakeMesh.instanceColor.needsUpdate = true;
    };

    const setSurfaceMode = (mode = 'smoke_fire') => {
        hState.surfaceMode = HUNTSMAN_SWARM_CONSTANTS.SURFACE_MODES.includes(mode) ? mode : 'smoke_fire';
        const isBolt = hState.surfaceMode === 'lightning', isSmoke = hState.surfaceMode === 'smoke_fire';
        rig.bodyMesh.geometry = isBolt ? rig.boltGeo : (isSmoke ? rig.smokeGeo : rig.leafGeo);
        rig.bodyMesh.material = isBolt ? rig.lightningMat : (isSmoke ? rig.smokeMat : rig.leafMat);
        rig.bodyMesh.castShadow = !isBolt;
        rig.wakeMesh.geometry = rig.bodyMesh.geometry;
        rig.wakeMesh.material = rig.bodyMesh.material;
        rig.flameCoreGroup.visible = hState.visible && isSmoke;
        rig.skullFlameGroup.visible = hState.visible && isSmoke;
        rig.emberCoreMesh.visible = hState.visible && isSmoke;
        if (rig.fireLight) rig.fireLight.visible = hState.visible && isSmoke;
        if (isSmoke && hState.palette === 'forest') hState.palette = 'ember';
        if (!isSmoke && hState.palette === 'ember') hState.palette = 'forest';
        applyPalette(hState.palette);
        return hState.surfaceMode;
    };

    const setVisible = (v) => {
        hState.visible = Boolean(v);
        rig.root.visible = hState.visible;
        rig.bodyMesh.visible = hState.visible;
        rig.wakeMesh.visible = hState.visible;
        const showFire = hState.visible && hState.surfaceMode === 'smoke_fire';
        rig.flameCoreGroup.visible = showFire;
        rig.skullFlameGroup.visible = showFire;
        rig.emberCoreMesh.visible = showFire;
        if (rig.fireLight) rig.fireLight.visible = showFire;
        if (!hState.visible) { rig.shockRing1.visible = false; rig.shockRing2.visible = false; }
    };

    const setCoreSkeletonVisible = (v) => {
        hState.showCoreSkel = Boolean(v);
        rig.coreMeshes.forEach((m) => { m.visible = hState.showCoreSkel; });
    };

    const update = (dt = 0.016, kState = {}) => {
        if (!hState.visible) return;
        const clampedDt = kClamp(dt, 0.0005, 0.06);
        hState.time += clampedDt;
        const tNow = hState.time;
        const cx = Number(kState.x ?? kState.pos?.x ?? 0);
        const cz = Number(kState.z ?? kState.pos?.z ?? 0);
        const gy = Number(kState.groundY ?? 0);
        const yaw = Number(kState.yaw ?? 0);
        const speed = Number(kState.speed ?? 0);
        const moveRatio = kClamp(speed / 2.2, 0.08, 1.0);
        const strideScale = kState.strideScale ?? 1.0;
        const bounceScale = kState.bounceScale ?? 1.0;
        const swingScale = kState.swingScale ?? 1.0;
        const curveMode = kState.curveMode || 'spline';

        if (hState.surfaceMode === 'lightning' && rig.lightningFrames.length) {
            const lIdx = Math.floor(tNow * 14) % rig.lightningFrames.length;
            if (rig.lightningFrames[lIdx] && rig.lightningMat.map !== rig.lightningFrames[lIdx]) {
                rig.lightningMat.map = rig.lightningFrames[lIdx];
                rig.lightningMat.needsUpdate = true;
            }
        }
        if (hState.surfaceMode === 'smoke_fire') {
            const firePow = 1.0 + moveRatio * 0.45 + (hState.slamTimer > 0 ? 0.85 : 0);
            rig.flameUniforms.uTime.value = tNow;
            rig.flameUniforms.uIntensity.value = firePow;
            if (rig.fireLight) rig.fireLight.intensity = 2.0 * firePow + Math.sin(tNow * 17) * 0.45;
        }

        if (hState.testWraithTimer > 0 && hState.surfaceMode !== 'smoke_fire') {
            setSurfaceMode('smoke_fire');
        }
        const wantSpin = Boolean(kState.spinJump || kState.isJump || hState.testJumpTimer > 0);
        const wantWraith = Boolean(kState.isRunning || hState.testWraithTimer > 0);
        if (hState.testJumpTimer > 0) hState.testJumpTimer = Math.max(0, hState.testJumpTimer - clampedDt);
        if (hState.testWraithTimer > 0) hState.testWraithTimer = Math.max(0, hState.testWraithTimer - clampedDt);
        let slamProgress = 0;
        if (hState.slamTimer > 0) {
            hState.slamTimer = Math.max(0, hState.slamTimer - clampedDt);
            slamProgress = 1 - hState.slamTimer / 2.05;
        }
        hState.spinBallFactor += ((wantSpin ? 1 : 0) - hState.spinBallFactor) * Math.min(1, clampedDt * 11);
        hState.wraithFactor += ((Math.max(hState.wraithMorph, wantWraith ? 1 : 0)) - hState.wraithFactor) * Math.min(1, clampedDt * 9);
        hState.spinAngle += clampedDt * (20 * hState.spinBallFactor + 2.5);

        // Upgraded KinematicsBridge Locomotion (On-2s Quantization + Figure-8 Sway + Heel-to-Toe Roll)
        hState.phase = (hState.phase + clampedDt * (0.45 + speed * 0.48)) % 1;
        const uRaw = typeof kState.phaseNorm === 'number' ? kState.phaseNorm : hState.phase;
        const u = curveMode === 'stepped' ? Math.floor(uRaw * 8) / 8 : uRaw;
        const theta = u * Math.PI * 2;
        const curveWave = (r) => (curveMode === 'linear' ? (2 / Math.PI) * Math.asin(Math.sin(r)) : Math.sin(r));
        const extraY = hState.testJumpTimer > 0 ? Math.abs(Math.sin(tNow * 3.2)) * 1.15 : 0;

        rig.root.position.set(cx, gy + extraY, cz);
        rig.root.rotation.set(0, yaw, 0);

        const amp = speed > 0.12 ? moveRatio : 0.08;
        const stride = 0.64 * strideScale * amp;
        const bounce = 0.085 * bounceScale * amp;
        const pelvY = 0.92 + Math.abs(curveWave(theta)) * bounce;
        const fig8Lat = curveWave(theta) * 0.042 * swingScale * amp;
        const fig8Roll = curveWave(theta) * 0.068 * swingScale * amp;

        bones.pelvis.position.set(fig8Lat, pelvY, 0);
        bones.pelvis.rotation.set(0.14 * amp, curveWave(theta) * 0.18 * swingScale * amp, fig8Roll);
        bones.spine.rotation.set(0.08 * amp, -curveWave(theta) * 0.14 * swingScale * amp, -fig8Roll * 0.45);
        bones.chest.rotation.set(0.06 * amp, -curveWave(theta) * 0.22 * swingScale * amp, -fig8Roll * 0.55);
        bones.neck.rotation.set(-0.08 * amp, curveWave(theta) * 0.10 * amp, 0);
        bones.head.rotation.set(-0.06 * amp + Math.sin(theta * 2) * 0.04, 0, -fig8Roll * 0.25);

        const armA = curveWave(theta) * 0.85 * swingScale * amp;
        bones.lUpperArm.rotation.set(armA, 0, 0.18);
        bones.lForearm.rotation.set(-0.85 - Math.max(0, -armA) * 0.45, 0, 0);
        bones.lHand.rotation.set(0.15 * armA, 0, 0);
        bones.rUpperArm.rotation.set(-armA, 0, -0.18);
        bones.rForearm.rotation.set(-0.85 - Math.max(0, armA) * 0.45, 0, 0);
        bones.rHand.rotation.set(-0.15 * armA, 0, 0);

        const setLeg = (thigh, shin, foot, off) => {
            const ul = (u + off) % 1;
            let fz, fy, footPitch = 0;
            if (ul < 0.5) {
                const st = ul / 0.5;
                fz = stride * 0.5 - st * stride; fy = 0.08;
                footPitch = st < 0.25 ? 0.18 * (1 - st / 0.25) : (st > 0.72 ? -kSmoothstep(0.72, 1.0, st) * 0.22 : 0);
            } else {
                const sw = (ul - 0.5) / 0.5;
                fz = -stride * 0.5 + (0.5 - 0.5 * Math.cos(sw * Math.PI)) * stride;
                fy = 0.08 + Math.sin(sw * Math.PI) * 0.24 * amp;
                footPitch = sw < 0.34 ? Math.sin((sw / 0.34) * Math.PI) * 0.42 : (sw > 0.62 ? -kSmoothstep(0.62, 1.0, sw) * 0.28 : 0);
            }
            const ik = solve2BonePlanar(pelvY - 0.04, fy, fz, 0.42, 0.42);
            thigh.rotation.set(ik.thighX, 0, 0);
            shin.rotation.set(ik.shinX, 0, 0);
            foot.rotation.set(-(ik.thighX + ik.shinX) + footPitch, 0, 0);
        };
        setLeg(bones.lThigh, bones.lShin, bones.lFoot, 0.0);
        setLeg(bones.rThigh, bones.rShin, bones.rFoot, 0.5);

        rig.root.updateMatrixWorld(true);
        for (let i = 0; i < boneSpec.length; i++) _boneWorlds[i].copy(boneSpec[i].b.matrixWorld);

        const centerY = gy + extraY + 0.96, fwdX = Math.sin(yaw), fwdZ = Math.cos(yaw), rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
        for (let i = TRAIL_NODES - 1; i > 0; i--) {
            trailX[i] = trailX[i - 1] - (speed < 0.15 ? fwdX * 0.095 : 0);
            trailY[i] = trailY[i - 1];
            trailZ[i] = trailZ[i - 1] - (speed < 0.15 ? fwdZ * 0.095 : 0);
        }
        trailX[0] = cx; trailY[0] = centerY; trailZ[0] = cz;

        if (slamProgress > 0.22 && slamProgress < 0.85) {
            const p = (slamProgress - 0.22) / 0.63;
            rig.shockRing1.visible = true; rig.shockRing2.visible = true;
            rig.shockRing1.position.set(cx, gy + 0.04, cz); rig.shockRing2.position.set(cx, gy + 0.06, cz);
            rig.shockRing1.scale.setScalar(1 + p * 6.5); rig.shockRing2.scale.setScalar(1 + p * 4.2);
            rig.shockMat.opacity = (1 - p) * 0.82;
        } else { rig.shockRing1.visible = false; rig.shockRing2.visible = false; }

        const spinF = hState.spinBallFactor, wraithF = hState.wraithFactor, isSmoke = hState.surfaceMode === 'smoke_fire';
        for (let i = 0; i < BODY_LEAVES; i++) {
            const bi = bBoneIdx[i], m = _boneWorlds[bi].elements, lx = bLocalX[i], ly = bLocalY[i], lz = bLocalZ[i];
            const thermalRise = isSmoke ? ((Math.sin(tNow * 4.2 + bPhase[i]) * 0.5 + 0.5) * 0.075) : 0;
            const drift = isSmoke ? Math.sin(tNow * 3.8 + bPhase[i]) * 0.032 : Math.sin(tNow * 6.5 + bPhase[i]) * 0.018;
            let wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12] + drift;
            let wy = m[1] * lx + m[5] * ly + m[9] * lz + m[13] + thermalRise;
            let wz = m[2] * lx + m[6] * ly + m[10] * lz + m[14] + drift;
            let rx = isSmoke ? Math.sin(tNow * 2.2 + bPhase[i]) * 0.25 : (bRotX[i] + Math.sin(tNow * 5 + bPhase[i]) * 0.25);
            let ry = isSmoke ? (yaw + Math.sin(tNow * 1.6 + bPhase[i]) * 0.45) : (bRotY[i] + yaw);
            let rz = isSmoke ? Math.cos(tNow * 2.5 + bPhase[i]) * 0.25 : bRotZ[i];
            let sc = bScale[i] * (isSmoke ? (1.05 + Math.sin(tNow * 4.5 + bPhase[i]) * 0.16) : 1.0);

            if (wraithF > 0.01) {
                const wu = bWraithU[i], ang = bWraithAng[i], distBack = wu * 2.35;
                const rDrop = wu < 0.22 ? Math.sin((wu / 0.22) * Math.PI * 0.5) * 0.34 : 0.34 * Math.pow(1 - (wu - 0.22) / 0.78, 1.45);
                const slither = Math.sin(tNow * 8.5 - wu * 6.2) * 0.26 * wu, waveY = Math.cos(tNow * 6.2 - wu * 5.0) * 0.14 * wu;
                const tx = cx - fwdX * (distBack - 0.42) + rightX * (Math.cos(ang) * rDrop + slither);
                const ty = centerY + 0.08 + Math.sin(ang) * rDrop + waveY;
                const tz = cz - fwdZ * (distBack - 0.42) + rightZ * (Math.cos(ang) * rDrop + slither);
                wx += (tx - wx) * wraithF; wy += (ty - wy) * wraithF; wz += (tz - wz) * wraithF;
                sc *= (1 - wraithF * wu * 0.55);
            }
            if (spinF > 0.01) {
                const sa = hState.spinAngle, ca = Math.cos(sa), ssa = Math.sin(sa);
                const bx = bBallX[i], by = bBallY[i] * ca - bBallZ[i] * ssa, bz = bBallY[i] * ssa + bBallZ[i] * ca;
                wx += (cx + rightX * bx + fwdX * bz - wx) * spinF;
                wy += (centerY + by - wy) * spinF;
                wz += (cz + rightZ * bx + fwdZ * bz - wz) * spinF;
                rx += sa * spinF;
            }
            if (slamProgress > 0) {
                const sIdx = bFlockStream[i], baseAng = (sIdx / 7) * Math.PI * 2 + bPhase[i] * 0.12;
                let fx = wx, fy = wy, fz = wz;
                if (slamProgress < 0.22) {
                    const p = slamProgress / 0.22, lift = Math.sin(p * Math.PI) * 1.35;
                    fx = wx + (cx + bBallX[i] * 0.85 - wx) * p;
                    fy = wy + (gy + 0.55 + lift + bBallY[i] * 0.85 - wy) * p;
                    fz = wz + (cz + bBallZ[i] * 0.85 - wz) * p;
                } else if (slamProgress < 0.72) {
                    const p = (slamProgress - 0.22) / 0.50, swirl = baseAng + p * 3.6, rad = 0.4 + Math.sin(p * Math.PI * 0.85) * 3.2 + (i % 13) * 0.06;
                    fx = cx + Math.cos(swirl) * rad;
                    fy = gy + 0.25 + Math.pow(p, 0.75) * 2.8 + Math.sin(swirl * 2 + bPhase[i]) * 0.45;
                    fz = cz + Math.sin(swirl) * rad;
                    rx += p * 9; ry = swirl;
                } else {
                    const p = (slamProgress - 0.72) / 0.28, ease = p * p * (3 - 2 * p), swirl = baseAng + 3.6 + p * 1.4, rad = (1 - ease) * 3.1;
                    fx = (cx + Math.cos(swirl) * rad) + (wx - (cx + Math.cos(swirl) * rad)) * ease;
                    fy = (gy + 2.9) + (wy - (gy + 2.9)) * ease;
                    fz = (cz + Math.sin(swirl) * rad) + (wz - (cz + Math.sin(swirl) * rad)) * ease;
                }
                wx = fx; wy = fy; wz = fz;
            }
            _vPos.set(wx, wy, wz); _e.set(rx, ry, rz); _q.setFromEuler(_e); _vSc.setScalar(sc);
            _m4.compose(_vPos, _q, _vSc);
            rig.bodyMesh.setMatrixAt(i, _m4);
        }
        rig.bodyMesh.instanceMatrix.needsUpdate = true;

        const tailMode = Math.max(spinF, wraithF);
        for (let i = 0; i < WAKE_LEAVES; i++) {
            if (tailMode > 0.15) {
                const tu = i / (WAKE_LEAVES - 1), fIdx = tu * (TRAIL_NODES - 1), i0 = Math.floor(fIdx), i1 = Math.min(TRAIL_NODES - 1, i0 + 1), frac = fIdx - i0;
                const px = trailX[i0] + (trailX[i1] - trailX[i0]) * frac;
                const py = trailY[i0] + (trailY[i1] - trailY[i0]) * frac;
                const pz = trailZ[i0] + (trailZ[i1] - trailZ[i0]) * frac;
                const coneR = 0.40 * Math.pow(1 - tu, 1.85), swirlAng = tu * 16.0 - tNow * 14.0 + i * 2.399;
                const ox = Math.cos(swirlAng) * coneR, oy = Math.sin(swirlAng) * coneR;
                const sc = 1.05 + (0.14 - 1.05) * Math.pow(tu, 1.15);
                _vPos.set(px + rightX * ox, py + oy, pz + rightZ * ox);
                _e.set(tNow * 6 + i, yaw + swirlAng, i * 0.7);
                _q.setFromEuler(_e); _vSc.setScalar(sc); _m4.compose(_vPos, _q, _vSc);
                rig.wakeMesh.setMatrixAt(i, _m4);
            } else {
                wLife[i] += clampedDt / wMaxLife[i];
                if (wLife[i] >= 1) {
                    wLife[i] = 0;
                    const src = (i * 19) % boneSpec.length, bm = _boneWorlds[src].elements;
                    wPosX[i] = bm[12] + (Math.random() - 0.5) * 0.35;
                    wPosY[i] = Math.max(gy + 0.12, bm[13] + (Math.random() - 0.5) * 0.35);
                    wPosZ[i] = bm[14] + (Math.random() - 0.5) * 0.35;
                    wVelX[i] = -fwdX * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.8;
                    wVelY[i] = (isSmoke ? 1.45 : 0.35) + Math.random() * (isSmoke ? 1.55 : 0.9);
                    wVelZ[i] = -fwdZ * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.8;
                } else {
                    if (isSmoke) {
                        // Campfire ember & smoke buoyant thermal rise + sinusoidal swirl
                        wVelY[i] += 0.65 * clampedDt;
                        wPosX[i] += wVelX[i] * clampedDt + Math.sin(tNow * 4.5 + wSpin[i]) * clampedDt * 0.45;
                        wPosY[i] += wVelY[i] * clampedDt;
                        wPosZ[i] += wVelZ[i] * clampedDt + Math.cos(tNow * 3.8 + wSpin[i]) * clampedDt * 0.35;
                    } else {
                        wVelY[i] -= 1.65 * clampedDt;
                        wPosX[i] += wVelX[i] * clampedDt;
                        wPosY[i] = Math.max(gy + 0.04, wPosY[i] + wVelY[i] * clampedDt);
                        wPosZ[i] += wVelZ[i] * clampedDt;
                    }
                }
                const sc = Math.sin(wLife[i] * Math.PI) * (isSmoke ? 1.15 : 0.92);
                _vPos.set(wPosX[i], wPosY[i], wPosZ[i]);
                _e.set(wSpin[i] + tNow * 4.5, wSpin[i] * 1.7 + tNow * 3.1, tNow * 2.2);
                _q.setFromEuler(_e); _vSc.setScalar(Math.max(0.01, sc)); _m4.compose(_vPos, _q, _vSc);
                rig.wakeMesh.setMatrixAt(i, _m4);
            }
        }
        rig.wakeMesh.instanceMatrix.needsUpdate = true;
    };

    setSurfaceMode(hState.surfaceMode);
    setVisible(hState.visible);

    return {
        rig, state: hState,
        setVisible, setSurfaceMode, applyPalette, setCoreSkeletonVisible,
        setWraithMorph(val) { hState.wraithMorph = kClamp(Number(val) || 0, 0, 1); return hState.wraithMorph; },
        triggerSpinJump(dur = 1.75) { hState.testJumpTimer = dur; return true; },
        triggerWraithSprint(dur = 2.2) {
            hState.testWraithTimer = dur;
            if (hState.surfaceMode !== 'smoke_fire') setSurfaceMode('smoke_fire');
            return true;
        },
        triggerSlam(dur = 2.05) { hState.slamTimer = dur; return true; },
        update
    };
}


