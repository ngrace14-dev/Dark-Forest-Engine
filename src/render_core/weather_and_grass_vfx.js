// ============================================================================
// Dark Forest Engine - Shared GPU Grass, 5-Step Barrel Explosion & 7-Mode Weather
// File: src/render_core/weather_and_grass_vfx.js
// ============================================================================

export const WEATHER_MODES = Object.freeze(['clear', 'rain', 'storm', 'hail', 'snow', 'fog', 'wind', 'heat']);

export const WEATHER_AND_GRASS_DEFAULTS = Object.freeze({
    weatherMode: 'clear',
    weatherIntensity: 1.0,
    audioEnabled: false,
    explosionSize: 1.2,
    explosionBrightness: 1.5,
    explosionColor: '#ff7a1a',
    windStrength: 1.05,
    windSpeed: 1.15,
    windDirection: 45,
    windTurbulence: 1.0,
    windViz: false,
    grassLength: 1.05,
    grassWidth: 0.085,
    grassBend: 0.45,
    showTileGrid: false
});

export function getSharedStudioAudioCtx() {
    if (typeof window === 'undefined') return null;
    if (window.__dfAudioError) return null;
    try {
        if (!window.__dfSharedAudioCtx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            window.__dfSharedAudioCtx = new AC();
        }
        if (window.__dfSharedAudioCtx.state === 'suspended') {
            window.__dfSharedAudioCtx.resume().catch(() => {});
        }
        return window.__dfSharedAudioCtx;
    } catch (_) {
        window.__dfAudioError = true;
        return null;
    }
}

export function createWeatherAudioEngine() {
    return {
        ctx: null, masterGain: null, noiseGain: null, noiseFilter: null, cicadaGain: null,
        init() {
            if (this.ctx || typeof window === 'undefined') return;
            const shared = getSharedStudioAudioCtx();
            if (!shared) return;
            this.ctx = shared;
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.0;
            this.masterGain.connect(this.ctx.destination);

            const bufLen = this.ctx.sampleRate * 2;
            const buffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            let b0 = 0, b1 = 0, b2 = 0;
            for (let i = 0; i < bufLen; i++) {
                const w = Math.random() * 2 - 1;
                b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.950 * b2 + w * 0.048;
                data[i] = (b0 + b1 + b2 + w * 0.18) * 0.5;
            }
            const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
            this.noiseFilter = this.ctx.createBiquadFilter(); this.noiseFilter.type = 'bandpass'; this.noiseFilter.frequency.value = 900; this.noiseFilter.Q.value = 0.7;
            this.noiseGain = this.ctx.createGain(); this.noiseGain.gain.value = 0.0;
            src.connect(this.noiseFilter).connect(this.noiseGain).connect(this.masterGain);
            src.start();

            const osc = this.ctx.createOscillator(), lfo = this.ctx.createOscillator(), lfoG = this.ctx.createGain();
            osc.type = 'sawtooth'; osc.frequency.value = 4200; lfo.frequency.value = 18; lfoG.gain.value = 260;
            lfo.connect(lfoG).connect(osc.frequency);
            const cf = this.ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 4400; cf.Q.value = 4.0;
            this.cicadaGain = this.ctx.createGain(); this.cicadaGain.gain.value = 0.0;
            osc.connect(cf).connect(this.cicadaGain).connect(this.masterGain);
            osc.start(); lfo.start();
        },
        updateAmbient(mode, intensity, enabled) {
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            this.masterGain.gain.setTargetAtTime(enabled ? 0.35 : 0.0, now, 0.12);
            let nGain = 0, nFreq = 800, nQ = 0.7, cGain = 0;
            if (mode === 'rain') { nGain = 0.32 * intensity; nFreq = 1600; nQ = 0.6; }
            else if (mode === 'storm') { nGain = 0.52 * intensity; nFreq = 1200; nQ = 0.5; }
            else if (mode === 'wind') { nGain = 0.45 * intensity; nFreq = 420; nQ = 1.6; }
            else if (mode === 'snow') { nGain = 0.12 * intensity; nFreq = 520; nQ = 1.1; }
            else if (mode === 'fog') { nGain = 0.08 * intensity; nFreq = 260; nQ = 1.4; }
            else if (mode === 'heat') { cGain = 0.045 * intensity; }
            this.noiseGain.gain.setTargetAtTime(nGain, now, 0.2);
            this.noiseFilter.frequency.setTargetAtTime(nFreq, now, 0.2);
            this.noiseFilter.Q.setTargetAtTime(nQ, now, 0.2);
            this.cicadaGain.gain.setTargetAtTime(cGain, now, 0.25);
        },
        playThunder(enabled) {
            if (!this.ctx || !enabled) return;
            const now = this.ctx.currentTime, dur = 2.6, buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1.0 - i / d.length, 1.8);
            const src = this.ctx.createBufferSource(); src.buffer = buf;
            const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(140, now); lp.frequency.exponentialRampToValueAtTime(38, now + dur);
            const g = this.ctx.createGain(); g.gain.setValueAtTime(0.9, now); g.gain.exponentialRampToValueAtTime(0.01, now + dur);
            src.connect(lp).connect(g).connect(this.masterGain); src.start(now);
        },
        playHailClack(enabled) {
            if (!this.ctx || !enabled || Math.random() > 0.22) return;
            const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
            osc.type = 'triangle'; osc.frequency.setValueAtTime(1400 + Math.random() * 1400, now); osc.frequency.exponentialRampToValueAtTime(400, now + 0.04);
            g.gain.setValueAtTime(0.14, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
            osc.connect(g).connect(this.masterGain); osc.start(now); osc.stop(now + 0.05);
        },
        playAnticipation() {
            this.init(); if (!this.ctx) return; if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
            const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain(), lp = this.ctx.createBiquadFilter();
            osc.type = 'sawtooth'; osc.frequency.setValueAtTime(120, now); osc.frequency.exponentialRampToValueAtTime(520, now + 0.34);
            g.gain.setValueAtTime(0.02, now); g.gain.linearRampToValueAtTime(0.16, now + 0.32); g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
            lp.type = 'lowpass'; lp.frequency.value = 900;
            osc.connect(lp).connect(g).connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.37);
        },
        playExplosion(size = 1.2) {
            this.init(); if (!this.ctx) return; if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
            const now = this.ctx.currentTime, vol = Math.min(0.85, 0.45 + size * 0.16);
            const crackDur = 0.22, crackBuf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * crackDur), this.ctx.sampleRate), cd = crackBuf.getChannelData(0);
            for (let i = 0; i < cd.length; i++) cd[i] = (Math.random() * 2 - 1) * Math.pow(1.0 - i / cd.length, 3.2);
            const crackSrc = this.ctx.createBufferSource(); crackSrc.buffer = crackBuf;
            const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
            const cg = this.ctx.createGain(); cg.gain.setValueAtTime(vol * 0.9, now); cg.gain.exponentialRampToValueAtTime(0.001, now + crackDur);
            crackSrc.connect(hp).connect(cg).connect(this.ctx.destination); crackSrc.start(now);
            const subOsc = this.ctx.createOscillator(), sg = this.ctx.createGain();
            subOsc.type = 'sine'; subOsc.frequency.setValueAtTime(115, now + 0.02); subOsc.frequency.exponentialRampToValueAtTime(28, now + 0.75);
            sg.gain.setValueAtTime(vol * 1.05, now + 0.02); sg.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
            subOsc.connect(sg).connect(this.ctx.destination); subOsc.start(now + 0.02); subOsc.stop(now + 1.0);
            const boomDur = 1.65, boomBuf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * boomDur), this.ctx.sampleRate), bd = boomBuf.getChannelData(0);
            for (let i = 0; i < bd.length; i++) bd[i] = (Math.random() * 2 - 1) * Math.pow(1.0 - i / bd.length, 2.0);
            const boomSrc = this.ctx.createBufferSource(); boomSrc.buffer = boomBuf;
            const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(260, now + 0.02); lp.frequency.exponentialRampToValueAtTime(42, now + boomDur);
            const bg = this.ctx.createGain(); bg.gain.setValueAtTime(vol * 0.95, now + 0.02); bg.gain.exponentialRampToValueAtTime(0.001, now + boomDur);
            boomSrc.connect(lp).connect(bg).connect(this.ctx.destination); boomSrc.start(now + 0.02);
        }
    };
}

export const GLSL_WEATHER_NOISE = `
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float valueNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbmCloud(vec2 p) {
    float v = 0.0, amp = 0.55; mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 3; i++) { v += amp * valueNoise(p); p = rot * p * 2.03 + vec2(17.1, 31.7); amp *= 0.45; }
    return v;
}
`;

