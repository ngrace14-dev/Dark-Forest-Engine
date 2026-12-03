// ============================================================================
// Dark Forest 64 // Rig Forge - Module 04: Local 2D Image -> 64-Bit .GLB Reconstructor
// ============================================================================
const imgPreviewCanvas = document.getElementById('imgPreviewCanvas');
const imgPreviewCtx = imgPreviewCanvas.getContext('2d');
imgPreviewCtx.imageSmoothingEnabled = false;
let loadedRefImage = null;

function processLoadedImage(img) {
    loadedRefImage = img;
    const tol = Number(document.getElementById('rngBgTol').value || 32);
    imgPreviewCtx.clearRect(0, 0, 64, 64);
    const scale = Math.min(60 / img.width, 60 / img.height);
    const dw = Math.max(1, Math.round(img.width * scale));
    const dh = Math.max(1, Math.round(img.height * scale));
    imgPreviewCtx.drawImage(img, Math.floor((64 - dw) / 2), Math.floor((64 - dh) / 2), dw, dh);

    const imgData = imgPreviewCtx.getImageData(0, 0, 64, 64);
    const d = imgData.data;
    const bgR = d[0], bgG = d[1], bgB = d[2], bgA = d[3];
    if (bgA > 180) {
        for (let i = 0; i < d.length; i += 4) {
            if (Math.abs(d[i] - bgR) + Math.abs(d[i + 1] - bgG) + Math.abs(d[i + 2] - bgB) < tol * 2.2) d[i + 3] = 0;
        }
        imgPreviewCtx.putImageData(imgData, 0, 0);
    }
    return imgData;
}

function buildInflatedGroupFromCanvas(autoSliceRig = false) {
    const imgData = imgPreviewCtx.getImageData(0, 0, 64, 64);
    const d = imgData.data, GRID = 32;
    const occ = new Uint8Array(GRID * GRID), colHex = new Uint32Array(GRID * GRID);
    let minY = GRID, maxY = 0, minX = GRID, maxX = 0;

    for (let gy = 0; gy < GRID; gy++) {
        for (let gx = 0; gx < GRID; gx++) {
            const idx = ((gy * 2 + 1) * 64 + (gx * 2 + 1)) * 4;
            if (d[idx + 3] > 90) {
                occ[gy * GRID + gx] = 1;
                colHex[gy * GRID + gx] = (d[idx] << 16) | (d[idx + 1] << 8) | d[idx + 2];
                if (gy < minY) minY = gy; if (gy > maxY) maxY = gy;
                if (gx < minX) minX = gx; if (gx > maxX) maxX = gx;
            }
        }
    }
    if (maxY < minY) return null;

    const dist = new Float32Array(GRID * GRID);
    for (let gy = 0; gy < GRID; gy++) {
        for (let gx = 0; gx < GRID; gx++) {
            if (!occ[gy * GRID + gx]) continue;
            let minEdge = 4;
            for (let dy = -3; dy <= 3; dy++) {
                for (let dx = -3; dx <= 3; dx++) {
                    const nx = gx + dx, ny = gy + dy;
                    if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID || !occ[ny * GRID + nx]) {
                        const dd = Math.hypot(dx, dy);
                        if (dd < minEdge) minEdge = dd;
                    }
                }
            }
            dist[gy * GRID + gx] = minEdge;
        }
    }
    const spanH = Math.max(1, maxY - minY + 1), cell = 2.0 / spanH, cxMid = (minX + maxX) * 0.5;
    const zones = autoSliceRig ? { torso: [], head: [], left_arm: [], right_arm: [], left_leg: [], right_leg: [] } : { torso: [] };

    for (let gy = minY; gy <= maxY; gy++) {
        for (let gx = minX; gx <= maxX; gx++) {
            const i = gy * GRID + gx;
            if (!occ[i]) continue;
            const depth = THREE.MathUtils.clamp(0.14 + dist[i] * 0.14, 0.16, 0.62);
            const wx = (gx - cxMid) * cell, wy = (maxY - gy + 0.5) * cell;
            let zone = 'torso';
            if (autoSliceRig) {
                const relY = (maxY - gy) / spanH, relX = (gx - cxMid) / Math.max(1, (maxX - minX) * 0.5);
                if (relY > 0.72) zone = 'head';
                else if (relY < 0.36) zone = relX < 0 ? 'left_leg' : 'right_leg';
                else if (relX < -0.45) zone = 'left_arm';
                else if (relX > 0.45) zone = 'right_arm';
            }
            zones[zone].push(makeTransformed(new THREE.BoxGeometry(cell * 1.04, cell * 1.04, depth), colHex[i], [0, 0.5, 0.5, 1.0], wx, wy, 0));
        }
    }

    const mat = getActiveMaterial(), root = new THREE.Group();
    root.name = forgeState.modelName || 'reconstructed_asset_v1';
    nodeRefs = {};
    if (autoSliceRig) {
        forgeState.chassis = 'HUMANOID';
        addNodeMesh('torso', zones.torso, root, 0, 0.85, 0, mat);
        Object.keys(zones).forEach(k => { if (k !== 'torso') addNodeMesh(k, zones[k], nodeRefs.torso, 0, 0, 0, mat); });
        addNodeMesh('blade_anchor', [], nodeRefs.right_arm || nodeRefs.torso, 0, 0.9, 0.25, mat);
    } else {
        forgeState.chassis = 'PROP';
        addNodeMesh('torso', zones.torso, root, 0, 0, 0, mat);
    }
    return root;
}
function applyPaletteAndProportionTransfer() {
    const imgData = imgPreviewCtx.getImageData(0, 0, 64, 64), d = imgData.data;
    const buckets = {};
    let minX = 64, maxX = 0, minY = 64, maxY = 0;
    for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 64; x++) {
            const i = (y * 64 + x) * 4;
            if (d[i + 3] < 90) continue;
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
            const k = ((d[i] >> 5) << 10) | ((d[i + 1] >> 5) << 5) | (d[i + 2] >> 5);
            if (!buckets[k]) buckets[k] = { cnt: 0, r: 0, g: 0, b: 0 };
            buckets[k].cnt++; buckets[k].r += d[i]; buckets[k].g += d[i + 1]; buckets[k].b += d[i + 2];
        }
    }
    const sorted = Object.values(buckets).sort((a, b) => b.cnt - a.cnt).map(b => (
        (Math.round(b.r / b.cnt) << 16) | (Math.round(b.g / b.cnt) << 8) | Math.round(b.b / b.cnt)
    ));
    if (sorted.length > 0) forgeState.colors.primary = sorted[0];
    if (sorted.length > 1) forgeState.colors.secondary = sorted[1];
    if (sorted.length > 2) forgeState.colors.trim = sorted[2];
    if (sorted.length > 3) forgeState.colors.eyes = sorted[3];

    paintCtx.clearRect(0, 0, 64, 64);
    paintCtx.drawImage(imgPreviewCanvas, 0, 0);
    atlasTexture.needsUpdate = true;

    const aspect = (maxX - minX + 1) / Math.max(1, maxY - minY + 1);
    forgeState.bulk = THREE.MathUtils.clamp(0.85 + aspect * 0.25, 0.75, 1.45);
    forgeState.shoulderScale = THREE.MathUtils.clamp(0.85 + aspect * 0.30, 0.80, 1.45);
    forgeState.customInflatedGroup = null;
}