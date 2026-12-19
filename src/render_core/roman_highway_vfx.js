// ============================================================================
// Dark Forest Engine - VIA IMPERIALIS 8-Cart Infinite Roman Highway & Runic Strip VFX
// File: src/render_core/roman_highway_vfx.js
// ============================================================================

export const ROMAN_HIGHWAY_DEFAULTS = Object.freeze({
    cartsCount: 8,
    laneWidth: 2.40,       // 8 * 2.40 = 19.20m paved carriageway
    sidewalkWidth: 2.20,   // Crepido raised walkway each side
    ditchWidth: 2.00,      // Fossa drainage ditch each side
    camberHeight: 0.42,    // Dorsum drainage crown
    rutDepthFactor: 0.45,
    stoneType: 'runic_strip', // 'runic_strip' | 'basalt' | 'travertine' | 'porphyry'
    stoneDensity: 2,
    stripMode: 'auto',     // 'auto' | 0..4
    showLanes: false,
    showMedian: false,
    showCurbs: true,
    showStepping: true,
    showMilestones: true,
    cutawayPercent: 0,
    speed: 6.0,
    wetSurface: false,
    chunkLength: 12.0,
    numChunks: 15
});

function _hwHash2(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
}

export function toRomanNumeral(num) {
    if (num <= 0) return 'ROMA';
    const map = [
        [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
        [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
        [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
    ];
    let out = '', n = num;
    for (const [val, sym] of map) {
        while (n >= val && out.length < 10) { out += sym; n -= val; }
    }
    return out;
}

export function sampleHighwayHeight(x, cfg = ROMAN_HIGHWAY_DEFAULTS) {
    const roadW = (cfg.cartsCount || 8) * (cfg.laneWidth || 2.4);
    const halfRoad = roadW * 0.5;
    const swW = cfg.sidewalkWidth ?? 2.2;
    const camber = cfg.camberHeight ?? 0.42;
    const ax = Math.abs(x);
    if (ax <= halfRoad) {
        const norm = x / halfRoad;
        return camber * (1.0 - norm * norm);
    }
    if (cfg.showCurbs !== false && ax <= halfRoad + 0.34 + swW) {
        return 0.26;
    }
    return 0;
}

export function generateSummaCrustaTextures(THREE, state = ROMAN_HIGHWAY_DEFAULTS) {
    if (!THREE || typeof document === 'undefined') return null;
    const size = 512;
    const diffCanvas = document.createElement('canvas');
    const bumpCanvas = document.createElement('canvas');
    diffCanvas.width = bumpCanvas.width = size;
    diffCanvas.height = bumpCanvas.height = size;
    const dCtx = diffCanvas.getContext?.('2d');
    const bCtx = bumpCanvas.getContext?.('2d');
    if (!dCtx?.createImageData || !bCtx?.createImageData) return null;

    const dImg = dCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    const palettes = {
        basalt:     { r: 62,  g: 65,  b: 72,  var: 24, mortar: [30, 31, 35] },
        travertine: { r: 198, g: 184, b: 154, var: 28, mortar: [122, 112, 92] },
        porphyry:   { r: 112, g: 58,  b: 62,  var: 24, mortar: [58, 38, 40] }
    };
    const pal = palettes[state.stoneType] || palettes.basalt;
    const cells = state.stoneDensity === 1 ? 10 : (state.stoneDensity === 2 ? 15 : 22);
    const pointsX = new Float32Array(cells * cells);
    const pointsY = new Float32Array(cells * cells);
    const cellTone = new Float32Array(cells * cells);

    for (let cy = 0; cy < cells; cy++) {
        for (let cx = 0; cx < cells; cx++) {
            const idx = cy * cells + cx;
            pointsX[idx] = cx + 0.18 + _hwHash2(cx * 3.1, cy * 7.3) * 0.64;
            pointsY[idx] = cy + 0.18 + _hwHash2(cx * 11.7, cy * 5.9) * 0.64;
            cellTone[idx] = (_hwHash2(cx * 19.1, cy * 23.7) - 0.5) * 2.0;
        }
    }

    const carts = state.cartsCount || 8;
    const laneW = state.laneWidth || 2.4;
    const rutMask = new Float32Array(size);
    const wheelGaugeRatio = 1.44 / (carts * laneW);
    for (let x = 0; x < size; x++) {
        const u = x / size;
        let rut = 0;
        for (let lane = 0; lane < carts; lane++) {
            const laneCenter = (lane + 0.5) / carts;
            const dL = Math.abs(u - (laneCenter - wheelGaugeRatio * 0.5)) * carts * 14.0;
            const dR = Math.abs(u - (laneCenter + wheelGaugeRatio * 0.5)) * carts * 14.0;
            if (dL < 1.0) rut = Math.max(rut, Math.cos(dL * Math.PI * 0.5));
            if (dR < 1.0) rut = Math.max(rut, Math.cos(dR * Math.PI * 0.5));
        }
        rutMask[x] = rut * (state.rutDepthFactor ?? 0.45);
    }
    for (let y = 0; y < size; y++) {
        const gy = (y / size) * cells;
        const baseCy = Math.floor(gy);
        for (let x = 0; x < size; x++) {
            const gx = (x / size) * cells;
            const baseCx = Math.floor(gx);
            let minDist1 = 999.0, minDist2 = 999.0, closestIdx = 0;
            for (let oy = -1; oy <= 1; oy++) {
                for (let ox = -1; ox <= 1; ox++) {
                    const wcx = (baseCx + ox + cells) % cells;
                    const wcy = (baseCy + oy + cells) % cells;
                    const cIdx = wcy * cells + wcx;
                    const dx = gx - (pointsX[cIdx] + (baseCx + ox - wcx));
                    const dy = gy - (pointsY[cIdx] + (baseCy + oy - wcy));
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < minDist1) { minDist2 = minDist1; minDist1 = dist; closestIdx = cIdx; }
                    else if (dist < minDist2) { minDist2 = dist; }
                }
            }
            const edgeDist = minDist2 - minDist1;
            const jointThreshold = 0.065;
            const grain = (_hwHash2(x * 0.7, y * 0.7) - 0.5) * 14;
            const rutAmount = rutMask[x];
            const pOffset = (y * size + x) * 4;
            if (edgeDist < jointThreshold) {
                const blend = edgeDist / jointThreshold;
                dImg.data[pOffset]     = pal.mortar[0] + blend * 18;
                dImg.data[pOffset + 1] = pal.mortar[1] + blend * 18;
                dImg.data[pOffset + 2] = pal.mortar[2] + blend * 18;
                dImg.data[pOffset + 3] = 255;
                bImg.data[pOffset] = bImg.data[pOffset + 1] = bImg.data[pOffset + 2] = Math.max(10, Math.floor(45 * blend));
                bImg.data[pOffset + 3] = 255;
            } else {
                const bevel = Math.min(1.0, (edgeDist - jointThreshold) * 5.0);
                const tone = cellTone[closestIdx] * pal.var + grain;
                const polish = 1.0 - rutAmount * 0.28;
                dImg.data[pOffset]     = Math.min(255, Math.max(0, (pal.r + tone) * polish));
                dImg.data[pOffset + 1] = Math.min(255, Math.max(0, (pal.g + tone) * polish));
                dImg.data[pOffset + 2] = Math.min(255, Math.max(0, (pal.b + tone) * polish));
                dImg.data[pOffset + 3] = 255;
                bImg.data[pOffset] = bImg.data[pOffset + 1] = bImg.data[pOffset + 2] = Math.min(255, Math.max(20, 165 + bevel * 50 + grain * 1.4 - rutAmount * 115));
                bImg.data[pOffset + 3] = 255;
            }
        }
    }
    dCtx.putImageData(dImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
    const diffTex = new THREE.CanvasTexture(diffCanvas);
    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    [diffTex, bumpTex].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; });
    return { diffTex, bumpTex, emissiveTex: null };
}

export function generateRunicStripTextures(THREE, opts = {}) {
    if (!THREE || typeof document === 'undefined') return null;
    const W = opts.width || 1024;
    const H = opts.height || 1024;
    const rows = 5;
    const rowH = H / rows;
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
    const diffC = mk(), bumpC = mk(), emC = mk();
    const dCtx = diffC.getContext?.('2d'), bCtx = bumpC.getContext?.('2d'), eCtx = emC.getContext?.('2d');
    if (!dCtx?.fillRect || !bCtx?.fillRect || !eCtx?.fillRect) return null;

    dCtx.fillStyle = '#2b2d31'; dCtx.fillRect(0, 0, W, H);
    bCtx.fillStyle = 'rgb(95,95,95)'; bCtx.fillRect(0, 0, W, H);
    eCtx.fillStyle = '#000000'; eCtx.fillRect(0, 0, W, H);

    const drawTempleSeal = (ctx, ectx, cx, cy, r, bright = 1.0) => {
        [ctx, ectx].forEach((c, idx) => {
            c.save();
            c.strokeStyle = idx === 1 ? `rgba(34,211,238,${0.95 * bright})` : '#57d8f7';
            c.fillStyle = idx === 1 ? `rgba(6,182,212,${0.24 * bright})` : '#142a34';
            c.lineWidth = 3;
            c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill(); c.stroke();
            c.beginPath(); c.arc(cx, cy, r * 0.78, 0, Math.PI * 2); c.stroke();
            // Inner classical pediment + 4 columns
            c.fillStyle = idx === 1 ? `rgba(103,232,249,${0.9 * bright})` : '#67e8f9';
            c.beginPath();
            c.moveTo(cx - r * 0.45, cy - r * 0.14);
            c.lineTo(cx, cy - r * 0.42);
            c.lineTo(cx + r * 0.45, cy - r * 0.14);
            c.closePath(); c.fill();
            for (let k = -1.5; k <= 1.5; k += 1) {
                c.fillRect(cx + k * r * 0.2 - 2, cy - r * 0.1, 4, r * 0.42);
            }
            c.fillRect(cx - r * 0.46, cy + r * 0.32, r * 0.92, 4);
            c.restore();
        });
    };

    const hasVec = typeof dCtx.save === 'function' && typeof dCtx.arc === 'function';
    for (let row = 0; row < rows; row++) {
        const y0 = row * rowH;
        const curbH = rowH * 0.17;
        const roadTop = y0 + curbH, roadH = rowH - curbH * 2;
        dCtx.fillStyle = '#383a3e'; dCtx.fillRect(0, y0, W, rowH);
        for (let sx = 0; sx < W; sx += 32) {
            const v = 96 + Math.floor(_hwHash2(sx, row) * 24);
            dCtx.fillStyle = `rgb(${v + 4},${v + 2},${v - 2})`;
            dCtx.fillRect(sx + 1, y0 + 1, 30, curbH - 2);
            dCtx.fillRect(sx + 1, y0 + rowH - curbH + 1, 30, curbH - 2);
            bCtx.fillStyle = 'rgb(215,215,215)';
            bCtx.fillRect(sx + 1, y0 + 1, 30, curbH - 2);
            bCtx.fillRect(sx + 1, y0 + rowH - curbH + 1, 30, curbH - 2);
            if (hasVec && (sx / 32) % 6 === 2) {
                dCtx.fillStyle = '#252629';
                dCtx.font = 'bold 9px serif';
                dCtx.textAlign = 'center';
                dCtx.fillText('S·P·Q·R', sx + 48, y0 + curbH * 0.72);
                dCtx.fillText('S·P·Q·R', sx + 48, y0 + rowH - curbH * 0.28);
            }
        }
        for (let x = 0; x < W; x += 24) {
            const isSlab = ((x / 24 + row) % 5) === 0;
            if (isSlab) {
                const sv = 86 + Math.floor(_hwHash2(x * 1.7, row * 3.1) * 28);
                dCtx.fillStyle = `rgb(${sv + 6},${sv + 2},${sv - 5})`;
                dCtx.fillRect(x + 1, roadTop + 2, 46, roadH - 4);
                bCtx.fillStyle = 'rgb(198,198,198)';
                bCtx.fillRect(x + 1, roadTop + 2, 46, roadH - 4);
                x += 24;
            } else {
                for (let ry = roadTop + 2; ry < roadTop + roadH - 4; ry += 12) {
                    const cv = 68 + Math.floor(_hwHash2(x, ry) * 30);
                    const moss = (row === 2 && _hwHash2(x * 3, ry * 2) > 0.74);
                    dCtx.fillStyle = moss ? `rgb(${cv - 8},${cv + 22},${cv - 16})` : `rgb(${cv},${cv - 2},${cv - 5})`;
                    dCtx.fillRect(x + 1, ry + 1, 21, 10);
                    bCtx.fillStyle = 'rgb(175,175,175)';
                    bCtx.fillRect(x + 1, ry + 1, 21, 10);
                }
            }
        }
        dCtx.fillStyle = '#38bdf8'; eCtx.fillStyle = '#22d3ee';
        dCtx.fillRect(0, roadTop - 1, W, 3);
        dCtx.fillRect(0, roadTop + roadH - 2, W, 3);
        eCtx.fillRect(0, roadTop - 1, W, 3);
        eCtx.fillRect(0, roadTop + roadH - 2, W, 3);

        if (!hasVec) continue;
        const midY = y0 + rowH * 0.5;
        if (row === 0 || row === 2) {
            for (let cx = 80; cx < W; cx += 140) {
                dCtx.fillStyle = '#182b34'; dCtx.fillRect(cx - 5, roadTop + 4, 10, roadH - 8);
                eCtx.fillStyle = row === 2 ? 'rgba(34,211,238,0.65)' : 'rgba(56,189,248,0.92)';
                eCtx.fillRect(cx - 2, roadTop + 8, 4, roadH - 16);
                dCtx.fillStyle = '#67e8f9'; dCtx.fillRect(cx - 2, roadTop + 8, 4, roadH - 16);
            }
        } else if (row === 1 || row === 3) {
            const bright = row === 3 ? 1.0 : 0.85;
            dCtx.fillStyle = '#67e8f9'; dCtx.fillRect(0, midY - 2, W, 4);
            eCtx.fillStyle = `rgba(34,211,238,${bright})`; eCtx.fillRect(0, midY - 3, W, 6);
            for (let dx = 110; dx < W; dx += 180) {
                if (Math.abs(dx - W * 0.5) < 85) continue;
                eCtx.fillStyle = '#a5f3fc';
                eCtx.beginPath(); eCtx.arc(dx, midY, 10, 0, Math.PI * 2); eCtx.fill();
            }
            drawTempleSeal(dCtx, eCtx, W * 0.5, midY, row === 3 ? roadH * 0.44 : roadH * 0.36, bright);
        } else if (row === 4) {
            dCtx.fillStyle = '#38bdf8'; dCtx.fillRect(0, midY - 2, W * 0.2, 4); dCtx.fillRect(W * 0.8, midY - 2, W * 0.2, 4);
            eCtx.fillStyle = '#22d3ee'; eCtx.fillRect(0, midY - 2, W * 0.2, 4); eCtx.fillRect(W * 0.8, midY - 2, W * 0.2, 4);
            drawTempleSeal(dCtx, eCtx, W * 0.08, midY, roadH * 0.34, 0.9);
            drawTempleSeal(dCtx, eCtx, W * 0.92, midY, roadH * 0.34, 0.9);
        }
    }

    const wrap = (c) => {
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 8;
        t.needsUpdate = true;
        return t;
    };
    return { diffTex: wrap(diffC), bumpTex: wrap(bumpC), emissiveTex: wrap(emC), previewCanvas: diffC };
}
export function generateAggregateTexture(THREE, baseRGB, speckRGB1, speckRGB2, scale) {
    if (!THREE || typeof document === 'undefined') return null;
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext?.('2d');
    if (ctx?.fillRect) {
        ctx.fillStyle = `rgb(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]})`;
        ctx.fillRect(0, 0, size, size);
        if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function') {
            const count = Math.floor(900 * scale);
            for (let i = 0; i < count; i++) {
                const x = _hwHash2(i * 1.3, 4.7) * size;
                const y = _hwHash2(i * 7.9, 2.1) * size;
                const r = (1.5 + _hwHash2(i, 9.2) * 6.5) / Math.sqrt(scale);
                const pick = i % 2 === 0 ? speckRGB1 : speckRGB2;
                ctx.fillStyle = `rgba(${pick[0]},${pick[1]},${pick[2]}, 0.78)`;
                ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
            }
        }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 3);
    return tex;
}