export function createGrassBladeGeo(THREE, segments, instanceCount, tileSize = 9.0) {
    if (!THREE?.BufferGeometry || !THREE?.InstancedBufferGeometry) return null;
    const baseGeo = new THREE.BufferGeometry();
    const positions = [], uvs = [], indices = [];
    for (let i = 0; i < segments; i++) {
        const v = i / segments;
        positions.push(-0.5, v, 0, 0.5, v, 0);
        uvs.push(0, v, 1, v);
    }
    positions.push(0.0, 1.0, 0); uvs.push(0.5, 1.0);
    for (let i = 0; i < segments - 1; i++) {
        const r0 = i * 2, r1 = (i + 1) * 2;
        indices.push(r0, r0 + 1, r1, r0 + 1, r1 + 1, r1);
    }
    const lastRow = (segments - 1) * 2, tipIdx = segments * 2;
    indices.push(lastRow, lastRow + 1, tipIdx);
    baseGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    baseGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    baseGeo.setIndex(indices);

    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.index = baseGeo.index;
    instGeo.attributes.position = baseGeo.attributes.position;
    instGeo.attributes.uv = baseGeo.attributes.uv;
    instGeo.instanceCount = instanceCount;
    const bladeIds = new Float32Array(instanceCount);
    for (let i = 0; i < instanceCount; i++) bladeIds[i] = i;
    instGeo.setAttribute('aBladeId', new THREE.InstancedBufferAttribute(bladeIds, 1));
    instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), tileSize * 2.0);
    return instGeo;
}

const GLSL_BLADE_COMPUTE = `
vec2 tileWorldCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
float tileBaseY = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).y;
vec2 seed = vec2(aBladeId * 0.3713, aBladeId * 0.9173) + tileWorldCenter * 1.37;
vec2 randPos = hash22(seed);
vec2 randProps = hash22(seed + vec2(43.17, 19.83));
float randYaw = hash12(seed + vec2(91.4, 7.2)) * 6.2831853;
vec2 localOffset = (randPos - 0.5) * uTileSize;
vec2 bladeWorldXZ = tileWorldCenter + localOffset;
float distToCam = length(cameraPosition.xz - bladeWorldXZ);
// Small Magic grass.js stochastic per-blade distance thinning (zero pop-in seam)
float gKeep = 1.0 - smoothstep(uFade.x, uFade.y, distToCam + (randProps.x - 0.5) * uFade.z);
float bladeHeight = uGrassLength * (0.62 + 0.72 * randProps.x) * gKeep;
float lodWiden = (1.0 + smoothstep(25.0, 65.0, distToCam) * 0.95) * uGrassWide;
float bladeWidth = uGrassWidth * (0.75 + 0.5 * randProps.y) * lodWiden * step(0.005, gKeep);
float h = uv.y;
float taper = pow(max(0.0, 1.0 - h), 0.72);
float xStrip = position.x * bladeWidth * taper;
float zCrease = abs(position.x) * bladeWidth * 0.35 * (1.0 - h);
float cy = cos(randYaw), sy = sin(randYaw);
vec2 bladeFacing = vec2(sy, cy), bladeRight = vec2(cy, -sy);
float naturalLean = uGrassBend * (0.45 + 0.9 * randProps.y) * bladeHeight;
float curveBend = naturalLean * h * h;
vec2 windDir = vec2(cos(uWindDir), sin(uWindDir));
vec2 windUV = bladeWorldXZ * (0.045 * uWindTurbulence) - windDir * (uTime * uWindSpeed * 0.55);
float gustCloud = fbmCloud(windUV);
float gustWave = smoothstep(0.22, 0.88, gustCloud);
float localFlutter = sin(uTime * (2.6 + uWindSpeed * 1.4) + randYaw * 3.0 + bladeWorldXZ.x * 0.7) * 0.16;
float windPush = uWindStrength * (0.28 + gustWave * 1.15 + localFlutter * 0.35);
float totalWindBend = windPush * bladeHeight * (h * h);
vec2 horizDisp = bladeFacing * curveBend + windDir * totalWindBend;
// Actor / spell grass parting (Small Magic uPush)
if (abs(uPushPos.w) > 0.001) {
    vec2 dvPush = bladeWorldXZ - uPushPos.xy;
    float dPush = length(dvPush);
    float pushAmt = (1.0 - smoothstep(0.0, max(0.2, uPushPos.z), dPush)) * uPushPos.w;
    horizDisp += (dvPush / max(0.05, dPush)) * (pushAmt * bladeHeight * h * h);
}
if (uShockwaveStrength > 0.001) {
    vec2 fromBlast = bladeWorldXZ - uExplosionPos.xz;
    float blastDist = length(fromBlast);
    float ringDelta = abs(blastDist - uShockwaveRadius);
    float ringMask = exp(-ringDelta * ringDelta * 0.16) * uShockwaveStrength;
    horizDisp += (fromBlast / max(0.05, blastDist)) * (ringMask * bladeHeight * 1.45 * h * h);
}
float bendMag = length(horizDisp);
float verticalDrop = min(bladeHeight * 0.65, (bendMag * bendMag) / max(0.35, bladeHeight * 2.2));
float yPos = max(0.0, h * bladeHeight - verticalDrop);
vec3 worldPos = vec3(
    bladeWorldXZ.x + bladeRight.x * xStrip + bladeFacing.x * zCrease + horizDisp.x,
    tileBaseY + yPos,
    bladeWorldXZ.y + bladeRight.y * xStrip + bladeFacing.y * zCrease + horizDisp.y
);
`;

