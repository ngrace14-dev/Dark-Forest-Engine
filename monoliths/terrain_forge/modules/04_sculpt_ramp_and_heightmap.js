// ============================================================================
// Dark Forest 64 // Terrain Forge - Module 04: Sculpt Brushes, Ramps & Heightmap
// ============================================================================
function pushUndoSnapshot() {
    if (!forgeState.heights || !forgeState.vertColors) return;
    forgeState.undoStack.push({
        gridRes: forgeState.gridRes, worldSize: forgeState.worldSize,
        heights: new Float32Array(forgeState.heights), vertColors: new Float32Array(forgeState.vertColors),
        placedRecords: JSON.parse(JSON.stringify(forgeState.placedRecords)), canvasData: paintCtx.getImageData(0, 0, 64, 64)
    });
    if (forgeState.undoStack.length > 25) forgeState.undoStack.shift();
    forgeState.redoStack = [];
}

function restoreSnapshot(snap) {
    forgeState.gridRes = snap.gridRes; forgeState.worldSize = snap.worldSize;
    document.getElementById('selGridRes').value = String(snap.gridRes);
    document.getElementById('selWorldSize').value = String(snap.worldSize);
    forgeState.heights = new Float32Array(snap.heights); forgeState.vertColors = new Float32Array(snap.vertColors);
    forgeState.placedRecords = JSON.parse(JSON.stringify(snap.placedRecords));
    paintCtx.putImageData(snap.canvasData, 0, 0); pixelTexture.needsUpdate = true;
    rebuildWorldGridHelper(); rebuildPropsAndSpawnsFromRecords(); rebuildTerrainMeshGeometry();
}

function triggerUndo() {
    if (forgeState.undoStack.length === 0) return showToast('Nothing to Undo!', '#ffbe3c');
    forgeState.redoStack.push({
        gridRes: forgeState.gridRes, worldSize: forgeState.worldSize,
        heights: new Float32Array(forgeState.heights), vertColors: new Float32Array(forgeState.vertColors),
        placedRecords: JSON.parse(JSON.stringify(forgeState.placedRecords)), canvasData: paintCtx.getImageData(0, 0, 64, 64)
    });
    restoreSnapshot(forgeState.undoStack.pop());
    showToast('↩ UNDO APPLIED', '#2cf4e8');
}

function triggerRedo() {
    if (forgeState.redoStack.length === 0) return showToast('Nothing to Redo!', '#ffbe3c');
    forgeState.undoStack.push({
        gridRes: forgeState.gridRes, worldSize: forgeState.worldSize,
        heights: new Float32Array(forgeState.heights), vertColors: new Float32Array(forgeState.vertColors),
        placedRecords: JSON.parse(JSON.stringify(forgeState.placedRecords)), canvasData: paintCtx.getImageData(0, 0, 64, 64)
    });
    restoreSnapshot(forgeState.redoStack.pop());
    showToast('↪ REDO APPLIED', '#2cf4e8');
}
const raycaster = new THREE.Raycaster(), pointerNDC = new THREE.Vector2();
let isStrokeActive = false, rampStartPoint = null, spaceHeld = false;

function raycastTerrainPoint(clientX, clientY) {
    if (!terrainMesh || forgeState.sourceMode !== 'PROCEDURAL') return null;
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObject(terrainMesh, false);
    return hits.length > 0 ? hits[0].point : null;
}

function updateBrushRingVisual(hitPoint) {
    if (!hitPoint || forgeState.activeTool === 'ORBIT' || forgeState.sourceMode !== 'PROCEDURAL') {
        brushCursorGroup.visible = false; return;
    }
    brushCursorGroup.visible = true;
    const rad = forgeState.activeTool === 'PROP' ? 0.85 : forgeState.brushRadius;
    const arr = brushRingGeo.attributes.position.array, half = forgeState.worldSize * 0.5;
    for (let i = 0; i <= BRUSH_RING_SEGMENTS; i++) {
        const ang = (i / BRUSH_RING_SEGMENTS) * Math.PI * 2;
        const rx = THREE.MathUtils.clamp(hitPoint.x + Math.cos(ang) * rad, -half, half);
        const rz = THREE.MathUtils.clamp(hitPoint.z + Math.sin(ang) * rad, -half, half);
        arr[i * 3] = rx; arr[i * 3 + 1] = sampleBilinearHeight(rx, rz) + 0.10; arr[i * 3 + 2] = rz;
    }
    brushRingGeo.attributes.position.needsUpdate = true;
    brushCenterSpike.position.set(hitPoint.x, hitPoint.y + 0.45, hitPoint.z);
}