export function getMilestoneTexture(THREE, cacheMap, mileIndex) {
    const key = Math.max(0, mileIndex);
    if (cacheMap.has(key)) return cacheMap.get(key);
    if (!THREE || typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 256;
    const ctx = canvas.getContext?.('2d');
    if (ctx?.fillRect) {
        ctx.fillStyle = '#cfc5b2'; ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 400; i++) {
            ctx.fillStyle = i % 2 ? 'rgba(110,100,85,0.12)' : 'rgba(255,250,240,0.15)';
            ctx.fillRect(_hwHash2(i, 1) * 256, _hwHash2(i, 2) * 256, 6, 4);
        }
        if (typeof ctx.fillText === 'function') {
            ctx.fillStyle = '#5c231c';
            ctx.font = 'bold 22px Cinzel, serif';
            ctx.textAlign = 'center';
            ctx.fillText('VIA IMPERIALIS', 128, 78);
            ctx.font = 'bold 34px Cinzel, serif';
            ctx.fillText('M · P', 128, 126);
            ctx.font = 'bold 38px Cinzel, serif';
            ctx.fillText(toRomanNumeral(key + 1), 128, 175);
        }
    }
    const tex = new THREE.CanvasTexture(canvas);
    if (cacheMap.size > 40) {
        const oldestKey = cacheMap.keys().next().value;
        cacheMap.get(oldestKey)?.dispose?.();
        cacheMap.delete(oldestKey);
    }
    cacheMap.set(key, tex);
    return tex;
}