export function createGpuGrassMaterials(THREE, opts = {}) {
    if (!THREE?.ShaderMaterial) return null;
    const customUniforms = {
        uTime: { value: 0 },
        uTileSize: { value: opts.tileSize ?? 9.0 },
        uGrassLength: { value: opts.grassLength ?? WEATHER_AND_GRASS_DEFAULTS.grassLength },
        uGrassWidth: { value: opts.grassWidth ?? WEATHER_AND_GRASS_DEFAULTS.grassWidth },
        uGrassBend: { value: opts.grassBend ?? WEATHER_AND_GRASS_DEFAULTS.grassBend },
        uWindStrength: { value: opts.windStrength ?? WEATHER_AND_GRASS_DEFAULTS.windStrength },
        uWindSpeed: { value: opts.windSpeed ?? WEATHER_AND_GRASS_DEFAULTS.windSpeed },
        uWindDir: { value: ((opts.windDirection ?? 45) * Math.PI) / 180 },
        uWindTurbulence: { value: opts.windTurbulence ?? 1.0 },
        uWindViz: { value: 0.0 },
        uSunDirection: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
        uSunColor: { value: new THREE.Color(0xfff1d6) },
        uSkyColor: { value: new THREE.Color(0x88b4d8) },
        uGroundColor: { value: new THREE.Color(0x28321c) },
        uLightIntensity: { value: 1.45 },
        uShadowStrength: { value: 0.75 },
        uShadowsEnabled: { value: 1.0 },
        uFogColor: { value: new THREE.Color(0x0f172a) },
        uFogDensity: { value: opts.fogDensity ?? 0.014 },
        uSnowAmount: { value: 0.0 },
        uWetness: { value: 0.0 },
        uLightningFlash: { value: 0.0 },
        uHeatShimmer: { value: 0.0 },
        uExplosionPos: { value: new THREE.Vector3(1.8, 0, 1.4) },
        uExplosionColor: { value: new THREE.Color(WEATHER_AND_GRASS_DEFAULTS.explosionColor) },
        uExplosionLight: { value: 0.0 },
        uShockwaveRadius: { value: 0.0 },
        uShockwaveStrength: { value: 0.0 },
        uFade: { value: new THREE.Vector4(opts.fadeStart ?? 28.0, opts.fadeEnd ?? 56.0, opts.fadeSpread ?? 14.0, 0.0) },
        uGrassWide: { value: opts.grassWide ?? 1.0 },
        uPushPos: { value: new THREE.Vector4(0, 0, 1.35, 0.0) }
    };
    const mainUniforms = THREE.UniformsUtils ? THREE.UniformsUtils.merge([THREE.UniformsLib.lights, customUniforms]) : customUniforms;

    const vertexShader = `
        #include <common>
        #include <shadowmap_pars_vertex>
        attribute float aBladeId;
        uniform float uTime, uTileSize, uGrassLength, uGrassWidth, uGrassBend, uGrassWide;
        uniform float uWindStrength, uWindSpeed, uWindDir, uWindTurbulence, uHeatShimmer;
        uniform vec3 uExplosionPos; uniform float uShockwaveRadius, uShockwaveStrength;
        uniform vec4 uFade, uPushPos;
        varying float vHeightFrac, vGust, vColorVar;
        varying vec3 vNormalWorld, vWorldPos;
        ${GLSL_WEATHER_NOISE}
        void main() {
            ${GLSL_BLADE_COMPUTE}
            if (gKeep <= 0.005) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
            vec4 earlyClip = projectionMatrix * viewMatrix * vec4(bladeWorldXZ.x, tileBaseY + 0.35, bladeWorldXZ.y, 1.0);
            float clipPad = 1.65 * projectionMatrix[0][0];
            if (abs(earlyClip.x) > earlyClip.w + clipPad || abs(earlyClip.y) > earlyClip.w + 1.65 * projectionMatrix[1][1]) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
            vec3 tangentUp = normalize(vec3(horizDisp.x * 1.4, max(0.25, bladeHeight), horizDisp.y * 1.4));
            vec3 bladeSide = vec3(bladeRight.x, 0.0, bladeRight.y);
            vec3 baseNormal = normalize(cross(bladeSide, tangentUp));
            vHeightFrac = h; vGust = gustWave; vColorVar = randProps.x;
            vNormalWorld = normalize(baseNormal + bladeSide * (position.x * 0.65));
            vWorldPos = worldPos;
            vec4 worldPosition = vec4(worldPos, 1.0);
            if (uHeatShimmer > 0.01) worldPosition.x += sin(worldPos.y * 12.0 - uTime * 9.5 + worldPos.x * 3.0) * 0.035 * uHeatShimmer * h;
            gl_Position = projectionMatrix * viewMatrix * worldPosition;
            #if NUM_DIR_LIGHT_SHADOWS > 0
              vDirectionalShadowCoord[0] = directionalShadowMatrix[0] * worldPosition;
            #endif
        }
    `;


    const fragmentShader = `
        #include <common>
        #include <packing>
        #include <shadowmap_pars_fragment>
        uniform float uTime, uWindSpeed, uWindDir, uWindViz, uLightIntensity, uShadowStrength, uShadowsEnabled;
        uniform float uFogDensity, uSnowAmount, uWetness, uLightningFlash, uHeatShimmer, uExplosionLight;
        uniform vec3 uSunDirection, uSunColor, uSkyColor, uGroundColor, uFogColor, uExplosionPos, uExplosionColor;
        varying float vHeightFrac, vGust, vColorVar;
        varying vec3 vNormalWorld, vWorldPos;
        ${GLSL_WEATHER_NOISE}
        void main() {
            vec3 N = normalize(gl_FrontFacing ? vNormalWorld : -vNormalWorld);
            vec3 L = normalize(uSunDirection), V = normalize(cameraPosition - vWorldPos);
            vec3 colRoot = vec3(0.06, 0.09, 0.03);
            vec3 colMid = mix(vec3(0.18, 0.27, 0.08), vec3(0.27, 0.30, 0.09), vColorVar);
            vec3 colTip = mix(vec3(0.56, 0.50, 0.16), vec3(0.76, 0.64, 0.24), vColorVar);
            vec3 albedo = mix(colRoot, colMid, smoothstep(0.0, 0.55, vHeightFrac));
            albedo = mix(albedo, colTip, smoothstep(0.45, 1.0, vHeightFrac));
            if (uHeatShimmer > 0.01) albedo = mix(albedo, vec3(0.76, 0.58, 0.22), uHeatShimmer * 0.28 * vHeightFrac);
            albedo *= mix(1.0, 0.78, uWetness * 0.65);
            if (uSnowAmount > 0.01) albedo = mix(albedo, vec3(0.90, 0.94, 0.99), smoothstep(0.15, 0.85, uSnowAmount * (0.65 + 0.55 * vHeightFrac + 0.2 * vColorVar)) * 0.88);
            if (uWindViz > 0.5) albedo = mix(albedo, mix(vec3(0.05, 0.25, 0.28), vec3(0.20, 0.95, 0.90), vGust), vGust * 0.78);
            float realShadow = 1.0;
            #if NUM_DIR_LIGHT_SHADOWS > 0
              if (uShadowsEnabled > 0.5) {
                  DirectionalLightShadow dirShadow = directionalLightShadows[0];
                  realShadow = getShadow(directionalShadowMap[0], dirShadow.shadowMapSize, dirShadow.shadowIntensity, dirShadow.shadowBias, dirShadow.shadowRadius, vDirectionalShadowCoord[0]);
              }
            #endif
            vec2 cloudDir = vec2(cos(uWindDir), sin(uWindDir));
            float cloudShadow = mix(1.0, smoothstep(0.28, 0.75, fbmCloud(vWorldPos.xz * 0.022 - cloudDir * (uTime * uWindSpeed * 0.18))) * 0.55 + 0.45, uShadowsEnabled * 0.55);
            float combinedShadow = mix(1.0, realShadow * cloudShadow, uShadowStrength);
            float wrapDiffuse = clamp((dot(N, L) + 0.42) / 1.42, 0.0, 1.0);
            float sss = pow(clamp(dot(V, -L), 0.0, 1.0), 3.0) * (0.35 + 0.65 * vHeightFrac) * 0.85;
            float spec = pow(max(dot(N, normalize(L + V)), 0.0), mix(28.0, 56.0, uWetness)) * vHeightFrac * mix(0.28, 0.72, uWetness);
            float rootAO = mix(0.26, 1.0, pow(vHeightFrac, 0.65));
            vec3 hemiAmbient = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5) * 0.52;
            vec3 litColor = albedo * (hemiAmbient + uSunColor * uLightIntensity * (wrapDiffuse + sss) * combinedShadow) * rootAO + uSunColor * uLightIntensity * spec * combinedShadow * rootAO;
            litColor += albedo * vec3(0.75, 0.88, 1.0) * uLightningFlash * 1.35;
            if (uExplosionLight > 0.01) {
                float dExp = length(vWorldPos - uExplosionPos);
                litColor += (albedo * 0.75 + uExplosionColor * 0.35) * uExplosionColor * uExplosionLight * (1.0 / (1.0 + dExp * dExp * 0.025)) * (0.45 + 0.55 * vHeightFrac);
            }
            float dist = length(cameraPosition - vWorldPos);
            litColor = mix(litColor, uFogColor, clamp(1.0 - exp(-pow(dist * uFogDensity, 2.0)), 0.0, 1.0));
            gl_FragColor = vec4(litColor, 1.0);
        }
    `;
    const mainMat = new THREE.ShaderMaterial({ uniforms: mainUniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, lights: true });
    const depthMat = new THREE.ShaderMaterial({
        uniforms: { uTime: mainUniforms.uTime, uTileSize: mainUniforms.uTileSize, uGrassLength: mainUniforms.uGrassLength, uGrassWidth: mainUniforms.uGrassWidth, uGrassBend: mainUniforms.uGrassBend, uGrassWide: mainUniforms.uGrassWide, uFade: mainUniforms.uFade, uPushPos: mainUniforms.uPushPos, uWindStrength: mainUniforms.uWindStrength, uWindSpeed: mainUniforms.uWindSpeed, uWindDir: mainUniforms.uWindDir, uWindTurbulence: mainUniforms.uWindTurbulence, uExplosionPos: mainUniforms.uExplosionPos, uShockwaveRadius: mainUniforms.uShockwaveRadius, uShockwaveStrength: mainUniforms.uShockwaveStrength },
        vertexShader: `attribute float aBladeId; uniform float uTime, uTileSize, uGrassLength, uGrassWidth, uGrassBend, uGrassWide, uWindStrength, uWindSpeed, uWindDir, uWindTurbulence, uShockwaveRadius, uShockwaveStrength; uniform vec3 uExplosionPos; uniform vec4 uFade, uPushPos; ${GLSL_WEATHER_NOISE} void main() { ${GLSL_BLADE_COMPUTE} if (gKeep <= 0.005) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0); }`,
        fragmentShader: `#include <packing>\nvoid main() { gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }`,
        side: THREE.DoubleSide
    });
    const planarShadowMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: mainUniforms.uTime, uTileSize: mainUniforms.uTileSize,
            uGrassLength: mainUniforms.uGrassLength, uGrassWidth: mainUniforms.uGrassWidth, uGrassBend: mainUniforms.uGrassBend, uGrassWide: mainUniforms.uGrassWide,
            uFade: mainUniforms.uFade, uPushPos: mainUniforms.uPushPos,
            uWindStrength: mainUniforms.uWindStrength, uWindSpeed: mainUniforms.uWindSpeed, uWindDir: mainUniforms.uWindDir, uWindTurbulence: mainUniforms.uWindTurbulence,
            uExplosionPos: mainUniforms.uExplosionPos, uShockwaveRadius: mainUniforms.uShockwaveRadius, uShockwaveStrength: mainUniforms.uShockwaveStrength,
            uSunDirection: mainUniforms.uSunDirection,
            uShadowColor: { value: new THREE.Color(opts.planarShadowColor ?? 0x050811) },
            uShadowOpacity: { value: opts.planarShadowOpacity ?? 0.34 },
            uZBias: { value: opts.planarShadowZBias ?? 0.014 }
        },
        vertexShader: `
            attribute float aBladeId;
            uniform float uTime, uTileSize, uGrassLength, uGrassWidth, uGrassBend, uGrassWide, uWindStrength, uWindSpeed, uWindDir, uWindTurbulence, uShockwaveRadius, uShockwaveStrength, uZBias;
            uniform vec3 uExplosionPos, uSunDirection; uniform vec4 uFade, uPushPos;
            ${GLSL_WEATHER_NOISE}
            void main() {
                ${GLSL_BLADE_COMPUTE}
                if (gKeep <= 0.005) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
                vec3 N = vec3(0.0, 1.0, 0.0);
                vec3 L = -normalize(uSunDirection);
                float signedDist = worldPos.y - tileBaseY;
                float denom = min(dot(L, N), -0.15);
                vec3 planarOffset = (signedDist >= 0.0) ? L * (-signedDist / denom) : N * (-signedDist);
                worldPos += planarOffset + N * uZBias;
                gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
            }
        `,
        fragmentShader: `uniform vec3 uShadowColor; uniform float uShadowOpacity; void main() { gl_FragColor = vec4(uShadowColor, uShadowOpacity); }`,
        transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
        stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc ?? 517,
        stencilWriteMask: 0xff, stencilFuncMask: 0xff,
        stencilFail: THREE.KeepStencilOp ?? 7680, stencilZFail: THREE.KeepStencilOp ?? 7680, stencilZPass: THREE.ReplaceStencilOp ?? 7681
    });
    planarShadowMat.userData.isPlanarShadowMaterial = true;
    return { mainMat, depthMat, planarShadowMat };
}


