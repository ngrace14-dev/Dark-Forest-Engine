// ============================================================================
// Dark Forest 64 // Terrain Forge - Module 06: UI Events, Capital Stamp & Loop
// ============================================================================
let toastTimer = null;
function showToast(msg, col = '#2cf4e8') {
    const box = document.getElementById('toastBox'), span = document.getElementById('toastMsg');
    span.textContent = msg; span.style.color = col; box.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.add('hidden'), 3400);
}

function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function copyTextSafe(text, label) {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); showToast(`COPIED ${label}!`, '#38f8a8'); } catch (_e) { showToast('Copy failed — select manually.', '#ffbe3c'); }
    document.body.removeChild(ta);
}

function setActiveTool(toolName) {
    forgeState.activeTool = toolName;
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-tool') === toolName));
    document.getElementById('lblActiveToolBadge').textContent = toolName;
}

function setBrushRadius(val) {
    forgeState.brushRadius = val;
    document.getElementById('rngBrushRadius').value = val; document.getElementById('rngQuickRadius').value = val;
    document.getElementById('lblBrushRad').textContent = `${val.toFixed(1)}u`; document.getElementById('lblQuickRadius').textContent = `${val.toFixed(1)}u`;
}

function resampleHeightGridToNewResolution(newRes) {
    const oldHeights = forgeState.heights, oldCols = forgeState.vertColors, oldRes = forgeState.gridRes, oldN = oldRes + 1;
    forgeState.gridRes = newRes;
    const newN = newRes + 1, nextH = new Float32Array(newN * newN), nextC = new Float32Array(newN * newN * 3);
    for (let iz = 0; iz < newN; iz++) {
        const v = (iz / newRes) * oldRes, oz = Math.min(oldRes - 1, Math.floor(v)), fz = v - oz;
        for (let ix = 0; ix < newN; ix++) {
            const u = (ix / newRes) * oldRes, ox = Math.min(oldRes - 1, Math.floor(u)), fx = u - ox;
            const i00 = oz * oldN + ox, i10 = i00 + 1, i01 = (oz + 1) * oldN + ox, i11 = i01 + 1;
            nextH[iz * newN + ix] = (oldHeights[i00] * (1 - fx) + oldHeights[i10] * fx) * (1 - fz) + (oldHeights[i01] * (1 - fx) + oldHeights[i11] * fx) * fz;
            const outC = (iz * newN + ix) * 3;
            for (let k = 0; k < 3; k++) nextC[outC + k] = (oldCols[i00 * 3 + k] * (1 - fx) + oldCols[i10 * 3 + k] * fx) * (1 - fz) + (oldCols[i01 * 3 + k] * (1 - fx) + oldCols[i11 * 3 + k] * fx) * fz;
        }
    }
    forgeState.heights = nextH; forgeState.vertColors = nextC;
    rebuildWorldGridHelper(); rebuildTerrainMeshGeometry();
}
function initUI() {
    document.querySelectorAll('.tab-pill').forEach(btn => btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-pill').forEach(b => b.classList.remove('active')); btn.classList.add('active');
        const target = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-pane').forEach(p => p.classList.add('hidden'));
        document.getElementById(`tab-${target}`).classList.remove('hidden');
    }));
    document.querySelectorAll('.tool-btn').forEach(btn => btn.addEventListener('click', () => setActiveTool(btn.getAttribute('data-tool'))));

    const biomeGrid = document.getElementById('biomePresetGrid');
    BIOME_PRESETS.forEach((b, idx) => {
        const btn = document.createElement('button');
        btn.className = `forge-btn text-left truncate ${idx === 0 ? 'active' : ''}`; btn.textContent = b.label;
        btn.addEventListener('click', () => {
            biomeGrid.querySelectorAll('button').forEach(el => el.classList.remove('active')); btn.classList.add('active'); generateBiomeTerrain(b);
        });
        biomeGrid.appendChild(btn);
    });

    document.getElementById('btnStampCapitalBlueprint')?.addEventListener('click', () => {
        pushUndoSnapshot();
        if (capitalOverlayGroup) mapRoot.remove(capitalOverlayGroup);
        const capLayout = buildCapitalCoreLayout(1, { halfSpan: 24, ruined: false });
        const projected = projectGridTo64BitGroup(THREE, capLayout, { cellSize: 1.25 });
        capitalOverlayGroup = projected.group;
        mapRoot.add(capitalOverlayGroup);
        forgeState.mapName = 'capital_stage1_projected_v1';
        document.getElementById('inpMapName').value = forgeState.mapName;
        updateTelemetryAndManifest();
        showToast(`STAMPED 8-BIT CAPITAL (${projected.stats.mergedMeshes} MERGED MESHES)`, '#2cf4e8');
    });

    const swatchWrap = document.getElementById('paletteSwatches');
    PALETTE_MANAGER.forEach(sw => {
        const b = document.createElement('button');
        b.title = `${sw.name} (${sw.hex})`; b.className = 'h-7 rounded border border-zinc-600 cursor-pointer'; b.style.backgroundColor = sw.hex;
        b.addEventListener('click', () => { forgeState.paintHex = sw.hex; document.getElementById('lblBrushHex').textContent = sw.hex; setActiveTool('PAINT'); });
        swatchWrap.appendChild(b);
    });

    const propGrid = document.getElementById('propTypeGrid'), spawnGrid = document.getElementById('spawnTypeGrid');
    function refreshPlacementButtons() {
        propGrid.querySelectorAll('button').forEach(b => b.classList.toggle('active', forgeState.placeCategory === 'PROP' && b.dataset.id === forgeState.selectedPropType));
        spawnGrid.querySelectorAll('button').forEach(b => b.classList.toggle('active', forgeState.placeCategory === 'SPAWN' && b.dataset.id === forgeState.selectedSpawnType));
    }
    PROP_CATALOG.forEach(p => {
        const b = document.createElement('button'); b.dataset.id = p.id; b.className = 'forge-btn text-left truncate'; b.textContent = p.label;
        b.addEventListener('click', () => { forgeState.placeCategory = 'PROP'; forgeState.selectedPropType = p.id; refreshPlacementButtons(); setActiveTool('PROP'); });
        propGrid.appendChild(b);
    });
    SPAWN_CATALOG.forEach(s => {
        const b = document.createElement('button'); b.dataset.id = s.id; b.className = 'forge-btn text-left truncate'; b.textContent = s.label;
        b.addEventListener('click', () => { forgeState.placeCategory = 'SPAWN'; forgeState.selectedSpawnType = s.id; refreshPlacementButtons(); setActiveTool('PROP'); });
        spawnGrid.appendChild(b);
    });
    refreshPlacementButtons();
    document.getElementById('rngBrushRadius').addEventListener('input', (e) => setBrushRadius(Number(e.target.value)));
    document.getElementById('rngQuickRadius').addEventListener('input', (e) => setBrushRadius(Number(e.target.value)));
    document.getElementById('rngBrushStrength').addEventListener('input', (e) => { forgeState.brushStrength = Number(e.target.value); document.getElementById('lblBrushStr').textContent = forgeState.brushStrength.toFixed(2); });
    document.getElementById('selFalloff').addEventListener('change', (e) => { forgeState.falloff = e.target.value; });
    document.getElementById('rngTerraceStep').addEventListener('input', (e) => { forgeState.terraceStep = Number(e.target.value); document.getElementById('lblTerraceStep').textContent = `${forgeState.terraceStep.toFixed(2)}u`; });
    document.getElementById('chkPaintRampRoad').addEventListener('change', (e) => { forgeState.paintRampRoad = e.target.checked; });
    document.getElementById('btnAutoBiomeColor').addEventListener('click', () => { pushUndoSnapshot(); autoColorByElevationAndSlope(); rebuildTerrainMeshGeometry(); showToast('AUTO-COLORED TERRAIN!', '#38f8a8'); });

    document.getElementById('inpMapName').addEventListener('input', (e) => { forgeState.mapName = e.target.value; mapRoot.name = forgeState.mapName; updateTelemetryAndManifest(); });
    document.getElementById('selGridRes').addEventListener('change', (e) => { pushUndoSnapshot(); resampleHeightGridToNewResolution(Number(e.target.value)); showToast(`RESAMPLED TO ${forgeState.gridRes}×${forgeState.gridRes}!`, '#2cf4e8'); });
    document.getElementById('selWorldSize').addEventListener('change', (e) => {
        pushUndoSnapshot(); const prev = forgeState.worldSize, next = Number(e.target.value), ratio = next / prev;
        forgeState.worldSize = next; forgeState.placedRecords.forEach(r => { r.x *= ratio; r.z *= ratio; });
        rebuildWorldGridHelper(); rebuildPropsAndSpawnsFromRecords(); rebuildTerrainMeshGeometry();
        camera.position.set(next * 0.72, next * 0.58, next * 0.82); controls.target.set(0, 1, 0);
    });
    document.getElementById('selWaterTint').addEventListener('change', (e) => { forgeState.waterTint = e.target.value; rebuildOrSyncWaterPlane(); });
    document.getElementById('rngWaterLevel').addEventListener('input', (e) => { forgeState.waterLevel = Number(e.target.value); document.getElementById('lblWaterLevel').textContent = `${forgeState.waterLevel.toFixed(2)}u`; rebuildOrSyncWaterPlane(); updateTelemetryAndManifest(); });
    document.getElementById('chkSkirtRim').addEventListener('change', (e) => { forgeState.skirtRim = e.target.checked; rebuildTerrainMeshGeometry(); });

    document.getElementById('btnToggleDither').addEventListener('click', (e) => { forgeState.useDither64 = !forgeState.useDither64; e.currentTarget.classList.toggle('active', forgeState.useDither64); });
    document.getElementById('btnToggleWire').addEventListener('click', (e) => {
        forgeState.showWireframe = !forgeState.showWireframe; e.currentTarget.classList.toggle('active', forgeState.showWireframe);
        const ar = forgeState.sourceMode === 'EXTERNAL' && externalMapRoot ? externalMapRoot : mapRoot;
        ar.traverse(o => { if (o.isMesh && o.name !== '__preview_gizmo_only__' && o.material) o.material.wireframe = forgeState.showWireframe; });
    });
    document.getElementById('btnToggleGuides').addEventListener('click', (e) => {
        forgeState.showGuides = !forgeState.showGuides; e.currentTarget.classList.toggle('active', forgeState.showGuides);
        editorGuidesGroup.visible = forgeState.showGuides;
        spawnsGroup.traverse(o => { if (o.name === '__preview_gizmo_only__') o.visible = forgeState.showGuides; });
    });
    document.getElementById('btnToggleWater').addEventListener('click', (e) => { forgeState.showWater = !forgeState.showWater; e.currentTarget.classList.toggle('active', forgeState.showWater); rebuildOrSyncWaterPlane(); updateTelemetryAndManifest(); });
    document.getElementById('btnResetCam').addEventListener('click', () => { const s = forgeState.worldSize; camera.position.set(s * 0.70, s * 0.58, s * 0.82); controls.target.set(0, 1.0, 0); controls.update(); });
    document.getElementById('btnUndo').addEventListener('click', triggerUndo);
    document.getElementById('btnRedo').addEventListener('click', triggerRedo);
    document.getElementById('inpHeightImage').addEventListener('change', (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        const img = new Image();
        img.onload = () => { imgPreviewCtx.clearRect(0, 0, 64, 64); imgPreviewCtx.drawImage(img, 0, 0, 64, 64); rebuildTerrainFrom64Preview(); };
        img.src = URL.createObjectURL(f);
    });
    document.querySelectorAll('.demo-hm-btn').forEach(btn => btn.addEventListener('click', () => { generateDemoHeightmap64(btn.getAttribute('data-demoheight')); rebuildTerrainFrom64Preview(); }));
    document.getElementById('btnHmBiome').addEventListener('click', (e) => { forgeState.hmMode = 'BIOME'; e.currentTarget.classList.add('active'); document.getElementById('btnHmPhoto').classList.remove('active'); });
    document.getElementById('btnHmPhoto').addEventListener('click', (e) => { forgeState.hmMode = 'PHOTO'; e.currentTarget.classList.add('active'); document.getElementById('btnHmBiome').classList.remove('active'); });
    document.getElementById('rngHmHeight').addEventListener('input', (e) => { forgeState.hmMaxHeight = Number(e.target.value); document.getElementById('lblHmHeight').textContent = `${forgeState.hmMaxHeight.toFixed(1)}u`; });
    document.getElementById('rngHmTerrace').addEventListener('input', (e) => { forgeState.hmTerrace = Number(e.target.value); document.getElementById('lblHmTerrace').textContent = forgeState.hmTerrace === 0 ? '0.0u (Off)' : `${forgeState.hmTerrace.toFixed(2)}u`; });
    document.getElementById('selHmSmooth').addEventListener('change', (e) => { forgeState.hmSmooth = Number(e.target.value); });
    document.getElementById('chkHmInvert').addEventListener('change', (e) => { forgeState.hmInvert = e.target.checked; });
    document.getElementById('btnApplyHeightmap').addEventListener('click', rebuildTerrainFrom64Preview);

    document.getElementById('btnModeVertex').addEventListener('click', (e) => { forgeState.colorMode = 'VERTEX'; e.currentTarget.classList.add('active'); document.getElementById('btnModeTex64').classList.remove('active'); rebuildTerrainMeshGeometry(); });
    document.getElementById('btnModeTex64').addEventListener('click', (e) => { forgeState.colorMode = 'TEX64'; e.currentTarget.classList.add('active'); document.getElementById('btnModeVertex').classList.remove('active'); rebuildTerrainMeshGeometry(); });
    document.getElementById('chkVertexAO').addEventListener('change', (e) => { forgeState.vertexAO = e.target.checked; rebuildTerrainMeshGeometry(); });
    document.getElementById('btnSyncTexFromVerts').addEventListener('click', () => { bakeTerrainVertexColorsTo64Canvas(); showToast('BAKED TERRAIN COLORS TO 64×64!', '#38f8a8'); });
    document.getElementById('rngPropScale').addEventListener('input', (e) => { forgeState.propScale = Number(e.target.value); document.getElementById('lblPropScale').textContent = `${forgeState.propScale.toFixed(1)}×`; });
    document.getElementById('chkPropRandYaw').addEventListener('change', (e) => { forgeState.propRandYaw = e.target.checked; });
    document.getElementById('chkPropSlope').addEventListener('change', (e) => { forgeState.propAlignSlope = e.target.checked; });
    document.getElementById('btnScatterBiomeProps').addEventListener('click', () => { pushUndoSnapshot(); scatterBiomePropsAndSpawns(forgeState.activeBiome); updateTelemetryAndManifest(); showToast('SCATTERED PROPS!', '#38f8a8'); });
    document.getElementById('btnEraseLastProp').addEventListener('click', () => { if (forgeState.placedRecords.length) { pushUndoSnapshot(); forgeState.placedRecords.pop(); rebuildPropsAndSpawnsFromRecords(); updateTelemetryAndManifest(); } });
    document.getElementById('btnClearProps').addEventListener('click', () => { pushUndoSnapshot(); forgeState.placedRecords = []; rebuildPropsAndSpawnsFromRecords(); updateTelemetryAndManifest(); showToast('CLEARED PROPS', '#ffbe3c'); });

    document.getElementById('inpGlbFile').addEventListener('change', (e) => { if (e.target.files?.[0]) handleExternalGlbMapUpload(e.target.files[0]); });
    document.getElementById('btnAutoFixExternal').addEventListener('click', () => {
        if (!externalMapRoot) return showToast('Load an external .GLB first!', '#ffbe3c');
        const center = new THREE.Box3().setFromObject(externalMapRoot).getCenter(new THREE.Vector3());
        externalMapRoot.position.x -= center.x; externalMapRoot.position.z -= center.z;
        externalMapRoot.traverse(o => { if (o.isMesh && o.material) { o.material.flatShading = true; if (o.material.map) { o.material.map.magFilter = THREE.NearestFilter; o.material.map.minFilter = THREE.NearestFilter; o.material.map.needsUpdate = true; } o.material.needsUpdate = true; } });
        updateTelemetryAndManifest(); showToast('AUTO-FIXED EXTERNAL MAP!', '#38f8a8');
    });
    document.getElementById('btnReturnTerrainForge').addEventListener('click', () => {
        if (externalMapRoot) { scene.remove(externalMapRoot); externalMapRoot = null; }
        forgeState.sourceMode = 'PROCEDURAL'; mapRoot.visible = true; rebuildOrSyncWaterPlane(); updateTelemetryAndManifest();
    });

    document.getElementById('btnExportGLB').addEventListener('click', exportBinaryMapGLB);
    document.getElementById('btnExportHeightPNG').addEventListener('click', exportHeightmapPNG);
    document.getElementById('btnExportAtlasPNG').addEventListener('click', () => { paintCanvas.toBlob(b => triggerDownload(b, `${forgeState.mapName}_64x64_atlas.png`)); });
    document.getElementById('btnCopyManifest').addEventListener('click', () => copyTextSafe(JSON.stringify(buildMapManifestObject(), null, 2), 'MANIFEST JSON'));
    document.getElementById('btnDownloadManifest').addEventListener('click', () => { const m = buildMapManifestObject(); triggerDownload(new Blob([JSON.stringify(m, null, 2)], { type: 'application/json' }), `${m.mapName}_manifest.json`); });
    document.getElementById('btnCopyBlenderPy').addEventListener('click', () => copyTextSafe(generateBlenderTerrainScript(), 'BLENDER .PY'));
    document.getElementById('btnDownloadBlenderPy').addEventListener('click', () => triggerDownload(new Blob([generateBlenderTerrainScript()], { type: 'text/x-python' }), `${forgeState.mapName}_blender_terrain.py`));
}
const clock = new THREE.Clock();
function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    controls.update();
    spawnsGroup.children.forEach((node, idx) => { const gizmo = node.children[0]; if (gizmo && gizmo.visible) gizmo.children[0].rotation.y = t * 1.8 + idx; });
    if (forgeState.useDither64) { renderer.setRenderTarget(rt64); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam); }
    else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
}

syncViewportSize();
initUI();
generateDemoHeightmap64('CALDERA');
generateBiomeTerrain(BIOME_PRESETS[0]);
forgeState.undoStack = [];
animate();