// ============================================================================
// Dark Forest Engine - Shared Combat & Juice VFX Engine
// File: src/render_core/combat_vfx.js
// ============================================================================

export const SWIPE_PALETTE_DEFS = Object.freeze({
    gold:    { core: 0xffffff, mid: 0xfbbf24, edge: 0xea580c },
    cyan:    { core: 0xffffff, mid: 0x38bdf8, edge: 0x1d4ed8 },
    crimson: { core: 0xffe4e6, mid: 0xf43f5e, edge: 0x881337 },
    violet:  { core: 0xf5f3ff, mid: 0xc084fc, edge: 0x581c87 },
    white:   { core: 0xffffff, mid: 0xe2e8f0, edge: 0x64748b }
});

export const JUICY_WEAPON_ANIMS = Object.freeze({
    version: '2.1.0',
    source: 'combat_juice_studio',
    easing: 'dd2_weighted_cubic',
    profiles: Object.freeze({
        juicy_sword:   { duration: 0.62, settleDur: 0.24, hitTime: 0.44, arcStart: 1.62, arcEnd: -1.62, tilt: 0.14, damage: 48, chain2Duration: 0.60, chain2Damage: 68, chain3Duration: 0.88, chain3Damage: 96 },
        juicy_batto:   { duration: 0.72, unlatchFrac: 0.26, hitTime: 0.56, arcStart: 1.45, arcEnd: -1.55, tilt: 0.16, damage: 56 },
        juicy_hammer:  { duration: 0.98, windupFrac: 0.46, hitTime: 0.68, windupLift: 1.35, slamDelta: 1.85, damage: 74 },
        juicy_spear:   { duration: 0.64, hitTime: 0.44, reachExt: 0.95, lungeBoost: 5.2, damage: 62 },
        juicy_firearm: { duration: 0.44, reloadDuration: 0.96, hitTime: 0.18, kickPow: 9.0, damage: 58 },
        juicy_unarmed: { duration: 0.48, hitTime: 0.42, reachExt: 0.46, damage: 38 }
    })
});