export function createGpuGrassField(THREE, scene, opts = {}) {
    if (!THREE || !scene) return null;
    const gridDim = opts.gridDim ?? 7;
    const tileSize = opts.tileSize ?? 9.0;
    const bladesHighLOD = opts.bladesHighLOD ?? 1600;
    const bladesLowLOD = opts.bladesLowLOD ?? 420;
    const lodDistance = opts.lodDistance ?? 32.0;
    const sampleHeight = opts.sampleHeight || (() => 0);
    const isBlockedTile = opts.isBlockedTile || (() => false);
    let usePlanarShadows = opts.planarShadows !== false;

    const geoHighLOD = createGrassBladeGeo(THREE, 5, bladesHighLOD, tileSize);
    const geoLowLOD = createGrassBladeGeo(THREE, 2, bladesLowLOD, tileSize);
    const geoShadowLOD = createGrassBladeGeo(THREE, 1, bladesLowLOD, tileSize);
    const mats = createGpuGrassMaterials(THREE, { ...opts, tileSize });
    if (!geoHighLOD || !geoLowLOD || !mats) return null;

    const group = new THREE.Group();
    group.name = 'gpu_instanced_grass_field';
    const tiles = [], halfGrid = Math.floor(gridDim / 2);
    const outlineGeo = THREE.EdgesGeometry ? new THREE.EdgesGeometry(new THREE.BoxGeometry(tileSize * 0.98, 0.12, tileSize * 0.98)) : null;
    const matHighGrid = new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 });
    const matLowGrid = new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.75 });

    for (let gx = -halfGrid; gx <= halfGrid; gx++) {
        for (let gz = -halfGrid; gz <= halfGrid; gz++) {
            const cx = gx * tileSize, cz = gz * tileSize;
            if (isBlockedTile(cx, cz)) continue;
            const cy = sampleHeight(cx, cz);
            const mesh = new THREE.Mesh(geoHighLOD, mats.mainMat);
            mesh.position.set(cx, cy, cz); mesh.frustumCulled = false;
            mesh.castShadow = !usePlanarShadows; mesh.receiveShadow = true; mesh.customDepthMaterial = mats.depthMat;
            group.add(mesh);

            let shadowMesh = null;
            if (geoShadowLOD && mats.planarShadowMat) {
                shadowMesh = new THREE.Mesh(geoShadowLOD, mats.planarShadowMat);
                shadowMesh.position.set(cx, cy, cz); shadowMesh.frustumCulled = false;
                shadowMesh.castShadow = false; shadowMesh.receiveShadow = false; shadowMesh.renderOrder = 2;
                shadowMesh.visible = usePlanarShadows; shadowMesh.userData.isPlanarShadowProxy = true;
                group.add(shadowMesh);
            }

            let gridHelper = null;
            if (outlineGeo) {
                gridHelper = new THREE.LineSegments(outlineGeo, matHighGrid);
                gridHelper.position.set(cx, cy + 0.16, cz); gridHelper.visible = false; group.add(gridHelper);
            }
            const half = tileSize * 0.55;
            tiles.push({ mesh, shadowMesh, gridHelper, box: new THREE.Box3(new THREE.Vector3(cx - half, cy - 3.5, cz - half), new THREE.Vector3(cx + half, cy + 4.5, cz + half)), center: new THREE.Vector3(cx, cy, cz), isHighLOD: true });
        }
    }
    scene.add(group);
    const frustum = THREE.Frustum ? new THREE.Frustum() : null;
    const projMatrix = new THREE.Matrix4();
    return {
        group, tiles, uniforms: mats.mainMat.uniforms, mainMat: mats.mainMat, depthMat: mats.depthMat, planarShadowMat: mats.planarShadowMat,
        applyQuality(q) {
            if (!q) return;
            const share = Math.max(0.15, Math.min(1.0, q.grass ?? 1.0));
            geoHighLOD.instanceCount = Math.max(64, Math.round(bladesHighLOD * share));
            geoLowLOD.instanceCount = Math.max(32, Math.round(bladesLowLOD * share));
            if (geoShadowLOD) geoShadowLOD.instanceCount = Math.max(32, Math.round(bladesLowLOD * share));
            if (mats.mainMat.uniforms.uGrassWide) mats.mainMat.uniforms.uGrassWide.value = q.grassWide ?? 1.0;
        },
        setPush(x, z, radius = 1.35, strength = 1.15) {
            if (mats.mainMat.uniforms.uPushPos) mats.mainMat.uniforms.uPushPos.value.set(x, z, radius, strength);
        },
        setPlanarShadows(flag) {
            usePlanarShadows = Boolean(flag);
            for (let i = 0; i < tiles.length; i++) {
                const t = tiles[i];
                t.mesh.castShadow = !usePlanarShadows && t.isHighLOD;
                if (t.shadowMesh) t.shadowMesh.visible = usePlanarShadows && t.mesh.visible;
            }
        },
        setCenter(wx, wz) {
            const sx = Math.round(wx / tileSize) * tileSize, sz = Math.round(wz / tileSize) * tileSize;
            if (group.position.x !== sx || group.position.z !== sz) {
                group.position.set(sx, 0, sz);
                for (let i = 0; i < tiles.length; i++) {
                    const t = tiles[i], nx = sx + t.mesh.position.x, nz = sz + t.mesh.position.z, cy = sampleHeight(nx, nz), half = tileSize * 0.55;
                    t.mesh.position.y = cy;
                    if (t.shadowMesh) t.shadowMesh.position.y = cy;
                    if (t.gridHelper) t.gridHelper.position.y = cy + 0.16;
                    t.center.set(nx, cy, nz); t.box.min.set(nx - half, cy - 3.5, nz - half); t.box.max.set(nx + half, cy + 4.5, nz + half);
                }
            }
        },
        update(elapsedTime, camera, cfg = {}) {
            const u = mats.mainMat.uniforms;
            u.uTime.value = elapsedTime;
            if (cfg.grassLength !== undefined) u.uGrassLength.value = cfg.grassLength;
            if (cfg.grassWidth !== undefined) u.uGrassWidth.value = cfg.grassWidth;
            if (cfg.grassBend !== undefined) u.uGrassBend.value = cfg.grassBend;
            if (cfg.windStrength !== undefined) u.uWindStrength.value = cfg.windStrength;
            if (cfg.windSpeed !== undefined) u.uWindSpeed.value = cfg.windSpeed;
            if (cfg.windDirection !== undefined) u.uWindDir.value = (cfg.windDirection * Math.PI) / 180;
            if (cfg.windTurbulence !== undefined) u.uWindTurbulence.value = cfg.windTurbulence;
            if (cfg.windViz !== undefined) u.uWindViz.value = cfg.windViz ? 1.0 : 0.0;
            if (cfg.fogColor && u.uFogColor) u.uFogColor.value.copy(cfg.fogColor);
            if (cfg.fogDensity !== undefined) u.uFogDensity.value = cfg.fogDensity;
            if (cfg.planarShadows !== undefined && Boolean(cfg.planarShadows) !== usePlanarShadows) this.setPlanarShadows(cfg.planarShadows);

            let visibleTiles = 0, bladesDrawn = 0, planarShadowTiles = 0;
            if (frustum && camera?.projectionMatrix && camera?.matrixWorldInverse) {
                camera.updateMatrixWorld?.();
                projMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
                frustum.setFromProjectionMatrix(projMatrix);
            }
            for (let i = 0; i < tiles.length; i++) {
                const t = tiles[i];
                const inView = (!frustum || !camera) ? true : frustum.intersectsBox(t.box);
                t.mesh.visible = (cfg.enabled !== false) && inView;
                if (t.mesh.visible) {
                    visibleTiles++;
                    const dist = camera ? camera.position.distanceTo(t.center) : 10;
                    const wantHigh = dist < lodDistance;
                    if (wantHigh !== t.isHighLOD) { t.isHighLOD = wantHigh; t.mesh.geometry = wantHigh ? geoHighLOD : geoLowLOD; t.mesh.castShadow = !usePlanarShadows && wantHigh; }
                    if (t.shadowMesh) { t.shadowMesh.visible = usePlanarShadows && wantHigh; if (t.shadowMesh.visible) planarShadowTiles++; }
                    bladesDrawn += t.isHighLOD ? bladesHighLOD : bladesLowLOD;
                    if (t.gridHelper) { t.gridHelper.visible = Boolean(cfg.showTileGrid); if (cfg.showTileGrid) t.gridHelper.material = t.isHighLOD ? matHighGrid : matLowGrid; }
                } else {
                    if (t.shadowMesh) t.shadowMesh.visible = false;
                    if (t.gridHelper) t.gridHelper.visible = false;
                }
            }
            return { visibleTiles, totalTiles: tiles.length, bladesDrawn, totalBlades: tiles.length * bladesHighLOD, planarShadowTiles };
        }
    };
}


