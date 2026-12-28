// ============================================================================
// Dark Forest Engine - Maple / Autumn Elemental Leafborn VFX & Shader System
// Derived from: Meshy_AI_Maple Autumn Elemental VFX Technical.png
// 5 Spell Mechanics: Maple Beam, Autumn Tempest, Autumn Cleaver, Maple Aegis, Maple Thornfall
// File: src/render_core/maple_autumn_vfx.js
// ============================================================================

export const MAPLE_AUTUMN_PALETTE = Object.freeze({
    whiteHot: 0xfffbeb,
    gold:     0xfacc15,
    amber:    0xf97316,
    crimson:  0xb91c1c,
    rimSmoke: 0x1c1410
});

export const MAPLE_ABILITY_CATALOG = Object.freeze({
    maple_beam: {
        id: 'maple_beam',
        label: 'Maple Beam (S-Wave)',
        duration: 2.85,
        sheetDuration: 5.250,
        waveFreq: 10.0,
        waveSpeed: 15.0,
        waveAmp: 0.14,
        damage: 78
    },
    autumn_tempest: {
        id: 'autumn_tempest',
        label: 'Autumn Tempest (3-Beat Vortex)',
        duration: 3.20,
        sheetDuration: 5.584,
        beatInterval: 0.0833,
        emberCount: 30,
        damage: 86
    },
    autumn_cleaver: {
        id: 'autumn_cleaver',
        label: 'Autumn Cleaver (2-Piece Breakup)',
        duration: 1.85,
        sheetDuration: 3.250,
        revealTime: 0.16,
        tileK: 2.6,
        damage: 72
    },
    maple_aegis: {
        id: 'maple_aegis',
        label: 'Maple Aegis (Starburst + Ringlet)',
        duration: 3.00,
        sheetDuration: 5.500,
        ringletDelay: 0.0833,
        damage: 54
    },
    maple_thornfall: {
        id: 'maple_thornfall',
        label: 'Maple Thornfall (7 Linear Spires)',
        duration: 2.80,
        sheetDuration: 5.083,
        spireCount: 7,
        spireStagger: 0.0833,
        damage: 88
    }
});

export function evalSWaveDisplacement(z = 0, timeSec = 0, freq = 10.0, speed = 15.0, amp = 0.14) {
    return Math.sin(Number(z) * Number(freq) - Number(timeSec) * Number(speed)) * Number(amp);
}

export function evalDissolveMask(noiseVal = 0.5, tNorm = 0, th = 0.55) {
    const raw = 1.0 - Number(noiseVal) - Number(tNorm) * Number(th);
    return raw < 0 ? 0 : (raw > 1 ? 1 : raw);
}

export function evalMapleColorRamp(heat01 = 0.5) {
    const h = heat01 < 0 ? 0 : (heat01 > 1 ? 1 : heat01);
    if (h < 0.35) {
        const u = h / 0.35;
        return [0.73 + 0.25 * u, 0.11 + 0.34 * u, 0.11 - 0.02 * u]; // Crimson -> Amber
    }
    if (h < 0.72) {
        const u = (h - 0.35) / 0.37;
        return [0.98, 0.45 + 0.35 * u, 0.09 - 0.01 * u]; // Amber -> Gold
    }
    const u = (h - 0.72) / 0.28;
    return [0.98 + 0.02 * u, 0.80 + 0.18 * u, 0.08 + 0.82 * u]; // Gold -> White-hot
}