function evalFalloffWeight(dist, radius) {
    if (dist >= radius) return 0;
    const t = dist / radius;
    if (forgeState.falloff === 'BLOCK') return 1.0;
    if (forgeState.falloff === 'CONE') return 1.0 - t;
    return 0.5 * (1.0 + Math.cos(Math.PI * t));
}

function applySculptOrPaintDab(hitPoint, shiftHeld) {
    const res = forgeState.gridRes, n = res + 1, worldSize = forgeState.worldSize, half = worldSize * 0.5, step = worldSize / res;
    const rad = forgeState.brushRadius, str = forgeState.brushStrength;
    let tool = forgeState.activeTool;
    if (shiftHeld && tool === 'RAISE') tool = 'LOWER';
    else if (shiftHeld && tool === 'LOWER') tool = 'RAISE';
    else if (shiftHeld && (tool === 'TERRACE' || tool === 'NOISE')) tool = 'SMOOTH';

    const minIx = Math.max(0, Math.floor((hitPoint.x - rad + half) / step)), maxIx = Math.min(res, Math.ceil((hitPoint.x + rad + half) / step));
    const minIz = Math.max(0, Math.floor((hitPoint.z - rad + half) / step)), maxIz = Math.min(res, Math.ceil((hitPoint.z + rad + half) / step));
    const prevHeights = tool === 'SMOOTH' ? new Float32Array(forgeState.heights) : null;
    const paintCol = new THREE.Color(forgeState.paintHex);

    for (let iz = minIz; iz <= maxIz; iz++) {
        const vz = -half + iz * step;
        for (let ix = minIx; ix <= maxIx; ix++) {
            const vx = -half + ix * step, dist = Math.hypot(vx - hitPoint.x, vz - hitPoint.z);
            if (dist >= rad) continue;
            const w = evalFalloffWeight(dist, rad), idx = iz * n + ix, curH = forgeState.heights[idx];
            if (tool === 'RAISE') forgeState.heights[idx] = curH + w * str * 0.42;
            else if (tool === 'LOWER') forgeState.heights[idx] = curH - w * str * 0.42;
            else if (tool === 'FLATTEN') forgeState.heights[idx] = THREE.MathUtils.lerp(curH, forgeState.flattenTargetY, w * Math.min(1, str * 0.65));
            else if (tool === 'TERRACE') {
                const q = Math.max(0.25, forgeState.terraceStep);
                forgeState.heights[idx] = THREE.MathUtils.lerp(curH, Math.round(curH / q) * q, w * Math.min(1, str * 0.75));
            } else if (tool === 'SMOOTH') {
                const avg = (curH + prevHeights[iz * n + Math.max(0, ix - 1)] + prevHeights[iz * n + Math.min(res, ix + 1)] + prevHeights[Math.max(0, iz - 1) * n + ix] + prevHeights[Math.min(res, iz + 1) * n + ix]) / 5.0;
                forgeState.heights[idx] = THREE.MathUtils.lerp(curH, avg, w * Math.min(1, str * 0.8));
            } else if (tool === 'NOISE') {
                forgeState.heights[idx] = curH + fbm2D(vx * 0.45 + performance.now() * 0.0002, vz * 0.45, 2, 777) * w * str * 0.65;
            } else if (tool === 'PAINT') {
                const blend = Math.min(1, w * str * 1.15), cIdx = idx * 3;
                forgeState.vertColors[cIdx] = THREE.MathUtils.lerp(forgeState.vertColors[cIdx], paintCol.r, blend);
                forgeState.vertColors[cIdx + 1] = THREE.MathUtils.lerp(forgeState.vertColors[cIdx + 1], paintCol.g, blend);
                forgeState.vertColors[cIdx + 2] = THREE.MathUtils.lerp(forgeState.vertColors[cIdx + 2], paintCol.b, blend);
            }
        }
    }
    if (tool === 'PAINT') {
        const px = Math.round(((hitPoint.x + half) / worldSize) * 63), py = Math.round(((hitPoint.z + half) / worldSize) * 63);
        paintCtx.fillStyle = forgeState.paintHex; paintCtx.beginPath(); paintCtx.arc(px, py, Math.max(1, Math.round((rad / worldSize) * 64)), 0, Math.PI * 2); paintCtx.fill(); pixelTexture.needsUpdate = true;
    }
    rebuildTerrainMeshGeometry();
}
function carveGradedRampSegment(startPt, endPt) {
    const dx = endPt.x - startPt.x, dz = endPt.z - startPt.z, segLenSq = dx * dx + dz * dz;
    if (segLenSq < 0.05) return;
    const res = forgeState.gridRes, n = res + 1, worldSize = forgeState.worldSize, half = worldSize * 0.5, step = worldSize / res;
    const halfWidth = forgeState.brushRadius, roadCol = new THREE.Color(forgeState.activeBiome.palette.path || '#52341e');
    for (let iz = 0; iz < n; iz++) {
        const vz = -half + iz * step;
        for (let ix = 0; ix < n; ix++) {
            const vx = -half + ix * step, t = THREE.MathUtils.clamp(((vx - startPt.x) * dx + (vz - startPt.z) * dz) / segLenSq, 0, 1);
            const dist = Math.hypot(vx - (startPt.x + t * dx), vz - (startPt.z + t * dz));
            if (dist > halfWidth) continue;
            const shoulderT = dist <= halfWidth * 0.55 ? 1.0 : 0.5 * (1 + Math.cos(Math.PI * ((dist - halfWidth * 0.55) / (halfWidth * 0.45))));
            const idx = iz * n + ix;
            forgeState.heights[idx] = THREE.MathUtils.lerp(forgeState.heights[idx], THREE.MathUtils.lerp(startPt.y, endPt.y, t), shoulderT);
            if (forgeState.paintRampRoad && dist <= halfWidth * 0.62) {
                forgeState.vertColors[idx * 3] = roadCol.r; forgeState.vertColors[idx * 3 + 1] = roadCol.g; forgeState.vertColors[idx * 3 + 2] = roadCol.b;
            }
        }
    }
    if (forgeState.paintRampRoad) bakeTerrainVertexColorsTo64Canvas();
    rebuildTerrainMeshGeometry();
    showToast('📐 CARVED WALKABLE GRADED RAMP / CAUSEWAY!', '#ffbe3c');
}