export function createWeatherSystem(THREE, scene, opts = {}) {
    if (!THREE || !scene) return null;
    const sampleHeight = opts.sampleHeight || (() => 0);
    const audio = opts.audio || createWeatherAudioEngine();
    const dummyObj = new THREE.Object3D();
    const state = {
        snowAccum: 0, wetness: 0, lightningFlash: 0, lightningTimer: 2.2, thunderDelay: -1, lightningBoltLife: 0,
        swayingTrees: opts.swayingTrees || [], snowSensitiveMats: opts.snowSensitiveMats || [], puddles: []
    };

    const rainCount = opts.rainCount ?? 1200;
    const rainData = Array.from({ length: rainCount }, () => ({ x: (Math.random() - 0.5) * 60, y: Math.random() * 26, z: (Math.random() - 0.5) * 60, speed: 19 + Math.random() * 9 }));
    const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rainCount * 6), 3));
    const rainMesh = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xcbe3ff, transparent: true, opacity: 0.48 }));
    rainMesh.visible = false; rainMesh.frustumCulled = false; scene.add(rainMesh);

    const splashCount = 200;
    const splashData = Array.from({ length: splashCount }, () => ({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0 }));
    const splashGeo = new THREE.BufferGeometry(); splashGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(splashCount * 3), 3));
    const splashMesh = new THREE.Points(splashGeo, new THREE.PointsMaterial({ color: 0xdff2ff, size: 0.14, transparent: true, opacity: 0.72 }));
    splashMesh.visible = false; splashMesh.frustumCulled = false; scene.add(splashMesh);

    const boltGeo = new THREE.BufferGeometry(); boltGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 3), 3));
    const lightningBolt = new THREE.Line(boltGeo, new THREE.LineBasicMaterial({ color: 0xf0f8ff, transparent: true, opacity: 1.0 }));
    lightningBolt.visible = false; lightningBolt.frustumCulled = false; scene.add(lightningBolt);

    const hailCount = 320;
    const hailData = Array.from({ length: hailCount }, () => ({ x: (Math.random() - 0.5) * 44, y: 4 + Math.random() * 24, z: (Math.random() - 0.5) * 44, vx: 0, vy: -14 - Math.random() * 6, vz: 0, bounces: 0 }));
    const hailMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.085, 0), new THREE.MeshStandardMaterial({ color: 0xe6f4ff, roughness: 0.2, metalness: 0.1 }), hailCount);
    hailMesh.visible = false; hailMesh.frustumCulled = false; scene.add(hailMesh);

    const snowCount = 1200, snowPos = new Float32Array(snowCount * 3);
    const snowData = Array.from({ length: snowCount }, (_, i) => {
        const sx = (Math.random() - 0.5) * 60, sy = Math.random() * 24, sz = (Math.random() - 0.5) * 60;
        snowPos[i * 3] = sx; snowPos[i * 3 + 1] = sy; snowPos[i * 3 + 2] = sz;
        return { x: sx, y: sy, z: sz, speed: 1.4 + Math.random() * 1.4, phase: Math.random() * Math.PI * 2 };
    });
    const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    const snowMesh = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.88 }));
    snowMesh.visible = false; snowMesh.frustumCulled = false; scene.add(snowMesh);

    const fogLayers = [];
    if (THREE.ShaderMaterial) {
        const fogLayerMat = new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, side: THREE.DoubleSide,
            uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(0xd5dee8) } },
            vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
            fragmentShader: `uniform float uTime, uOpacity; uniform vec3 uColor; varying vec2 vUv; ${GLSL_WEATHER_NOISE} void main() { if (uOpacity <= 0.01) discard; float n = fbmCloud(vUv * 4.5 + vec2(uTime * 0.06, -uTime * 0.03)); float r = smoothstep(0.5, 0.12, length(vUv - 0.5)); gl_FragColor = vec4(uColor, smoothstep(0.28, 0.82, n) * r * uOpacity); }`
        });
        for (let i = 0; i < 4; i++) {
            const pl = new THREE.Mesh(new THREE.PlaneGeometry(78, 78), fogLayerMat);
            pl.rotation.x = -Math.PI / 2; pl.position.y = 1.2 + i * 1.45; pl.visible = false; scene.add(pl); fogLayers.push(pl);
        }
    }

    const leafCount = 260;
    const leafData = Array.from({ length: leafCount }, () => ({ x: (Math.random() - 0.5) * 56, y: 0.5 + Math.random() * 12, z: (Math.random() - 0.5) * 56, rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, speed: 0.75 + Math.random() * 0.7 }));
    const leafMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.12), new THREE.MeshStandardMaterial({ color: 0x9ec947, roughness: 0.7, side: THREE.DoubleSide }), leafCount);
    leafMesh.visible = false; leafMesh.frustumCulled = false; scene.add(leafMesh);

    return {
        state, audio, rainMesh, splashMesh, lightningBolt, hailMesh, snowMesh, fogLayers, leafMesh,
        _internals: { rainData, rainGeo, splashData, splashGeo, hailData, snowData, snowGeo, leafData, dummyObj, sampleHeight }
    };
}