export function evaluateJuicyWeaponSwing(kind, tNorm = 0, swingDir = 1, step = 1) {
    const t = Math.max(0, Math.min(1, Number(tNorm) || 0));
    const dir = swingDir >= 0 ? 1 : -1;
    const ease = 1 - Math.pow(1 - t, 3.2);
    if (kind === 'juicy_hammer' || kind === 'hammer' || kind === 'axe') {
        if (t < 0.46) {
            const u = t / 0.46;
            return {
                phase: 'windup', ease: u, rotZ: u * 1.35, rotY: -0.22 * u, rotX: -0.15 * u,
                handX: -0.06, handY: 0.12 + u * 0.38, handZ: 0.24 - u * 0.10,
                yawTorque: -0.32 * u, torsoPitch: -0.18 * u, torsoRoll: -0.10 * u, hipDrop: -0.06 * u,
                lungeVel: 0, trailActive: false, isImpact: false
            };
        }
        const slamT = (t - 0.46) / 0.54;
        const slamEase = Math.min(1, slamT * 2.2);
        return {
            phase: 'slam', ease: slamEase, rotZ: 1.35 - slamEase * 1.85, rotY: -0.22 + slamEase * 0.34, rotX: -0.15 + slamEase * 1.35,
            handX: -0.04, handY: 0.50 - slamEase * 0.66, handZ: 0.14 + slamEase * 0.36,
            yawTorque: -0.32 + slamEase * 0.48, torsoPitch: -0.18 + slamEase * 0.44, torsoRoll: -0.10 + slamEase * 0.14, hipDrop: -0.06 - slamEase * 0.12,
            lungeVel: Math.sin(slamEase * Math.PI) * 1.6, trailActive: slamEase < 0.85, isImpact: slamT >= 0.38
        };
    }
    if (kind === 'juicy_spear' || kind === 'spear') {
        const ext = t < 0.22 ? -0.15 * (t / 0.22) : Math.sin(((t - 0.22) / 0.78) * Math.PI);
        return {
            phase: 'thrust', ease, spearOffsetX: Math.max(0, ext) * 0.95,
            handX: -0.12 + ext * 0.04, handY: -0.04 + ext * 0.06, handZ: 0.18 + ext * 0.46,
            rotY: 0.16 * (1 - Math.max(0, ext)), rotX: -0.04 * ext, rotZ: 0.04,
            yawTorque: 0.22 * (1 - Math.max(0, ext)) - 0.24 * ext, torsoPitch: 0.18 * ext, torsoRoll: 0.06 * ext, hipDrop: -0.09 * Math.max(0, ext),
            lungeVel: Math.max(0, ext) * 2.8, trailActive: ext > 0.22, isImpact: t >= 0.44
        };
    }
    if (kind === 'juicy_firearm' || kind === 'crossbow' || kind === 'rifle') {
        const kick = Math.exp(-t * 9.0);
        return {
            phase: t < 0.22 ? 'fire' : (t < 0.72 ? 'cock' : 'reload'), ease, gunKick: kick,
            handX: -0.08, handY: 0.19, handZ: 0.32 - 0.08 * kick,
            rotY: 0.04, rotX: -0.16 * kick, rotZ: 0,
            yawTorque: 0, torsoPitch: -0.12 * kick, torsoRoll: -0.07 * kick, hipDrop: -0.03 * kick,
            lungeVel: -0.45 * kick, trailActive: false, isImpact: t >= 0.18
        };
    }
    if (kind === 'juicy_unarmed' || kind === 'unarmed') {
        const pulse = t < 0.20 ? 0 : Math.sin(((t - 0.20) / 0.80) * Math.PI);
        const phase = step === 3 ? 'uppercut' : (dir > 0 ? 'jab' : 'cross');
        return {
            phase, ease, swingDir: dir, pulse,
            yawTorque: dir * (0.28 * pulse), torsoPitch: (step === 3 ? 0.16 : 0.10) * pulse, torsoRoll: -dir * 0.10 * pulse, hipDrop: -0.08 * pulse,
            lungeVel: 1.2 * pulse, trailActive: pulse > 0.25, isImpact: t >= 0.42
        };
    }
    if (kind === 'juicy_batto') {
        if (t < 0.26) {
            const u = t / 0.26;
            return {
                phase: 'unlatch', ease: u, swingDir: 1, rotY: 0.16 * u, rotX: 0.34 * u, rotZ: 0,
                yawTorque: 0.16 * u, torsoPitch: 0.04 * u, torsoRoll: 0, hipDrop: -0.06 * u,
                lungeVel: 0, trailActive: false, isImpact: false
            };
        }
        const dtNorm = (t - 0.26) / 0.74;
        const dEase = 1 - Math.pow(1 - dtNorm, 3.0);
        const ang = 1.45 + (-1.55 - 1.45) * dEase;
        return {
            phase: 'batto_draw', ease: dEase, swingDir: 1, drawFrac: Math.min(1, dtNorm * 2.2), slashFrac: dEase,
            pivotRotY: ang, pivotRotX: 0.16,
            handX: -0.32 * Math.sin(ang) + 0.04, handY: 0.06 + dEase * 0.12, handZ: 0.34 + 0.14 * Math.cos(ang),
            rotY: ang * 0.55, rotX: 0.25 - dEase * 0.45, rotZ: -0.45 * dEase,
            yawTorque: -0.42 * Math.sin(dEase * Math.PI), torsoPitch: 0.12 * Math.sin(dEase * Math.PI), torsoRoll: -0.14 * Math.sin(dEase * Math.PI), hipDrop: -0.08 * Math.sin(dEase * Math.PI),
            lungeVel: 1.6 * Math.sin(dEase * Math.PI), trailActive: dEase > 0.12 && dEase < 0.88, isImpact: dtNorm >= 0.44
        };
    }
    const windupFrac = step === 3 ? 0.26 : 0.22;
    const isWindup = t < windupFrac;
    const swingEase = isWindup ? 0 : (1 - Math.pow(1 - Math.min(1, (t - windupFrac) / (1 - windupFrac)), 2.8));
    const coilFrac = isWindup ? (t / windupFrac) : 1.0;
    if (step === 3) {
        return {
            phase: '3/3_whirlwind_cleave', ease: swingEase, swingDir: dir, spinYaw: swingEase * Math.PI * 2,
            pivotRotY: (1.62 - 3.24 * swingEase) * dir, pivotRotX: 0.16,
            handX: isWindup ? (-0.22 * coilFrac * dir) : -0.14, handY: isWindup ? (0.18 + 0.08 * coilFrac) : (0.18 - 0.28 * swingEase), handZ: isWindup ? (0.34 - 0.12 * coilFrac) : 0.46,
            rotY: isWindup ? (-0.55 * coilFrac * dir) : -0.35, rotX: isWindup ? (0.95 + 0.30 * coilFrac) : (1.25 + 0.53 * swingEase), rotZ: -1.25,
            yawTorque: isWindup ? (-0.28 * coilFrac * dir) : (Math.sin(swingEase * Math.PI) * 0.35), torsoPitch: isWindup ? (-0.12 * coilFrac) : (Math.sin(swingEase * Math.PI) * 0.22), torsoRoll: -Math.sin(swingEase * Math.PI) * 0.16, hipDrop: -0.08 * Math.sin(Math.max(0.2, swingEase) * Math.PI),
            lungeVel: isWindup ? 0 : (1.7 * Math.sin(swingEase * Math.PI)), trailActive: !isWindup && swingEase > 0.08 && swingEase < 0.90, isImpact: t >= 0.48
        };
    }
    const startAng = (step === 2 ? -1.62 : 1.62) * dir;
    const endAng = -startAng;
    const pivotRotY = startAng + (endAng - startAng) * swingEase;
    const arcProg = pivotRotY / 1.62;
    return {
        phase: step === 2 ? '2/3_rising_crosscut' : '1/3_juicy_slash',
        ease: swingEase, swingDir: dir, pivotRotY, pivotRotX: 0.14 * dir,
        handX: isWindup ? (-0.38 * (startAng / 1.62) * coilFrac) : (-0.34 * arcProg),
        handY: isWindup ? ((step === 2 ? -0.18 : 0.16) * coilFrac) : (step === 2 ? (-0.16 + 0.48 * swingEase) : (0.12 - 0.10 * swingEase)),
        handZ: isWindup ? (0.20 - 0.08 * coilFrac) : (0.24 + 0.24 * Math.cos(pivotRotY * 0.5)),
        rotY: isWindup ? (-0.85 * (startAng / 1.62) * coilFrac) : (-0.78 * arcProg),
        rotX: step === 2 ? (1.9 - 1.05 * swingEase) : (0.18 + 0.25 * swingEase),
        rotZ: dir * (step === 2 ? -0.95 : 0.85),
        yawTorque: isWindup ? (-0.22 * (startAng / 1.62) * coilFrac) : ((endAng - startAng) * 0.18 * Math.sin(swingEase * Math.PI)),
        torsoPitch: isWindup ? (-0.10 * coilFrac) : ((step === 2 ? -0.12 : 0.12) * Math.sin(swingEase * Math.PI)),
        torsoRoll: 0.14 * dir * Math.sin(Math.max(0.15, swingEase) * Math.PI),
        hipDrop: -0.07 * Math.sin(Math.max(0.2, swingEase) * Math.PI),
        lungeVel: isWindup ? 0 : (1.35 * Math.sin(swingEase * Math.PI)),
        trailActive: !isWindup && swingEase > 0.06 && swingEase < 0.88,
        isImpact: t >= 0.44
    };
}