export function createCamberedLayerGeometry(THREE, w, bottomY, thickness, camber, len, segmentsX = 24, stripOpts = null) {
    const shape = new THREE.Shape();
    const halfW = w * 0.5;
    for (let i = 0; i <= segmentsX; i++) {
        const t = i / segmentsX;
        const x = -halfW + t * w;
        const norm = (t - 0.5) * 2.0;
        const crown = camber * (1.0 - norm * norm);
        const y = bottomY + thickness + crown;
        if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    for (let i = segmentsX; i >= 0; i--) {
        const t = i / segmentsX;
        const x = -halfW + t * w;
        const norm = (t - 0.5) * 2.0;
        const bottomCrown = (camber * 0.45) * (1.0 - norm * norm);
        shape.lineTo(x, bottomY + bottomCrown);
    }
    shape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, { steps: 1, depth: len, bevelEnabled: false });
    extrudeGeo.translate(0, 0, -len * 0.5);

    const pos = extrudeGeo.attributes.position;
    const uv = extrudeGeo.attributes.uv;
    const stripIndex = stripOpts?.stripIndex ?? null;
    const stripCount = stripOpts?.stripCount ?? 5;
    for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vz = pos.getZ(i);
        const across = (vx + halfW) / w;
        const along = (vz + len * 0.5) / len;
        if (stripIndex !== null && stripIndex !== undefined) {
            const rowFromBottom = (stripCount - 1) - (stripIndex % stripCount);
            const vMin = rowFromBottom / stripCount + 0.008;
            const vSpan = 1.0 / stripCount - 0.016;
            uv.setXY(i, along, vMin + across * vSpan);
        } else {
            uv.setXY(i, across, along * 2.0);
        }
    }
    uv.needsUpdate = true;
    extrudeGeo.computeVertexNormals();
    return extrudeGeo;
}