export function stepWeatherSystem(THREE, sys, dt, elapsedTime, cfg = {}) {
    if (!sys || !THREE) return null;
    const mode = cfg.weatherMode || 'clear';
    const inten = cfg.weatherIntensity ?? 1.0;
    const windRad = ((cfg.windDirection ?? 45) * Math.PI) / 180;
    const wx = Math.cos(windRad), wz = Math.sin(windRad);
    const cx = cfg.centerX ?? 0, cz = cfg.centerZ ?? 0;
    const windBoost = mode === 'wind' ? 1.85 * inten : (mode === 'storm' ? 1.35 * inten : 1.0);
    const effWind = Math.max(0.2, (cfg.windStrength ?? 1.05) * windBoost);
    const { state, audio, rainMesh, splashMesh, lightningBolt, hailMesh, snowMesh, fogLayers, leafMesh, _internals } = sys;
    const { rainData, rainGeo, splashData, splashGeo, hailData, snowData, snowGeo, leafData, dummyObj, sampleHeight } = _internals;

    for (let i = 0; i < state.swayingTrees.length; i++) {
        const tr = state.swayingTrees[i];
        const gust = Math.sin(elapsedTime * (1.8 + (cfg.windSpeed ?? 1.15)) + tr.phase) * 0.5 + 0.5;
        const bendAngle = Math.min(0.42, effWind * (0.06 + gust * 0.08));
        if (tr.pivot?.rotation) { tr.pivot.rotation.z = -wx * bendAngle; tr.pivot.rotation.x = wz * bendAngle; }
    }

    const isRain = mode === 'rain' || mode === 'storm';
    rainMesh.visible = isRain; splashMesh.visible = isRain;
    const targetWet = isRain ? Math.min(1.0, inten) : 0.0;
    state.wetness += (targetWet - state.wetness) * Math.min(1.0, dt * 1.4);

    if (isRain) {
        const heavy = mode === 'storm' ? 1.35 : 1.0;
        const rPos = rainGeo.attributes.position.array, streakLen = (mode === 'storm' ? 1.45 : 0.95) * inten;
        const tiltX = wx * effWind * 0.45, tiltZ = wz * effWind * 0.45;
        for (let i = 0; i < rainData.length; i++) {
            const d = rainData[i];
            d.y -= d.speed * heavy * dt; d.x += wx * effWind * 5.5 * dt; d.z += wz * effWind * 5.5 * dt;
            if (d.y < 0) {
                const sp = splashData[i % splashData.length];
                if (sp.life <= 0) {
                    sp.x = cx + d.x; sp.z = cz + d.z; sp.y = sampleHeight(sp.x, sp.z) + 0.1;
                    sp.vx = (Math.random() - 0.5) * 2.2; sp.vy = 1.8 + Math.random() * 1.8; sp.vz = (Math.random() - 0.5) * 2.2;
                    sp.life = 0.28 + Math.random() * 0.16;
                }
                d.y = 22 + Math.random() * 8; d.x = (Math.random() - 0.5) * 60; d.z = (Math.random() - 0.5) * 60;
            }
            const px = cx + d.x, pz = cz + d.z, py = d.y + sampleHeight(px, pz), idx = i * 6;
            rPos[idx] = px; rPos[idx + 1] = py; rPos[idx + 2] = pz;
            rPos[idx + 3] = px - tiltX * streakLen; rPos[idx + 4] = py + streakLen; rPos[idx + 5] = pz - tiltZ * streakLen;
        }
        rainGeo.attributes.position.needsUpdate = true;

        const sPos = splashGeo.attributes.position.array;
        for (let i = 0; i < splashData.length; i++) {
            const sp = splashData[i];
            if (sp.life > 0) { sp.life -= dt; sp.vy -= 12 * dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.z += sp.vz * dt; sPos[i * 3] = sp.x; sPos[i * 3 + 1] = sp.y; sPos[i * 3 + 2] = sp.z; }
            else sPos[i * 3 + 1] = -999;
        }
        splashGeo.attributes.position.needsUpdate = true;
    }

    if (mode === 'storm') {
        state.lightningTimer -= dt * inten;
        if (state.lightningTimer <= 0) {
            state.lightningTimer = 2.6 + Math.random() * 4.2; state.lightningFlash = 1.0; state.thunderDelay = 0.55 + Math.random() * 0.65;
            const bx = cx + (Math.random() - 0.5) * 50, bz = cz - 20 - Math.random() * 24, bArr = lightningBolt.geometry.attributes.position.array;
            let curX = bx, curZ = bz;
            for (let s = 0; s < 12; s++) { bArr[s * 3] = curX; bArr[s * 3 + 1] = 36 * (1 - s / 11); bArr[s * 3 + 2] = curZ; curX += (Math.random() - 0.5) * 3.2; curZ += (Math.random() - 0.5) * 3.2; }
            lightningBolt.geometry.attributes.position.needsUpdate = true; lightningBolt.visible = true; state.lightningBoltLife = 0.22;
        }
    }
    if (state.lightningBoltLife > 0) { state.lightningBoltLife -= dt; if (state.lightningBoltLife <= 0) lightningBolt.visible = false; }
    if (state.thunderDelay > 0) { state.thunderDelay -= dt; if (state.thunderDelay <= 0) audio.playThunder(cfg.audioEnabled); }
    state.lightningFlash = Math.max(0, state.lightningFlash - dt * 3.8);


    const isHail = mode === 'hail'; hailMesh.visible = isHail;
    if (isHail) {
        for (let i = 0; i < hailData.length; i++) {
            const h = hailData[i]; h.vy -= 26 * dt; h.x += (h.vx + wx * effWind * 2.2) * dt; h.y += h.vy * dt; h.z += (h.vz + wz * effWind * 2.2) * dt;
            const gy = sampleHeight(cx + h.x, cz + h.z) + 0.08;
            if (h.y <= gy) {
                h.y = gy;
                if (h.bounces < 2) { h.vy = Math.abs(h.vy) * 0.44 + 1.4; h.vx = (Math.random() - 0.5) * 4.5; h.vz = (Math.random() - 0.5) * 4.5; h.bounces++; if (i < 16) audio.playHailClack(cfg.audioEnabled); }
                else { h.x = (Math.random() - 0.5) * 44; h.y = 18 + Math.random() * 14; h.z = (Math.random() - 0.5) * 44; h.vx = 0; h.vy = -12 - Math.random() * 6; h.vz = 0; h.bounces = 0; }
            }
            dummyObj.position.set(cx + h.x, h.y, cz + h.z); dummyObj.scale.setScalar(0.8 + inten * 0.35); dummyObj.updateMatrix(); hailMesh.setMatrixAt(i, dummyObj.matrix);
        }
        hailMesh.instanceMatrix.needsUpdate = true;
    }

    const isSnow = mode === 'snow'; snowMesh.visible = isSnow;
    const targetSnow = isSnow ? Math.min(1.0, inten) : 0.0;
    state.snowAccum += (targetSnow - state.snowAccum) * Math.min(1.0, dt * (isSnow ? 0.16 * inten : 0.55));
    if (isSnow) {
        const sPos = snowGeo.attributes.position.array;
        for (let i = 0; i < snowData.length; i++) {
            const s = snowData[i]; s.y -= s.speed * inten * dt; s.x += (wx * effWind * 1.4 + Math.sin(elapsedTime * 1.5 + s.phase) * 0.65) * dt; s.z += (wz * effWind * 1.4 + Math.cos(elapsedTime * 1.3 + s.phase) * 0.65) * dt;
            if (s.y < 0) { s.y = 22 + Math.random() * 6; s.x = (Math.random() - 0.5) * 60; s.z = (Math.random() - 0.5) * 60; }
            sPos[i * 3] = cx + s.x; sPos[i * 3 + 1] = s.y + sampleHeight(cx + s.x, cz + s.z); sPos[i * 3 + 2] = cz + s.z;
        }
        snowGeo.attributes.position.needsUpdate = true;
    }

    const isFog = mode === 'fog';
    fogLayers.forEach((layer, idx) => {
        layer.visible = isFog;
        if (isFog) { layer.position.x = cx + Math.sin(elapsedTime * 0.15 + idx) * 6; layer.position.z = cz + Math.cos(elapsedTime * 0.12 + idx) * 6; layer.material.uniforms.uTime.value = elapsedTime; layer.material.uniforms.uOpacity.value = Math.min(0.45, 0.24 * inten); }
    });

    const isWind = mode === 'wind'; leafMesh.visible = isWind;
    if (isWind) {
        for (let i = 0; i < leafData.length; i++) {
            const lf = leafData[i]; lf.x += wx * (9.5 * inten * lf.speed) * dt; lf.z += wz * (9.5 * inten * lf.speed) * dt; lf.y += Math.sin(elapsedTime * 3.5 + i) * 1.4 * dt; lf.rx += dt * 4.5 * lf.speed; lf.ry += dt * 3.2 * lf.speed;
            if (Math.abs(lf.x) > 30 || Math.abs(lf.z) > 30) { lf.x = -wx * 26 + (Math.random() - 0.5) * 32; lf.z = -wz * 26 + (Math.random() - 0.5) * 32; lf.y = 0.8 + Math.random() * 10; }
            const gx = cx + lf.x, gz = cz + lf.z;
            dummyObj.position.set(gx, Math.max(sampleHeight(gx, gz) + 0.35, lf.y), gz); dummyObj.rotation.set(lf.rx, lf.ry, lf.rz); dummyObj.scale.setScalar(1.0); dummyObj.updateMatrix(); leafMesh.setMatrixAt(i, dummyObj.matrix);
        }
        leafMesh.instanceMatrix.needsUpdate = true;
    }

    if (cfg.grassUniforms) {
        cfg.grassUniforms.uWindStrength.value = (cfg.windStrength ?? 1.05) * windBoost;
        cfg.grassUniforms.uWetness.value = state.wetness;
        cfg.grassUniforms.uSnowAmount.value = state.snowAccum;
        cfg.grassUniforms.uLightningFlash.value = state.lightningFlash;
        const targetHeat = mode === 'heat' ? Math.min(1.5, inten) : 0.0;
        cfg.grassUniforms.uHeatShimmer.value += (targetHeat - cfg.grassUniforms.uHeatShimmer.value) * Math.min(1.0, dt * 2.5);
    }
    audio.updateAmbient(mode, inten, Boolean(cfg.audioEnabled));
    return { snowAccum: state.snowAccum, wetness: state.wetness, lightningFlash: state.lightningFlash, heatActive: mode === 'heat', windBoost };
}