function safeCanvas2D(w, h) {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
    const c = document.createElement('canvas');
    if (!c) return null;
    c.width = w; c.height = h;
    const ctx = c.getContext?.('2d');
    if (!ctx || typeof ctx.fillRect !== 'function') return null;
    return { canvas: c, ctx };
}

export function createUVCheckerTexture(THREE) {
    if (!THREE?.CanvasTexture) return null;
    const res = safeCanvas2D(128, 64);
    if (!res) return null;
    const { canvas, ctx } = res;
    for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 8; x++) {
            ctx.fillStyle = (x + y) % 2 === 0 ? '#e2e8f0' : '#475569';
            ctx.fillRect(x * 16, y * 16, 16, 16);
        }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
}

export function createSeamlessSlashTexture(THREE) {
    if (!THREE?.CanvasTexture) return null;
    const res = safeCanvas2D(256, 128);
    if (!res) return null;
    const { canvas, ctx } = res;
    const w = 256, h = 128;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    if (typeof ctx.createLinearGradient === 'function') {
        const rimGrad = ctx.createLinearGradient(0, 2, 0, 26);
        rimGrad.addColorStop(0.0, 'rgba(255,255,255,0.2)');
        rimGrad.addColorStop(0.35, 'rgba(255,255,255,1.0)');
        rimGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
        ctx.fillStyle = rimGrad;
        ctx.fillRect(0, 2, w, 24);
    }
    if (typeof ctx.beginPath === 'function' && typeof ctx.quadraticCurveTo === 'function') {
        const streaks = [
            { x: 18, y: 22, len: 145, th: 5.5, a: 0.95 }, { x: 120, y: 28, len: 160, th: 4.5, a: 0.88 },
            { x: 60, y: 38, len: 130, th: 4.0, a: 0.82 }, { x: 190, y: 44, len: 150, th: 5.0, a: 0.90 },
            { x: 15, y: 54, len: 115, th: 3.5, a: 0.72 }, { x: 140, y: 60, len: 135, th: 4.2, a: 0.78 },
            { x: 80, y: 72, len: 125, th: 3.2, a: 0.65 }, { x: 205, y: 78, len: 110, th: 3.8, a: 0.68 },
            { x: 35, y: 90, len: 120, th: 2.8, a: 0.52 }, { x: 155, y: 98, len: 105, th: 2.5, a: 0.45 }
        ];
        for (const s of streaks) {
            for (const off of [-w, 0, w]) {
                const sx = s.x + off;
                ctx.beginPath();
                ctx.moveTo(sx, s.y);
                ctx.quadraticCurveTo(sx + s.len * 0.45, s.y - s.th, sx + s.len, s.y);
                ctx.quadraticCurveTo(sx + s.len * 0.45, s.y + s.th, sx, s.y);
                ctx.closePath();
                ctx.fillStyle = `rgba(255,255,255,${s.a})`;
                ctx.fill();
            }
        }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
}

export const SLASH_PARAM_DEFAULTS = Object.freeze({
    arcAngle: 1.55, arcWidth: 0.78, reach: 1.05, swingDur: 0.26, lingerDur: 0.20,
    impactAt: 0.44, hdrBoost: 1.35, windScale: 1.12, isCrit: false, palette: 'gold'
});

export const CombatVfxEngine = {
    JUICY_WEAPON_ANIMS,
    SLASH_PARAM_DEFAULTS,
    evaluateJuicyWeaponSwing,
    createSwipeRig(THREE, parentGroup, opts = {}) {
        if (!THREE || !parentGroup) return null;
        const arcSegs = opts.arcSegs || 32, radSegs = opts.radSegs || 5;
        const vCount = (arcSegs + 1) * (radSegs + 1);
        const posArr = new Float32Array(vCount * 3), uvArr = new Float32Array(vCount * 2), idxArr = [];
        const windPosArr = new Float32Array(vCount * 3);
        for (let i = 0; i <= arcSegs; i++) {
            for (let j = 0; j <= radSegs; j++) {
                const ptr = (i * (radSegs + 1) + j) * 2;
                uvArr[ptr] = i / arcSegs; uvArr[ptr + 1] = j / radSegs;
            }
        }
        for (let i = 0; i < arcSegs; i++) {
            for (let j = 0; j < radSegs; j++) {
                const a = i * (radSegs + 1) + j, b = (i + 1) * (radSegs + 1) + j, c = a + 1, d = b + 1;
                idxArr.push(a, b, c, c, b, d);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
        geo.setIndex(idxArr);
        const windGeo = new THREE.BufferGeometry();
        windGeo.setAttribute('position', new THREE.BufferAttribute(windPosArr, 3));
        windGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr.slice(), 2));
        windGeo.setIndex(idxArr.slice());
        const slashTex = createSeamlessSlashTexture(THREE), checkerTex = createUVCheckerTexture(THREE);
        const pal = SWIPE_PALETTE_DEFS[opts.palette || 'gold'] || SWIPE_PALETTE_DEFS.gold;
        let mat, uniforms = null, windMat = null, windUniforms = null;
        if (THREE.ShaderMaterial && slashTex && checkerTex) {
            uniforms = {
                uSlashTex: { value: slashTex }, uCheckerTex: { value: checkerTex },
                uStep4Fade: { value: 1.0 }, uStep5Slash: { value: 1.0 }, uTileRepeat: { value: opts.tileRepeat ?? 2.2 },
                uPan: { value: 1.0 }, uErosion: { value: 0.0 }, uHdrBoost: { value: 1.35 },
                uLingerFade: { value: 1.0 }, uOpacityScale: { value: 1.0 },
                uColorCore: { value: new THREE.Color(pal.core) }, uColorMid: { value: new THREE.Color(pal.mid) }, uColorEdge: { value: new THREE.Color(pal.edge) }
            };
            mat = new THREE.ShaderMaterial({
                uniforms,
                vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
                fragmentShader: `
                    uniform sampler2D uSlashTex; uniform sampler2D uCheckerTex;
                    uniform float uStep4Fade; uniform float uStep5Slash; uniform float uTileRepeat;
                    uniform float uPan; uniform float uErosion; uniform float uHdrBoost;
                    uniform float uLingerFade; uniform float uOpacityScale;
                    uniform vec3 uColorCore; uniform vec3 uColorMid; uniform vec3 uColorEdge;
                    varying vec2 vUv;
                    float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
                    float sN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y); }
                    void main(){
                        if(uStep4Fade<0.5 && uStep5Slash<0.5){
                            vec4 chk=texture2D(uCheckerTex, vec2(vUv.x*3.0, vUv.y*1.5));
                            gl_FragColor=vec4(chk.rgb, 0.94*uLingerFade*uOpacityScale); return;
                        }
                        float tailMask=uStep4Fade>0.5 ? smoothstep(0.0,0.78,vUv.x)*(0.22+0.78*smoothstep(0.0,0.2,vUv.y)) : 1.0;
                        if(uStep5Slash<0.5){
                            float rim=0.84+0.16*smoothstep(0.7,1.0,vUv.y);
                            gl_FragColor=vec4(vec3(rim), tailMask*uLingerFade*0.92*uOpacityScale); return;
                        }
                        vec2 tiledUv=vec2(vUv.x*uTileRepeat + uPan*0.92, vUv.y);
                        float slashTex=texture2D(uSlashTex, tiledUv).r;
                        float nVal=0.65*sN(vec2(vUv.x*8.5, vUv.y*5.0))+0.35*sN(vec2(vUv.x*18.0, vUv.y*10.0));
                        float erosionMask=smoothstep(uErosion-0.16, uErosion+0.14, nVal + vUv.y*0.24);
                        float outerRim=smoothstep(0.80,0.985,vUv.y);
                        float innerSoft=smoothstep(0.0,0.16,vUv.y);
                        float streaks=max(slashTex, outerRim*0.98)*innerSoft;
                        float sweepWin=smoothstep(max(0.0, 1.0-uPan-0.10), 1.0-uPan+0.12, 1.0-vUv.x) * smoothstep(0.0, 0.14, vUv.x);
                        float energy=streaks*tailMask*erosionMask*max(0.22, 1.0-uPan*0.35)*sweepWin;
                        vec3 col=mix(uColorEdge, uColorMid, smoothstep(0.10,0.52,energy));
                        col=mix(col, uColorCore*uHdrBoost, smoothstep(0.45,0.86,energy+outerRim*0.32));
                        float alpha=clamp(energy*1.65,0.0,1.0)*uLingerFade*uOpacityScale;
                        if(alpha<0.01) discard;
                        gl_FragColor=vec4(col, alpha);
                    }`,
                side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
            });
            windUniforms = { uWindPan: { value: 1.0 }, uWindErosion: { value: 0.0 }, uWindFade: { value: 1.0 }, uColorMid: { value: new THREE.Color(pal.mid) }, uColorCore: { value: new THREE.Color(pal.core) } };
            windMat = new THREE.ShaderMaterial({
                uniforms: windUniforms,
                vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
                fragmentShader: `
                    uniform float uWindPan; uniform float uWindErosion; uniform float uWindFade;
                    uniform vec3 uColorMid; uniform vec3 uColorCore; varying vec2 vUv;
                    float h21(vec2 p){ p=fract(p*vec2(127.1,311.7)); p+=dot(p,p+19.19); return fract(p.x*p.y); }
                    float wn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y); }
                    void main(){
                        float softV=smoothstep(0.0,0.28,vUv.y)*(1.0-smoothstep(0.72,1.0,vUv.y));
                        float band=wn(vec2(vUv.x*3.6 + uWindPan*1.1, vUv.y*12.0));
                        float er=smoothstep(uWindErosion-0.18, uWindErosion+0.18, band);
                        float a=softV*er*smoothstep(0.05,0.65,vUv.x)*uWindFade*0.42;
                        if(a<0.01) discard;
                        gl_FragColor=vec4(mix(uColorMid, uColorCore, 0.35), a);
                    }`,
                side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
            });
        } else {
            mat = new THREE.MeshBasicMaterial({ color: pal.mid, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false });
            windMat = new THREE.MeshBasicMaterial({ color: pal.core, side: THREE.DoubleSide, transparent: true, opacity: 0.25, depthWrite: false });
        }
        const root = new THREE.Group();
        root.position.set(0, opts.heightOffset ?? 1.05, 0);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.frustumCulled = false; mesh.visible = false;
        const windMesh = new THREE.Mesh(windGeo, windMat);
        windMesh.frustumCulled = false; windMesh.visible = false;
        root.add(mesh, windMesh);

        const sparks = [];
        const spGeo = new THREE.BoxGeometry(0.024, 0.024, 0.065);
        const spMat = new THREE.MeshBasicMaterial({ color: pal.core, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
        for (let i = 0; i < 14; i++) {
            const sm = new THREE.Mesh(spGeo, spMat.clone());
            sm.visible = false;
            root.add(sm);
            sparks.push({ mesh: sm, vel: new THREE.Vector3(), life: 0, maxLife: 0.24 });
        }
        const impMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
        const impactLineMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 1.55), impMat);
        impactLineMesh.rotation.x = -Math.PI * 0.5;
        impactLineMesh.visible = false;
        root.add(impactLineMesh);

        parentGroup.add(root);
        return {
            root, mesh, windMesh, geo, windGeo, mat, windMat, uniforms, windUniforms,
            posArr, windPosArr, arcSegs, radSegs, sparks, impactLineMesh,
            anim: { active: false, timer: 0, swingDur: 0.24, lingerDur: 0.18, impactAt: 0.44, impactFired: false, impactTimer: 0, sparksSpawned: false, isCrit: false, hdrBoost: 1.35, startAng: 1.55, endAng: -1.55, swingDir: 1, reach: 1.0 }
        };
    },
    triggerSwipe(rig, opts = {}) {
        if (!rig?.anim) return;
        const a = rig.anim;
        a.active = true; a.timer = 0;
        a.swingDur = opts.swingDur ?? 0.24; a.lingerDur = opts.lingerDur ?? 0.20;
        a.impactAt = opts.impactAt ?? 0.42;
        a.impactFired = opts.contact === false; a.impactTimer = 0; a.sparksSpawned = opts.contact === false;
        a.isCrit = Boolean(opts.isCrit);
        a.hdrBoost = opts.hdrBoost ?? (a.isCrit ? 1.95 : 1.35);
        a.swingDir = opts.swingDir ?? ((a.swingDir || 1) * -1);
        a.startAng = (opts.arcRad ?? 1.55) * a.swingDir; a.endAng = -(opts.arcRad ?? 1.55) * a.swingDir;
        a.reach = opts.reach ?? 1.0;
        if (opts.worldPos) rig.root.position.set(opts.worldPos.x, (opts.worldPos.y ?? 0) + (opts.heightOffset ?? 1.05), opts.worldPos.z);
        if (typeof opts.yaw === 'number') rig.root.rotation.y = opts.yaw - Math.PI * 0.5;
        rig.root.rotation.x = (opts.tilt ?? 0.16) * a.swingDir;
    },
    updateSwipe(THREE, rig, dt, cfg = {}) {
        if (!rig?.mesh || !rig.anim) return;
        const a = rig.anim;
        if (!a.active || cfg.enabled === false) {
            rig.mesh.visible = false;
            if (rig.windMesh) rig.windMesh.visible = false;
            if (rig.impactLineMesh) rig.impactLineMesh.visible = false;
            if (Array.isArray(rig.sparks)) rig.sparks.forEach((sp) => { sp.mesh.visible = false; });
            return;
        }
        a.timer += dt;
        const total = a.swingDur + a.lingerDur;
        if (a.timer >= total) {
            a.active = false; rig.mesh.visible = false;
            if (rig.windMesh) rig.windMesh.visible = false;
            if (rig.impactLineMesh) rig.impactLineMesh.visible = false;
            if (Array.isArray(rig.sparks)) rig.sparks.forEach((sp) => { sp.mesh.visible = false; });
            return;
        }
        const lifeFrac = Math.min(1, a.timer / Math.max(0.001, total));
        const inSwing = a.timer <= a.swingDur;
        const tSwing = inSwing ? (a.timer / Math.max(0.001, a.swingDur)) : 1.0;
        const tLinger = inSwing ? 0.0 : ((a.timer - a.swingDur) / Math.max(0.001, a.lingerDur));
        const ease = 1 - Math.pow(1 - tSwing, 3.2);
        const currAng = a.startAng + (a.endAng - a.startAng) * ease;
        const reach = cfg.reach ?? a.reach ?? 1.0;
        const arcWidth = cfg.arcWidth ?? 0.78;
        const s2 = cfg.s2 !== false;
        let vPtr = 0, wPtr = 0;
        for (let i = 0; i <= rig.arcSegs; i++) {
            const u = i / rig.arcSegs;
            const ang = a.startAng + (currAng - a.startAng) * u;
            const cosA = Math.cos(ang), sinA = Math.sin(ang);
            const rOuter = (1.65 + 0.08 * Math.sin(u * Math.PI)) * reach;
            const rInner = s2 ? Math.max(0.32 * reach, rOuter - (1.22 * arcWidth) * (0.22 + 0.78 * Math.pow(Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5), 0.55)) * reach) : Math.max(0.2, rOuter - 0.08 * reach);
            const wOuter = rOuter * 1.12, wInner = Math.max(0.22 * reach, rInner * 0.90);
            for (let j = 0; j <= rig.radSegs; j++) {
                const v = j / rig.radSegs, r = rInner + (rOuter - rInner) * v, rw = wInner + (wOuter - wInner) * v;
                rig.posArr[vPtr++] = r * cosA; rig.posArr[vPtr++] = 0; rig.posArr[vPtr++] = -r * sinA;
                if (rig.windPosArr) { rig.windPosArr[wPtr++] = rw * cosA; rig.windPosArr[wPtr++] = 0; rig.windPosArr[wPtr++] = -rw * sinA; }
            }
        }
        rig.geo.attributes.position.needsUpdate = true;
        if (rig.windGeo) rig.windGeo.attributes.position.needsUpdate = true;
        const panProgress = Math.max(0.0, 1.0 - Math.min(1.0, lifeFrac * 1.9));
        const erosionVal = lifeFrac < 0.32 ? 0.0 : Math.min(1.0, ((lifeFrac - 0.32) / 0.68) * 0.75 + 0.25);
        const lingerAlpha = inSwing ? 1.0 : Math.max(0.0, 1.0 - tLinger);
        const pal = SWIPE_PALETTE_DEFS[a.isCrit ? 'gold' : (cfg.palette || 'gold')] || SWIPE_PALETTE_DEFS.gold;
        if (rig.uniforms) {
            const wantAdd = cfg.s5 !== false;
            const targetBlend = wantAdd ? THREE.AdditiveBlending : THREE.NormalBlending;
            if (rig.mat.blending !== targetBlend) { rig.mat.blending = targetBlend; rig.mat.needsUpdate = true; }
            rig.uniforms.uStep4Fade.value = cfg.s4 !== false ? 1.0 : 0.0;
            rig.uniforms.uStep5Slash.value = wantAdd ? 1.0 : 0.0;
            rig.uniforms.uTileRepeat.value = cfg.tileRepeat ?? 2.2;
            rig.uniforms.uPan.value = panProgress;
            rig.uniforms.uErosion.value = erosionVal;
            rig.uniforms.uHdrBoost.value = a.hdrBoost;
            rig.uniforms.uLingerFade.value = wantAdd ? Math.max(0.0, 1.0 - tLinger * 0.65) : lingerAlpha;
            rig.uniforms.uOpacityScale.value = Math.min(2.0, Math.max(0.0, cfg.opacityScale ?? 1.0));
            rig.uniforms.uColorCore.value.setHex(pal.core);
            rig.uniforms.uColorMid.value.setHex(pal.mid);
            rig.uniforms.uColorEdge.value.setHex(pal.edge);
        } else if (rig.mat) {
            rig.mat.color.setHex(pal.mid);
            rig.mat.opacity = 0.78 * lingerAlpha * (cfg.opacityScale ?? 1.0);
        }
        rig.mesh.visible = true;
        if (rig.windMesh && rig.windUniforms) {
            rig.windUniforms.uWindPan.value = panProgress;
            rig.windUniforms.uWindErosion.value = Math.min(1.0, erosionVal * 1.15);
            rig.windUniforms.uWindFade.value = lingerAlpha * (cfg.opacityScale ?? 1.0);
            rig.windUniforms.uColorMid.value.setHex(pal.mid);
            rig.windUniforms.uColorCore.value.setHex(pal.core);
            rig.windMesh.visible = cfg.s5 !== false;
        }
        if (Array.isArray(rig.sparks)) {
            if (!a.sparksSpawned && tSwing >= 0.20) {
                a.sparksSpawned = true;
                for (let k = 0; k < rig.sparks.length; k++) {
                    const sp = rig.sparks[k], u = (k + 0.5) / rig.sparks.length;
                    const ang = a.startAng + (a.endAng - a.startAng) * u, r = (1.35 + (k % 3) * 0.14) * reach;
                    const cosA = Math.cos(ang), sinA = Math.sin(ang);
                    const tanX = sinA * a.swingDir, tanZ = cosA * a.swingDir, spd = 2.4 + (k % 4) * 0.65;
                    sp.mesh.position.set(r * cosA, (k % 2 === 0 ? 0.03 : -0.03), -r * sinA);
                    sp.mesh.rotation.y = Math.atan2(tanX, tanZ);
                    sp.mesh.material.color.setHex(k % 2 === 0 ? pal.core : pal.mid);
                    sp.vel.set(tanX * spd, ((k % 3) - 1) * 0.45, tanZ * spd);
                    sp.life = 0; sp.maxLife = 0.22; sp.mesh.visible = true;
                }
            }
            for (let k = 0; k < rig.sparks.length; k++) {
                const sp = rig.sparks[k];
                if (!sp.mesh.visible) continue;
                sp.life += dt;
                if (sp.life >= sp.maxLife) { sp.mesh.visible = false; continue; }
                sp.mesh.position.addScaledVector(sp.vel, dt);
                sp.mesh.material.opacity = 0.92 * (1.0 - sp.life / sp.maxLife);
            }
        }
        if (rig.impactLineMesh) {
            if (!a.impactFired && tSwing >= a.impactAt) {
                a.impactFired = true; a.impactTimer = 0.13;
                const impAng = a.startAng + (a.endAng - a.startAng) * a.impactAt, rImp = 1.48 * reach;
                rig.impactLineMesh.position.set(rImp * Math.cos(impAng), 0.01, -rImp * Math.sin(impAng));
                rig.impactLineMesh.rotation.set(-Math.PI * 0.5, 0, impAng);
                rig.impactLineMesh.scale.set(a.isCrit ? 1.45 : 1.0, reach * (a.isCrit ? 1.35 : 1.0), 1);
                rig.impactLineMesh.material.color.setHex(pal.core);
                rig.impactLineMesh.visible = true;
            }
            if (a.impactTimer > 0) {
                a.impactTimer = Math.max(0, a.impactTimer - dt);
                const pImp = a.impactTimer / 0.13;
                rig.impactLineMesh.material.opacity = pImp * 0.95;
                rig.impactLineMesh.visible = pImp > 0.02;
            } else { rig.impactLineMesh.visible = false; }
        }
    },
    buildTaperedRibbon(THREE, points, radii, camera, colorHex, opacity = 1.0) {
        if (!THREE || !points || points.length < 2) return null;
        const verts = [], indices = [], camDir = new THREE.Vector3();
        if (camera?.getWorldDirection) camera.getWorldDirection(camDir);
        else camDir.set(0, 0, -1);
        for (let i = 0; i < points.length; i++) {
            const p = points[i], next = points[Math.min(i + 1, points.length - 1)], prev = points[Math.max(i - 1, 0)];
            const tan = next.clone().sub(prev);
            if (tan.lengthSq() < 1e-6) tan.set(0, 1, 0); else tan.normalize();
            const side = new THREE.Vector3().crossVectors(tan, camDir);
            if (side.lengthSq() < 1e-6) side.set(1, 0, 0); else side.normalize();
            side.multiplyScalar(radii[i]);
            verts.push(p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z);
            if (i < points.length - 1) { const b = i * 2; indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        geo.setIndex(indices);
        return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
            color: colorHex, transparent: true, opacity, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
        }));
    },
    spawnLightningBolt(THREE, scene, camera, startPos, endPos, opts = {}) {
        if (!THREE || !scene || !startPos || !endPos) return null;
        const sVec = startPos.isVector3 ? startPos.clone() : new THREE.Vector3(startPos.x || 0, startPos.y || 0, startPos.z || 0);
        const eVec = endPos.isVector3 ? endPos.clone() : new THREE.Vector3(endPos.x || 0, endPos.y || 0, endPos.z || 0);
        const axis = eVec.clone().sub(sVec);
        const perpA = new THREE.Vector3(-axis.z, 0, axis.x);
        if (perpA.lengthSq() < 0.01) perpA.set(1, 0, 0); else perpA.normalize();
        const perpB = new THREE.Vector3().crossVectors(axis, perpA).normalize();
        const frames = [], segs = 8;
        for (let f = 0; f < 5; f++) {
            const fg = new THREE.Group(), fade = 1 - f / 5, pts = [], bends = [];
            for (let i = 0; i <= segs; i++) {
                const t = i / segs, base = sVec.clone().lerp(eVec, t), amp = Math.sin(t * Math.PI) * 0.62;
                if (i > 0 && i < segs) {
                    const sign = i % 2 === 0 ? 1 : -1;
                    base.addScaledVector(perpA, sign * (0.55 + Math.random() * 0.6) * amp).addScaledVector(perpB, (Math.random() - 0.5) * amp * 0.7);
                    bends.push(1.5);
                } else bends.push(0.45);
                pts.push(base);
            }
            const chunks = f < 3 ? [{ pts, bends }] : pts.slice(0, -1).map((_, i) => i % 2 === 0 ? { pts: [pts[i], pts[i + 1]], bends: [bends[i], bends[i + 1]] } : null).filter(Boolean);
            for (const ch of chunks) {
                const bw = f === 0 ? 0.09 : 0.06 * fade, radii = ch.bends.map(b => bw * b);
                const m4 = this.buildTaperedRibbon(THREE, ch.pts, radii.map(r => r * 4.2), camera, 0x1d4ed8, 0.2 * fade); if (m4) fg.add(m4);
                const m5 = this.buildTaperedRibbon(THREE, ch.pts, radii.map(r => r * 2.1), camera, 0x38bdf8, 0.48 * fade); if (m5) fg.add(m5);
                const m1 = this.buildTaperedRibbon(THREE, ch.pts, radii, camera, 0x60a5fa, 0.85 * fade); if (m1) fg.add(m1);
                const m7 = this.buildTaperedRibbon(THREE, ch.pts, radii.map(r => r * 0.48), camera, 0xffffff, 0.98 * fade); if (m7) fg.add(m7);
            }
            fg.visible = (f === 0);
            scene.add(fg);
            frames.push(fg);
        }
        let flashLight = null;
        if (opts.withLight !== false && THREE.PointLight) {
            flashLight = new THREE.PointLight(0x7dd3fc, 3.4, 9);
            flashLight.position.copy(eVec).add(new THREE.Vector3(0, 0.8, 0));
            scene.add(flashLight);
        }
        return { frames, flashLight, timer: 0, frameDuration: 0.05 };
    },
    stepLightningBolts(scene, bolts, dt) {
        if (!scene || !Array.isArray(bolts)) return;
        for (let i = bolts.length - 1; i >= 0; i--) {
            const lb = bolts[i];
            lb.timer += dt;
            const fIdx = Math.floor(lb.timer / lb.frameDuration);
            if (lb.flashLight) lb.flashLight.intensity = Math.max(0, 3.4 * (1 - lb.timer * 7));
            if (fIdx >= lb.frames.length) {
                lb.frames.forEach(fg => scene.remove(fg));
                if (lb.flashLight) scene.remove(lb.flashLight);
                bolts.splice(i, 1);
            } else {
                lb.frames.forEach((fg, idx) => { fg.visible = (idx === fIdx); });
            }
        }
    },
    spawnShockwave(THREE, scene, pos, maxRadius = 2.2, colorHex = 0xf97316) {
        if (!THREE || !scene || !pos) return null;
        const geo = new THREE.RingGeometry(0.15, 0.34, 28);
        const mat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(pos.x || 0, (pos.y ?? 0) + 0.06, pos.z || 0);
        scene.add(mesh);
        return { mesh, life: 0, duration: 0.28, maxRadius };
    },
    stepShockwaves(scene, list, dt) {
        if (!scene || !Array.isArray(list)) return;
        for (let i = list.length - 1; i >= 0; i--) {
            const sw = list[i];
            sw.life += dt;
            const p = sw.life / sw.duration;
            if (p >= 1) { scene.remove(sw.mesh); list.splice(i, 1); }
            else {
                const s = 1 + p * sw.maxRadius * 3;
                sw.mesh.scale.set(s, s, 1);
                sw.mesh.material.opacity = 0.88 * (1 - p);
            }
        }
    },
    applyActorHitJuice(meshGroup, opts = {}) {
        if (!meshGroup?.userData) return;
        const ud = meshGroup.userData;
        if (!ud._hitJuice) {
            const baseScale = meshGroup.scale ? { x: meshGroup.scale.x, y: meshGroup.scale.y, z: meshGroup.scale.z } : { x: 1, y: 1, z: 1 };
            ud._hitJuice = { flashTimer: 0, squashTimer: 0, flinchTilt: 0, baseScale, mats: [] };
            if (typeof meshGroup.traverse === 'function') {
                meshGroup.traverse((ch) => {
                    if (ch.isMesh && ch.material && ch.material.emissive && !ud._hitJuice.mats.includes(ch.material)) {
                        ud._hitJuice.mats.push(ch.material);
                    }
                });
            }
        }
        const hj = ud._hitJuice;
        if (opts.flash !== false) {
            hj.flashTimer = opts.flashDur ?? 0.11;
            for (const m of hj.mats) {
                if (m._origEmissiveHex === undefined) m._origEmissiveHex = m.emissive.getHex();
                m.emissive.setHex(opts.flashHex ?? 0xffffff);
            }
        }
        if (opts.squash !== false) hj.squashTimer = opts.squashDur ?? 0.13;
        hj.flinchTilt = Math.max(hj.flinchTilt, opts.flinch ?? 0.34);
    },
    stepActorHitJuice(meshGroup, dt) {
        const hj = meshGroup?.userData?._hitJuice;
        if (!hj) return;
        if (hj.flashTimer > 0) {
            hj.flashTimer = Math.max(0, hj.flashTimer - dt);
            if (hj.flashTimer <= 0) {
                for (const m of hj.mats) m.emissive.setHex(m._origEmissiveHex ?? 0x000000);
            }
        }
        if (hj.flinchTilt > 0.001) {
            hj.flinchTilt *= Math.exp(-12 * dt);
            if (meshGroup.rotation) meshGroup.rotation.x = -hj.flinchTilt;
        } else if (hj.flinchTilt !== 0) {
            hj.flinchTilt = 0;
            if (meshGroup.rotation) meshGroup.rotation.x = 0;
        }
        if (meshGroup.scale) {
            const bs = hj.baseScale;
            if (hj.squashTimer > 0) {
                hj.squashTimer = Math.max(0, hj.squashTimer - dt);
                meshGroup.scale.set(bs.x * 1.18, bs.y * 0.80, bs.z * 1.18);
            } else {
                meshGroup.scale.set(
                    bs.x + (meshGroup.scale.x - bs.x) * Math.exp(-14 * dt),
                    bs.y + (meshGroup.scale.y - bs.y) * Math.exp(-14 * dt),
                    bs.z + (meshGroup.scale.z - bs.z) * Math.exp(-14 * dt)
                );
            }
        }
    },
    createAnimeImpactOverlay(THREE, canvasEl) {
        const state = { active: false, timer: 0, duration: 0.14, sx: 0.5, sy: 0.5, spikes: [], motif: 'crest' };
        return {
            state,
            trigger(camera, worldHitPos, motif = 'crest') {
                if (!canvasEl || !camera || !worldHitPos) return;
                const v = worldHitPos.isVector3 ? worldHitPos.clone() : new THREE.Vector3(worldHitPos.x || 0, worldHitPos.y ?? 1.0, worldHitPos.z || 0);
                if (typeof v.project === 'function') v.project(camera);
                state.sx = (v.x * 0.5 + 0.5) * (canvasEl.width || 1280);
                state.sy = (-v.y * 0.5 + 0.5) * (canvasEl.height || 720);
                state.active = true; state.timer = 0; state.motif = motif;
                state.spikes = [];
                for (let i = 0; i < 40; i++) {
                    const ang = (i / 40) * Math.PI * 2 + (Math.random() - 0.5) * 0.09;
                    state.spikes.push({ ang, innerR: 75 + Math.random() * 80, spread: 0.035 + Math.random() * 0.06, isRed: i % 9 === 0 });
                }
            },
            step(dt) {
                const ctx = canvasEl?.getContext?.('2d');
                if (!ctx || typeof ctx.clearRect !== 'function') { state.active = false; return; }
                ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
                if (!state.active) return;
                state.timer += dt;
                const progress = state.timer / state.duration;
                if (progress >= 1) { state.active = false; return; }
                const inv = progress > 0.48;
                ctx.fillStyle = inv ? 'rgba(0,0,0,0.42)' : 'rgba(255,255,255,0.48)';
                ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);
                const maxR = Math.hypot(canvasEl.width, canvasEl.height);
                const spikeCol = inv ? '#ffffff' : '#090d16';
                if (typeof ctx.beginPath === 'function') {
                    for (const sp of state.spikes) {
                        ctx.beginPath();
                        ctx.moveTo(state.sx + Math.cos(sp.ang) * sp.innerR, state.sy + Math.sin(sp.ang) * sp.innerR);
                        ctx.lineTo(state.sx + Math.cos(sp.ang - sp.spread) * maxR, state.sy + Math.sin(sp.ang - sp.spread) * maxR);
                        ctx.lineTo(state.sx + Math.cos(sp.ang + sp.spread) * maxR, state.sy + Math.sin(sp.ang + sp.spread) * maxR);
                        ctx.closePath();
                        ctx.fillStyle = sp.isRed ? '#ef4444' : spikeCol;
                        ctx.fill();
                    }
                    if (progress > 0.34 && progress < 0.70) {
                        ctx.save?.(); ctx.translate?.(state.sx, state.sy);
                        ctx.fillStyle = inv ? '#ffffff' : '#090d16';
                        ctx.rotate?.(-0.45);
                        ctx.beginPath(); ctx.moveTo(-150, 0); ctx.lineTo(0, -22); ctx.lineTo(150, 0); ctx.lineTo(0, 22); ctx.closePath(); ctx.fill();
                        ctx.restore?.();
                    }
                }
            }
        };
    }
};

export default CombatVfxEngine;