export function createEarthTrenchGeometry(THREE, roadWidth, sidewalkWidth, ditchWidth, len) {
    const shape = new THREE.Shape();
    const halfRoad = roadWidth * 0.5;
    const outerSidewalk = halfRoad + sidewalkWidth;
    const outerDitch = outerSidewalk + ditchWidth;
    const outerBerms = outerDitch + 2.5;
    shape.moveTo(-outerBerms, -0.15);
    shape.lineTo(-outerDitch, -0.15);
    shape.lineTo(-outerDitch + ditchWidth * 0.35, -0.95);
    shape.lineTo(-outerDitch + ditchWidth * 0.70, -0.95);
    shape.lineTo(-outerSidewalk, -0.15);
    shape.lineTo(-halfRoad, -0.15);
    shape.lineTo(-halfRoad, -1.30);
    shape.lineTo(halfRoad, -1.30);
    shape.lineTo(halfRoad, -0.15);
    shape.lineTo(outerSidewalk, -0.15);
    shape.lineTo(outerDitch - ditchWidth * 0.70, -0.95);
    shape.lineTo(outerDitch - ditchWidth * 0.35, -0.95);
    shape.lineTo(outerDitch, -0.15);
    shape.lineTo(outerBerms, -0.15);
    shape.lineTo(outerBerms, -1.75);
    shape.lineTo(-outerBerms, -1.75);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { steps: 1, depth: len, bevelEnabled: false });
    geo.translate(0, 0, -len * 0.5);
    geo.computeVertexNormals();
    return geo;
}

export function createRomanHighwayMaterialBundle(THREE, state) {
    const isRunic = state.stoneType === 'runic_strip';
    const stripTex = isRunic ? generateRunicStripTextures(THREE) : null;
    const crustaTex = !isRunic ? generateSummaCrustaTextures(THREE, state) : null;
    const activeTex = stripTex || crustaTex;

    const summaCrusta = new THREE.MeshStandardMaterial({
        map: activeTex?.diffTex || null,
        bumpMap: activeTex?.bumpTex || null,
        bumpScale: isRunic ? 0.055 : 0.065,
        emissive: isRunic ? new THREE.Color(0x0ea5e9) : new THREE.Color(0x000000),
        emissiveMap: stripTex?.emissiveTex || null,
        emissiveIntensity: isRunic ? 1.15 : 0.0,
        color: activeTex?.diffTex ? 0xffffff : 0x3f434a,
        roughness: state.wetSurface ? 0.22 : 0.76,
        metalness: state.wetSurface ? 0.16 : 0.05
    });

    const nucleusTex = generateAggregateTexture(THREE, [166, 114, 88], [194, 98, 68], [212, 188, 160], 1.4);
    const rudusTex = generateAggregateTexture(THREE, [128, 120, 108], [82, 79, 75], [168, 160, 146], 0.8);
    const statumenTex = generateAggregateTexture(THREE, [76, 73, 69], [50, 48, 45], [108, 102, 95], 0.35);
    const curbTex = generateAggregateTexture(THREE, [172, 164, 148], [145, 138, 124], [196, 188, 174], 1.2);
    const earthTex = generateAggregateTexture(THREE, [58, 49, 39], [44, 37, 29], [78, 67, 52], 1.1);

    const matsBundle = {
        summaCrusta,
        nucleus: new THREE.MeshStandardMaterial({ map: nucleusTex, bumpMap: nucleusTex, bumpScale: 0.03, color: nucleusTex ? 0xffffff : 0xa67258, roughness: 0.9 }),
        rudus: new THREE.MeshStandardMaterial({ map: rudusTex, bumpMap: rudusTex, bumpScale: 0.06, color: rudusTex ? 0xffffff : 0x80786c, roughness: 0.94 }),
        statumen: new THREE.MeshStandardMaterial({ map: statumenTex, bumpMap: statumenTex, bumpScale: 0.09, color: statumenTex ? 0xffffff : 0x4c4945, roughness: 0.95 }),
        curb: new THREE.MeshStandardMaterial({ map: curbTex, bumpMap: curbTex, bumpScale: 0.025, color: curbTex ? 0xffffff : 0xaca494, roughness: state.wetSurface ? 0.32 : 0.82 }),
        earth: new THREE.MeshStandardMaterial({ map: earthTex, color: earthTex ? 0xffffff : 0x3a3127, roughness: 0.98 }),
        laneGuide: new THREE.MeshBasicMaterial({ color: 0xd4a359, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }),
        laneLine: new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.72 }),
        customStripUrl: null,
        customStripTex: null,
        stripTexBundle: stripTex
    };

    const reg = (typeof AssetRegistry !== 'undefined' ? AssetRegistry : globalThis?.AssetRegistry) || null;
    if (reg?.loadRootTextureImage && reg?.ROOT_TEXTURE_SHEETS) {
        reg.loadRootTextureImage(reg.ROOT_TEXTURE_SHEETS.HIGHWAY_RUNIC_5X1, (r) => {
            if (!r?.ok || !r.image) return;
            const tex = new THREE.Texture(r.image);
            tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
            tex.anisotropy = 8;
            if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
            tex.needsUpdate = true;
            matsBundle.customStripTex = tex;
            if (state.stoneType === 'runic_strip') {
                summaCrusta.map = tex;
                summaCrusta.bumpMap = tex;
                summaCrusta.emissive.setHex(0x0ea5e9);
                summaCrusta.emissiveMap = null;
                summaCrusta.emissiveIntensity = 0.14;
                summaCrusta.needsUpdate = true;
            }
        });
    }
    return matsBundle;
}