export function createExplodingBarrel(THREE, scene, opts = {}) {
    if (!THREE || !scene) return null;
    const sampleHeight = opts.sampleHeight || (() => 0);
    const bx = opts.x ?? 1.8, bz = opts.z ?? 1.4, by = sampleHeight(bx, bz);
    const audio = opts.audio || createWeatherAudioEngine();
    const dummyObj = new THREE.Object3D();

    const explosionLight = THREE.PointLight ? new THREE.PointLight(0xff7a1a, 0, 55, 1.4) : null;
    if (explosionLight) { explosionLight.position.set(bx, by + 1.8, bz); scene.add(explosionLight); }

    const group = new THREE.Group();
    group.position.set(bx, by, bz);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd92626, emissive: 0xff2200, emissiveIntensity: 0.0, roughness: 0.42, metalness: 0.35 });
    const darkRimMat = new THREE.MeshStandardMaterial({ color: 0x991818, roughness: 0.5, metalness: 0.45 });
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.45, 22), bodyMat);
    cyl.position.y = 0.74; cyl.castShadow = true; cyl.receiveShadow = true; group.add(cyl);
    [0.08, 0.52, 0.96, 1.42].forEach(ry => {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.555, 0.036, 10, 24), darkRimMat);
        rib.rotation.x = Math.PI / 2; rib.position.y = ry; rib.castShadow = true; group.add(rib);
    });
    const dOutMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 });
    const dInMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    [0.545, -0.545].forEach(dz => {
        const dg = new THREE.Group(); dg.position.set(0, 0.74, dz); if (dz < 0) dg.rotation.y = Math.PI;
        const o = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.02), dOutMat); o.rotation.z = Math.PI / 4;
        const i = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.03), dInMat); i.rotation.z = Math.PI / 4;
        dg.add(o, i); group.add(dg);
    });
    scene.add(group);

    const fbGroup = new THREE.Group(); fbGroup.position.set(bx, by + 1.0, bz); fbGroup.visible = false;
    const lobeGeo = new THREE.IcosahedronGeometry(1.0, 2), fireballLobes = [];
    [[0, 0.2, 0, 1.05, true], [0.65, 0.45, 0.35, 0.78, false], [-0.68, 0.38, 0.42, 0.74, false], [0.25, 0.85, -0.55, 0.82, false], [-0.42, 0.78, -0.45, 0.72, false], [0.1, 1.15, 0.15, 0.88, true], [0.55, -0.1, -0.48, 0.65, false], [-0.52, 0, 0.52, 0.68, false]].forEach(([x, y, z, r, core]) => {
        const mesh = new THREE.Mesh(lobeGeo, new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 1.0, depthWrite: false }));
        mesh.position.set(x, y, z); mesh.scale.setScalar(r); fbGroup.add(mesh);
        fireballLobes.push({ mesh, basePos: new THREE.Vector3(x, y, z), baseR: r, isCore: core });
    });
    scene.add(fbGroup);

    const ringGeo = new THREE.RingGeometry(0.75, 1.0, 48); ringGeo.rotateX(-Math.PI / 2);
    const shockwaveMesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }));
    shockwaveMesh.position.set(bx, by + 0.14, bz); shockwaveMesh.visible = false; scene.add(shockwaveMesh);

    const scGeo = new THREE.CircleGeometry(2.1, 24); scGeo.rotateX(-Math.PI / 2);
    const scorchMesh = new THREE.Mesh(scGeo, new THREE.MeshBasicMaterial({ color: 0x160c08, transparent: true, opacity: 0.0, depthWrite: false }));
    scorchMesh.position.set(bx, by + 0.07, bz); scorchMesh.visible = false; scene.add(scorchMesh);

    const debrisCount = 24, debrisData = Array.from({ length: debrisCount }, () => ({ x: bx, y: by, z: bz, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, vrz: 0, scale: 1 }));
    const debrisMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 0.24, 0.06), new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.5, metalness: 0.35 }), debrisCount);
    debrisMesh.visible = false; debrisMesh.castShadow = true; debrisMesh.frustumCulled = false; scene.add(debrisMesh);

    const smokeCount = 28, smokeData = Array.from({ length: smokeCount }, () => ({ x: bx, y: by, z: bz, vx: 0, vy: 0, vz: 0, scale: 0.1, maxScale: 1, age: 0, life: 3, rot: 0 }));
    const smokeMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.75, 1), new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 1.0, transparent: true, opacity: 0.78 }), smokeCount);
    smokeMesh.visible = false; smokeMesh.frustumCulled = false; scene.add(smokeMesh);

    return {
        pos: new THREE.Vector3(bx, by, bz), phase: 'idle', timer: 0, impactActive: false,
        group, bodyMat, fireballGroup: fbGroup, fireballLobes, shockwaveMesh, scorchMesh, debrisMesh, debrisData, smokeMesh, smokeData, explosionLight,
        _internals: { audio, dummyObj, sampleHeight },
        trigger() {
            this.phase = 'anticipation'; this.timer = 0; this.group.visible = true; this.group.scale.set(1, 1, 1);
            this.fireballGroup.visible = false; this.shockwaveMesh.visible = false; this.debrisMesh.visible = false; this.smokeMesh.visible = false; this.scorchMesh.visible = false;
            audio.playAnticipation();
        }
    };
}