function stampOrErasePropAt(hitPoint, eraseMode) {
    pushUndoSnapshot();
    if (eraseMode) {
        let bestIdx = -1, bestDist = 3.5;
        forgeState.placedRecords.forEach((rec, i) => {
            const d = Math.hypot(rec.x - hitPoint.x, rec.z - hitPoint.z);
            if (d < bestDist) { bestDist = d; bestIdx = i; }
        });
        if (bestIdx >= 0) {
            const removed = forgeState.placedRecords.splice(bestIdx, 1)[0];
            rebuildPropsAndSpawnsFromRecords(); updateTelemetryAndManifest();
            showToast(`REMOVED ${removed.type}`, '#ffbe3c');
        }
        return;
    }
    const yaw = forgeState.propRandYaw ? Math.random() * Math.PI * 2 : 0;
    let rx = 0, rz = 0;
    if (forgeState.propAlignSlope && forgeState.placeCategory === 'PROP') {
        const eu = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), sampleTerrainNormal(hitPoint.x, hitPoint.z)));
        rx = eu.x; rz = eu.z;
    }
    if (forgeState.placeCategory === 'SPAWN' && forgeState.selectedSpawnType === 'player_spawn') {
        forgeState.placedRecords = forgeState.placedRecords.filter(r => r.type !== 'player_spawn');
    }
    const typeId = forgeState.placeCategory === 'PROP' ? forgeState.selectedPropType : forgeState.selectedSpawnType;
    forgeState.placedRecords.push({ category: forgeState.placeCategory, type: typeId, x: +hitPoint.x.toFixed(2), y: +hitPoint.y.toFixed(2), z: +hitPoint.z.toFixed(2), rx, ry: yaw, rz, scale: forgeState.propScale });
    rebuildPropsAndSpawnsFromRecords(); updateTelemetryAndManifest();
    showToast(`STAMPED ${typeId.toUpperCase()} AT (${hitPoint.x.toFixed(1)}, ${hitPoint.z.toFixed(1)})`, '#38f8a8');
}
renderer.domElement.addEventListener('pointerdown', (e) => {
    const wantOrbit = e.button !== 0 || e.altKey || spaceHeld || forgeState.activeTool === 'ORBIT' || forgeState.sourceMode !== 'PROCEDURAL';
    if (wantOrbit) { controls.enabled = true; return; }
    const hit = raycastTerrainPoint(e.clientX, e.clientY);
    if (!hit) { controls.enabled = true; return; }
    controls.enabled = false; renderer.domElement.setPointerCapture(e.pointerId);
    if (forgeState.activeTool === 'PROP') { stampOrErasePropAt(hit, e.shiftKey); return; }
    if (forgeState.activeTool === 'RAMP') {
        isStrokeActive = true; rampStartPoint = hit.clone();
        rampLineGeo.setFromPoints([new THREE.Vector3(hit.x, hit.y + 0.25, hit.z), new THREE.Vector3(hit.x, hit.y + 0.25, hit.z)]);
        rampPreviewLine.visible = true; return;
    }
    pushUndoSnapshot(); isStrokeActive = true; forgeState.flattenTargetY = hit.y; applySculptOrPaintDab(hit, e.shiftKey);
});