export function createRomanHighwayTreadmill(THREE, scene, opts = {}) {
    if (!THREE || !scene) return null;
    const state = {
        ...ROMAN_HIGHWAY_DEFAULTS,
        ...opts,
        enabled: Boolean(opts.enabled),
        syncHeroGait: opts.syncHeroGait !== false,
        distanceMeters: 0
    };
    const root = new THREE.Group();
    root.name = 'roman_highway_treadmill';
    root.visible = state.enabled;
    scene.add(root);

    const mats = createRomanHighwayMaterialBundle(THREE, state);
    const milestoneTextures = new Map();
    let roadChunks = [];
    let laneGuidesGroup = null;
    let stripGeos = [];
    let sharedGeos = [];

    const CHUNK_LENGTH = state.chunkLength || 12.0;
    const NUM_CHUNKS = state.numChunks || 15;
    const TOTAL_SPAN = CHUNK_LENGTH * NUM_CHUNKS;

    const getStripIndexForSerial = (serial) => {
        if (state.stripMode !== 'auto' && state.stripMode !== undefined) {
            return ((Number(state.stripMode) % 5) + 5) % 5;
        }
        return Math.abs(serial) % 5;
    };

    function rebuild() {
        roadChunks.forEach(c => root.remove(c.group));
        roadChunks = [];
        if (laneGuidesGroup) { root.remove(laneGuidesGroup); laneGuidesGroup = null; }
        stripGeos.forEach(g => g.dispose?.());
        sharedGeos.forEach(g => g.dispose?.());
        stripGeos = []; sharedGeos = [];

        const roadW = state.cartsCount * state.laneWidth;
        const halfRoad = roadW * 0.5;
        const camber = state.camberHeight;

        const geoEarth = createEarthTrenchGeometry(THREE, roadW + 0.6, state.sidewalkWidth, state.ditchWidth, CHUNK_LENGTH);
        const geoStatumen = createCamberedLayerGeometry(THREE, roadW + 0.3, -1.30, 0.45, camber * 0.20, CHUNK_LENGTH, 14);
        const geoRudus = createCamberedLayerGeometry(THREE, roadW + 0.2, -0.85, 0.35, camber * 0.45, CHUNK_LENGTH, 16);
        const geoNucleus = createCamberedLayerGeometry(THREE, roadW + 0.1, -0.50, 0.28, camber * 0.75, CHUNK_LENGTH, 20);
        const geoCrustaPlain = createCamberedLayerGeometry(THREE, roadW, -0.22, 0.22, camber, CHUNK_LENGTH, 32, null);
        for (let r = 0; r < 5; r++) {
            stripGeos.push(createCamberedLayerGeometry(THREE, roadW, -0.22, 0.22, camber, CHUNK_LENGTH, 32, { stripIndex: r, stripCount: 5 }));
        }

        const geoSidewalk = new THREE.BoxGeometry(state.sidewalkWidth, 0.44, CHUNK_LENGTH);
        const geoCurbBeam = new THREE.BoxGeometry(0.36, 0.56, CHUNK_LENGTH);
        const geoUmbo = new THREE.BoxGeometry(0.44, 0.74, 0.75);
        const geoStep = new THREE.BoxGeometry(0.95, 0.26, 0.58);
        const geoMedian = new THREE.BoxGeometry(0.55, 0.30, CHUNK_LENGTH);
        const geoMileBase = new THREE.BoxGeometry(0.82, 0.45, 0.82);
        const geoMileCol = new THREE.CylinderGeometry(0.28, 0.31, 1.85, 16);
        sharedGeos.push(geoEarth, geoStatumen, geoRudus, geoNucleus, geoCrustaPlain, geoSidewalk, geoCurbBeam, geoUmbo, geoStep, geoMedian, geoMileBase, geoMileCol);

        for (let i = 0; i < NUM_CHUNKS; i++) {
            const group = new THREE.Group();
            group.add(new THREE.Mesh(geoEarth, mats.earth));
            const meshStatumen = new THREE.Mesh(geoStatumen, mats.statumen); group.add(meshStatumen);
            const meshRudus = new THREE.Mesh(geoRudus, mats.rudus); group.add(meshRudus);
            const meshNucleus = new THREE.Mesh(geoNucleus, mats.nucleus); group.add(meshNucleus);
            const useRunic = state.stoneType === 'runic_strip';
            const meshCrusta = new THREE.Mesh(useRunic ? stripGeos[getStripIndexForSerial(i)] : geoCrustaPlain, mats.summaCrusta);
            meshCrusta.receiveShadow = true;
            group.add(meshCrusta);

            const curbsGroup = new THREE.Group();
            [-1, 1].forEach(side => {
                const sw = new THREE.Mesh(geoSidewalk, mats.curb);
                sw.position.set(side * (halfRoad + 0.34 + state.sidewalkWidth * 0.5), 0.04, 0);
                sw.receiveShadow = true; curbsGroup.add(sw);
                const cb = new THREE.Mesh(geoCurbBeam, mats.curb);
                cb.position.set(side * (halfRoad + 0.18), 0.08, 0);
                curbsGroup.add(cb);
                for (let z = -4; z <= 4; z += 4) {
                    const umbo = new THREE.Mesh(geoUmbo, mats.curb);
                    umbo.position.set(side * (halfRoad + 0.20), 0.22, z);
                    curbsGroup.add(umbo);
                }
            });
            group.add(curbsGroup);

            const medianMesh = new THREE.Mesh(geoMedian, mats.curb);
            medianMesh.position.set(0, camber + 0.12, 0);
            group.add(medianMesh);

            const steppingGroup = new THREE.Group();
            for (let lane = 1; lane < state.cartsCount; lane++) {
                const xPos = -halfRoad + lane * state.laneWidth;
                const surfaceY = camber * (1.0 - (xPos / halfRoad) ** 2);
                const stepBlock = new THREE.Mesh(geoStep, mats.curb);
                stepBlock.position.set(xPos, surfaceY + 0.11, 0);
                steppingGroup.add(stepBlock);
            }
            group.add(steppingGroup);

            const milestoneGroup = new THREE.Group();
            const mBase = new THREE.Mesh(geoMileBase, mats.curb);
            mBase.position.set(-(halfRoad + state.sidewalkWidth - 0.35), 0.45, 0);
            const mileMat = new THREE.MeshStandardMaterial({ map: getMilestoneTexture(THREE, milestoneTextures, i), roughness: 0.85 });
            const mCol = new THREE.Mesh(geoMileCol, mileMat);
            mCol.position.set(-(halfRoad + state.sidewalkWidth - 0.35), 1.55, 0);
            mCol.rotation.y = Math.PI * 0.22;
            milestoneGroup.add(mBase, mCol);
            group.add(milestoneGroup);

            group.position.z = (4 - i) * CHUNK_LENGTH;
            root.add(group);
            roadChunks.push({
                group, serialIndex: i, meshStatumen, meshRudus, meshNucleus, meshCrusta,
                curbsGroup, medianMesh, steppingGroup, milestoneGroup, mileMat, geoCrustaPlain
            });
        }

        laneGuidesGroup = new THREE.Group();
        for (let lane = 0; lane < state.cartsCount; lane++) {
            const laneCenterX = -halfRoad + (lane + 0.5) * state.laneWidth;
            const yCrown = camber * (1.0 - (laneCenterX / halfRoad) ** 2) + 0.04;
            const ribbonGeo = new THREE.PlaneGeometry(1.65, TOTAL_SPAN);
            ribbonGeo.rotateX(-Math.PI * 0.5);
            const ribbon = new THREE.Mesh(ribbonGeo, mats.laneGuide);
            ribbon.position.set(laneCenterX, yCrown, -TOTAL_SPAN * 0.22);
            laneGuidesGroup.add(ribbon);
            if (lane > 0) {
                const divX = -halfRoad + lane * state.laneWidth;
                const divY = camber * (1.0 - (divX / halfRoad) ** 2) + 0.05;
                const lineGeo = new THREE.PlaneGeometry(0.07, TOTAL_SPAN);
                lineGeo.rotateX(-Math.PI * 0.5);
                const line = new THREE.Mesh(lineGeo, mats.laneLine);
                line.position.set(divX, divY, -TOTAL_SPAN * 0.22);
                laneGuidesGroup.add(line);
            }
        }
        laneGuidesGroup.visible = Boolean(state.showLanes);
        root.add(laneGuidesGroup);
        syncVisibilityAndCutaway();
    }

    function syncVisibilityAndCutaway() {
        const peelRatio = (state.cutawayPercent || 0) / 100;
        const peelFrontZ = 20.0 - peelRatio * 96.0;
        const useRunic = state.stoneType === 'runic_strip';
        if (laneGuidesGroup) laneGuidesGroup.visible = Boolean(state.showLanes);
        roadChunks.forEach(chunk => {
            const z = chunk.group.position.z;
            chunk.curbsGroup.visible = Boolean(state.showCurbs);
            chunk.medianMesh.visible = Boolean(state.showMedian);
            const hasCrusta = z <= peelFrontZ;
            chunk.steppingGroup.visible = Boolean(state.showStepping && hasCrusta && (Math.abs(chunk.serialIndex) % 4 === 2));
            const showMile = Boolean(state.showMilestones && (Math.abs(chunk.serialIndex) % 3 === 0));
            chunk.milestoneGroup.visible = showMile;
            if (showMile) {
                chunk.mileMat.map = getMilestoneTexture(THREE, milestoneTextures, Math.floor(Math.abs(chunk.serialIndex) / 3));
            }
            const targetGeo = useRunic ? stripGeos[getStripIndexForSerial(chunk.serialIndex)] : chunk.geoCrustaPlain;
            if (targetGeo && chunk.meshCrusta.geometry !== targetGeo) chunk.meshCrusta.geometry = targetGeo;
            if (!state.cutawayPercent) {
                chunk.meshCrusta.visible = chunk.meshNucleus.visible = chunk.meshRudus.visible = chunk.meshStatumen.visible = true;
            } else {
                chunk.meshCrusta.visible = z <= peelFrontZ;
                chunk.meshNucleus.visible = z <= peelFrontZ + CHUNK_LENGTH * 1.1;
                chunk.meshRudus.visible = z <= peelFrontZ + CHUNK_LENGTH * 2.2;
                chunk.meshStatumen.visible = z <= peelFrontZ + CHUNK_LENGTH * 3.3;
            }
        });
    }

    function refreshSurface() {
        const isRunic = state.stoneType === 'runic_strip';
        if (isRunic) {
            const tex = mats.customStripTex || mats.stripTexBundle?.diffTex || generateRunicStripTextures(THREE)?.diffTex;
            mats.summaCrusta.map = tex || null;
            mats.summaCrusta.bumpMap = mats.customStripTex ? tex : (mats.stripTexBundle?.bumpTex || null);
            mats.summaCrusta.bumpScale = 0.055;
            mats.summaCrusta.emissive.setHex(0x0ea5e9);
            mats.summaCrusta.emissiveMap = mats.customStripTex ? null : (mats.stripTexBundle?.emissiveTex || null);
            mats.summaCrusta.emissiveIntensity = mats.customStripTex ? 0.12 : 1.15;
        } else {
            const crusta = generateSummaCrustaTextures(THREE, state);
            if (crusta) {
                mats.summaCrusta.map = crusta.diffTex;
                mats.summaCrusta.bumpMap = crusta.bumpTex;
            }
            mats.summaCrusta.bumpScale = 0.065;
            mats.summaCrusta.emissive.setHex(0x000000);
            mats.summaCrusta.emissiveMap = null;
            mats.summaCrusta.emissiveIntensity = 0.0;
        }
        mats.summaCrusta.roughness = state.wetSurface ? 0.20 : 0.76;
        mats.summaCrusta.metalness = state.wetSurface ? 0.18 : 0.05;
        mats.curb.roughness = state.wetSurface ? 0.32 : 0.82;
        mats.summaCrusta.needsUpdate = true;
        syncVisibilityAndCutaway();
    }

    function loadStripFromUrl(url, label = 'Custom Highway Strip', onDone = null) {
        if (!url || typeof Image === 'undefined') return false;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            const tex = new THREE.Texture(img);
            tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
            tex.anisotropy = 8;
            tex.needsUpdate = true;
            mats.customStripTex?.dispose?.();
            mats.customStripTex = tex;
            state.stoneType = 'runic_strip';
            refreshSurface();
            onDone?.({ ok: true, name: label || 'Custom Highway Strip' });
        };
        img.onerror = () => onDone?.({ ok: false });
        img.src = url;
        return true;
    }

    function loadCustomStripFile(file, onDone = null) {
        if (!file || typeof URL === 'undefined' || typeof Image === 'undefined') return false;
        if (mats.customStripUrl) URL.revokeObjectURL(mats.customStripUrl);
        mats.customStripUrl = URL.createObjectURL(file);
        return loadStripFromUrl(mats.customStripUrl, file.name || 'Custom Highway Strip', onDone);
    }

    function update(dt = 0.016, speedOverride = null) {
        root.visible = Boolean(state.enabled);
        if (!state.enabled) return null;
        if (roadChunks.length === 0) rebuild();
        const effSpeed = typeof speedOverride === 'number' ? speedOverride : (state.speed || 0);
        if (effSpeed > 0.001) {
            const moveZ = effSpeed * dt;
            state.distanceMeters += moveZ;
            const recycleThreshold = 5.0 * CHUNK_LENGTH;
            for (let i = 0; i < roadChunks.length; i++) {
                const c = roadChunks[i];
                c.group.position.z += moveZ;
                if (c.group.position.z > recycleThreshold) {
                    c.group.position.z -= TOTAL_SPAN;
                    c.serialIndex += NUM_CHUNKS;
                }
            }
            syncVisibilityAndCutaway();
        }
        return { distanceMeters: state.distanceMeters, speed: effSpeed, pavedWidth: state.cartsCount * state.laneWidth };
    }

    if (state.enabled) rebuild();

    return {
        state, root, mats, rebuild, refreshSurface, syncVisibilityAndCutaway, update, loadStripFromUrl, loadCustomStripFile,
        setEnabled(flag) {
            state.enabled = Boolean(flag);
            root.visible = state.enabled;
            if (state.enabled && roadChunks.length === 0) rebuild();
            return state.enabled;
        },
        sampleHeight(x, _z) { return state.enabled ? sampleHighwayHeight(x, state) : 0; },
        getMetrics() {
            const pavedW = state.cartsCount * state.laneWidth;
            return { pavedW, totalRowW: pavedW + (state.sidewalkWidth + state.ditchWidth) * 2, distanceMeters: state.distanceMeters };
        }
    };
}