export function stepExplodingBarrel(THREE, br, dt, cfg = {}) {
    if (!br || !THREE) return { shakeKick: 0, impactFrame: false };
    const size = cfg.explosionSize ?? 1.2, bright = cfg.explosionBrightness ?? 1.5;
    const flameCol = new THREE.Color(cfg.explosionColor || '#ff7a1a');
    const hotCoreCol = flameCol.clone().lerp(new THREE.Color(0xffffff), Math.min(0.88, 0.45 + bright * 0.18));
    const u = cfg.grassUniforms || null;
    const { audio, dummyObj, sampleHeight } = br._internals;
    let shakeKick = 0, impactFrame = br.impactActive;

    if (br.phase === 'idle') {
        if (br.explosionLight) br.explosionLight.intensity = 0;
        if (u) { u.uExplosionLight.value = 0; u.uShockwaveStrength.value = 0; }
        return { shakeKick: 0, impactFrame: false };
    }
    br.timer += dt;

    if (br.phase === 'anticipation') {
        const t = Math.min(1.0, br.timer / 0.35), swell = 1.0 + Math.pow(t, 1.8) * 0.34, jitter = Math.sin(br.timer * 75) * 0.045 * t;
        br.group.scale.set(swell + jitter, 1.0 + t * 0.16 - jitter * 0.5, swell - jitter);
        br.bodyMat.emissive.copy(flameCol).lerp(new THREE.Color(0xff1100), 0.5);
        br.bodyMat.emissiveIntensity = (Math.sin(br.timer * 48) * 0.5 + 0.5) * (1.2 + t * 2.4 * bright);
        if (br.timer >= 0.35) {
            br.phase = 'exploded'; br.timer = 0; br.group.visible = false; br.bodyMat.emissiveIntensity = 0;
            br.impactActive = true; impactFrame = true;
            audio.playExplosion(size);
            shakeKick = Math.min(1.8, 0.72 * size);
            cfg.onDetonate?.(br.pos, size);
            br.fireballGroup.visible = true; br.shockwaveMesh.visible = true; br.scorchMesh.visible = true;
            br.scorchMesh.scale.setScalar(size); br.scorchMesh.material.opacity = 0.72;
            br.debrisMesh.visible = true; br.smokeMesh.visible = true;
            br.debrisData.forEach(d => {
                const ang = Math.random() * Math.PI * 2, spd = (5.5 + Math.random() * 8.5) * Math.sqrt(size);
                d.x = br.pos.x + (Math.random() - 0.5) * 0.5; d.y = br.pos.y + 0.7 + Math.random() * 0.6; d.z = br.pos.z + (Math.random() - 0.5) * 0.5;
                d.vx = Math.cos(ang) * spd; d.vy = (6.5 + Math.random() * 7.5) * Math.sqrt(size); d.vz = Math.sin(ang) * spd;
                d.rx = Math.random() * 6; d.ry = Math.random() * 6; d.rz = Math.random() * 6;
                d.vrx = (Math.random() - 0.5) * 18; d.vry = (Math.random() - 0.5) * 18; d.vrz = (Math.random() - 0.5) * 18;
                d.scale = (0.7 + Math.random() * 0.7) * Math.min(1.6, 0.6 + size * 0.45);
            });
            br.smokeData.forEach(s => {
                const ang = Math.random() * Math.PI * 2, rad = Math.random() * 1.4 * size;
                s.x = br.pos.x + Math.cos(ang) * rad; s.y = br.pos.y + 0.6 + Math.random() * 1.2 * size; s.z = br.pos.z + Math.sin(ang) * rad;
                s.vx = Math.cos(ang) * (1.2 + Math.random() * 1.8) * size; s.vy = (2.2 + Math.random() * 3.4) * size; s.vz = Math.sin(ang) * (1.2 + Math.random() * 1.8) * size;
                s.scale = 0.25 * size; s.maxScale = (1.1 + Math.random() * 1.35) * size; s.age = 0; s.life = 2.4 + Math.random() * 1.2; s.rot = Math.random() * 6;
            });
        }
        return { shakeKick, impactFrame };
    }


    if (br.phase === 'exploded') {
        const t = br.timer;
        if (br.impactActive && t >= 0.06) { br.impactActive = false; impactFrame = false; }
        const fbDur = 1.15;
        if (t < fbDur) {
            const ft = t / fbDur, grow = Math.pow(Math.min(1, ft * 4.5), 0.35), fade = 1 - Math.pow(ft, 1.35);
            br.fireballGroup.visible = true; br.fireballGroup.position.set(br.pos.x, br.pos.y + 0.9 + ft * 1.6 * size, br.pos.z);
            br.fireballLobes.forEach(l => {
                l.mesh.scale.setScalar(Math.max(0.01, l.baseR * (0.35 + grow * 1.65) * size * (0.75 + 0.25 * fade)));
                l.mesh.position.copy(l.basePos).multiplyScalar((0.6 + ft * 0.85) * size);
                l.mesh.material.color.copy(l.isCore ? hotCoreCol : flameCol).multiplyScalar(0.65 + bright * 0.75);
                l.mesh.material.opacity = fade;
            });
            if (br.explosionLight) {
                br.explosionLight.color.copy(flameCol); br.explosionLight.intensity = fade * bright * 6.5 * Math.sqrt(size);
                br.explosionLight.distance = 32 * size + 16; br.explosionLight.position.set(br.pos.x, br.pos.y + 2.2 * size, br.pos.z);
            }
            if (u) { u.uExplosionPos.value.copy(br.pos); u.uExplosionColor.value.copy(flameCol); u.uExplosionLight.value = fade * bright * 2.2; }
        } else {
            br.fireballGroup.visible = false;
            if (br.explosionLight) br.explosionLight.intensity = 0;
            if (u) u.uExplosionLight.value = 0;
        }
        const swDur = 0.85;
        if (t < swDur) {
            const st = t / swDur, rad = 0.6 + Math.pow(st, 0.65) * 16 * size, swA = (1 - st) * (1 - st);
            br.shockwaveMesh.visible = true; br.shockwaveMesh.scale.setScalar(rad);
            br.shockwaveMesh.material.color.copy(hotCoreCol); br.shockwaveMesh.material.opacity = swA * Math.min(1, 0.55 + bright * 0.25);
            if (u) { u.uExplosionPos.value.copy(br.pos); u.uShockwaveRadius.value = rad; u.uShockwaveStrength.value = swA * 1.4 * size; }
        } else { br.shockwaveMesh.visible = false; if (u) u.uShockwaveStrength.value = 0; }

        for (let i = 0; i < br.debrisData.length; i++) {
            const d = br.debrisData[i]; d.vy -= 22 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
            const gy = sampleHeight(d.x, d.z) + 0.12;
            if (d.y < gy) { d.y = gy; d.vy = Math.abs(d.vy) * 0.35; d.vx *= 0.65; d.vz *= 0.65; d.vrx *= 0.5; d.vry *= 0.5; d.vrz *= 0.5; }
            d.rx += d.vrx * dt; d.ry += d.vry * dt; d.rz += d.vrz * dt;
            const sc = t > 2.4 ? Math.max(0.001, 1 - (t - 2.4) / 0.8) : 1;
            dummyObj.position.set(d.x, d.y, d.z); dummyObj.rotation.set(d.rx, d.ry, d.rz); dummyObj.scale.setScalar(d.scale * sc); dummyObj.updateMatrix(); br.debrisMesh.setMatrixAt(i, dummyObj.matrix);
        }
        br.debrisMesh.instanceMatrix.needsUpdate = true;

        const wRad = ((cfg.windDirection ?? 45) * Math.PI) / 180, wx = Math.cos(wRad) * (cfg.windStrength ?? 1.05) * 1.6, wz = Math.sin(wRad) * (cfg.windStrength ?? 1.05) * 1.6;
        for (let i = 0; i < br.smokeData.length; i++) {
            const s = br.smokeData[i]; s.age += dt; const fr = Math.min(1, s.age / s.life);
            s.vx *= Math.pow(0.25, dt); s.vz *= Math.pow(0.25, dt); s.vy *= Math.pow(0.45, dt);
            s.x += (s.vx + wx) * dt; s.y += (s.vy + 0.65) * dt; s.z += (s.vz + wz) * dt; s.rot += dt * 0.6;
            const cs = fr < 0.25 ? (0.2 * size + (s.maxScale - 0.2 * size) * (fr / 0.25)) : s.maxScale * Math.max(0.001, 1 - (fr - 0.25) / 0.75);
            dummyObj.position.set(s.x, s.y, s.z); dummyObj.rotation.set(s.rot, s.rot * 0.7, 0); dummyObj.scale.setScalar(cs); dummyObj.updateMatrix(); br.smokeMesh.setMatrixAt(i, dummyObj.matrix);
        }
        br.smokeMesh.instanceMatrix.needsUpdate = true; br.smokeMesh.material.opacity = Math.max(0, 0.78 * (1 - t / 3.4));
        if (t > 2.4) br.scorchMesh.material.opacity = Math.max(0, 0.72 * (1 - (t - 2.4) / 0.9));
        if (t >= 3.3) {
            br.phase = 'respawn'; br.timer = 0; br.debrisMesh.visible = false; br.smokeMesh.visible = false; br.scorchMesh.visible = false;
            br.group.visible = true; br.group.scale.setScalar(0.01);
        }
        return { shakeKick, impactFrame };
    }
    if (br.phase === 'respawn') {
        const t = Math.min(1, br.timer / 0.35), s = 1 + Math.sin(t * Math.PI) * 0.18 * (1 - t * 0.5);
        br.group.scale.setScalar(t < 1 ? t * s : 1);
        if (t >= 1) { br.group.scale.set(1, 1, 1); br.phase = 'idle'; }
    }
    return { shakeKick, impactFrame };
}

export function applyCampfireLightToGrass(THREE, gpuGrass, firePos, lightPower = 1.0, elapsed = 0) {
    const u = gpuGrass?.uniforms || gpuGrass?.sharedUniforms || gpuGrass?.material?.uniforms;
    if (!u || !u.uExplosionLight || !u.uExplosionPos || !u.uExplosionColor || !firePos) return;
    if ((u.uShockwaveStrength?.value || 0) > 0.01) return;
    const flick = Math.sin(elapsed * 13.0) * 0.18 + Math.sin(elapsed * 23.5) * 0.1;
    u._fromCampfire = true;
    u.uExplosionPos.value.set(firePos.x || 0, firePos.y || 0, firePos.z || 0);
    if (THREE?.Color) u.uExplosionColor.value.setHex(0xff8c2b);
    u.uExplosionLight.value = Math.max(0, 0.75 * lightPower + flick);
}

export const WeatherAndGrassVfx = {
    WEATHER_MODES, DEFAULTS: WEATHER_AND_GRASS_DEFAULTS,
    createWeatherAudioEngine, createGrassBladeGeo, createGpuGrassMaterials,
    createGpuGrassField, createWeatherSystem, stepWeatherSystem,
    createExplodingBarrel, stepExplodingBarrel, applyCampfireLightToGrass
};
export default WeatherAndGrassVfx;