renderer.domElement.addEventListener('pointermove', (e) => {
    const hit = raycastTerrainPoint(e.clientX, e.clientY);
    if (hit) {
        document.getElementById('lblCursorTelemetry').textContent = `X: ${hit.x.toFixed(1)}  Z: ${hit.z.toFixed(1)}  Y: ${hit.y.toFixed(2)}u`;
        updateBrushRingVisual(hit);
    } else brushCursorGroup.visible = false;
    if (!isStrokeActive || !hit) return;
    if (forgeState.activeTool === 'RAMP' && rampStartPoint) {
        rampLineGeo.setFromPoints([new THREE.Vector3(rampStartPoint.x, rampStartPoint.y + 0.25, rampStartPoint.z), new THREE.Vector3(hit.x, hit.y + 0.25, hit.z)]);
        return;
    }
    applySculptOrPaintDab(hit, e.shiftKey);
});

function finishTerrainStroke(e) {
    if (isStrokeActive && forgeState.activeTool === 'RAMP' && rampStartPoint) {
        const endHit = raycastTerrainPoint(e.clientX, e.clientY);
        rampPreviewLine.visible = false;
        if (endHit) { pushUndoSnapshot(); carveGradedRampSegment(rampStartPoint, endHit); }
        rampStartPoint = null;
    }
    isStrokeActive = false; controls.enabled = true;
}
renderer.domElement.addEventListener('pointerup', finishTerrainStroke);
renderer.domElement.addEventListener('pointercancel', finishTerrainStroke);