export const MAPLE_SWAVE_BEAM_VERT = `
uniform float uTime;
uniform float uFreq;
uniform float uSpeed;
uniform float uAmp;
varying vec2 vUv;
void main() {
    vUv = uv;
    vec3 p = position;
    float env = smoothstep(0.0, 0.12, uv.x) * (1.0 - 0.25 * uv.x);
    p.y += sin(p.z * uFreq - uTime * uSpeed) * uAmp * env;
    p.x += cos(p.z * uFreq * 0.75 - uTime * uSpeed * 0.9) * uAmp * 0.55 * env;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

export const MAPLE_SWAVE_BEAM_FRAG = `
uniform float uTime;
uniform float uReveal;
uniform float uDissolve;
uniform float uTileK;
varying vec2 vUv;
float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}
float vNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
               mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
    if (vUv.x > uReveal) discard;
    float core = 1.0 - abs(vUv.y - 0.5) * 2.0;
    float n = vNoise(vUv * vec2(uTileK * 2.2, uTileK) - vec2(uTime * 2.4, 0.0));
    float mask = clamp(1.0 - n * uDissolve - (uDissolve * 0.55), 0.0, 1.0);
    float alpha = pow(max(0.0, core), 1.35) * mask * (1.0 - uDissolve * 0.75);
    if (alpha < 0.03) discard;
    vec3 crimson = vec3(0.73, 0.11, 0.11);
    vec3 amber   = vec3(0.98, 0.45, 0.09);
    vec3 gold    = vec3(0.98, 0.80, 0.08);
    vec3 whiteH  = vec3(1.00, 0.98, 0.90);
    vec3 col = mix(crimson, amber, smoothstep(0.15, 0.45, core));
    col = mix(col, gold, smoothstep(0.45, 0.75, core));
    col = mix(col, whiteH, smoothstep(0.78, 0.98, core));
    gl_FragColor = vec4(col * (1.15 + core * 0.65), alpha);
}`;

export function createMapleLeafGeo(THREE) {
    const g = new THREE.BufferGeometry();
    // 5-lobed sculpted autumn maple leaf silhouette
    const verts = new Float32Array([
         0.000,  0.000,  0.012, // 0: center hub
         0.000, -0.095, -0.005, // 1: stem base
        -0.072, -0.035, -0.010, // 2: lower-L lobe
        -0.092,  0.030,  0.006, // 3: mid-L lobe
        -0.044,  0.085, -0.008, // 4: upper-L shoulder
         0.000,  0.125, -0.016, // 5: apex tip
         0.044,  0.085, -0.008, // 6: upper-R shoulder
         0.092,  0.030,  0.006, // 7: mid-R lobe
         0.072, -0.035, -0.010  // 8: lower-R lobe
    ]);
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setIndex([
        0, 1, 2,  0, 2, 3,  0, 3, 4,  0, 4, 5,
        0, 5, 6,  0, 6, 7,  0, 7, 8,  0, 8, 1
    ]);
    g.computeVertexNormals();
    return g;
}

export function createMapleAutumnSystem(THREE, scene, opts = {}) {
    if (!THREE || !scene) return null;
    const sampleHeight = opts.sampleHeight || (() => 0);
    const meshGroup = new THREE.Group();
    meshGroup.name = 'maple_autumn_vfx_group';
    scene.add(meshGroup);

    const leafGeo = createMapleLeafGeo(THREE);
    const addBlend = THREE.AdditiveBlending || THREE.NormalBlending;
    const active = [];

    const makeShaderMat = (uInit = {}) => {
        if (!THREE.ShaderMaterial) {
            return new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.amber, transparent: true, opacity: 0.85, blending: addBlend, side: THREE.DoubleSide, depthWrite: false });
        }
        return new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uFreq: { value: uInit.freq ?? 10.0 },
                uSpeed: { value: uInit.speed ?? 15.0 },
                uAmp: { value: uInit.amp ?? 0.14 },
                uReveal: { value: uInit.reveal ?? 1.0 },
                uDissolve: { value: uInit.dissolve ?? 0.0 },
                uTileK: { value: uInit.tileK ?? 2.5 }
            },
            vertexShader: MAPLE_SWAVE_BEAM_VERT,
            fragmentShader: MAPLE_SWAVE_BEAM_FRAG,
            transparent: true,
            depthWrite: false,
            blending: addBlend,
            side: THREE.DoubleSide
        });
    };

    const spawnMapleBeam = (origin, yaw, duration) => {
        const grp = new THREE.Group();
        grp.position.set(origin.x, origin.y + 1.05, origin.z);
        grp.rotation.y = yaw;
        meshGroup.add(grp);

        const wreathOuter = new THREE.Group();
        const wreathInner = new THREE.Group();
        const petalMatGold = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.gold, transparent: true, opacity: 0.92, blending: addBlend, side: THREE.DoubleSide, depthWrite: false });
        const petalMatCrim = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.crimson, transparent: true, opacity: 0.85, blending: addBlend, side: THREE.DoubleSide, depthWrite: false });
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const pO = new THREE.Mesh(leafGeo, petalMatGold);
            pO.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.25);
            pO.rotation.z = a - Math.PI * 0.5; pO.scale.setScalar(1.8);
            wreathOuter.add(pO);
            const pI = new THREE.Mesh(leafGeo, petalMatCrim);
            pI.position.set(Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0.30);
            pI.rotation.z = a + Math.PI * 0.5; pI.scale.setScalar(1.3);
            wreathInner.add(pI);
        }
        grp.add(wreathOuter, wreathInner);

        const beamGeo = new THREE.PlaneGeometry(0.75, 8.5, 4, 28);
        beamGeo.rotateX(Math.PI * 0.5);
        beamGeo.translate(0, 0, 4.55);
        const bUv = beamGeo.attributes.uv;
        for (let i = 0; i < bUv.count; i++) {
            const u = bUv.getX(i), v = bUv.getY(i);
            bUv.setXY(i, v, u);
        }
        const beamMat = makeShaderMat({ freq: 10.0, speed: 15.0, amp: 0.16, reveal: 0.0 });
        const beamMesh = new THREE.Mesh(beamGeo, beamMat);
        const beamMeshCross = new THREE.Mesh(beamGeo, beamMat);
        beamMeshCross.rotation.z = Math.PI * 0.5;
        grp.add(beamMesh, beamMeshCross);

        const shockMat = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.whiteHot, transparent: true, opacity: 0, blending: addBlend, side: THREE.DoubleSide, depthWrite: false });
        const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.85, 24), shockMat);
        shockRing.position.set(0, 0, 8.6);
        const smokeMat = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.rimSmoke, transparent: true, opacity: 0, depthWrite: false });
        const smokeL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 1), smokeMat);
        const smokeR = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 1), smokeMat);
        smokeL.position.set(-0.45, 0.15, 8.7); smokeR.position.set(0.45, -0.10, 8.7);
        grp.add(shockRing, smokeL, smokeR);

        return {
            id: 'maple_beam', grp, t: 0, duration,
            step(dt, u) {
                if (beamMat.uniforms) {
                    beamMat.uniforms.uTime.value = this.t;
                    beamMat.uniforms.uReveal.value = Math.min(1.0, u / 0.18);
                    beamMat.uniforms.uDissolve.value = u > 0.72 ? Math.min(1.0, (u - 0.72) / 0.28) : 0.0;
                }
                const bloom = u < 0.12 ? (u / 0.12) : (u > 0.82 ? Math.max(0, 1 - (u - 0.82) / 0.18) : 1.0);
                wreathOuter.rotation.z += dt * 4.5;
                wreathInner.rotation.z -= dt * 6.2;
                wreathOuter.scale.setScalar(0.35 + bloom * 0.85);
                wreathInner.scale.setScalar(0.35 + bloom * 0.75);
                petalMatGold.opacity = bloom * 0.92;
                petalMatCrim.opacity = bloom * 0.85;
                if (u >= 0.78) {
                    const impU = (u - 0.78) / 0.22;
                    shockRing.scale.setScalar(0.6 + impU * 2.4);
                    shockMat.opacity = Math.sin(impU * Math.PI) * 0.9;
                    smokeMat.opacity = Math.sin(impU * Math.PI) * 0.52;
                    smokeL.position.x = -0.45 - impU * 0.9;
                    smokeR.position.x = 0.45 + impU * 0.9;
                }
            }
        };
    };
    const spawnAutumnTempest = (origin, duration) => {
        const grp = new THREE.Group();
        grp.position.set(origin.x, origin.y + 0.04, origin.z);
        meshGroup.add(grp);

        const floorMat = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.gold, transparent: true, opacity: 0.9, blending: addBlend, side: THREE.DoubleSide, depthWrite: false });
        const floorRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.35, 28), floorMat);
        floorRing.rotation.x = -Math.PI * 0.5;
        const pillarMat = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.whiteHot, transparent: true, opacity: 0.85, blending: addBlend, depthWrite: false });
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 4.2, 12, 1, true), pillarMat);
        pillar.position.y = 2.1;

        const bowlMat = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.amber, transparent: true, opacity: 0.65, blending: addBlend, side: THREE.DoubleSide, depthWrite: false });
        const vortexBowl = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 0.55, 3.4, 20, 4, true), bowlMat);
        vortexBowl.position.y = 1.7;
        const rimSmokeMat = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.rimSmoke, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
        const rimSmoke = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.28, 8, 24), rimSmokeMat);
        rimSmoke.rotation.x = Math.PI * 0.5; rimSmoke.position.y = 3.2;

        const embers = [];
        const embMat = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.gold, transparent: true, opacity: 0.9, blending: addBlend, side: THREE.DoubleSide, depthWrite: false });
        for (let i = 0; i < 120; i++) {
            const m = new THREE.Mesh(leafGeo, embMat);
            m.scale.setScalar(1.1);
            grp.add(m);
            embers.push({ m, ang: (i / 120) * Math.PI * 2 * 7, h: (i / 120) * 3.4, rad: 0.45 + (i / 120) * 1.45 });
        }
        grp.add(floorRing, pillar, vortexBowl, rimSmoke);

        return {
            id: 'autumn_tempest', grp, t: 0, duration,
            step(dt, u) {
                const grow = u < 0.25 ? (u / 0.25) : (u > 0.82 ? Math.max(0, 1 - (u - 0.82) / 0.18) : 1.0);
                const beat = this.t < 0.25 ? (0.65 + 0.35 * Math.abs(Math.sin((this.t / 0.0833) * Math.PI))) : 1.0;
                floorRing.scale.setScalar((0.5 + grow * 1.2) * beat);
                floorMat.opacity = grow * 0.85;
                pillar.scale.set(grow * 0.9, grow, grow * 0.9);
                pillarMat.opacity = u < 0.35 ? 0.3 * (1 - u / 0.35) : 0;
                vortexBowl.rotation.y += dt * 4.8;
                vortexBowl.scale.setScalar(0.35 + grow * 0.72);
                bowlMat.opacity = grow * 0.08;
                rimSmoke.rotation.z -= dt * 2.6;
                rimSmoke.scale.setScalar(0.4 + grow * 0.65);
                rimSmokeMat.opacity = grow * 0.1;
                embMat.opacity = grow * 0.92;
                for (let i = 0; i < embers.length; i++) {
                    const e = embers[i];
                    e.ang += dt * (4.5 + (i % 4));
                    const r = e.rad * (0.4 + grow * 0.65);
                    e.m.position.set(Math.cos(e.ang) * r, ((e.h + this.t * 1.6) % 3.4) * grow + 0.15, Math.sin(e.ang) * r);
                    e.m.rotation.set(this.t * 4 + i, e.ang, i);
                }
            }
        };
    };

    const spawnAutumnCleaver = (origin, yaw, duration) => {
        const grp = new THREE.Group();
        grp.position.set(origin.x, origin.y + 1.08, origin.z);
        grp.rotation.y = yaw;
        meshGroup.add(grp);

        const arcGeo = new THREE.RingGeometry(1.15, 2.35, 32, 1, -Math.PI * 0.42, Math.PI * 0.92);
        arcGeo.rotateX(-Math.PI * 0.5);
        const arcMat = makeShaderMat({ freq: 4.0, speed: 6.0, amp: 0.02, reveal: 0.1, tileK: 2.6 });
        const arcMesh = new THREE.Mesh(arcGeo, arcMat);
        arcMesh.rotation.z = 0.22;
        const seedMat = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.whiteHot, transparent: true, opacity: 0.95, blending: addBlend, depthWrite: false });
        const seed = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), seedMat);
        seed.position.set(0, 0, 1.75);
        grp.add(arcMesh, seed);

        return {
            id: 'autumn_cleaver', grp, t: 0, duration,
            step(dt, u) {
                if (arcMat.uniforms) {
                    arcMat.uniforms.uTime.value = this.t;
                    arcMat.uniforms.uReveal.value = u < 0.24 ? (0.10 + 0.90 * (u / 0.24)) : 1.0;
                    arcMat.uniforms.uDissolve.value = u > 0.48 ? Math.min(1.0, (u - 0.48) / 0.52) : 0.0;
                }
                arcMesh.rotation.y = -0.35 + u * 0.65;
                seed.visible = u < 0.24;
                seed.scale.setScalar(1.0 + Math.sin(u * 25) * 0.2);
                grp.position.x += Math.sin(yaw) * dt * 2.2;
                grp.position.z += Math.cos(yaw) * dt * 2.2;
            }
        };
    };

    const spawnMapleAegis = (origin, duration) => {
        const grp = new THREE.Group();
        grp.position.set(origin.x, origin.y + 0.04, origin.z);
        meshGroup.add(grp);

        const floorMat = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.gold, transparent: true, opacity: 0.9, blending: addBlend, side: THREE.DoubleSide, depthWrite: false });
        const floorRing = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.85, 32), floorMat);
        floorRing.rotation.x = -Math.PI * 0.5;
        const domeMat = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.amber, transparent: true, opacity: 0.34, blending: addBlend, side: THREE.DoubleSide, depthWrite: false });
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1.75, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), domeMat);
        const starMat = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.whiteHot, transparent: true, opacity: 0, blending: addBlend, side: THREE.DoubleSide, depthWrite: false });
        const starburst = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), starMat);
        starburst.position.set(0, 1.25, 1.45);
        const ringletMat = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.crimson, transparent: true, opacity: 0, blending: addBlend, side: THREE.DoubleSide, depthWrite: false });
        const ringlet = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.98, 28), ringletMat);
        ringlet.position.set(0, 1.25, 1.50);
        grp.add(floorRing, dome, starburst, ringlet);

        return {
            id: 'maple_aegis', grp, t: 0, duration,
            step(dt, u) {
                const floorScale = u < 0.08 ? (0.85 + 0.15 * (u / 0.08)) : 1.0;
                const inf = u < 0.18 ? (u / 0.18) : (u > 0.84 ? Math.max(0, 1 - (u - 0.84) / 0.16) : 1.0);
                floorRing.scale.setScalar(floorScale);
                floorMat.opacity = inf * 0.85;
                dome.scale.setScalar(0.25 + inf * 0.75);
                dome.rotation.y += dt * 1.4;
                domeMat.opacity = inf * 0.34;
                if (u >= 0.36 && u <= 0.55) {
                    const su = (u - 0.36) / 0.19;
                    starMat.opacity = Math.sin(su * Math.PI) * 0.95;
                    starburst.scale.setScalar(0.6 + su * 1.2);
                    starburst.rotation.z += dt * 8.0;
                } else {
                    starMat.opacity = 0;
                }
                if (u >= 0.41 && u <= 0.86) {
                    const ru = (u - 0.41) / 0.45;
                    ringlet.scale.setScalar(0.4 + ru * 2.2);
                    ringletMat.opacity = (1 - ru) * 0.88;
                } else {
                    ringletMat.opacity = 0;
                }
            }
        };
    };

    const spawnMapleThornfall = (origin, yaw, duration) => {
        const grp = new THREE.Group();
        grp.position.set(origin.x, origin.y, origin.z);
        grp.rotation.y = yaw;
        meshGroup.add(grp);

        const spires = [];
        const spireGeo = new THREE.ConeGeometry(0.28, 2.25, 5);
        spireGeo.translate(0, 1.125, 0);
        for (let i = 0; i < 7; i++) {
            const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? MAPLE_AUTUMN_PALETTE.amber : MAPLE_AUTUMN_PALETTE.crimson, transparent: true, opacity: 0.92, blending: addBlend, depthWrite: false });
            const sp = new THREE.Mesh(spireGeo, mat);
            const dist = 1.2 + i * 1.05;
            sp.position.set(((i % 3) - 1) * 0.28, 0, dist);
            sp.rotation.set(0.16, i * 0.5, ((i % 2) * 2 - 1) * 0.14);
            sp.scale.set(1, 0.01, 1);
            grp.add(sp);
            spires.push({ sp, mat, delay: i * 0.0833 });
        }
        const bouquet = new THREE.Group();
        bouquet.position.set(0, 0.1, 4.5);
        const shardMat = new THREE.MeshBasicMaterial({ color: MAPLE_AUTUMN_PALETTE.gold, transparent: true, opacity: 0, blending: addBlend, side: THREE.DoubleSide, depthWrite: false });
        for (let j = 0; j < 10; j++) {
            const sh = new THREE.Mesh(leafGeo, shardMat);
            const a = (j / 10) * Math.PI * 2;
            sh.position.set(Math.cos(a) * 0.65, 0.5 + (j % 3) * 0.45, Math.sin(a) * 0.65);
            sh.rotation.set(0.5, a, 0.4);
            sh.scale.setScalar(2.6);
            bouquet.add(sh);
        }
        grp.add(bouquet);

        return {
            id: 'maple_thornfall', grp, t: 0, duration,
            step(dt, u) {
                const fadeOut = u > 0.72 ? Math.max(0, 1 - (u - 0.72) / 0.28) : 1.0;
                for (let i = 0; i < spires.length; i++) {
                    const s = spires[i];
                    const localT = Math.max(0, this.t - s.delay);
                    const rise = Math.min(1, localT / 0.14);
                    const hScale = rise * (0.75 + i * 0.08);
                    s.sp.scale.set(1, Math.max(0.01, hScale * fadeOut), 1);
                    s.mat.opacity = rise * fadeOut * 0.92;
                }
                if (u >= 0.46) {
                    const bu = Math.min(1, (u - 0.46) / 0.22);
                    bouquet.scale.setScalar(0.4 + bu * 1.15);
                    bouquet.rotation.y += dt * 3.0;
                    shardMat.opacity = Math.min(1, bu * 1.2) * fadeOut * 0.9;
                }
            }
        };
    };

    const trigger = (abilityId = 'maple_beam', tOpts = {}) => {
        const def = MAPLE_ABILITY_CATALOG[abilityId] || MAPLE_ABILITY_CATALOG.maple_beam;
        const pos = tOpts.origin || tOpts.pos || { x: 0, y: 0, z: 0 };
        const gy = pos.y !== undefined ? pos.y : sampleHeight(pos.x || 0, pos.z || 0);
        const origin = { x: pos.x || 0, y: gy, z: pos.z || 0 };
        const yaw = Number(tOpts.yaw ?? 0);
        const dur = Number(tOpts.duration ?? def.duration);
        let inst = null;
        if (def.id === 'maple_beam') inst = spawnMapleBeam(origin, yaw, dur);
        else if (def.id === 'autumn_tempest') inst = spawnAutumnTempest(origin, dur);
        else if (def.id === 'autumn_cleaver') inst = spawnAutumnCleaver(origin, yaw, dur);
        else if (def.id === 'maple_aegis') inst = spawnMapleAegis(origin, dur);
        else inst = spawnMapleThornfall(origin, yaw, dur);
        if (inst) active.push(inst);
        return { ok: true, id: def.id, duration: dur, damage: def.damage };
    };

    const update = (dt = 0.016) => {
        const stepDt = Math.max(0.0001, Math.min(0.06, Number(dt) || 0.016));
        for (let i = active.length - 1; i >= 0; i--) {
            const it = active[i];
            it.t += stepDt;
            const u = Math.max(0, Math.min(1, it.t / Math.max(0.1, it.duration)));
            it.step(stepDt, u);
            if (it.t >= it.duration) {
                meshGroup.remove(it.grp);
                active.splice(i, 1);
            }
        }
        return active.length;
    };

    const clear = () => {
        while (active.length) {
            const it = active.pop();
            meshGroup.remove(it.grp);
        }
    };

    return {
        meshGroup,
        trigger,
        update,
        clear,
        getActiveCount: () => active.length,
        listAbilities: () => Object.values(MAPLE_ABILITY_CATALOG)
    };
}

export const MapleAutumnVfx = {
    PALETTE: MAPLE_AUTUMN_PALETTE,
    CATALOG: MAPLE_ABILITY_CATALOG,
    evalSWaveDisplacement,
    evalDissolveMask,
    evalMapleColorRamp,
    createMapleLeafGeo,
    createMapleAutumnSystem
};

export default MapleAutumnVfx;