export function createBetaKingsChainHighway(THREE, scene, settlements, opts = {}) {
    if (!THREE || !scene || !Array.isArray(settlements) || settlements.length < 2) return null;
    const state = {
        ...ROMAN_HIGHWAY_DEFAULTS,
        ...opts,
        stoneType: opts.stoneType || 'runic_strip'
    };
    const roadW = state.cartsCount * state.laneWidth;
    const halfRoad = roadW * 0.5;
    const camber = state.camberHeight;
    const CHUNK_LENGTH = state.chunkLength || 12.0;
    const NUM_CHUNKS = state.numChunks || 15;
    const halfChunks = Math.floor(NUM_CHUNKS / 2);

    const macroRoot = new THREE.Group();
    macroRoot.name = 'beta_kings_chain_macro_highways';
    scene.add(macroRoot);

    const detailRoot = new THREE.Group();
    detailRoot.name = 'beta_kings_chain_detail_window';
    scene.add(detailRoot);

    const mats = createRomanHighwayMaterialBundle(THREE, state);
    const milestoneTextures = new Map();
    const segments = [];
    const scalePlaneUvs = (geo, uMul, vMul) => {
        const uv = geo.getAttribute('uv');
        if (!uv) return geo;
        for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * uMul, uv.getY(k) * vMul);
        uv.needsUpdate = true;
        return geo;
    };

    const macroRoadMat = opts.macroRoadMat || mats.summaCrusta;
    const macroSidewalkMat = opts.macroSidewalkMat || mats.curb;

    for (let i = 0; i < settlements.length - 1; i++) {
        const a = settlements[i], b = settlements[i + 1];
        const dx = b.x - a.x, dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 1) continue;
        const yaw = Math.atan2(dx, dz);
        segments.push({ index: i, ax: a.x, az: a.z, bx: b.x, bz: b.z, dx, dz, len: dist, len2: dx * dx + dz * dz, dirX: dx / dist, dirZ: dz / dist, yaw });

        const roadGrp = new THREE.Group();
        roadGrp.position.set((a.x + b.x) * 0.5, 0, (a.z + b.z) * 0.5);
        roadGrp.rotation.y = yaw;

        const mainGeo = scalePlaneUvs(new THREE.PlaneGeometry(roadW, dist), 1.0, Math.max(1, dist / CHUNK_LENGTH));
        mainGeo.rotateX(-Math.PI * 0.5);
        const roadSeg = new THREE.Mesh(mainGeo, macroRoadMat);
        roadSeg.position.y = 0.012;
        roadSeg.receiveShadow = true;

        const swOff = halfRoad + 0.34 + state.sidewalkWidth * 0.5;
        const swGeoL = scalePlaneUvs(new THREE.PlaneGeometry(state.sidewalkWidth, dist), 0.55, Math.max(1, dist / CHUNK_LENGTH));
        swGeoL.rotateX(-Math.PI * 0.5);
        const swGeoR = scalePlaneUvs(new THREE.PlaneGeometry(state.sidewalkWidth, dist), 0.55, Math.max(1, dist / CHUNK_LENGTH));
        swGeoR.rotateX(-Math.PI * 0.5);
        const swL = new THREE.Mesh(swGeoL, macroSidewalkMat); swL.position.set(-swOff, 0.04, 0); swL.receiveShadow = true;
        const swR = new THREE.Mesh(swGeoR, macroSidewalkMat); swR.position.set(swOff, 0.04, 0); swR.receiveShadow = true;

        roadGrp.add(roadSeg, swL, swR);
        macroRoot.add(roadGrp);
    }

    const stripGeos = [];
    for (let r = 0; r < 5; r++) {
        stripGeos.push(createCamberedLayerGeometry(THREE, roadW, -0.22, 0.22, camber, CHUNK_LENGTH, 28, { stripIndex: r, stripCount: 5 }));
    }
    const geoCrustaPlain = createCamberedLayerGeometry(THREE, roadW, -0.22, 0.22, camber, CHUNK_LENGTH, 28, null);
    const geoSidewalk = new THREE.BoxGeometry(state.sidewalkWidth, 0.44, CHUNK_LENGTH);
    const geoCurbBeam = new THREE.BoxGeometry(0.36, 0.56, CHUNK_LENGTH);
    const geoUmbo = new THREE.BoxGeometry(0.44, 0.74, 0.75);
    const geoStep = new THREE.BoxGeometry(0.95, 0.26, 0.58);
    const geoMileBase = new THREE.BoxGeometry(0.82, 0.45, 0.82);
    const geoMileCol = new THREE.CylinderGeometry(0.28, 0.31, 1.85, 14);

    const detailChunks = [];
    for (let i = 0; i < NUM_CHUNKS; i++) {
        const g = new THREE.Group();
        const crusta = new THREE.Mesh(stripGeos[i % 5], mats.summaCrusta);
        crusta.receiveShadow = true;
        g.add(crusta);

        [-1, 1].forEach(side => {
            const sw = new THREE.Mesh(geoSidewalk, mats.curb);
            sw.position.set(side * (halfRoad + 0.34 + state.sidewalkWidth * 0.5), 0.04, 0);
            sw.receiveShadow = true; g.add(sw);
            const cb = new THREE.Mesh(geoCurbBeam, mats.curb);
            cb.position.set(side * (halfRoad + 0.18), 0.08, 0);
            g.add(cb);
            for (let z = -4; z <= 4; z += 4) {
                const umbo = new THREE.Mesh(geoUmbo, mats.curb);
                umbo.position.set(side * (halfRoad + 0.20), 0.22, z);
                g.add(umbo);
            }
        });

        const steppingGroup = new THREE.Group();
        for (let lane = 1; lane < state.cartsCount; lane++) {
            const xPos = -halfRoad + lane * state.laneWidth;
            const sy = camber * (1.0 - (xPos / halfRoad) ** 2);
            const sb = new THREE.Mesh(geoStep, mats.curb);
            sb.position.set(xPos, sy + 0.11, 0);
            steppingGroup.add(sb);
        }
        g.add(steppingGroup);

        const milestoneGroup = new THREE.Group();
        const mBase = new THREE.Mesh(geoMileBase, mats.curb);
        mBase.position.set(-(halfRoad + state.sidewalkWidth - 0.35), 0.45, 0);
        const mileMat = new THREE.MeshStandardMaterial({ map: getMilestoneTexture(THREE, milestoneTextures, i), roughness: 0.85 });
        const mCol = new THREE.Mesh(geoMileCol, mileMat);
        mCol.position.set(-(halfRoad + state.sidewalkWidth - 0.35), 1.55, 0);
        milestoneGroup.add(mBase, mCol);
        g.add(milestoneGroup);

        detailRoot.add(g);
        detailChunks.push({ g, crusta, steppingGroup, milestoneGroup, mileMat });
    }
    function findNearestSegment(wx, wz) {
        let best = null, bestD2 = Infinity;
        for (let i = 0; i < segments.length; i++) {
            const s = segments[i];
            const t = Math.max(0, Math.min(1, ((wx - s.ax) * s.dx + (wz - s.az) * s.dz) / s.len2));
            const px = s.ax + t * s.dx, pz = s.az + t * s.dz;
            const d2 = (wx - px) * (wx - px) + (wz - pz) * (wz - pz);
            if (d2 < bestD2) { bestD2 = d2; best = { seg: s, t, px, pz, dist: Math.sqrt(d2), along: t * s.len }; }
        }
        return best;
    }

    function update(px, pz, optsUpd = {}) {
        if (optsUpd.stoneType && optsUpd.stoneType !== state.stoneType) {
            state.stoneType = optsUpd.stoneType;
            const isRunic = state.stoneType === 'runic_strip';
            if (isRunic) {
                const tex = mats.customStripTex || mats.stripTexBundle?.diffTex;
                mats.summaCrusta.map = tex || null;
                mats.summaCrusta.bumpMap = mats.customStripTex ? tex : (mats.stripTexBundle?.bumpTex || null);
                mats.summaCrusta.emissive.setHex(0x0ea5e9);
                mats.summaCrusta.emissiveMap = mats.customStripTex ? null : (mats.stripTexBundle?.emissiveTex || null);
                mats.summaCrusta.emissiveIntensity = mats.customStripTex ? 0.14 : 1.15;
            } else {
                const c = generateSummaCrustaTextures(THREE, state);
                if (c) { mats.summaCrusta.map = c.diffTex; mats.summaCrusta.bumpMap = c.bumpTex; }
                mats.summaCrusta.emissive.setHex(0x000000);
                mats.summaCrusta.emissiveMap = null;
                mats.summaCrusta.emissiveIntensity = 0.0;
            }
            mats.summaCrusta.needsUpdate = true;
        }
        const hit = findNearestSegment(px, pz);
        if (!hit || hit.dist > 1400) {
            detailRoot.visible = false;
            return null;
        }
        detailRoot.visible = true;
        const s = hit.seg;
        const baseChunkIdx = Math.floor(hit.along / CHUNK_LENGTH);
        const useRunic = state.stoneType === 'runic_strip';

        for (let i = 0; i < NUM_CHUNKS; i++) {
            const worldIdx = baseChunkIdx + (i - halfChunks);
            const c = detailChunks[i];
            const alongDist = (worldIdx + 0.5) * CHUNK_LENGTH;
            if (alongDist < 12 || alongDist > s.len - 12) {
                c.g.visible = false;
                continue;
            }
            c.g.visible = true;
            c.g.position.set(s.ax + s.dirX * alongDist, 0.03, s.az + s.dirZ * alongDist);
            c.g.rotation.y = s.yaw;
            const targetGeo = useRunic ? stripGeos[((worldIdx % 5) + 5) % 5] : geoCrustaPlain;
            if (c.crusta.geometry !== targetGeo) c.crusta.geometry = targetGeo;
            c.steppingGroup.visible = (Math.abs(worldIdx) % 4 === 2);
            const showMile = (Math.abs(worldIdx) % 3 === 0);
            c.milestoneGroup.visible = showMile;
            if (showMile) {
                c.mileMat.map = getMilestoneTexture(THREE, milestoneTextures, Math.floor(Math.abs(worldIdx) / 3));
            }
        }
        return hit;
    }

    function sampleRoadSurfaceHeight(wx, wz) {
        const hit = findNearestSegment(wx, wz);
        if (!hit || hit.dist > halfRoad + 0.34 + state.sidewalkWidth) return 0;
        const signedX = (wx - hit.px) * hit.seg.dirZ - (wz - hit.pz) * hit.seg.dirX;
        return sampleHighwayHeight(signedX, state);
    }

    function loadStripFromUrl(url, onDone = null) {
        if (!url || typeof Image === 'undefined') return false;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            const tex = new THREE.Texture(img);
            tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
            tex.anisotropy = 8;
            tex.needsUpdate = true;
            mats.customStripTex?.dispose?.();
            mats.customStripTex = tex;
            mats.summaCrusta.map = tex;
            mats.summaCrusta.bumpMap = tex;
            mats.summaCrusta.emissive.setHex(0x0ea5e9);
            mats.summaCrusta.emissiveMap = null;
            mats.summaCrusta.emissiveIntensity = 0.14;
            mats.summaCrusta.needsUpdate = true;
            onDone?.({ ok: true });
        };
        img.onerror = () => onDone?.({ ok: false });
        img.src = url;
        return true;
    }

    return {
        state, macroRoot, detailRoot, mats, segments,
        update, findNearestSegment, sampleRoadSurfaceHeight, loadStripFromUrl
    };
}

export const RomanHighwayVfx = {
    DEFAULTS: ROMAN_HIGHWAY_DEFAULTS,
    toRomanNumeral,
    sampleHighwayHeight,
    generateSummaCrustaTextures,
    generateRunicStripTextures,
    createCamberedLayerGeometry,
    createEarthTrenchGeometry,
    createRomanHighwayTreadmill,
    createBetaKingsChainHighway
};

export default RomanHighwayVfx;