window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.code === 'Space') spaceHeld = true;
    if (e.key === '[') setBrushRadius(Math.max(1.0, forgeState.brushRadius - 0.5));
    if (e.key === ']') setBrushRadius(Math.min(16.0, forgeState.brushRadius + 0.5));
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); triggerUndo(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); triggerRedo(); }
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space') spaceHeld = false; });
function generateDemoHeightmap64(kind) {
    const imgData = imgPreviewCtx.createImageData(64, 64), d = imgData.data;
    for (let y = 0; y < 64; y++) {
        const nz = (y / 63) * 2 - 1;
        for (let x = 0; x < 64; x++) {
            const nx = (x / 63) * 2 - 1, r = Math.hypot(nx, nz);
            let lum = 0;
            if (kind === 'CALDERA') lum = THREE.MathUtils.clamp(Math.max(0, 1.05 - r * 0.92) - (r < 0.28 ? (0.28 - r) * 2.1 : 0) + fbm2D(nx * 3.5, nz * 3.5, 3, 41) * 0.18, 0, 1);
            else if (kind === 'ISLANDS') lum = THREE.MathUtils.clamp((1.0 - r * 0.85) * (0.55 + fbm2D(nx * 4.2, nz * 4.2, 4, 88) * 0.75), 0, 1);
            else if (kind === 'CANYON') lum = Math.abs(Math.sin(nx * 3.2 + fbm2D(nx * 2, nz * 2, 2, 12) * 1.6 + nz * 1.5)) < 0.28 ? 0.12 : THREE.MathUtils.clamp(0.68 + fbm2D(nx * 4, nz * 4, 3, 55) * 0.25, 0, 1);
            else { const box = Math.max(Math.abs(nx), Math.abs(nz)); lum = box < 0.34 ? 0.88 : (box < 0.56 && !(nz > 0 && Math.abs(nx) < 0.12) ? 0.08 : 0.45 + fbm2D(nx * 3, nz * 3, 2, 99) * 0.14); }
            const v = Math.round(lum * 255), o = (y * 64 + x) * 4;
            d[o] = v; d[o + 1] = v; d[o + 2] = v; d[o + 3] = 255;
        }
    }
    imgPreviewCtx.putImageData(imgData, 0, 0);
}

function rebuildTerrainFrom64Preview() {
    pushUndoSnapshot(); forgeState.sourceMode = 'PROCEDURAL';
    if (externalMapRoot) { scene.remove(externalMapRoot); externalMapRoot = null; }
    if (capitalOverlayGroup) { mapRoot.remove(capitalOverlayGroup); capitalOverlayGroup = null; }
    mapRoot.visible = true;
    const res = forgeState.gridRes, n = res + 1, src = imgPreviewCtx.getImageData(0, 0, 64, 64).data;
    initHeightArrays(res);
    for (let iz = 0; iz < n; iz++) {
        const py = Math.min(63, Math.round((iz / res) * 63));
        for (let ix = 0; ix < n; ix++) {
            const px = Math.min(63, Math.round((ix / res) * 63)), o = (py * 64 + px) * 4;
            const r = src[o] / 255, g = src[o + 1] / 255, b = src[o + 2] / 255;
            let lum = 0.299 * r + 0.587 * g + 0.114 * b;
            if (forgeState.hmInvert) lum = 1.0 - lum;
            let h = (lum - 0.22) * forgeState.hmMaxHeight;
            if (forgeState.hmTerrace > 0.01) h = Math.round(h / forgeState.hmTerrace) * forgeState.hmTerrace;
            const idx = iz * n + ix; forgeState.heights[idx] = h;
            if (forgeState.hmMode === 'PHOTO') { forgeState.vertColors[idx * 3] = r; forgeState.vertColors[idx * 3 + 1] = g; forgeState.vertColors[idx * 3 + 2] = b; }
        }
    }
    for (let p = 0; p < forgeState.hmSmooth; p++) {
        const copy = new Float32Array(forgeState.heights);
        for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) {
            forgeState.heights[iz * n + ix] = (copy[iz * n + ix] * 2 + copy[iz * n + Math.max(0, ix - 1)] + copy[iz * n + Math.min(res, ix + 1)] + copy[Math.max(0, iz - 1) * n + ix] + copy[Math.min(res, iz + 1) * n + ix]) / 6.0;
        }
    }
    if (forgeState.hmMode === 'PHOTO') { paintCtx.drawImage(imgPreviewCanvas, 0, 0, 64, 64); pixelTexture.needsUpdate = true; } else autoColorByElevationAndSlope();
    rebuildTerrainMeshGeometry();
    showToast(`RECONSTRUCTED 64-BIT TERRAIN (${forgeState.stats.tris} TRIS)!`, '#38f8a8');
}